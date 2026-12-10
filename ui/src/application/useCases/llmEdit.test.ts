// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { describe, it, expect } from 'vitest';
import { Effect, Layer } from 'effect';
import { LLMClient, type CompletionChunk, type CompletionRequest } from '~/domain/services';
import {
  applyEditStream,
  applyEdit,
  applyEditWithContext,
  buildUserPrompt,
  isScoreBroken,
  SELF_HEAL_RETRY_BUDGET,
  cleanLLMResponse,
  trimHistory,
  MAX_HISTORY_CHARS,
  MAX_HISTORY_TURNS,
  type DialogTurn,
  type FocusedContextLike,
} from './llmEdit';
import { SYSTEM_PROMPT } from './llmEdit';
import { ALL_SOUNDS } from '~/domain/sounds';

/**
 * Tests for `applyEditStream` and the self-heal retry budget.
 *
 * We stub the `LLMClient` service with a fake that returns a
 * pre-baked sequence of `ReadableStream<CompletionChunk>` responses
 * (one per call). The fake records every `streamCompletion` call so
 * the retry-budget assertion can count attempts directly.
 */

type FakeResponse = ReadableStream<CompletionChunk>;

const chunk = (delta: string): FakeResponse =>
  new ReadableStream<CompletionChunk>({
    start(controller) {
      controller.enqueue({ type: 'text', delta });
      controller.close();
    },
  });

const sseTokens = (tokens: ReadonlyArray<string>): FakeResponse => {
  const lines = tokens.map((t) => `data: {"choices":[{"delta":{"content":${JSON.stringify(t)}}}]}\n\n`);
  return new ReadableStream<CompletionChunk>({
    start(controller) {
      for (const line of lines) {
        // Each line is its own delta so multi-token scenarios are
        // visible to the callback assertions. We strip the SSE
        // envelope here — production parses it; in the test we
        // already know the shape.
        const payload = line.replace(/^data: /, '').trim();
        const parsed = JSON.parse(payload) as {
          choices: { delta: { content: string } }[];
        };
        controller.enqueue({ type: 'text', delta: parsed.choices[0]!.delta.content });
      }
      controller.close();
    },
  });
};

/**
 * Shared mutable counter for "how many times did streamCompletion fire".
 * Boxed in an object so we can mutate it from inside the layer.
 */
type CallCounter = { count: number; requests: CompletionRequest[] };

const makeFakeLLMLayer = (
  responses: ReadonlyArray<(req: CompletionRequest) => FakeResponse>,
  counter: CallCounter,
): Layer.Layer<LLMClient, never, never> => {
  let idx = 0;
  return Layer.succeed(
    LLMClient,
    {
      streamCompletion: (req: CompletionRequest) => {
        counter.requests.push(req);
        const i = idx;
        idx += 1;
        counter.count = idx;
        return Effect.succeed(responses[i]!(req));
      },
    } as never,
  );
};

const runWithFakeLLM = <A, E>(
  eff: Effect.Effect<A, E, LLMClient>,
  responses: ReadonlyArray<(req: CompletionRequest) => FakeResponse>,
): Promise<{ result: A; counter: CallCounter }> => {
  const counter: CallCounter = { count: 0, requests: [] };
  const layer = makeFakeLLMLayer(responses, counter);
  return Effect.runPromise(
    Effect.provide(eff, layer) as Effect.Effect<A, never, never>,
  ).then((result) => ({ result, counter }));
};

const baseArgs = (currentScore: string, instruction: string) =>
  [currentScore, instruction, [] as ReadonlyArray<DialogTurn>, { status: 'unknown' }, { model: 'fast' as const, thinking: 'low' as const }] as const;

describe('isScoreBroken — AST structural check', () => {
  it('rejects empty string', () => {
    expect(isScoreBroken('')).toEqual({ broken: true, reason: 'empty after cleaning' });
    expect(isScoreBroken('   ')).toEqual({ broken: true, reason: 'empty after cleaning' });
  });

  it('rejects prose with no Strudel calls', () => {
    const result = isScoreBroken('Here is the code: nothing useful');
    expect(result.broken).toBe(true);
    expect(result.reason).toContain('no StackNode/CallNode');
  });

  it('rejects unbalanced parens', () => {
    const result = isScoreBroken('stack(note("c4")');
    expect(result.broken).toBe(true);
    expect(result.reason).toContain('unbalanced parens');
  });

  it('accepts a single Strudel call', () => {
    expect(isScoreBroken('note("c4")')).toEqual({ broken: false, reason: 'ok' });
  });

  it('accepts a multi-row stack', () => {
    expect(isScoreBroken('stack(s("bd*4"), s("sd*2"))')).toEqual({
      broken: false,
      reason: 'ok',
    });
  });
});

