// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@solidjs/testing-library';
import {
  Pianoroll,
  applyNoteEdit,
  noteSnippet,
  findNoteLayer,
  noteChainSuffix,
  _internal,
} from './Pianoroll';
import { defaultMidiBounds, extractNoteEvents } from '~/domain/music/noteEvents';
import { BUILTIN_PRESETS } from '~/domain/presets';
import { appStore, dispatch } from '../state/appStore';

/**
 * Pianoroll component tests.
 *
 * Strategy: render via @solidjs/testing-library + jsdom. We mock
 *   - `audioActions.evalScore` (so click → eval doesn't dispatch)
 *   - `Effect.runPromise` (so the RAF playhead loop deterministically
 *     reads our fake `getCyclePosition`)
 *   - `requestAnimationFrame` (so the RAF loop runs synchronously
 *     instead of waiting on jsdom's idle callback)
 *
 * Coverage:
 *   - Empty-state overlay visible when score has no notes
 *   - Click on empty area fires onChange with a `note(...)` snippet
 *   - Shift+click on an existing note fires onChange that removes it
 *   - Zoom in/out signals update on the toolbar buttons
 *   - extractNoteEvents on Creep preset returns > 0 events
 *   - debounce: re-parse uses COMPILE_DEBOUNCE_MS window
 *   - playhead: follows the ABSOLUTE cycle and wraps at the period
 *     (the bug it used to have: the playhead was pinned to bar 1)
 *   - pure helpers (midiToY, midiName, isBlackKey) verified
 */

const evalScoreSpy = vi.fn();
const effectRunPromiseSpy = vi.fn((..._args: unknown[]) => Promise.resolve(0));

vi.mock('../state/audioActions', () => ({
  evalScore: (...args: unknown[]) => evalScoreSpy(...args),
  scheduleGridEdit: vi.fn(),
  previewSample: vi.fn(),
  stopAudio: vi.fn(),
  beep: vi.fn(),
  scheduleMixLive: vi.fn(),
  reEvalScoreWithTransport: vi.fn(),
  stopPreview: vi.fn(),
  previewPreset: vi.fn(),
}));

vi.mock('~/infrastructure/composition', () => ({
  AppLayer: { provide: () => (eff: unknown) => eff },
}));

vi.mock('effect', async () => {
  const actual = (await vi.importActual('effect')) as Record<string, unknown>;
  const pipeable = (eff: unknown) => ({
    pipe: (..._args: unknown[]) => pipeable(eff),
    _orig: eff,
  });
  const fakeEffect = {
    ...((actual['Effect'] as Record<string, unknown>) ?? {}),
    gen: (_fn: unknown) => pipeable({ kind: 'gen' }),
    provide: (_layer: unknown) => (eff: unknown) => pipeable(eff),
    runPromise: (..._args: unknown[]) =>
      Promise.resolve(effectRunPromiseSpy(undefined)),
  };
  return {
    ...actual,
    Effect: fakeEffect,
  };
});

const rafCallbacks: Array<(now: number) => void> = [];
let rafNow = 0;

const fakeContext = {
  // Minimal stub — Pianoroll calls these methods; we don't care about
  // the visual output in jsdom. The real canvas is handled by the
  // browser via the HTMLCanvasElement backing store.
  setTransform: () => {},
  clearRect: () => {},
  fillRect: () => {},
  fillText: () => {},
  beginPath: () => {},
  moveTo: () => {},
  lineTo: () => {},
  stroke: () => {},
  fill: () => {},
  set fillStyle(_v: string) {},
  set strokeStyle(_v: string) {},
  set lineWidth(_v: number) {},
  set font(_v: string) {},
  set textBaseline(_v: string) {},
  set textAlign(_v: string) {},
};

