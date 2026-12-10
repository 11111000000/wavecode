// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * Canonical tempo semantics for wavecode.
 *
 * The transport is set in cycles per second (cps). In Strudel one
 * cycle = one bar = 4 beats (4/4), so the musical tempo is:
 *
 *   bpm = cps × 60 × BEATS_PER_CYCLE      (cps 0.5 → 120 BPM, bar = 2 s)
 *
 * Every place that shows or transports a tempo (transport readout,
 * melody-grid label, MIDI export) must go through these helpers.
 * Before this module the repo carried three different conversions
 * (cps × 60, cps × 120, cps × 240) — the numbers disagreed with each
 * other and with the cps preset buttons (cps 0.5 = "120 BPM").
 *
 * Pure — no Solid, no Effect, no DOM.
 */

/** Beats per Strudel cycle (1 cycle = 1 bar of 4/4). */
export const BEATS_PER_CYCLE = 4;

/** Musical tempo (BPM) for a transport speed in cycles per second. */
export const cpsToBpm = (cps: number): number => cps * 60 * BEATS_PER_CYCLE;

/** Transport speed (cps) for a musical tempo in BPM. */
export const bpmToCps = (bpm: number): number => bpm / (60 * BEATS_PER_CYCLE);

/** Tempo for display: rounded BPM, falls back to 120 for garbage input. */
export const formatBpm = (cps: number): number => {
  const bpm = Math.round(cpsToBpm(cps));
  return Number.isFinite(bpm) && bpm > 0 ? bpm : 120;
};

/** Length of one cycle (bar) in seconds at the given transport speed. */
export const cycleSeconds = (cps: number): number =>
  cps > 0 ? 1 / cps : 2;