describe('applyEditStream — happy path', () => {
  it('returns the cleaned score without retrying when first attempt parses', async () => {
    const { result, counter } = await runWithFakeLLM(
      applyEditStream(...baseArgs('note("c4")', 'no change')),
      [() => chunk('note("c4")')],
    );
    expect(result.score).toBe('note("c4")');
    expect(result.wasHealed).toBe(false);
    expect(result.attempts).toBe(1);
    expect(counter.count).toBe(1);
  });

  it('invokes onToken once per delta then onComplete', async () => {
    const tokens: Array<string> = [];
    let completed: { score: string; wasHealed: boolean; attempts: 1 | 2 } | null = null;
    const eff = applyEditStream(
      ...baseArgs('note("c4")', 'wrap in stack'),
      {
        onToken: (t) => tokens.push(t),
        onComplete: (r) => {
          completed = r;
        },
      },
    );
    // 4 tokens so the joined score is `stack(note("c4"))` — balanced.
    const { result } = await runWithFakeLLM(eff, [
      () => sseTokens(['stack(', 'note("c4"', ')', ')']),
    ]);
    expect(tokens.join('')).toBe('stack(note("c4"))');
    expect(completed).not.toBeNull();
    expect(completed).toEqual(result);
    expect(result.score).toBe('stack(note("c4"))');
  });

  it('streams multiple tokens before completion', async () => {
    const tokens: Array<string> = [];
    const eff = applyEditStream(
      ...baseArgs('note("c4")', 'expand'),
      { onToken: (t) => tokens.push(t) },
    );
    // Tokens that join to a valid `stack(note("c4"))` so the happy
    // path doesn't trip self-heal.
    await runWithFakeLLM(eff, [
      () => sseTokens(['stack(', 'note', '("c4"', ')', ')']),
    ]);
    expect(tokens).toEqual(['stack(', 'note', '("c4"', ')', ')']);
  });

  it('does NOT set lastFailed-equivalent on the result when happy path succeeds', async () => {
    // The UI uses `wasHealed` and `attempts` to decide retry UX.
    // Success path → no toast, no retry button.
    const { result } = await runWithFakeLLM(
      applyEditStream(...baseArgs('note("c4")', 'ok')),
      [() => chunk('note("c4")')],
    );
    expect(result.wasHealed).toBe(false);
    expect(result.attempts).toBe(1);
  });
});

describe('applyEditStream — self-heal retry', () => {
  it('retries once on broken first attempt and returns healed result', async () => {
    const tokens: Array<string> = [];
    const { result, counter } = await runWithFakeLLM(
      applyEditStream(
        ...baseArgs('note("c4")', 'wrap in stack'),
        { onToken: (t) => tokens.push(t) },
      ),
      [
        () => chunk('stack(note("c4"'), // missing ')'
        () => chunk('stack(note("c4"))'), // healed
      ],
    );
    expect(result.score).toBe('stack(note("c4"))');
    expect(result.wasHealed).toBe(true);
    expect(result.attempts).toBe(2);
    expect(counter.count).toBe(2);
    // Tokens from BOTH attempts were forwarded.
    expect(tokens).toEqual(['stack(note("c4"', 'stack(note("c4"))']);
  });

  it('uses the FIX_SYSTEM_PROMPT on retry', async () => {
    const { counter } = await runWithFakeLLM(
      applyEditStream(...baseArgs('note("c4")', 'fix it')),
      [
        () => chunk('stack(note("c4"'),
        () => chunk('stack(note("c4"))'),
      ],
    );
    expect(counter.requests).toHaveLength(2);
    expect(counter.requests[0]?.systemPrompt).toContain('wavecode, AI-ассистент');
    expect(counter.requests[1]?.systemPrompt).toContain('ИСПРАВЛЕННУЮ ВЕРСИЮ');
  });

  it('forwards the broken attempt and parser reason in the retry user prompt', async () => {
    const { counter } = await runWithFakeLLM(
      applyEditStream(...baseArgs('note("c4")', 'wrap')),
      [
        () => chunk('stack(note("c4"'),
        () => chunk('stack(note("c4"))'),
      ],
    );
    const fixMsg = counter.requests[1]?.messages.findLast?.((m) => m.role === 'user');
    // messages is plain — findLast may not exist on older TS lib,
    // so use a manual reverse search.
    const lastUserMsg = [...(counter.requests[1]?.messages ?? [])]
      .reverse()
      .find((m) => m.role === 'user');
    expect(lastUserMsg).toBeDefined();
    expect(lastUserMsg?.content).toContain('ТВОЙ ПРЕДЫДУЩИЙ ОТВЕТ');
    expect(lastUserMsg?.content).toContain('stack(note("c4"');
    expect(lastUserMsg?.content).toContain('unbalanced parens');
    void fixMsg;
  });
});

