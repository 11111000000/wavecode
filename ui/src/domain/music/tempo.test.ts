// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { describe, it, expect } from 'vitest';
import {
  BEATS_PER_CYCLE,
  bpmToCps,
  cpsToBpm,
  formatBpm,
  cycleSeconds,
} from './tempo';

describe('music/tempo', () => {
  it('treats one cycle as one bar of 4/4', () => {
    expect(BEATS_PER_CYCLE).toBe(4);
  });

  it('converts cps to BPM (1 cycle = 4 beats)', () => {
    expect(cpsToBpm(0.5)).toBe(120);
    expect(cpsToBpm(0.25)).toBe(60);
    expect(cpsToBpm(1)).toBe(240);
  });

  it('converts BPM back to cps', () => {
    expect(bpmToCps(120)).toBe(0.5);
    expect(bpmToCps(60)).toBe(0.25);
  });

  it('round-trips cps → bpm → cps', () => {
    for (const cps of [0.1, 0.25, 0.5, 0.75, 1, 2]) {
      expect(bpmToCps(cpsToBpm(cps))).toBeCloseTo(cps, 10);
    }
  });

  it('formats BPM for display with a 120 fallback', () => {
    expect(formatBpm(0.5)).toBe(120);
    expect(formatBpm(0)).toBe(120);
    expect(formatBpm(Number.NaN)).toBe(120);
  });

  it('reports bar length in seconds', () => {
    expect(cycleSeconds(0.5)).toBe(2);
    expect(cycleSeconds(0.25)).toBe(4);
  });
});
