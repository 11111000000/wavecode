// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * Pure структурный конвертер: массив извлечённых note-событий →
 * MIDISequence (1+ треков по каналам).
 *
 * Domain НЕ импортирует @strudel/* — extraction выполняется в
 * `application/midi/extractNotes.ts`, сюда приходят уже плоские
 * `NoteEvent`-ы (модули Strudel-типов остаются на application-уровне).
 *
 * Темп: 1 cycle в Strudel = 1 такт = 4 доли (4/4) — см.
 * `domain/music/tempo.ts`. Поэтому cycle → seconds идёт через
 * `beatsPerCycle`: длительность такта = 4 × 60 / bpm секунд.
 * При bpm 120 (= cps 0.5, дефолт транспорта) такт = 2 с — ровно
 * столько же, сколько такт в самом wavecode.
 */

import type {
  MIDINote,
  MIDISequence,
  MIDITrack,
  MIDIExportOptions,
} from './types';
import { BEATS_PER_CYCLE } from '~/domain/music/tempo';

export type NoteEvent = {
  readonly midi: number;
  readonly startCycle: number;
  readonly endCycle: number;
  readonly velocity: number;
  readonly channel: number;
};

const DEFAULT_VELOCITY = 100;
const DEFAULT_PPQ = 480;

/**
 * Конвертирует `cycles × cycleLengthSeconds` в абсолютное время в секундах.
 *
 * Конвенция: 1 cycle = 1 такт = `beatsPerCycle` долей (4 при 4/4).
 * Таким образом при `bpm = cps × 240` (канонический темп wavecode)
 * длительность такта в MIDI совпадает с длительностью такта в
 * приложении: 1 cycle → 4 четверти → те же секунды.
 */
const cycleToSec = (
  cycle: number,
  bpm: number,
  beatsPerCycle: number,
): number => (cycle * beatsPerCycle * 60) / bpm;

export const hapsToSequence = (
  events: ReadonlyArray<NoteEvent>,
  opts: MIDIExportOptions,
): { seq: MIDISequence; warnings: ReadonlyArray<string> } => {
  const warnings: string[] = [];
  const groups = new Map<number, NoteEvent[]>();
  const beatsPerCycle = opts.beatsPerCycle ?? BEATS_PER_CYCLE;

  for (const e of events) {
    if (!Number.isFinite(e.midi) || e.midi < 0 || e.midi > 127) {
      warnings.push(
        `midi=${e.midi} вне диапазона 0..127, пропущен`,
      );
      continue;
    }
    if (e.startCycle < 0 || e.endCycle <= e.startCycle) {
      warnings.push(
        `note с midi=${e.midi} на cycle=${e.startCycle} пропущен: ` +
          `невалидный интервал`,
      );
      continue;
    }
    const ch = Math.max(1, Math.min(16, e.channel | 0));
    let list = groups.get(ch);
    if (!list) {
      list = [];
      groups.set(ch, list);
    }
    list.push(e);
  }

  if (events.length === 0) {
    warnings.push('нет валидных note-событий после фильтрации');
  }

  const vel = opts.defaultVelocity ?? DEFAULT_VELOCITY;
  const tracks: MIDITrack[] = [];
  let lastEnd = 0;

  for (const [channel, evts] of groups) {
    const sorted = evts.sort((a, b) => a.startCycle - b.startCycle);
    const notes: MIDINote[] = sorted.map((e) => {
      const timeSec = cycleToSec(e.startCycle, opts.bpm, beatsPerCycle);
      const durSec = cycleToSec(e.endCycle - e.startCycle, opts.bpm, beatsPerCycle);
      lastEnd = Math.max(lastEnd, timeSec + durSec);
      return {
        midi: Math.round(e.midi),
        timeSec,
        durationSec: Math.max(0.01, durSec),
        velocity: Math.max(0.01, Math.min(1, (e.velocity || vel) / 127)),
      };
    });
    tracks.push({ channel, notes });
  }

  tracks.sort((a, b) => a.channel - b.channel);

  return {
    seq: {
      bpm: opts.bpm,
      ppq: opts.ppq ?? DEFAULT_PPQ,
      tracks,
      durationSec: lastEnd,
    },
    warnings,
  };
};