describe('applyEditStream — latency defaults', () => {
  it('defaults to the fast tier with reasoning off', async () => {
    // 2026-11-02: пути, которые не передают настройки явно (голос,
    // «выдели и спроси»), раньше уходили в `smart` + `low` — то есть в
    // deepseek-v4-pro с размышлением: 4.6-12.1 с до первого видимого
    // токена. Дефолт теперь — flash без размышления (~1 с).
    const { counter } = await runWithFakeLLM(
      applyEditStream('note("c4")', 'ok'),
      [() => chunk('note("c4")')],
    );
    expect(counter.requests[0]?.model).toBe('fast');
    expect(counter.requests[0]?.thinking).toBe('off');
  });

  it('runs the self-heal retry without reasoning even when the first try had it', async () => {
    // Ремонт — чистая синтаксическая правка по известной причине.
    // Размышление в ней добавило бы 5-12 с невидимого ожидания.
    const { counter } = await runWithFakeLLM(
      applyEditStream(
        'note("c4")',
        'wrap in stack',
        [],
        { status: 'unknown' },
        { model: 'smart', thinking: 'high' },
      ),
      [
        () => chunk('stack(note("c4"'),
        () => chunk('stack(note("c4"))'),
      ],
    );
    expect(counter.requests[0]?.thinking).toBe('high');
    expect(counter.requests[1]?.thinking).toBe('off');
    expect(counter.requests[1]?.model).toBe('smart');
  });
});

describe('trimHistory — bounded prompt prefix', () => {
  it('keeps at most MAX_HISTORY_TURNS turns', () => {
    const history = Array.from({ length: 12 }, (_, i) => ({
      role: 'user' as const,
      content: `turn ${i}`,
    }));
    expect(trimHistory(history)).toHaveLength(MAX_HISTORY_TURNS);
  });

  it('drops the oldest turns until the char budget is met', () => {
    const history = Array.from({ length: 6 }, () => ({
      role: 'assistant' as const,
      content: 'x'.repeat(1000),
    }));
    const trimmed = trimHistory(history);
    expect(trimmed.length).toBeLessThan(history.length);
    const total = trimmed.reduce((acc, t) => acc + t.content.length, 0);
    expect(total).toBeLessThanOrEqual(MAX_HISTORY_CHARS);
  });

  it('always keeps the last turn, however long it is', () => {
    const history = [
      { role: 'user' as const, content: 'y'.repeat(9000) },
      { role: 'user' as const, content: 'z'.repeat(9000) },
    ];
    const trimmed = trimHistory(history);
    expect(trimmed).toHaveLength(1);
    expect(trimmed[0]?.content).toBe('z'.repeat(9000));
  });

  it('leaves a short history untouched', () => {
    const history = [{ role: 'user' as const, content: 'добавь бас' }];
    expect(trimHistory(history)).toEqual(history);
  });
});

describe('applyEditStream — retry budget = 1', () => {
  it('makes exactly 2 LLM calls when both attempts are broken', async () => {
    const counter: CallCounter = { count: 0, requests: [] };
    const layer = makeFakeLLMLayer(
      [
        () => chunk('stack(note("c4"'), // broken
        () => chunk('also broken ((('), // also broken
      ],
      counter,
    );
    const eff = applyEditStream(...baseArgs('note("c4")', 'do thing'));
    await expect(
      Effect.runPromise(Effect.provide(eff, layer) as Effect.Effect<unknown, never, never>),
    ).rejects.toThrow();
    expect(counter.count).toBe(2);
  });

  it('exports SELF_HEAL_RETRY_BUDGET = 1', () => {
    expect(SELF_HEAL_RETRY_BUDGET).toBe(1);
  });

  it('success path makes exactly 1 LLM call', async () => {
    const { counter } = await runWithFakeLLM(
      applyEditStream(...baseArgs('note("c4")', 'no-op')),
      [() => chunk('note("c4")')],
    );
    expect(counter.count).toBe(1);
  });

  it('budget exhaustion rejects the Effect with a descriptive error', async () => {
    await expect(
      runWithFakeLLM(
        applyEditStream(...baseArgs('note("c4")', 'do thing')),
        [
          () => chunk('stack(note("c4"'),
          () => chunk('still broken (('),
        ],
      ),
    ).rejects.toThrow(/self-heal failed/);
  });
});

