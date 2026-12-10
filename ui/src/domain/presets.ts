// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * Встроенные пресеты — известные мелодии/прогрессии.
 *
 * Каждый пресет имеет СВОЙ ритмический рисунок (не общий шаблон):
 *   - Creep: multi-section via cat() — intro (clean) → verse (band) → chorus (full) → outro
 *   - EDM 4-on-floor: House, 4-on-floor + pluck lead
 *   - Hip-hop boom-bap: swing 16ths, hard kick, snare 3
 *   - Jazz ii-V-I: walking bass + comping chords
 *   - Ambient drone: long-attack sine + slow LFO
 *   - Bossa Nova: 3+2 clave + nylon comping + shaker
 *   - Trap: 808 sub + hat rolls
 *   - Reggaeton: dembow + detuned synth bass
 *   - Step Grid demo: rock beat для 🎹 Step
 *   - Piano ballad: Salamander Piano v3 (CC0)
 *   - 808 classic (synth): чистый Strudel-синтез, no samples
 *   - Analog bass (synth): CC0 Moog-стиль
 *   - 808 king (samples): CC0 Freesound drums
 *   - Retro lead (synth): CC0 Garzul Minimoog
 *   - Toms funk (samples): CC0 toms
 *
 * Без `.slow(N)` — каждый такт = 1 cycle (cps=0.5 по умолчанию = 2 сек/такт),
 * chord changes по 1 биту (0.5 сек) на 120 BPM.
 */

export type Preset = {
  readonly id: string;
  readonly name: string;
  readonly artist?: string;
  readonly score: string;
  readonly custom?: boolean;
};

