// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * Pure декодер: MIDISequence → Strudel mini-notation snippet.
 *
 * Алгоритм:
 *   1. BPM берём из seq.bpm если > 0; иначе детектим из median
 *      inter-onset интервала (fallback 120).
 *   2. Канал 10 (SMF drums, 1-indexed) → s(...) через GM-drum-map
 *      (маппинг в application-слое, сюда приходит как `drums: boolean`).
 *   3. Время переводится в такты (cycles): 1 cycle = 1 такт =
 *      `beatsPerCycle` долей (4 при 4/4) — тот же конвент, что и в
 *      экспортере (`domain/midi/encoder.ts`), поэтому файл,
 *      выгруженный из wavecode, читается обратно в те же такты.
 *   4. Ноты квантуются на сетку `quantizeGrid` (по умолчанию 1/16
 *      такта = 16 ячеек на такт) и собираются в mini-notation:
 *      один `note("...")`/`s("...")` на такт, такты соединяются
 *      через `cat(...)`, треки — через `stack(...)`.
 *      Пустые такты сохраняются (группа из одних `~`), иначе
 *      последующие такты сдвинулись бы влево.
 *
 * Domain не знает про Strudel, application оборачивает результат
 * в финальный snippet.
 */

import type {
  MIDINote,
  MIDISequence,
  MIDITrack,
  MIDIImportOptions,
  MIDIImportResult,
} from './types';
import { BEATS_PER_CYCLE } from '~/domain/music/tempo';

const PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const midiToName = (midi: number): string => {
  const m = Math.round(midi);
  const pc = PC[((m % 12) + 12) % 12] ?? 'C';
  const octave = Math.floor(m / 12) - 1;
  return `${pc.toLowerCase()}${octave}`;
};

const FALLBACK_BPM = 120;

/** Ячеек на такт при сетке 1/16 такта (16th-note разрешение в 4/4). */
const SLOTS_PER_CYCLE = 16;

export const detectBpm = (seq: MIDISequence): number => {
  if (seq.bpm >= 30 && seq.bpm <= 300) return Math.round(seq.bpm);

  const onsets: number[] = [];
  for (const t of seq.tracks) {
    for (const n of t.notes) {
      onsets.push(n.timeSec);
    }
  }
  if (onsets.length < 4) return FALLBACK_BPM;

  onsets.sort((a, b) => a - b);
  const ioi: number[] = [];
  for (let i = 1; i < onsets.length; i++) {
    const a = onsets[i];
    const b = onsets[i - 1];
    if (a === undefined || b === undefined) continue;
    const d = a - b;
    if (d > 0 && d < 2) ioi.push(d);
  }
  if (ioi.length === 0) return FALLBACK_BPM;
  ioi.sort((a, b) => a - b);
  const median = ioi[Math.floor(ioi.length / 2)];
  if (median === undefined || median <= 0) return FALLBACK_BPM;
  const bpm = Math.round(60 / median);
  return bpm >= 30 && bpm <= 300 ? bpm : FALLBACK_BPM;
};

export type DrumMap = ReadonlyMap<number, string>;

const isDrums = (track: MIDITrack): boolean => track.channel === 10;

/** Длительность такта (cycle) в секундах при заданном темпе. */
const cycleLenSec = (bpm: number, beatsPerCycle: number): number =>
  (beatsPerCycle * 60) / bpm;

/** Абсолютный номер ячейки (сетка `grid` тактов) для момента времени. */
const cellOf = (
  timeSec: number,
  cycleLen: number,
  grid: number,
): number => Math.floor(timeSec / (cycleLen * grid));

type CellMap = Map<number, string[]>;

const collectCells = (
  track: MIDITrack,
  cycleLen: number,
  grid: number,
  pick: (note: MIDINote) => string | null,
): CellMap => {
  const cells: CellMap = new Map();
  for (const n of track.notes) {
    const token = pick(n);
    if (!token) continue;
    const cell = cellOf(n.timeSec, cycleLen, grid);
    if (cell < 0) continue;
    const list = cells.get(cell);
    if (list) {
      list.push(token);
    } else {
      cells.set(cell, [token]);
    }
  }
  return cells;
};

