// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { describe, it, expect } from 'vitest';
import { reduceAppEvent, type AppEvent } from './reducer';
import { initialAppState, makeLayerMix, type AppState, HISTORY_LIMIT, type LayerMix } from '~/domain/types';

const baseState = (): AppState => ({ ...initialAppState });

const withLayerMix = (mix: ReadonlyArray<LayerMix>): AppState => ({
  ...baseState(),
  layerMix: mix,
});

describe('reduceAppEvent', () => {
  it('userMessage appends a user message', () => {
    const event: AppEvent = { type: 'userMessage', text: 'make it faster' };
    const next = reduceAppEvent(baseState(), event);
    expect(next.dialogs['creep']).toHaveLength(1);
    expect(next.dialogs['creep']![0]).toMatchObject({ role: 'user', content: 'make it faster' });
  });

  it('assistantMessage appends an assistant message', () => {
    const event: AppEvent = { type: 'assistantMessage', text: 'stack(s("bd*4"))' };
    const next = reduceAppEvent(baseState(), event);
    expect(next.dialogs['creep']![0]).toMatchObject({ role: 'assistant' });
  });

  it('editScore applies the edit atomically', () => {
    const start: AppState = { ...baseState(), score: 'note("c4").s("sine")' };
    const next = reduceAppEvent(start, {
      type: 'editScore',
      oldText: 'c4',
      newText: 'e4',
    });
    expect(next.score).toBe('note("e4").s("sine")');
  });

  it('replaceScore replaces the entire score', () => {
    const next = reduceAppEvent(baseState(), { type: 'replaceScore', text: 'new score' });
    expect(next.score).toBe('new score');
  });

  it('replaceScore snapshots previous score into history and clears future', () => {
    const start: AppState = {
      ...baseState(),
      score: 'note("c4")',
      history: ['prev-a'],
      future: ['pending-redo'],
    };
    const next = reduceAppEvent(start, { type: 'replaceScore', text: 'note("e4")' });
    expect(next.score).toBe('note("e4")');
    expect(next.history).toEqual(['prev-a', 'note("c4")']);
    expect(next.future).toEqual([]);
  });

  it('replaceScore with identical text is a no-op', () => {
    const start: AppState = {
      ...baseState(),
      score: 'note("c4")',
      history: ['prev-a'],
    };
    const next = reduceAppEvent(start, { type: 'replaceScore', text: 'note("c4")' });
    expect(next).toBe(start);
  });

  it('history cap drops oldest entry when limit exceeded', () => {
    let state: AppState = baseState();
    const overflow = HISTORY_LIMIT + 5;
    for (let i = 0; i < overflow; i++) {
      state = reduceAppEvent(state, { type: 'replaceScore', text: `v${i}` });
    }
    expect(state.history.length).toBe(HISTORY_LIMIT);
    expect(state.history[0]).toBe(`v${overflow - HISTORY_LIMIT - 1}`);
    expect(state.score).toBe(`v${overflow - 1}`);
  });

  it('undoScore pops history and pushes current score into future', () => {
    const start: AppState = {
      ...baseState(),
      score: 'note("e4")',
      history: ['note("c4")'],
    };
    const next = reduceAppEvent(start, { type: 'undoScore' });
    expect(next.score).toBe('note("c4")');
    expect(next.history).toEqual([]);
    expect(next.future).toEqual(['note("e4")']);
  });

  it('undoScore is a no-op when history is empty', () => {
    const start: AppState = { ...baseState(), score: 'note("c4")' };
    const next = reduceAppEvent(start, { type: 'undoScore' });
    expect(next).toBe(start);
  });

  it('redoScore pops future and pushes current score into history', () => {
    const start: AppState = {
      ...baseState(),
      score: 'note("c4")',
      future: ['note("e4")'],
    };
    const next = reduceAppEvent(start, { type: 'redoScore' });
    expect(next.score).toBe('note("e4")');
    expect(next.future).toEqual([]);
    expect(next.history).toEqual(['note("c4")']);
  });

  it('redoScore is a no-op when future is empty', () => {
    const start: AppState = { ...baseState(), score: 'note("c4")' };
    const next = reduceAppEvent(start, { type: 'redoScore' });
    expect(next).toBe(start);
  });

  it('undo/redo round-trip restores the original score', () => {
    let state: AppState = { ...baseState(), score: 'note("c4")' };
    state = reduceAppEvent(state, { type: 'replaceScore', text: 'note("e4")' });
    state = reduceAppEvent(state, { type: 'undoScore' });
    expect(state.score).toBe('note("c4")');
    state = reduceAppEvent(state, { type: 'redoScore' });
    expect(state.score).toBe('note("e4")');
  });

  it('a new replaceScore after undo clears the future', () => {
    let state: AppState = { ...baseState(), score: 'a' };
    state = reduceAppEvent(state, { type: 'replaceScore', text: 'b' });
    state = reduceAppEvent(state, { type: 'undoScore' });
    expect(state.future).toEqual(['b']);
    state = reduceAppEvent(state, { type: 'replaceScore', text: 'c' });
    expect(state.future).toEqual([]);
    expect(state.score).toBe('c');
    expect(state.history).toEqual(['a']);
  });

  it('coalesceLatestHistoryEntry merges with top by dropping the top entry', () => {
    const start: AppState = {
      ...baseState(),
      score: 'd',
      history: ['a', 'b', 'c'],
    };
    const next = reduceAppEvent(start, { type: 'coalesceLatestHistoryEntry' });
    expect(next.history).toEqual(['a', 'b']);
    expect(next.score).toBe('d');
  });

  it('coalesceLatestHistoryEntry is a no-op when history has fewer than two entries', () => {
    const start: AppState = { ...baseState(), score: 'b', history: ['a'] };
    const next = reduceAppEvent(start, { type: 'coalesceLatestHistoryEntry' });
    expect(next).toBe(start);
  });

  it('coalesceLatestHistoryEntry is a no-op when history is empty', () => {
    const start: AppState = { ...baseState(), score: 'a' };
    const next = reduceAppEvent(start, { type: 'coalesceLatestHistoryEntry' });
    expect(next).toBe(start);
  });

  it('clearMessages empties the active preset dialog but keeps the score', () => {
    const withMessages: AppState = {
      ...baseState(),
      score: 'note("c4")',
      dialogs: {
        creep: [
          { id: '1', role: 'user', content: 'a', ts: 1 },
          { id: '2', role: 'assistant', content: 'b', ts: 2 },
        ],
        techno: [
          { id: '3', role: 'user', content: 'other', ts: 3 },
        ],
      },
    };
    const next = reduceAppEvent(withMessages, { type: 'clearMessages' });
    expect(next.dialogs['creep']).toEqual([]);
    expect(next.dialogs['techno']).toHaveLength(1);
    expect(next.score).toBe('note("c4")');
  });

  it('switchPreset updates activePresetId and creates an empty thread if missing', () => {
    const start = baseState();
    const next = reduceAppEvent(start, { type: 'switchPreset', id: 'techno' });
    expect(next.activePresetId).toBe('techno');
    expect(next.dialogs['techno']).toEqual([]);
  });

  it('switchPreset preserves existing thread content for the new preset', () => {
    const start: AppState = {
      ...baseState(),
      dialogs: {
        creep: [],
        techno: [
          { id: '1', role: 'user', content: 'kick', ts: 1 },
        ],
      },
    };
    const next = reduceAppEvent(start, { type: 'switchPreset', id: 'techno' });
    expect(next.activePresetId).toBe('techno');
    expect(next.dialogs['techno']).toHaveLength(1);
  });

  it('switchPreset to the same id is a no-op', () => {
    const start = baseState();
    const next = reduceAppEvent(start, { type: 'switchPreset', id: start.activePresetId });
    expect(next).toBe(start);
  });

  it('userMessage appends to the active preset dialog, not other presets', () => {
    const start: AppState = {
      ...baseState(),
      dialogs: { creep: [], techno: [] },
      activePresetId: 'techno',
    };
    const next = reduceAppEvent(start, { type: 'userMessage', text: 'hello' });
    expect(next.dialogs['techno']).toHaveLength(1);
    expect(next.dialogs['creep']).toHaveLength(0);
  });

  it('agentStatusChange updates agent.status', () => {
    const next = reduceAppEvent(baseState(), { type: 'agentStatusChange', status: 'streaming' });
    expect(next.agent.status).toBe('streaming');
  });

  it('audioStatusChange preserves lastError only when provided', () => {
    const a = reduceAppEvent(baseState(), { type: 'audioStatusChange', status: 'error', error: 'boom' });
    expect(a.audio.lastError).toBe('boom');
    const b = reduceAppEvent(a, { type: 'audioStatusChange', status: 'playing' });
    expect(b.audio.lastError).toBeUndefined();
  });

  it('setLayerGain updates gain for the targeted layer only', () => {
    const start = withLayerMix([makeLayerMix(0), makeLayerMix(1), makeLayerMix(2)]);
    const next = reduceAppEvent(start, { type: 'setLayerGain', index: 1, gain: 0.3 });
    expect(next.layerMix[0]?.gain).toBe(1);
    expect(next.layerMix[1]?.gain).toBe(0.3);
    expect(next.layerMix[2]?.gain).toBe(1);
  });

  it('setLayerGain clamps into 0..1.5', () => {
    const start = withLayerMix([makeLayerMix(0)]);
    const over = reduceAppEvent(start, { type: 'setLayerGain', index: 0, gain: 99 });
    expect(over.layerMix[0]?.gain).toBe(1.5);
    const under = reduceAppEvent(over, { type: 'setLayerGain', index: 0, gain: -1 });
    expect(under.layerMix[0]?.gain).toBe(0);
    const nan = reduceAppEvent(under, { type: 'setLayerGain', index: 0, gain: Number.NaN });
    expect(nan.layerMix[0]?.gain).toBe(1);
  });

  it('setLayerGain is a no-op for out-of-range index', () => {
    const start = withLayerMix([makeLayerMix(0)]);
    const next = reduceAppEvent(start, { type: 'setLayerGain', index: 5, gain: 0.2 });
    expect(next).toEqual(start);
  });

  it('toggleLayerMute flips the muted flag on the targeted layer only', () => {
    const start = withLayerMix([makeLayerMix(0), makeLayerMix(1)]);
    const next = reduceAppEvent(start, { type: 'toggleLayerMute', index: 1 });
    expect(next.layerMix[0]?.muted).toBe(false);
    expect(next.layerMix[1]?.muted).toBe(true);
  });

  it('toggleLayerSolo flips the soloed flag on the targeted layer only', () => {
    const start = withLayerMix([makeLayerMix(0), makeLayerMix(1)]);
    const next = reduceAppEvent(start, { type: 'toggleLayerSolo', index: 0 });
    expect(next.layerMix[0]?.soloed).toBe(true);
    expect(next.layerMix[1]?.soloed).toBe(false);
  });

  it('setLayerCount grows the layerMix array with default entries', () => {
    const start = withLayerMix([makeLayerMix(0)]);
    const next = reduceAppEvent(start, { type: 'setLayerCount', count: 3 });
    expect(next.layerMix).toHaveLength(3);
    expect(next.layerMix[0]).toEqual(makeLayerMix(0));
    expect(next.layerMix[1]).toEqual(makeLayerMix(1));
    expect(next.layerMix[2]).toEqual(makeLayerMix(2));
  });

  it('setLayerCount preserves existing entries when shrinking', () => {
    const start = withLayerMix([
      { layerIndex: 0, gain: 0.4, muted: true, soloed: false },
      { layerIndex: 1, gain: 0.7, muted: false, soloed: true },
    ]);
    const next = reduceAppEvent(start, { type: 'setLayerCount', count: 1 });
    expect(next.layerMix).toHaveLength(1);
    expect(next.layerMix[0]?.gain).toBe(0.4);
    expect(next.layerMix[0]?.muted).toBe(true);
  });

  it('setLayerCount is a no-op when count equals current length', () => {
    const start = withLayerMix([makeLayerMix(0), makeLayerMix(1)]);
    const next = reduceAppEvent(start, { type: 'setLayerCount', count: 2 });
    expect(next.layerMix).toBe(start.layerMix);
  });

  it('setCps updates transportState.cps but keeps swing and other fields', () => {
    const start: AppState = {
      ...baseState(),
      transportState: { cps: 0.5, swingAmount: 0.3, swingDivisor: '1/8' },
    };
    const next = reduceAppEvent(start, { type: 'setCps', cps: 1.25 });
    expect(next.transportState.cps).toBe(1.25);
    expect(next.transportState.swingAmount).toBe(0.3);
    expect(next.transportState.swingDivisor).toBe('1/8');
  });

  it('setSwingAmount updates swingAmount but keeps cps and divisor', () => {
    const start: AppState = {
      ...baseState(),
      transportState: { cps: 0.7, swingAmount: 0, swingDivisor: '1/16' },
    };
    const next = reduceAppEvent(start, { type: 'setSwingAmount', amount: 0.7 });
    expect(next.transportState.swingAmount).toBe(0.7);
    expect(next.transportState.cps).toBe(0.7);
    expect(next.transportState.swingDivisor).toBe('1/16');
  });

  it('setSwingAmount clamps to [0, 1]', () => {
    const start: AppState = baseState();
    const over = reduceAppEvent(start, { type: 'setSwingAmount', amount: 1.5 });
    expect(over.transportState.swingAmount).toBe(1);
    const under = reduceAppEvent(over, { type: 'setSwingAmount', amount: -0.3 });
    expect(under.transportState.swingAmount).toBe(0);
  });

  it('setSwingDivisor updates divisor but keeps swingAmount', () => {
    const start: AppState = {
      ...baseState(),
      transportState: { cps: 0.7, swingAmount: 0.5, swingDivisor: '1/4' },
    };
    const next = reduceAppEvent(start, { type: 'setSwingDivisor', divisor: '1/3' });
    expect(next.transportState.swingDivisor).toBe('1/3');
    expect(next.transportState.swingAmount).toBe(0.5);
  });

  it('setCps with the same value still produces a new state object (immutable)', () => {
    const start: AppState = {
      ...baseState(),
      transportState: { cps: 0.5, swingAmount: 0, swingDivisor: '1/8' },
    };
    const next = reduceAppEvent(start, { type: 'setCps', cps: 0.5 });
    expect(next).not.toBe(start);
    expect(next.transportState).not.toBe(start.transportState);
    expect(next.transportState.cps).toBe(0.5);
  });
});