export const BUILTIN_PRESETS: ReadonlyArray<Preset> = [
  {
    // Creep (Radiohead) — multi-section via cat(): intro (clean) → verse (band in)
    // → chorus (full + lead + crash) → outro (pad + bass fade).
    // G → B → C → Cm progression через все секции.
    id: 'creep',
    name: 'Creep',
    artist: 'Radiohead',
    score: [
      '// Creep (Radiohead) — G → B → C → Cm (I–III–IV–iv), ~92 BPM',
      '// verse: clean arpeggio (chromatic top line D→D#→E→Eb) + bass; chorus: distorted triads + kit',
      'cat(',
      '  // ===== VERSE (4 bars) — clean arpeggio + bass, no drums =====',
      '  stack(',
      '    note("g3 b3 d4 b3 g3 b3 d4 b3").s("triangle").decay(.28).sustain(0).gain(0.16).lpf(4000).room(.5),',
      '    note("g2").s("sawtooth").gain(0.30).lpf(300)',
      '  ),',
      '  stack(',
      '    note("f#3 b3 d#4 b3 f#3 b3 d#4 b3").s("triangle").decay(.28).sustain(0).gain(0.16).lpf(4000).room(.5),',
      '    note("b2").s("sawtooth").gain(0.30).lpf(300)',
      '  ),',
      '  stack(',
      '    note("g3 c4 e4 c4 g3 c4 e4 c4").s("triangle").decay(.28).sustain(0).gain(0.16).lpf(4000).room(.5),',
      '    note("c3").s("sawtooth").gain(0.30).lpf(300)',
      '  ),',
      '  stack(',
      '    note("g3 c4 eb4 c4 g3 c4 eb4 c4").s("triangle").decay(.28).sustain(0).gain(0.16).lpf(4000).room(.5),',
      '    note("c3").s("sawtooth").gain(0.30).lpf(300)',
      '  ),',
      '  // ===== CHORUS (4 bars) — distorted triads + full kit, crash on bar 1 =====',
      '  stack(',
      '    note("[g3,b3,d4]").s("sawtooth").shape(0.6).gain(0.16).lpf(2200).room(.4),',
      '    note("g2").s("sawtooth").gain(0.40).lpf(300),',
      '    s("drums_bd ~ drums_bd ~").gain(0.5),',
      '    s("~ drums_sd ~ drums_sd").gain(0.30),',
      '    s("drums_hh*8").decay(.04).sustain(0).gain(0.14),',
      '    s("drums_crash ~ ~ ~ ~ ~ ~ ~").gain(0.26)',
      '  ),',
      '  stack(',
      '    note("[b3,d#4,f#4]").s("sawtooth").shape(0.6).gain(0.16).lpf(2200).room(.4),',
      '    note("b2").s("sawtooth").gain(0.40).lpf(300),',
      '    s("drums_bd ~ drums_bd ~").gain(0.5),',
      '    s("~ drums_sd ~ drums_sd").gain(0.30),',
      '    s("drums_hh*8").decay(.04).sustain(0).gain(0.14)',
      '  ),',
      '  stack(',
      '    note("[c4,e4,g4]").s("sawtooth").shape(0.6).gain(0.16).lpf(2200).room(.4),',
      '    note("c3").s("sawtooth").gain(0.40).lpf(300),',
      '    s("drums_bd ~ drums_bd ~").gain(0.5),',
      '    s("~ drums_sd ~ drums_sd").gain(0.30),',
      '    s("drums_hh*8").decay(.04).sustain(0).gain(0.14)',
      '  ),',
      '  stack(',
      '    note("[c4,eb4,g4]").s("sawtooth").shape(0.6).gain(0.16).lpf(2200).room(.4),',
      '    note("c3").s("sawtooth").gain(0.40).lpf(300),',
      '    s("drums_bd ~ drums_bd ~").gain(0.5),',
      '    s("~ drums_sd ~ drums_sd").gain(0.30),',
      '    s("drums_hh*8").decay(.04).sustain(0).gain(0.14)',
      '  )',
      ').slow(1.3)',
    ].join('\n'),
  },
  {
    // EDM house — multi-section: filter build → drop → breakdown → drop2 (~16 sec).
    // Filter sweep использует slow() внутри секций для organic build.
    id: 'edm-house',
    name: 'EDM 4-on-floor',
    artist: 'House',
    score: [
      '// EDM house — build → drop → breakdown → drop2 (4 sections × 2 bars = 8 bars, ~16 sec @ 120 BPM)',
      'cat(',
      '  // ===== BUILD (2 bars) — 4-on-floor + filter sweep + soft chord stab =====',
      '  stack(',
      '    s("drums_bd*4").gain(0.45),',
      '    note("<a4 c5 e5 g5>").s("supersaw").decay(.15).sustain(0.2).gain(0.14).lpf(saw.range(400, 4000).slow(1)),',
      '    chord("<Am F>").voicing().s("square").attack(.001).decay(.15).sustain(0).gain(0.06).room(.3),',
      '    s("~ ~ ~ cp ~ ~ ~ ~").gain(0.20)',
      '  ),',
      '  stack(',
      '    s("drums_bd*4").gain(0.45),',
      '    note("<a4 c5 e5 g5>").s("supersaw").decay(.15).sustain(0.2).gain(0.14).lpf(saw.range(400, 4000).slow(1)),',
      '    chord("<Am F>").voicing().s("square").attack(.001).decay(.15).sustain(0).gain(0.06).room(.3),',
      '    s("~ ~ ~ cp ~ ~ ~ ~").gain(0.20)',
      '  ),',
      '  // ===== DROP (2 bars) — full kit + supersaw lead + chord stab + sub =====',
      '  stack(',
      '    s("drums_bd*4").gain(0.55),',
      '    s("<~ hh [~ hh] hh ~ hh [~ hh hh]>").swing(0.2).decay(.05).gain(0.22),',
      '    note("<a4 c5 e5 g5 a4 c5 e5 g5>").s("supersaw").decay(.15).sustain(0.2).gain(0.18).lpf(4000),',
      '    chord("<Am F C G>").voicing().s("square").attack(.001).decay(.15).sustain(0).gain(0.12).lpf(2500).room(.3),',
      '    note("<a1 c2 f1 g1>").s("sine").lpf(120).gain(0.40),',
      '    s("~ drums_sd ~ drums_sd").gain(0.20),',
      '    s("~ ~ ~ cp ~ ~ ~ cp").gain(0.18)',
      '  ),',
      '  stack(',
      '    s("drums_bd*4").gain(0.55),',
      '    s("<~ hh [~ hh] hh ~ hh [~ hh hh]>").swing(0.2).decay(.05).gain(0.22),',
      '    note("<a4 c5 e5 g5 a4 c5 e5 g5>").s("supersaw").decay(.15).sustain(0.2).gain(0.18).lpf(4000),',
      '    chord("<Am F C G>").voicing().s("square").attack(.001).decay(.15).sustain(0).gain(0.12).lpf(2500).room(.3),',
      '    note("<a1 c2 f1 g1>").s("sine").lpf(120).gain(0.40),',
      '    s("~ drums_sd ~ drums_sd").gain(0.20),',
      '    s("~ ~ ~ cp ~ ~ ~ cp").gain(0.18)',
      '  ),',
      '  // ===== BREAKDOWN (2 bars) — lead + soft pad, no kick; crash on bar 1 =====',
      '  stack(',
      '    note("a4 c5 e5 g5 a4 c5 e5 g5").s("supersaw").decay(.3).sustain(0.4).gain(0.16).lpf(3000).room(.5),',
      '    chord("<Am F C G>").voicing().s("triangle").attack(.05).decay(.3).sustain(.1).gain(0.10).room(.6),',
      '    s("~ hh ~ hh ~ hh ~ hh").decay(.05).gain(0.10).room(.4),',
      '    s("drums_crash ~ ~ ~ ~ ~ ~ ~").decay(.4).gain(0.20).room(.5)',
      '  ),',
      '  stack(',
      '    note("a4 c5 e5 g5 a4 c5 e5 g5").s("supersaw").decay(.3).sustain(0.4).gain(0.16).lpf(3000).room(.5),',
      '    chord("<Am F C G>").voicing().s("triangle").attack(.05).decay(.3).sustain(.1).gain(0.10).room(.6),',
      '    s("~ hh ~ hh ~ hh ~ hh").decay(.05).gain(0.10).room(.4)',
      '  ),',
      '  // ===== DROP2 (2 bars) — full energy + sub-bass motion; crash on bar 1 =====',
      '  stack(',
      '    s("drums_bd*4").gain(0.60),',
      '    s("<~ hh [~ hh] hh ~ hh [~ hh hh]>").swing(0.2).decay(.05).gain(0.25),',
      '    note("<a4 c5 e5 g5 a4 c5 e5 g5>").s("supersaw").decay(.15).sustain(0.2).gain(0.20).lpf(4500),',
      '    chord("<Am F C G>").voicing().s("square").attack(.001).decay(.15).sustain(0).gain(0.14).lpf(2500).room(.3),',
      '    note("<a1 ~ a1 c2 a1 ~ a1 g1>").s("sine").lpf(120).gain(0.45),',
      '    s("~ drums_sd ~ drums_sd").gain(0.22),',
      '    s("~ ~ ~ cp ~ ~ ~ cp").gain(0.20),',
      '    s("drums_crash ~ ~ ~ ~ ~ ~ ~").gain(0.30)',
      '  ),',
      '  stack(',
      '    s("drums_bd*4").gain(0.60),',
      '    s("<~ hh [~ hh] hh ~ hh [~ hh hh]>").swing(0.2).decay(.05).gain(0.25),',
      '    note("<a4 c5 e5 g5 a4 c5 e5 g5>").s("supersaw").decay(.15).sustain(0.2).gain(0.20).lpf(4500),',
      '    chord("<Am F C G>").voicing().s("square").attack(.001).decay(.15).sustain(0).gain(0.14).lpf(2500).room(.3),',
      '    note("<a1 ~ a1 c2 a1 ~ a1 g1>").s("sine").lpf(120).gain(0.45),',
      '    s("~ drums_sd ~ drums_sd").gain(0.22),',
      '    s("~ ~ ~ cp ~ ~ ~ cp").gain(0.20)',
      '  )',
      ')',
    ].join('\n'),
  },
  {
    // Hip-hop boom-bap — multi-section: vinyl_intro → verse → hook → verse2 (~16 sec).
    // Intro: только vinyl + hi-hat. Verse: kick 2&4 + bass + piano chords. Hook: full kit + lead.
    id: 'hiphop-boombap',
    name: 'Hip-hop boom-bap',
    artist: '90s NYC',
    score: [
      '// Hip-hop boom-bap — vinyl_intro → verse → hook → verse2 (4 sections × 2 bars = 8 bars, ~16 sec @ 120 BPM)',
      'cat(',
      '  // ===== VINYL INTRO (2 bars) — vinyl crackle + swung hi-hat =====',
      '  stack(',
      '    s("white*16").hpf(8000).gain(0.15).room(.3),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.18).room(.3)',
      '  ),',
      '  stack(',
      '    s("white*16").hpf(8000).gain(0.15).room(.3),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.18).room(.3)',
      '  ),',
      '  // ===== VERSE (2 bars) — kick 2&4 + snare backbeat (quarters) + bass + piano comping =====',
      '  stack(',
      '    s("~ bd ~ bd").gain(0.55).decay(.05),',
      '    s("~ sd ~ sd").gain(0.35),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.20),',
      '    note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.30).lpf(500),',
      '    // Wu-Tang style piano chord comping',
      '    chord("<Am Dm Am Em>").voicing().s("piano").decay(.4).sustain(.2).gain(0.10).room(.4),',
      '    s("white*16").hpf(8000).gain(0.10)',
      '  ),',
      '  stack(',
      '    s("~ bd ~ bd").gain(0.55).decay(.05),',
      '    s("~ sd ~ sd").gain(0.35),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.20),',
      '    note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.30).lpf(500),',
      '    chord("<Am Dm Am Em>").voicing().s("piano").decay(.4).sustain(.2).gain(0.10).room(.4),',
      '    s("white*16").hpf(8000).gain(0.10)',
      '  ),',
      '  // ===== HOOK (2 bars) — full kit + lead stab + heavy snare =====',
      '  stack(',
      '    s("~ bd ~ bd").gain(0.60).decay(.05),',
      '    s("~ sd ~ sd").gain(0.50),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.22),',
      '    note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.32).lpf(500),',
      '    chord("<Am Dm Am Em>").voicing().s("piano").decay(.4).sustain(.2).gain(0.14).room(.4),',
      '    // Lead stab — square с envelope, сильнее в hook',
      '    note("c5 ~ ~ e5 ~ ~ g4 ~ ~ a4 ~ ~ e5 ~").s("square").decay(.3).gain(0.18).lpf(2000).room(.4),',
      '    s("white*16").hpf(8000).gain(0.10)',
      '  ),',
      '  stack(',
      '    s("~ bd ~ bd").gain(0.60).decay(.05),',
      '    s("~ sd ~ sd").gain(0.50),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.22),',
      '    note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.32).lpf(500),',
      '    chord("<Am Dm Am Em>").voicing().s("piano").decay(.4).sustain(.2).gain(0.14).room(.4),',
      '    note("c5 ~ ~ e5 ~ ~ g4 ~ ~ a4 ~ ~ e5 ~").s("square").decay(.3).gain(0.18).lpf(2000).room(.4),',
      '    s("white*16").hpf(8000).gain(0.10)',
      '  ),',
      '  // ===== VERSE2 (2 bars) — повтор verse с subtle lead fade =====',
      '  stack(',
      '    s("~ bd ~ bd").gain(0.55).decay(.05),',
      '    s("~ sd ~ sd").gain(0.35),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.20),',
      '    note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.30).lpf(500),',
      '    chord("<Am Dm Am Em>").voicing().s("piano").decay(.4).sustain(.2).gain(0.10).room(.4),',
      '    // Тонкая echo-тональная петля вместо full lead',
      '    note("~ ~ ~ c5 ~ ~ ~ e5 ~ ~ ~ ~ a4").s("square").decay(.2).gain(0.08).room(.5)',
      '  ),',
      '  stack(',
      '    s("~ bd ~ bd").gain(0.55).decay(.05),',
      '    s("~ sd ~ sd").gain(0.35),',
      '    s("drums_hh*8").swing(0.5, 1/8).decay(.04).gain(0.20),',
      '    note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.30).lpf(500),',
      '    chord("<Am Dm Am Em>").voicing().s("piano").decay(.4).sustain(.2).gain(0.10).room(.4),',
      '    note("~ ~ ~ c5 ~ ~ ~ e5 ~ ~ ~ ~ a4").s("square").decay(.2).gain(0.08).room(.5)',
      '  )',
      ')',
    ].join('\n'),
  },
  {
    // Jazz ii-V-I: Dmin7 → G7 → Cmaj7 walking bass + comping chords.
    id: 'jazz-ii-v-i',
    name: 'Jazz ii-V-I',
    artist: 'Bebop',
    score: [
      '// Jazz ii-V-I — walking bass + comping + brass stab + brushed kit (12-step cycle, ii-V-I-VI turnaround)',
      'stack(',
      '  // Walking bass — Dmin7: D-F-A-C; G7: G-B-D-F; Cmaj7: C-E-G-B; A7b9: A-C-E-G-Bb (4-bar turnaround)',
      '  // Tonic в low octave, walking через Dmin7 → G7 → Cmaj7 → A7b9 (ii-V-I-VI)',
      '  note("d2 f2 a2 c3 g2 b2 d3 f3 c3 e3 g3 b3 a2 c3 e3 g3").s("triangle").gain(0.30).lpf(600),',
      '  // Comping chords — sus extensions, 4 аккорда (один на 3 бита)',
      '  chord("<Dmin7 G7 Cmaj7 A7b9>").voicing().s("triangle").gain(0.18).room(.3),',
      '  // Piano comping (top of comp chord) — короткие stabs с fast decay',
      '  chord("<Dmin7 G7 Cmaj7 A7b9>").voicing().s("piano").attack(.001).decay(.2).sustain(0).gain(0.12).room(.4),',
      '  // Brass stab (square wave, low gain) — добавляет warmth',
      '  chord("<Dmin7 G7 Cmaj7 A7b9>").voicing().s("square").attack(.001).decay(.25).gain(0.05).lpf(2000),',
      '  // Brushed snare — ghost notes (на 1, «and»-of-2, 4, «and»-of-4)',
      '  s("~ sd ~ sd ~ ~ ~ sd ~").decay(.15).sustain(0.1).gain(0.18),',
      '  // Ride cymbal — light 8ths',
      '  s("drums_ride*8").decay(.3).sustain(0.05).gain(0.12).hpf(5000),',
      '  // Sparse piano lead — Cmaj7 arpeggio 8-note motif с chord-tone accents',
      '  note("c5 e5 g5 b5 a5 g5 e5 g5").s("triangle").gain(0.10).room(.4)',
      ')',
    ].join('\n'),
  },
  {
    // Ambient drone: slow pulse + bell motif + filtered noise + slow LFO bass pulse.
    id: 'ambient-drone',
    name: 'Ambient drone',
    artist: 'Eno',
    score: [
      '// Ambient drone — slow pulse + bell motif + filtered noise + slow LFO bass pulse',
      'stack(',
      '  // Slow bass drone — C2 + G2 sustained',
      '  note("[c2,g2]").s("sine").attack(2).release(4).gain(0.18),',
      '  // Slow LFO modulating filter for movement',
      '  note("[c2,g2]").s("sine").lpf(sine.range(400, 2000).slow(8)).gain(0.12),',
      '  // Mid pad — sustained chord медленно меняется (C → Am → F → G через brackets)',
      '  note("[c3,e3,g3] [a2,c3,e3] [f2,a2,c3] [g2,b2,d3]")',
      '    .s("triangle").attack(1).release(3).gain(0.10).room(.7),',
      '  // Sparse bell motif — pentatonic, 16-step, чтобы был rhythmic feel не статичный хаос',
      '  // C5 — E5 — G5 — E5 пентатоника через ритмический ostinato',
      '  note("<~ c5 ~ e5 g5 ~ e5 ~ c5 ~ ~ g5 ~ e5 ~ c5 ~>").s("triangle").attack(.01).decay(1.5).sustain(0).gain(0.12).room(.7),',
      '  // Texture noise — high-passed, sustained',
      '  s("white*4").hpf(4000).lpf(12000).gain(0.04).room(.7),',
      '  // Subtle sub-pulse на c1 каждые 8 шагов (для ритмической опоры)',
      '  note("c1 ~ ~ ~ ~ ~ ~ ~ c1 ~ ~ ~ ~ ~ ~").s("sine").lpf(60).gain(0.10)',
      ')',
    ].join('\n'),
  },
  {
    // Bossa Nova (Jobim) — Dm7 → G7 → Cmaj7 → Fmaj7 + nylon comping + counter-melody.
    // Добавлен pad слой + вторая мелодическая линия (counter-melody) для depth.
    id: 'bossa-nova',
    name: 'Bossa Nova',
    artist: 'Jobim',
    score: [
      '// Bossa Nova (Jobim) — Dm7 → G7 → Cmaj7 → Fmaj7 + counter-melody',
      'stack(',
      '  // 3+2 son clave — 16-step syncopated cross-rhythm',
      '  s("rim ~ ~ rim ~ rim ~ ~ rim ~ ~ rim ~ rim ~ ~").decay(.08).gain(0.25),',
      '  // Bass — bossa syncopated 16-step',
      '  note("<a2 ~ a2 ~ g2 ~ ~ a2 ~ f2 ~ a2 c3 ~ a2>").s("triangle").gain(0.30).lpf(500),',
      '  // Nylon-string comping — 4 chords',
      '  chord("<Dm7 G7 Cmaj7 Fmaj7>").voicing().s("triangle").decay(.3).sustain(0.1).gain(0.20).room(.3),',
      '  // Counter-melody через второй triangle — Jobim-style контрапункт',
      '  note("~ a5 ~ ~ g5 ~ f5 ~ e5 ~ d5 ~ ~ ~ a5 ~ ~").s("triangle").decay(.4).gain(0.10).room(.4),',
      '  // Pad chord на низких нотах для warmth',
      '  chord("<Dm7 G7 Cmaj7 Fmaj7>").voicing().s("triangle").attack(.5).release(2).gain(0.08).room(.5),',
      '  // Shaker — light 16ths',
      '  s("~ sh ~ sh ~ sh ~ sh ~ sh ~ sh ~ sh ~ sh ~").decay(.04).gain(0.15),',
      '  // Sparse melodic lead — pentatonic',
      '  note("e5 ~ ~ d5 ~ c5 ~ ~ b4 a4 ~ ~ g4 ~ ~").s("triangle").gain(0.10).room(.3)',
      ')',
    ].join('\n'),
  },
  {
    // Trap Atlanta — multi-section: build (hats + sub) → drop (full 808 + hat rolls) →
    // breakdown (sparse bell + clap) → drop2 (full again + crash). ~16 sec.
    id: 'trap-atlanta',
    name: 'Trap Atlanta',
    artist: 'Modern trap',
    score: [
      '// Trap Atlanta — build → drop → breakdown → drop2 (4 sections × 2 bars = 8 bars, ~16 sec @ 120 BPM)',
      'cat(',
      '  // ===== BUILD (2 bars) — sparse sub + hat buildup + sub-rumble =====',
      '  stack(',
      '    note("<a1 ~ ~ ~ ~ ~ ~ ~>").s("sine").lpf(80).decay(1.0).sustain(0).gain(0.45),',
      '    s("hh*8 [hh hh]").decay(.05).gain(0.30),',
      '    s("white*4").lpf(200).gain(0.10)',
      '  ),',
      '  stack(',
      '    note("<a1 ~ ~ ~ ~ ~ ~ ~>").s("sine").lpf(80).decay(1.0).sustain(0).gain(0.45),',
      '    s("hh*8 [hh hh]").decay(.05).gain(0.30),',
      '    s("white*4").lpf(200).gain(0.10)',
      '  ),',
      '  // ===== DROP (2 bars) — full 808 + hat rolls + clap + bell lead =====',
      '  stack(',
      '    note("<a1 [a1 a1] ~ a1 ~ [a1 a1] e2 a1 ~>").s("sine").lpf(80).decay(1.0).sustain(0).gain(0.55),',
      '    s("bd ~ ~ ~ ~ ~ ~ ~").s("sawtooth").lpf(120).decay(.3).sustain(0).gain(0.45),',
      '    s("~ ~ cp ~ ~ ~ ~ ~").decay(.15).gain(0.40),',
      '    s("~ ~ sd ~ ~ ~ ~ ~").decay(.1).gain(0.25),',
      '    s("hh*8 [hh hh hh]").decay(.05).gain(0.25),',
      '    // Bell lead — minor pentatonic во время drop',
      '    note("~ ~ ~ c5 ~ ~ eb5 ~ ~ ~ g4 ~ ~ ~ a4 ~ eb5 ~ ~").s("triangle").decay(.5).gain(0.12).room(.4),',
      '    s("~ sh ~ ~ ~ sh ~ sh").decay(.04).gain(0.15)',
      '  ),',
      '  stack(',
      '    note("<a1 [a1 a1] ~ a1 ~ [a1 a1] e2 a1 ~>").s("sine").lpf(80).decay(1.0).sustain(0).gain(0.55),',
      '    s("bd ~ ~ ~ ~ ~ ~ ~").s("sawtooth").lpf(120).decay(.3).sustain(0).gain(0.45),',
      '    s("~ ~ cp ~ ~ ~ ~ ~").decay(.15).gain(0.40),',
      '    s("~ ~ sd ~ ~ ~ ~ ~").decay(.1).gain(0.25),',
      '    s("hh*8 [hh hh hh]").decay(.05).gain(0.25),',
      '    note("~ ~ ~ c5 ~ ~ eb5 ~ ~ ~ g4 ~ ~ ~ a4 ~ eb5 ~ ~").s("triangle").decay(.5).gain(0.12).room(.4),',
      '    s("~ sh ~ ~ ~ sh ~ sh").decay(.04).gain(0.15)',
      '  ),',
      '  // ===== BREAKDOWN (2 bars) — sparse bell + reverb tail + clap ghost =====',
      '  stack(',
      '    note("a1 ~ ~ ~ ~ ~ ~ ~").s("sine").lpf(80).decay(2).sustain(0).gain(0.30).room(.6),',
      '    note("c5 ~ ~ ~ ~ eb5 ~ ~ ~ ~ ~ g4 ~ ~ ~").s("triangle").attack(.05).decay(1.5).gain(0.14).room(.7),',
      '    s("white*8").hpf(2000).lpf(8000).gain(0.05).room(.6),',
      '    s("~ ~ cp ~ ~ ~ ~ ~").decay(.20).gain(0.20)',
      '  ),',
      '  stack(',
      '    note("a1 ~ ~ ~ ~ ~ ~ ~").s("sine").lpf(80).decay(2).sustain(0).gain(0.30).room(.6),',
      '    note("c5 ~ ~ ~ ~ eb5 ~ ~ ~ ~ ~ g4 ~ ~ ~").s("triangle").attack(.05).decay(1.5).gain(0.14).room(.7),',
      '    s("white*8").hpf(2000).lpf(8000).gain(0.05).room(.6),',
      '    s("~ ~ cp ~ ~ ~ ~ ~").decay(.20).gain(0.20)',
      '  ),',
      '  // ===== DROP2 (2 bars) — full kit + crash on bar 1 =====',
      '  stack(',
      '    note("<a1 [a1 a1] ~ a1 ~ [a1 a1] e2 a1 ~>").s("sine").lpf(80).decay(1.0).sustain(0).gain(0.60),',
      '    s("bd ~ ~ ~ ~ ~ ~ ~").s("sawtooth").lpf(120).decay(.3).sustain(0).gain(0.50),',
      '    s("~ ~ cp ~ ~ ~ ~ ~").decay(.15).gain(0.45),',
      '    s("~ ~ sd ~ ~ ~ ~ ~").decay(.1).gain(0.30),',
      '    s("hh*8 [hh hh hh]").decay(.05).gain(0.28),',
      '    note("~ ~ ~ c5 ~ ~ eb5 ~ ~ ~ g4 ~ ~ ~ a4 ~ eb5 ~ ~").s("triangle").decay(.5).gain(0.14).room(.4),',
      '    s("~ sh ~ ~ ~ sh ~ sh").decay(.04).gain(0.18),',
      '    s("drums_crash ~ ~ ~ ~ ~ ~ ~").gain(0.35)',
      '  ),',
      '  stack(',
      '    note("<a1 [a1 a1] ~ a1 ~ [a1 a1] e2 a1 ~>").s("sine").lpf(80).decay(1.0).sustain(0).gain(0.60),',
      '    s("bd ~ ~ ~ ~ ~ ~ ~").s("sawtooth").lpf(120).decay(.3).sustain(0).gain(0.50),',
      '    s("~ ~ cp ~ ~ ~ ~ ~").decay(.15).gain(0.45),',
      '    s("~ ~ sd ~ ~ ~ ~ ~").decay(.1).gain(0.30),',
      '    s("hh*8 [hh hh hh]").decay(.05).gain(0.28),',
      '    note("~ ~ ~ c5 ~ ~ eb5 ~ ~ ~ g4 ~ ~ ~ a4 ~ eb5 ~ ~").s("triangle").decay(.5).gain(0.14).room(.4),',
      '    s("~ sh ~ ~ ~ sh ~ sh").decay(.04).gain(0.18)',
      '  )',
      ')',
    ].join('\n'),
  },
  {
    // Reggaeton: dembow rhythm (3+3+2) + detuned synth bass.
    id: 'reggaeton',
    name: 'Reggaetón',
    artist: 'Dembow',
    score: [
      '// Reggaetón — dembow rhythm (3+3+2 = 8-step) + synth bell bass + marimba lead',
      'stack(',
      '  // Классический dembow: kick на 1,3, snare на 2,4, hat на каждой 8-й',
      '  s("bd ~ sd ~ bd ~ sd hh ~").gain(0.50),',
      '  // Detuned synth bass — dembow bell pattern (octave + fifth)',
      '  // 8 бит, мотическая фигура: a1-a2-e2-a1 повторяется с вариациями 5ths',
      '  note("<a1 a2 e2 a1 a2 e2 a2 a1>").s("sawtooth").detune(8).gain(0.32).lpf(800),',
      '  // Marimba lead — pentatonic в A minor, 16-step cycle (вдвое длиннее dembow)',
      '  // каждая нота получает 1/16 cycle, чтобы успевать под dembow',
      '  note("<a5 ~ ~ c5 ~ b4 ~ ~ a4 ~ ~ c5 ~ b4 ~ ~>").s("triangle").decay(.4).gain(0.12).room(.3),',
      '  // Rim click на офф-битах для текстуры',
      '  s("~ ~ rim ~ ~ rim ~ rim ~ ~ rim ~ ~ rim ~").decay(.05).gain(0.10),',
      '  // Subtle shaker на каждой 16-й',
      '  s("~ sh ~ sh ~ sh ~ sh ~ sh ~ sh ~ sh ~").decay(.04).gain(0.12)',
      ')',
    ].join('\n'),
  },
  {
    // Step-Grid demo: готовый rock-бит, чтобы при первом открытии
    // 🎹 Step была видна сетка с активными ячейками.
    id: 'step-grid-demo',
    name: 'Step Grid demo',
    artist: 'Rock',
    score: [
      '// Step-Grid demo — rock beat (bd 0,2 / sd 1,3 / hh every)',
      'stack(',
      '  s("bd ~ bd ~ ~ ~ ~ ~"),',
      '  s("~ sd ~ sd ~ ~ ~ ~"),',
      '  s("hh hh hh hh hh hh hh hh"),',
      '  s("~ ~ ~ ~ ~ ~ ~ ~")',
      ')',
    ].join('\n'),
  },
  {
    // Piano ballad — Salamander Grand Piano v3 (CC0) + simple chord progression.
    // Piano bank auto-registered on first eval (lazy load).
    // The `piano` sound is a NOTE-KEYED bank (a1..a4, c2..c7): superdough
    // picks the closest shipped sample for every note and pitch-shifts it
    // to the target — which is what "all within ±4 semitones of A4/C4"
    // meant. The old per-sample names (`piano_a4`, `piano_c4`) went
    // through superdough's array branch, which assumes a C2-rooted
    // sample and therefore played every note two octaves too high.
    id: 'piano-ballad',
    name: 'Piano ballad',
    artist: 'Salamander',
    score: [
      '// Piano ballad — Salamander Piano v3 (CC0) + vi-IV-I-V → vi-iii-IV-V progression',
      'stack(',
      '  // Right hand — 16th-note arpeggio (Billy Joel style), wider range',
      '  note("a4 c5 e5 c5 f4 a4 c5 e5 b4 d5 f5 d5 c5 e5 g5 e5 f4 a4 c5 e5 a4 c5 e5 g4").s("piano").gain(0.45).room(.4),',
      '  // Left hand — vi-IV-I-V chord roots c разными voicings через brackets',
      '  // Am(ACE), F(FAC), C(CEG), G(GBD) — каждая 4 бита',
      '  note("<[a2,c3,e3] [f2,a2,c3] [c3,e3,g3] [g2,b2,d3]>").s("piano").gain(0.40).room(.3),',
      '  // Soft sustained pad layer — triangle через chord().voicing() для подложки',
      '  chord("<Am F C G>").voicing().s("triangle").gain(0.10).room(.5),',
      '  // Soft kick on 1 и 3',
      '  s("drums_bd ~ ~ drums_bd ~ ~ ~ ~").decay(.15).gain(0.20),',
      '  // Brush snare — backbeat на 2 и 4',
      '  s("~ ~ drums_sd ~ ~ ~ drums_sd ~").decay(.20).sustain(0.05).gain(0.16)',
      ')',
    ].join('\n'),
  },
  {
    // 808 classic — pure synthesis, no samples. Sine sweep kick + noise
    // snare + hpf hat. Droppable в любой live-coding сессии.
    id: '808-classic',
    name: '808 classic (synth)',
    artist: 'Tone-baked',
    score: [
      '// 808 classic — pure synthesis (sine sweep kick + noise snare + hpf hat)',
      'stack(',
      '  // Kick — паттерн 808 на 1 и «and»-of-2: bd ~ ~ bd ~ ~ bd ~',
      '  s("bd ~ ~ bd ~ ~ bd ~").s("sine").lpf(80).decay(0.4).sustain(0).gain(0.55),',
      '  // Snare — noise burst с band-pass (2 и 4 = backbeat)',
      '  s("~ drums_sd ~ drums_sd").s("white").hpf(1500).lpf(8000).decay(0.15).gain(0.40),',
      '  // Closed hat — off-beat 8ths (classic house/808)',
      '  s("~ ~ hh ~ ~ ~ hh ~").s("white").hpf(8000).decay(0.05).gain(0.22),',
      '  // Open hat — раз в cycle, long sustain',
      '  s("oh ~ ~ ~ ~ ~ ~ ~").s("white").hpf(8000).decay(0.25).gain(0.20),',
      '  // Sub bass с motion — 8 бит, octave bounce + fifth',
      '  note("<a1 ~ a1 ~ a1 e1 a1 ~>").s("sine").lpf(120).gain(0.45)',
      ')',
    ].join('\n'),
  },
  {
    // Analog bass — CC0 Moog sample bank (`synth:bass-*`). Steady 4-on-the-floor
    // with sub-octave motion + tape-stop whoosh at the end. Pitched down
    // from C2/E1/A1 recordings (Strudel handles transposition).
    id: 'analog-bass',
    name: 'Analog bass',
    artist: 'CC0 Moog',
    score: [
      '// Analog bass — CC0 Moog sample pack (synth:bass-*) + subtle kit + counter-bass motion',
      'stack(',
      '  // Main bass: roots+fifths+octaves с melodic motion (8 шагов через 4 аккорда)',
      '  note("<c2 c2 g1 c2 c2 c2 a1 c2>").s("synth_bass").gain(0.45).lpf(500),',
      '  // Counter-bass: octave-up chord-fifth motion',
      '  note("<e2 e2 c2 g1 e2 e2 a1 e2>").s("synth_bass").gain(0.18).lpf(800),',
      '  // Sub-bass sub-frequency через sine (octave below)',
      '  note("<c1 ~ c1 ~ c1 g1 c1 ~>").s("sine").lpf(80).gain(0.30),',
      '  // Soft kick on 1 и «and»-of-3',
      '  s("bd ~ ~ ~ bd ~ ~ bd").decay(.10).sustain(0).gain(0.28),',
      '  // Subtle closed hihat — 8ths',
      '  s("white*8").hpf(8000).decay(.03).sustain(0).gain(0.12),',
      '  // Brush snare accent на 4',
      '  s("~ ~ ~ ~ sd ~ ~ ~").decay(.12).gain(0.18)',
      ')',
    ].join('\n'),
  },
  {
    // 808-king — классический 808 beat через CC0 Freesound-сэмплы.
    // Банк `drums` регистрируется автоматически при первом eval.
    // kick 4-on-floor + snare backbeat + closed hat 8ths + clap on 7.
    id: '808-king',
    name: '808 king (samples)',
    artist: 'Freesound CC0',
    score: [
      '// 808 king (samples) — 4-on-floor + backbeat + clap fill + sub-bass with motion',
      'stack(',
      '  // Kick — каждый бит (4-on-floor)',
      '  s("drums_bd*4").gain(0.55),',
      '  // Snare — backbeat (2 и 4)',
      '  s("~ drums_sd ~ drums_sd").gain(0.40),',
      '  // Closed hat — 8-е ноты с лёгкой shuffle',
      '  s("drums_hh*8").swing(0.15).gain(0.22),',
      '  // Clap — на 7-м шаге как fill',
      '  s("~ ~ ~ ~ ~ ~ ~ drums_cp").gain(0.35),',
      '  // Sub-bass с melodic motion (4 аккорда через 8 бит — A1, A1, A1, E1 sub-octave)',
      '  note("<a1 a1 a1 a1 a2 e1 a1 a1>").s("sine").lpf(120).gain(0.30),',
      '  // Open hat accent на «and»-of-4',
      '  s("~ ~ ~ ~ ~ ~ ~ oh").decay(.20).gain(0.18)',
      ')',
    ].join('\n'),
  },
  {
    // Retro lead — CC0 Garzul Minimoog vibrating E-4 + G-4. Classic
    // 80s-style lead line with vibrato + delay.
    id: 'retro-lead',
    name: 'Retro lead',
    artist: 'CC0 Minimoog',
    score: [
      '// Retro lead (CC0 Minimoog) — lead line + octave echo + chord stab + bass motion',
      'stack(',
      '  // Lead line — iconic phrase E G E B A G E (16-step)',
      '  note("e4 ~ g4 ~ e5 ~ b4 ~ a4 g4 e4 b4 ~").s("synth_lead")',
      '    .gain(0.35).delay(.25).room(.4),',
      '  // Octave-down echo (двойная линия через полтакта)',
      '  note("~ ~ e3 ~ ~ ~ g3 ~ ~ ~ ~ e3 ~").s("synth_lead")',
      '    .gain(0.20).delay(.375).room(.4),',
      '  // Chord stab — Em9 → G → A → Em (4 аккорда, 8 бит каждый)',
      '  chord("<Em G A Em>").voicing().s("synth_pad").attack(.001).decay(.2).sustain(0).gain(0.10).room(.4),',
      '  // Bass — root с melodic motion (root, fifth, root, root, root, fifth, octave, root)',
      '  note("<e2 e2 b1 e2 e2 g2 e2 b1>").s("synth_bass").gain(0.25).lpf(400),',
      '  // Soft kick — backbeat minimal (1 и 3) с gain boost',
      '  s("bd ~ ~ ~ bd ~ ~ ~").decay(.10).sustain(0).gain(0.22),',
      '  // Closed hi-hat accents',
      '  s("~ ~ hh ~ ~ ~ hh ~").decay(.05).sustain(0).gain(0.15)',
      ')',
    ].join('\n'),
  },
  {
    // toms-funk — full funk groove with tom fills as transitions within kit.
    // Использует cc0 сэмплы tom-l / tom-m / tom-h + crash + ride.
    id: 'toms-funk',
    name: 'Toms funk (samples)',
    artist: 'Freesound CC0',
    score: [
      '// Toms funk (samples) — full funk groove с tom fills как transitions, CC0 Freesound',
      'stack(',
      '  // Kick на 1 и «and»-of-3 (funk pocket)',
      '  s("bd ~ ~ bd ~ ~ ~ ~ bd ~ bd ~ ~ ~ ~ bd").gain(0.45),',
      '  // Snare backbeat с ghost notes (funk triplet feel)',
      '  s("~ ~ sd ~ ~ ~ ~ sd ~ ~ ~ sd ~ sd ~ ~").gain(0.30),',
      '  // Hi-hat — 16ths с shuffle для groove',
      '  s("drums_hh*16").swing(0.3, 1/16).decay(.04).gain(0.18),',
      '  // Bass — root + fifth alternating (8 бит)',
      '  note("<a2 e2 a2 e2 a2 e2 a2 e2>").s("triangle").gain(0.35).lpf(500),',
      '  // Tom fill — low → mid → high по последней половине cycle (fill-in)',
      '  s("~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ drums_tom-l drums_tom-m drums_tom-h").gain(0.40),',
      '  // Crash accent на первом бите (downbeat mark)',
      '  s("drums_crash ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~").gain(0.25),',
      '  // Ride — bridge support в середине cycle',
      '  s("~ ~ ~ ~ ~ ~ ~ ~ drums_ride ~ ~ ~ ~ ~ ~ ~").gain(0.20)',
      ')',
    ].join('\n'),
  },
];