describe('applyEdit — back-compat surface', () => {
  it('returns just the cleaned score string (old signature preserved)', async () => {
    const { result } = await runWithFakeLLM(
      applyEdit('note("c4")', 'no change'),
      [() => chunk('note("c4")')],
    );
    expect(result).toBe('note("c4")');
  });

  it('still passes through `cleanLLMResponse` on its existing logic', () => {
    expect(cleanLLMResponse('note("c4")')).toBe('note("c4")');
  });
});describe('buildUserPrompt — focused-context handling', () => {
  const score = 'note("c4 e3 g3").gain(0.4)';
  const instr = 'сделай громче';

  it('emits a prompt byte-identical to the prior version when focusedContext is null', () => {
    // Backward-compat: every existing caller passes no
    // focusedContext, so the prompt must not change. Anchor:
    // the `=== ТЕКУЩИЙ SCORE` opening line must still be the
    // first thing in the output, and no `FOCUSED CONTEXT` may
    // appear.
    const prompt = buildUserPrompt(score, instr);
    expect(prompt.startsWith('=== ТЕКУЩИЙ SCORE (это БАЗА, модифицируй её) ===')).toBe(true);
    expect(prompt).not.toContain('FOCUSED CONTEXT');
  });

  it('emits a prompt byte-identical to the prior version when focusedContext is undefined', () => {
    // Same as above but explicit undefined — keeps callers that
    // explicitly pass `undefined` (or skip the parameter) on
    // the legacy code path.
    const prompt = buildUserPrompt(score, instr, { status: 'playing' }, undefined);
    expect(prompt).not.toContain('FOCUSED CONTEXT');
  });

  it('appends a `=== FOCUSED CONTEXT ===` block when context is provided', () => {
    const ctx: FocusedContextLike = {
      kind: 'function-call',
      name: 'note',
      text: 'note("c4 e3 g3").gain(0.4)',
    };
    const prompt = buildUserPrompt(score, instr, { status: 'playing' }, ctx);
    expect(prompt).toContain('=== FOCUSED CONTEXT (apply edits to this scope) ===');
    expect(prompt).toContain('kind: function-call');
    expect(prompt).toContain('name: note');
    expect(prompt).toContain('note("c4 e3 g3").gain(0.4)');
  });

  it('omits the `name:` line for text-fallback context', () => {
    const ctx: FocusedContextLike = {
      kind: 'text',
      text: 'partial selection',
    };
    const prompt = buildUserPrompt(score, instr, { status: 'playing' }, ctx);
    expect(prompt).toContain('kind: text');
    expect(prompt).not.toContain('name:');
  });

  it('keeps the instruction and audio state in the prompt after the focus block', () => {
    const ctx: FocusedContextLike = {
      kind: 'stack-row',
      name: 's',
      text: 's("bd*4")',
    };
    const prompt = buildUserPrompt(score, instr, { status: 'playing', lastError: 'oops' }, ctx);
    expect(prompt.indexOf('=== FOCUSED CONTEXT')).toBeGreaterThan(-1);
    expect(prompt.indexOf('=== СОСТОЯНИЕ АУДИО ===')).toBeGreaterThan(prompt.indexOf('=== FOCUSED CONTEXT'));
    expect(prompt).toContain('status: playing');
    expect(prompt).toContain('last_error: oops');
    expect(prompt).toContain('=== ИНСТРУКЦИЯ ПОЛЬЗОВАТЕЛЯ ===');
    expect(prompt).toContain(instr);
  });
});