type Rendered = {
  /** мини-notation одной строки (трека). */
  readonly line: string;
};

/**
 * Рендерит один трек в mini-notation: по группе на такт, такты
 * соединяются через `cat(...)`.
 */
const renderTrack = (
  cells: CellMap,
  slotsPerCycle: number,
  makeGroup: (slots: ReadonlyArray<string>) => string,
): Rendered | null => {
  if (cells.size === 0) return null;

  const byCycle = new Map<number, Map<number, string[]>>();
  let maxCycle = 0;
  for (const [cell, tokens] of cells) {
    const cycle = Math.floor(cell / slotsPerCycle);
    const slot = cell % slotsPerCycle;
    maxCycle = Math.max(maxCycle, cycle);
    let slots = byCycle.get(cycle);
    if (!slots) {
      slots = new Map();
      byCycle.set(cycle, slots);
    }
    const list = slots.get(slot);
    if (list) {
      list.push(...tokens);
    } else {
      slots.set(slot, [...tokens]);
    }
  }

  const groups: string[] = [];
  for (let cycle = 0; cycle <= maxCycle; cycle++) {
    const slots = new Array<string>(slotsPerCycle).fill('~');
    const cycleSlots = byCycle.get(cycle);
    if (cycleSlots) {
      for (const [slot, tokens] of cycleSlots) {
        const at = slots[slot];
        if (at === undefined || at === '~') {
          slots[slot] = tokens.length === 1 ? tokens[0]! : `[${tokens.join(',')}]`;
        } else {
          slots[slot] = `[${at.replace(/^\[|\]$/g, '')},${tokens.join(',')}]`;
        }
      }
    }
    groups.push(makeGroup(slots));
  }

  const line =
    groups.length === 1 ? groups[0]! : `cat(${groups.join(', ')})`;
  return { line };
};

const noteGroup = (slots: ReadonlyArray<string>): string =>
  `note("${slots.join(' ')}")`;

const drumGroup = (slots: ReadonlyArray<string>): string =>
  `s("${slots.join(' ')}")`;

export const midiToScore = (
  seq: MIDISequence,
  opts: MIDIImportOptions,
  drumMap: DrumMap,
): MIDIImportResult => {
  const warnings: string[] = [];
  const bpm = opts.bpm && opts.bpm >= 30 && opts.bpm <= 300
    ? Math.round(opts.bpm)
    : detectBpm(seq);
  const beatsPerCycle = opts.beatsPerCycle ?? BEATS_PER_CYCLE;
  const grid = opts.quantizeGrid ?? 1 / SLOTS_PER_CYCLE;
  const slotsPerCycle = Math.max(1, Math.round(1 / grid));
  const cycleLen = cycleLenSec(bpm, beatsPerCycle);

  if (opts.bpm === undefined && seq.bpm > 0) {
    if (seq.bpm < 30 || seq.bpm > 300) {
      warnings.push(`seq.bpm=${seq.bpm} вне диапазона, использую detected=${bpm}`);
    }
  }

  const lines: string[] = [];
  for (const t of seq.tracks) {
    if (opts.drumsAsSamples === false && isDrums(t)) {
      warnings.push(`канал 10 (drums) пропущен: drumsAsSamples=false`);
      continue;
    }
    let rendered: Rendered | null;
    if (isDrums(t)) {
      const cells = collectCells(t, cycleLen, grid, (n) =>
        drumMap.get(Math.round(n.midi)) ?? null,
      );
      rendered = renderTrack(cells, slotsPerCycle, drumGroup);
    } else {
      const cells = collectCells(t, cycleLen, grid, (n) => midiToName(n.midi));
      rendered = renderTrack(cells, slotsPerCycle, noteGroup);
    }
    if (rendered) {
      lines.push(rendered.line);
    }
  }

  if (lines.length === 0) {
    return {
      ok: false,
      error: 'нет валидных note/drum-событий после декодирования',
    };
  }

  if (lines.length === 1) {
    return { ok: true, score: lines[0]!, warnings };
  }

  const stack = ['stack(', ...lines.map((l, i) => (i === lines.length - 1 ? `  ${l}` : `  ${l},`)), ')'].join('\n');
  return { ok: true, score: stack, warnings };
};