/**
 * Result of running a preset's score through Strudel's transpiler
 * in a sandbox. Used by the dev-time preset lint to surface warnings
 * (e.g. `n("note_name")` misuse, missing samples, etc.) without
 * firing the audio scheduler.
 */
export type PresetValidationResult = {
  readonly presetId: string;
  readonly warnings: readonly { level: 'warn' | 'error'; message: string }[];
  readonly elapsedMs: number;
  readonly error?: string;
};

/**
 * Run a preset's score through Strudel's transpiler in a sandbox and
 * collect `console.warn` / `console.error` calls emitted during
 * evaluation. Returns the captured diagnostics plus a thrown-error
 * message if the transpiler itself rejected the snippet.
 *
 * The transpiler and console are injected so tests can supply a mock
 * `console` (real `console.warn` would pollute test output) and a
 * stub `transpiler.evaluate` that does not require the audio
 * modules to be loaded.
 *
 * Throws nothing: if `transpiler.evaluate` rejects, the error message
 * is captured in `result.error` and `warnings` is empty.
 */
export const validatePreset = async (
  preset: Preset,
  opts: {
    transpiler: {
      evaluate: (code: string, transpiler: unknown) => Promise<unknown>;
      transpiler?: unknown;
    };
    console: Pick<Console, 'warn' | 'error'>;
  },
): Promise<PresetValidationResult> => {
  const warnings: { level: 'warn' | 'error'; message: string }[] = [];
  const realWarn = opts.console.warn;
  const realError = opts.console.error;
  const captureWarn: typeof opts.console.warn = (...args: unknown[]) => {
    warnings.push({ level: 'warn', message: args.map(String).join(' ') });
    realWarn.apply(opts.console, args);
  };
  const captureError: typeof opts.console.error = (...args: unknown[]) => {
    warnings.push({ level: 'error', message: args.map(String).join(' ') });
    realError.apply(opts.console, args);
  };
  opts.console.warn = captureWarn;
  opts.console.error = captureError;
  const startedAt = performance.now();
  try {
    await opts.transpiler.evaluate(preset.score, opts.transpiler.transpiler);
  } catch (err) {
    const elapsedMs = performance.now() - startedAt;
    return {
      presetId: preset.id,
      warnings: [],
      elapsedMs,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    opts.console.warn = realWarn;
    opts.console.error = realError;
  }
  const elapsedMs = performance.now() - startedAt;
  return {
    presetId: preset.id,
    warnings: Object.freeze(warnings),
    elapsedMs,
  };
};
