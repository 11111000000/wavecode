// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { describe, it, expect } from 'vitest';
import { hapsToSequence, type NoteEvent } from './encoder';
import { writeSmi, parseSmi } from './codec';
import { midiToScore } from './decoder';
import { gmDrumMap } from '~/application/midi/gmDrumMap';
import { cpsToBpm } from '~/domain/music/tempo';
import { parseScore } from '~/domain/strudel';

/**
 * Export → file → import: темп и позиции тактов должны сохраниться.
 * Это и есть «темп сохраняется при экспорте» — файл играет с той же
 * скоростью, что и score в wavecode, и читается обратно в те же такты.
 */
describe('midi roundtrip (export → file → import)', () => {
  it('keeps the tempo and the bar positions', () => {
    const cps = 0.5; // дефолт транспорта
    const bpm = cpsToBpm(cps); // 120
    const events: NoteEvent[] = [
      { midi: 60, startCycle: 0, endCycle: 0.25, velocity: 100, channel: 1 },
      { midi: 62, startCycle: 1, endCycle: 1.25, velocity: 100, channel: 1 },
      { midi: 64, startCycle: 2, endCycle: 2.25, velocity: 100, channel: 1 },
    ];

    const { seq } = hapsToSequence(events, { bpm, cycles: 4 });
    const bytes = writeSmi(seq);
    const parsed = parseSmi(bytes);

    expect(parsed.bpm).toBe(120);
    const notes = parsed.tracks[0]!.notes;
    expect(notes.length).toBe(3);
    // 1 cycle = 1 такт = 2 s при 120 BPM
    expect(notes[0]!.timeSec).toBeCloseTo(0, 6);
    expect(notes[1]!.timeSec).toBeCloseTo(2, 6);
    expect(notes[2]!.timeSec).toBeCloseTo(4, 6);

    const result = midiToScore(parsed, {}, gmDrumMap);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // три такта → cat из трёх note(...) групп
    expect(result.score.startsWith('cat(')).toBe(true);
    expect(result.score).toContain('c4');
    expect(result.score).toContain('d4');
    expect(result.score).toContain('e4');
    // результат — валидный snippet для wavecode
    expect(parseScore(result.score).nodes.length).toBeGreaterThan(0);
  });
});