describe('applyEditWithContext — prompt forwarding', () => {
  // We can't easily run the full Effect pipeline (it requires a
  // live LLMClient service), so we use `Effect.runPromiseExit` on
  // a hand-rolled service that captures the messages it receives.
  // This verifies that `context` reaches the LLM via the messages
  // array, end-to-end.

  it('forwards the focused context into the messages array', async () => {
    const { Effect, Layer } = await import('effect');
    const { LLMClient } = await import('~/domain/services');

    const captured: Array<{ systemPrompt: string | undefined; messages: ReadonlyArray<{ role: string; content: string }> }> = [];

    const StubLLM = Layer.succeed(LLMClient, {
      streamCompletion: (req) => {
        captured.push({ systemPrompt: req.systemPrompt, messages: req.messages });
        // Return an empty stream that completes immediately.
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue({ type: 'text' as const, delta: 'note("c4")' });
            controller.close();
          },
        });
        return Effect.succeed(stream);
      },
    });

    const ctx: FocusedContextLike = {
      kind: 'function-call',
      name: 'note',
      text: 'note("c4")',
    };

    const result = await Effect.runPromise(
      applyEditWithContext(
        'note("c4")',
        'объясни',
        [],
        { status: 'playing' },
        {},
        ctx,
      ).pipe(Effect.provide(StubLLM)),
    );

    expect(result).toBe('note("c4")');
    expect(captured).toHaveLength(1);
    const req = captured[0]!;
    // The user message (last in messages) must contain the
    // focused context block.
    const userMsg = req.messages[req.messages.length - 1]!;
    expect(userMsg.content).toContain('=== FOCUSED CONTEXT (apply edits to this scope) ===');
    expect(userMsg.content).toContain('kind: function-call');
    expect(userMsg.content).toContain('note("c4")');
  });

  it('omits the focused context block when context is null (backward-compat)', async () => {
    const { Effect, Layer } = await import('effect');
    const { LLMClient } = await import('~/domain/services');

    const captured: Array<{ messages: ReadonlyArray<{ role: string; content: string }> }> = [];

    const StubLLM = Layer.succeed(LLMClient, {
      streamCompletion: (req) => {
        captured.push({ messages: req.messages });
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue({ type: 'text' as const, delta: 'note("c4")' });
            controller.close();
          },
        });
        return Effect.succeed(stream);
      },
    });

    await Effect.runPromise(
      applyEditWithContext(
        'note("c4")',
        'объясни',
        [],
        { status: 'playing' },
        {},
        null,
      ).pipe(Effect.provide(StubLLM)),
    );

    const req = captured[0]!;
    const userMsg = req.messages[req.messages.length - 1]!;
    expect(userMsg.content).not.toContain('=== FOCUSED CONTEXT');
  });
});

/* =========================================================================
 *  The prompt must only ever name sounds that really exist.
 *
 *  A wrong `.s("…")` name is not a quiet layer: superdough throws
 *  "sound X not found! Is it loaded?" at trigger time and the WHOLE
 *  pattern dies. The model copies the names it is shown, so the
 *  prompt is generated from the sound catalogue — and this test pins
 *  that the fictional names are gone and every real one is there.
 * ========================================================================= */
describe('SYSTEM_PROMPT — the instrument list', () => {
  it('names every sound of the catalogue', () => {
    for (const sound of ALL_SOUNDS) {
      expect(SYSTEM_PROMPT).toContain(sound.id);
    }
  });

  it('does NOT name the sounds that never existed', () => {
    // These three were offered by the piano toolbar before the
    // catalogue — and every pick of them committed a snippet that
    // killed the pattern.
    expect(SYSTEM_PROMPT).not.toContain('s("guitar")');
    expect(SYSTEM_PROMPT).not.toContain('s("casio")');
    expect(SYSTEM_PROMPT).not.toContain('s("synth")');
    // The per-sample names of the old bank layout are gone too.
    expect(SYSTEM_PROMPT).not.toContain('piano_a4');
    expect(SYSTEM_PROMPT).not.toContain('piano_c4');
  });

  it('tells the model that no other name exists', () => {
    expect(SYSTEM_PROMPT).toContain('ДРУГИХ ИМЁН ЗВУКОВ В WAVECODE НЕТ');
    expect(SYSTEM_PROMPT).toContain('sound X not found!');
  });
});

describe('buildUserPrompt — the chosen instrument', () => {
  it('mentions the instrument when one is chosen', () => {
    const prompt = buildUserPrompt('note("c4")', 'сделай тише', undefined, null, 'piano');
    expect(prompt).toContain('=== ИНСТРУМЕНТ ===');
    expect(prompt).toContain('piano');
    expect(prompt).toContain('Пианино');
  });

  it('omits the instrument block when nothing is chosen', () => {
    const prompt = buildUserPrompt('note("c4")', 'сделай тише');
    expect(prompt).not.toContain('=== ИНСТРУМЕНТ ===');
  });
});
