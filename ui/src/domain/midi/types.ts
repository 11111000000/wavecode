// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * Pure типы для MIDI-моста.
 *
 * Архитектура: domain не знает про @tonejs/midi и про Strudel.
 * Только структуры данных, передаваемые между application- и
 * infrastructure-слоями (через domain — единственный законный
 * путь).
 *
 * SMF = Standard MIDI File — формат MIDI-файла (header + tracks +
 * variable-length-quantities, см. midi-file spec).
 */

export type MIDINote = {
  readonly midi: number;
  readonly timeSec: number;
  readonly durationSec: number;
  readonly velocity: number;
  readonly name?: string;
};

export type MIDITrack = {
  readonly channel: number;
  readonly notes: ReadonlyArray<MIDINote>;
};

export type MIDISequence = {
  readonly bpm: number;
  readonly ppq: number;
  readonly tracks: ReadonlyArray<MIDITrack>;
  readonly durationSec: number;
};

export type MIDIExportOptions = {
  /** Musical tempo written into the SMF header (BPM). */
  readonly bpm: number;
  readonly cycles: number;
  readonly ppq?: number;
  readonly defaultVelocity?: number;
  /**
   * Beats per Strudel cycle in the source score. 1 cycle = 1 bar of
   * 4/4 = 4 beats (default). Lower it only for scores written in a
   * different meter.
   */
  readonly beatsPerCycle?: number;
};

export type MIDIImportOptions = {
  readonly bpm?: number;
  /**
   * Quantize grid in cycles (1 cycle = 1 bar). Default: 1/16 of a
   * beat = 1/64 of a bar.
   */
  readonly quantizeGrid?: number;
  readonly drumsAsSamples?: boolean;
  /** Beats per cycle of the imported file (default 4, i.e. 4/4). */
  readonly beatsPerCycle?: number;
};

export type MIDIImportResult =
  | { readonly ok: true; readonly score: string; readonly warnings: ReadonlyArray<string> }
  | { readonly ok: false; readonly error: string };

export type MIDIExportResult =
  | { readonly ok: true; readonly bytes: Uint8Array; readonly warnings: ReadonlyArray<string>; readonly bpm: number }
  | { readonly ok: false; readonly error: string };