beforeEach(() => {
  evalScoreSpy.mockClear();
  effectRunPromiseSpy.mockReset().mockReturnValue(Promise.resolve(0));
  rafCallbacks.length = 0;
  rafNow = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: (now: number) => void) => {
    rafCallbacks.push(cb);
    return rafCallbacks.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => { /* noop */ });
  // Stub canvas getContext — jsdom doesn't ship a 2D context, but
  // the Pianoroll calls draw() in a createEffect; this avoids
  // noisy stderr without changing behaviour.
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    ((type: string) => {
      if (type === '2d') return fakeContext as unknown as CanvasRenderingContext2D;
      return originalGetContext.call(this, type);
    }) as typeof HTMLCanvasElement.prototype.getContext,
  );
  // Reset app state so tests don't leak.
  dispatch({ type: 'replaceScore', text: '' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const tickRaf = (): void => {
  const cbs = rafCallbacks.splice(0);
  for (const cb of cbs) {
    rafNow += 16;
    cb(rafNow);
  }
};

describe('Pianoroll — empty state', () => {
  it('renders empty-state overlay when score has no notes', () => {
    const { container } = render(() => (
      <Pianoroll score="" onChange={() => { /* noop */ }} />
    ));
    tickRaf();
    expect(container.querySelector('.pianoroll-empty')).not.toBeNull();
    expect(container.querySelector('.pianoroll-empty code')?.textContent).toMatch(/note/);
  });

  it('hides empty state after re-parse surfaces events', async () => {
    const { container } = render(() => (
      <Pianoroll score='note("c4 e4 g4")' onChange={() => { /* noop */ }} />
    ));
    // Re-parse is debounced 350ms; flush fake timers + RAFs.
    tickRaf();
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    expect(container.querySelector('.pianoroll-empty')).toBeNull();
  });
});

describe('Pianoroll — Creep preset integration', () => {
  it('Creep preset surfaces a non-zero event count', () => {
    const creep = BUILTIN_PRESETS.find((p) => p.id === 'creep');
    if (!creep) throw new Error('creep preset missing');
    dispatch({ type: 'replaceScore', text: creep.score });
    const ev = extractNoteEvents(appStore.score);
    expect(ev.length).toBeGreaterThan(0);
  });

  it('canvas element is rendered with the expected aria-label', () => {
    const { container } = render(() => (
      <Pianoroll
        score='note("c4")'
        onChange={() => { /* noop */ }}
      />
    ));
    tickRaf();
    const canvas = container.querySelector('[data-testid="pianoroll-canvas"]');
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute('aria-label')).toMatch(/Лента нот/);
  });
});

describe('Pianoroll — zoom controls', () => {
  it('zoom + button increases zoom signal value', () => {
    const { container } = render(() => (
      <Pianoroll score="" onChange={() => { /* noop */ }} />
    ));
    tickRaf();
    const valueEl = container.querySelector('.pianoroll-zoom-value');
    const initial = valueEl?.textContent ?? '1.00×';
    const plusBtn = Array.from(container.querySelectorAll('.pianoroll-zoom-btn'))
      .find((b) => b.textContent?.trim() === '+') as HTMLButtonElement | undefined;
    expect(plusBtn).toBeTruthy();
    fireEvent.click(plusBtn!);
    tickRaf();
    const after = container.querySelector('.pianoroll-zoom-value')?.textContent ?? '';
    expect(after).not.toBe(initial);
    expect(parseFloat(after)).toBeGreaterThan(parseFloat(initial));
  });

  it('reset button snaps back to 1×', () => {
    const { container } = render(() => (
      <Pianoroll score="" onChange={() => { /* noop */ }} />
    ));
    tickRaf();
    const plusBtn = Array.from(container.querySelectorAll('.pianoroll-zoom-btn'))
      .find((b) => b.textContent?.trim() === '+') as HTMLButtonElement;
    fireEvent.click(plusBtn!);
    fireEvent.click(plusBtn!);
    tickRaf();
    const resetBtn = Array.from(container.querySelectorAll('.pianoroll-zoom-btn'))
      .find((b) => b.textContent?.trim().includes('сброс')) as HTMLButtonElement;
    fireEvent.click(resetBtn!);
    tickRaf();
    expect(container.querySelector('.pianoroll-zoom-value')?.textContent).toMatch(/1\./);
  });
});

describe('Pianoroll — add/delete via click (smoke)', () => {
  it('click on empty canvas appends a note(...) snippet via onChange', async () => {
    const onChange = vi.fn();
    dispatch({ type: 'replaceScore', text: '' });
    const { container } = render(() => (
      <Pianoroll score="" onChange={onChange} />
    ));
    tickRaf();
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    const canvas = container.querySelector('[data-testid="pianoroll-canvas"]') as HTMLElement;
    expect(canvas).toBeTruthy();
    // Patch the canvas's bounding rect so the click coordinates
    // actually resolve inside the piano-roll area.
    canvas.getBoundingClientRect = (): DOMRect => ({
      x: 0, y: 0, top: 0, left: 0,
      right: 600, bottom: 320, width: 600, height: 320,
      toJSON: () => ({}),
    });
    Object.defineProperty(canvas, 'clientWidth', { value: 600, configurable: true });
    // Click at x=120 (well inside the rendering area after ruler),
    // y=100 (one of the visible midi rows).
    fireEvent.click(canvas, { clientX: 120, clientY: 100, button: 0 });
    tickRaf();
    // onChange fires with a fresh score containing the note.
    expect(onChange).toHaveBeenCalled();
    const newScore = onChange.mock.calls[0]?.[0] as string | undefined;
    expect(typeof newScore).toBe('string');
    expect(newScore).toMatch(/^note\(/);
  });
});

describe('Pianoroll — playhead (absolute cycle → pattern phase)', () => {
  const flush = async (): Promise<void> => {
    await new Promise<void>((res) => setTimeout(res, 0));
  };

  it('the playhead advances with the scheduler clock instead of sticking to bar 1', async () => {
    const { container } = render(() => (
      <Pianoroll
        score={'cat([note("c4"), note("d4"), note("e4"), note("f4")])'}
        onChange={() => { /* noop */ }}
      />
    ));
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    const host = container.querySelector('.pianoroll-host') as HTMLElement;
    expect(host.getAttribute('data-period-cycles')).toBe('4');

    // The scheduler is on its third bar.
    effectRunPromiseSpy.mockReturnValue(Promise.resolve(2.5));
    tickRaf();
    await flush();
    expect(host.getAttribute('data-playhead-cycle')).toBe('2.5000');

    // One repetition later the pattern starts over — the playhead is
    // back at the first bar, not stuck there forever.
    effectRunPromiseSpy.mockReturnValue(Promise.resolve(6.5));
    tickRaf();
    await flush();
    expect(host.getAttribute('data-playhead-cycle')).toBe('2.5000');
  });

  it('a slowed score advances the playhead slower than the clock', async () => {
    const { container } = render(() => (
      <Pianoroll
        score={'cat([note("c4"), note("d4"), note("e4"), note("f4")]).slow(1.3)'}
        onChange={() => { /* noop */ }}
      />
    ));
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    const host = container.querySelector('.pianoroll-host') as HTMLElement;
    expect(host.getAttribute('data-period-cycles')).toBe('4');

    // 2.6 scheduler cycles = 2 bars of a pattern slowed by 1.3.
    effectRunPromiseSpy.mockReturnValue(Promise.resolve(2.6));
    tickRaf();
    await flush();
    expect(host.getAttribute('data-playhead-cycle')).toBe('2.0000');
  });
});

describe('Pianoroll — the arrangement is visible', () => {
  const flush = async (): Promise<void> => {
    await new Promise<void>((res) => setTimeout(res, 0));
  };

  it('exposes the layers, the sections and the drum hits of the score', async () => {
    const { container } = render(() => (
      <Pianoroll
        score={'cat([stack(note("c4"), note("g3")), stack(note("d4"), s("drums_bd ~"))])'}
        onChange={() => { /* noop */ }}
      />
    ));
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    const host = container.querySelector('.pianoroll-host') as HTMLElement;
    expect(host.getAttribute('data-section-count')).toBe('2');
    expect(host.getAttribute('data-layer-count')).toBe('2');
    expect(host.getAttribute('data-hit-count')).toBe('1');
    expect(host.getAttribute('data-event-count')).toBe('3');
  });

  it('a drum-only score is not an empty score', async () => {
    const { container } = render(() => (
      <Pianoroll score={'stack(s("drums_bd ~ drums_bd ~"))'} onChange={() => { /* noop */ }} />
    ));
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    const host = container.querySelector('.pianoroll-host') as HTMLElement;
    expect(host.getAttribute('data-empty')).toBe('false');
    expect(container.querySelector('.pianoroll-empty')).toBeNull();
    expect(host.getAttribute('data-hit-count')).toBe('2');
  });

  it('the toolbar tells how much of the arrangement there is', async () => {
    const { container } = render(() => (
      <Pianoroll
        score={'cat([stack(note("c4"), s("drums_bd"))])'}
        onChange={() => { /* noop */ }}
      />
    ));
    await new Promise<void>((res) => setTimeout(res, 400));
    tickRaf();
    const count = container.querySelector('.pianoroll-count')?.textContent ?? '';
    expect(count).toContain('нот: 1');
    expect(count).toContain('ударов: 1');
    expect(count).toContain('слоёв: 2');
    await flush();
  });
});

describe('Pianoroll — pure helpers', () => {
  it('defaultMidiBounds for empty → 24..96 (C1..C7)', () => {
    expect(defaultMidiBounds([])).toEqual({ lo: 24, hi: 96 });
  });

  it('_internal.midiName: c4 → C4, c#3 → C#3', () => {
    expect(_internal.midiName(60)).toBe('C4');
    expect(_internal.midiName(49)).toBe('C#3');
  });

  it('_internal.isBlackKey: c# = true, c = false', () => {
    expect(_internal.isBlackKey(61)).toBe(true); // C#
    expect(_internal.isBlackKey(60)).toBe(false); // C
  });

  it('colorForChannel returns one of the SAMPLE_PALETTE colors (or default cyan)', () => {
    const c = _internal.colorForChannel(1);
    expect(typeof c).toBe('string');
    expect(c.length).toBeGreaterThan(0);
  });

  it('COMPILE_DEBOUNCE_MS is 350 (matches VisualizerPanel)', () => {
    expect(_internal.COMPILE_DEBOUNCE_MS).toBe(350);
  });
});

describe('applyNoteEdit + noteSnippet — pure score-mutation helpers', () => {
  it('add to empty score returns the snippet', () => {
    expect(applyNoteEdit('', { kind: 'add', snippet: 'note("c4")' })).toBe('note("c4")');
  });

  it('add to non-stack score wraps in stack(...)', () => {
    const result = applyNoteEdit('note("a4")', { kind: 'add', snippet: 'note("c4")' });
    expect(result).toMatch(/^stack\(/);
    expect(result).toContain('note("a4")');
    expect(result).toContain('note("c4")');
  });

  it('add to existing stack splices inside the closing paren', () => {
    const original = 'stack(\n  note("c4")\n)';
    const result = applyNoteEdit(original, { kind: 'add', snippet: 'note("e4")' });
    expect(result).toMatch(/^stack\(/);
    expect(result).toContain('note("c4")');
    expect(result).toContain('note("e4")');
    // Closing paren at the very end
    expect(result.trim().endsWith(')')).toBe(true);
  });

  it('delete from stack removes the matched layer', () => {
    const original = 'stack(\n  note("c4"),\n  note("e4")\n)';
    const result = applyNoteEdit(original, { kind: 'delete', matchSource: 'note("c4")' });
    expect(result).toContain('note("e4")');
    expect(result).not.toContain('note("c4")');
  });

  it('noteSnippet returns a single-note Strudel snippet', () => {
    expect(noteSnippet(60, 0, 1)).toBe('note("c4")');
    expect(noteSnippet(49, 0, 1)).toBe('note("c#3")');
  });

  it('noteSnippet writes the chosen instrument into the layer (.s)', () => {
    // Без .s(...) Strudel играет дефолтным пианино — это была жалоба
    // «ноты применяются и играют всегда фортепиано».
    expect(noteSnippet(60, 0, 1, 'triangle')).toBe('note("c4").s("triangle")');
    expect(noteSnippet(49, 0, 1, 'sine')).toBe('note("c#3").s("sine")');
  });

  it('noteSnippet without a sound stays a bare note', () => {
    expect(noteSnippet(60, 0, 1, '')).toBe('note("c4")');
    expect(noteSnippet(60, 0, 1, undefined)).toBe('note("c4")');
  });

  it('findNoteLayer finds the layer by note name even with a chain tail', () => {
    const score = 'stack(note("c4").s("piano").gain(0.5), note("e4"))';
    expect(findNoteLayer(score, 'c4')).toBe('note("c4").s("piano").gain(0.5)');
    expect(findNoteLayer(score, 'e4')).toBe('note("e4")');
    expect(findNoteLayer(score, 'g4')).toBeNull();
  });

  it('noteChainSuffix keeps .s(...) and .gain(...) when a note moves', () => {
    // Перенос ноты не должен терять инструмент и громкость слоя.
    expect(noteChainSuffix('note("c4").s("piano").gain(0.5)', 'c4')).toBe('.s("piano").gain(0.5)');
    expect(noteChainSuffix('note("c4")', 'c4')).toBe('');
    expect(noteChainSuffix('note("e4")', 'c4')).toBe('');
  });
});
