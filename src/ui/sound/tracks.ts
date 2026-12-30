/**
 * The music of the night. All tunes are original. Every track is built around D, A or G so the effects always fit.
 * Rhythms: maqsum (D T . T D . T .), saidi (D T . D D . T .), malfouf (D . . T . . T .), ayoub (D . . k D . T .), wahda (slow, one deep beat).
 */
import type { Section, Track } from './score'

export type TrackName = 'lobby' | 'think' | 'clash' | 'sneaky' | 'dance' | 'doodle' | 'break' | 'finale' | 'final10' | 'party'

const MAQSUM = 'D.T.k.T.D.k.T.k. DkT.kkTkD.kkT.kk D.T.k.T.D.kkT.kk DkT.kkTkD.k.Trkk'
const MAQSUM_SOFT = 'D...k.t.d...t.k. D...k.t.d.k.t...'
const SAIDI = 'D.T.k.D.D.k.T.k. DkT.kkD.DkkkT.kk'
const MALFOUF = 'D..T..T.D..T..Tk DkkTkkT.DkkTkkTk'
const AYOUB = 'D..kD.T.D..kD.T. D..kD.TkDk.kD.Tr'
const FILL = 'D.T.T.kkDDTrTrTT', FILL2 = 'D.TrT.TrDrTrTTDS', ROLL = 'trtrtrtrTrTrTTDS'
const RIQ = '7.3.6.3.7.3.6.34', RIQ_BUSY = '7343643473436454', TWO_FOUR = '....9.......9...', DABKE_CLAP = '9..9..9.9..9..9.'
const alt = (s: Section) => s.pass % 2 === 1

// ---------------------------------------------------------------- lobby: people arrive, the terrace fills
const L_A = `d4:2 -:1 eb4:1 f#4:2 g4 a4:3 g4:1 f#4:2 eb4 | f#4:3 g4:1 f#4:2 eb4 d4:4 -:4 | d4:2 -:1 eb4:1 f#4:2 g4 a4 bb4 a4 g4 | a4:3% g4:1 f#4:2 eb4 d4:4~ -:4
 | a4:3 a4:1 bb4:2 a4 c5:3 bb4:1 a4:2 g4 | bb4:3 bb4:1 a4:2 g4 a4:4% -:4 | g4:3 g4:1 a4:2 g4 f#4:3 g4:1 f#4:2 eb4 | d4:2 eb4:1 f#4 g4:2 f#4:1 eb4 d4:6 -:2`
const L_ANSWER = `-:16 | -:10 d5:1 eb5 f#5 g5 a5 bb5 | -:16 | -:10 a5:1 g5 f#5 g5 f#5 eb5 | -:16 | -:10 bb5:1 a5 g5 a5 g5 f#5 | -:16 | -:8 d5:2~ a5~ d6:4~`
const L_B = `d5:4 bb4:2 d5 g5:6 f5:2 | eb5:4 d5:2 c5 bb4:6 -:2 | d5:4 bb4:2 d5 f5:6 eb5:2 | d5:3 c5 bb4:2 c5:8
 | d5:4 bb4:2 d5 g5:6 a5:2 | bb5:4 a5:2 g5 g5:6 -:2 | eb5:3 g5 eb5:2 d5:3 c5 bb4:2 | a4:3 c5 bb4:2 a4:4 f#4:2 a4`
const L_B2 = `-:8 -:4 bb5:1 a5 g5 f5 | g5:4 -:4 g5:1 f5 eb5 d5 eb5:4 | -:8 -:4 d6:1 c6 bb5 a5 | bb5:4 -:4 a5:1 bb5 c6 bb5 a5:4
 | -:8 -:4 d6:1 c6 bb5 a5 | bb5:4 -:4 eb6:1 d6 c6 bb5 a5:4 | g5:2 a5 bb5 c6 d6 c6 bb5 a5 | f#5:2 g5 a5 bb5 a5:4 -:4`
const L_C = `d5:6 eb5:2 d5:4 bb4 | c5:6 d5:2 eb5:8 | f5:6 eb5:2 d5:4 c5 | d5:12 -:4 | g5:6 f5:2 eb5:4 d5 | eb5:6 d5:2 c5:8 | d5:4 eb5:2 f#5 g5:4 f#5:2 eb5 | d5:12 -:4`
const L_CA = 'D D D Eb,D Gm Gm,D Cm,D D', L_CB = 'Gm Eb Bb F Gm Eb Cm D', L_CC = 'Gm7 Cm7 F7 BbM7 EbM7 Cm7 D D'
const lobbyA = (s: Section, full: boolean) => {
  s.harmony(L_CA).darbuka(MAQSUM, { to: 7 }).darbuka(FILL, { from: 7 }).hit('riq', RIQ, { v: 0.9 })
  s.bass('R:5 -:1 8:2 R:4 5:2 8:2 R:5 -:1 5:2 R:4 -:2 <:2').hold('pad', { v: full ? 0.9 : 0.6, mid: 60 })
  const lead = alt(s) ? 'qan' : 'oud'
  s.tune(lead, L_A, { oct: alt(s) ? 12 : 0, with: full ? [[alt(s) ? 'oud' : 'qan', alt(s) ? 0 : 12, 0.65]] : [] })
  if (full) s.hit('clap', TWO_FOUR, { v: 0.8 }).hit('shake', '3.6.3.6.3.6.3.6.').tune('qan', L_ANSWER, { oct: 0, v: 0.75 })
}
const lobbyB = (s: Section, big: boolean) => {
  s.harmony(L_CB).darbuka(MAQSUM, { to: 7 }).darbuka(FILL2, { from: 7 }).hit('riq', RIQ_BUSY, { v: 0.8 }).hit('clap', TWO_FOUR).hit('kick', '9.......9.......', { v: 0.7 })
  s.bass('R:3 R:1 -:2 8:2 R:3 5:1 -:2 <:2').hold('pad', { mid: 62 }).hit('crash', '7' + '.'.repeat(127), { v: 0.6 })
  s.tune('str', L_B, { v: 0.95, slide: true, with: [['str', -12, 0.7], ['oud', 0, 0.55]] }).tune('qan', L_B2, { v: big ? 0.85 : 0.6 })
  if (big) s.hold('cho', { v: 0.8, mid: 67, notes: 3 }).arp('qan', '0.2.1.3.2.4.3.5.', { low: 62, v: 0.35 })
}
const lobby: Track = { bpm: 100, swing: 0.12, gain: 1, loop: 1, parts: [
  { bars: 8, play: (s) => {
    s.harmony('D D Eb D D D Cm,Eb D').hold('pad', { v: 0.9 }).hit('riq', '6.....3.5.....3.', { v: 0.7 }).bass('R:14 -:2', { v: 0.8 })
    s.tune('oud', `d4:4~ eb4:2 f#4 g4:4 f#4 | eb4:2 f#4 eb4 d4:4 -:6 | g4:4~ a4:2 bb4 a4:4 g4 | f#4:2 g4 f#4 eb4 d4:4 -:4`)
    s.tune('oud', `d4:2 -:1 eb4:1 f#4:2 g4 a4:4 -:4 | -:8 a4:1 bb4 a4 g4 f#4 g4 f#4 eb4 | g4:3 a4:1 g4:2 f#4 eb4:4 f#4 | d4:4 -:4 d4:2 a4 d5 -`, { from: 4 })
    s.darbuka(MAQSUM_SOFT, { from: 4, to: 7, v: 0.8 }).darbuka(FILL, { from: 7, v: 0.9 }).hit('swell', '9', { from: 7, to: 7.0625, v: 0.5 })
  } },
  { bars: 8, play: (s) => lobbyA(s, false) },
  { bars: 8, play: (s) => lobbyA(s, true) },
  { bars: 8, play: (s) => lobbyB(s, false) },
  { bars: 8, play: (s) => { // drums and clapping hands, with the bass riff
    s.harmony('D').bass('R:1 -:1 R:1 -:1 8:2 7:2 R:2 -:2 5:2 7:2').darbuka('D.T.k.T.D.k.T.k. TrTrT.TkD.TkTkS.', { to: 6 }).darbuka('DDT.DDT.DDTrTrTT', { from: 6, to: 7 }).darbuka(ROLL, { from: 7 })
    s.hit('clap', '9...9...9...9.9.', { v: 0.7 }).hit('riq', RIQ_BUSY).hit('clap', DABKE_CLAP, { from: 4, v: 0.55 }).hit('daf', '9.......9.......', { v: 0.7 })
    s.tune('oud', `-:16 | -:8 d4:1 eb4 f#4 g4 f#4:2 eb4 | -:16 | -:8 a4:1 bb4 a4 g4 f#4:2 eb4 | -:16 | -:8 d5:1 c5 bb4 a4 g4:2 f#4 | d4:1 eb4 f#4 g4 a4 bb4 a4 g4 f#4 g4 a4 g4 f#4 eb4 f#4 eb4 | d4:4~ a4:4~ d5:8~`, { v: 0.9 })
  } },
  { bars: 8, play: (s) => { // the breeze from the sea
    s.harmony(L_CC).hold('pad').arp('ep', '0...2...1...3...', { low: 58, v: 0.75, len: 8 }).bass('R:10 -:2 5:4', { v: 0.85 })
    s.darbuka('D.....t.k.d.t.k.', { v: 0.7, to: 7 }).darbuka(FILL, { from: 7, v: 0.85 }).hit('shake', '4.2.6.2.4.2.6.24', { v: 0.8 })
    if (alt(s)) s.tune('str', L_C, { v: 0.6, slide: true }); else s.tune('nay', L_C, { slide: true })
    s.tune('oud', `-:16 | -:8 g4:1 a4 bb4 c5 d5:4 | -:16 | -:4 bb4:2 a4 f4 d4 f4 a4 | -:16 | -:8 c5:1 bb4 a4 g4 f4:2 eb4 | -:16 | -:4 d4:1 eb4 f#4 g4 a4:2 bb4 a4:4~`, { v: 0.7 })
  } },
  { bars: 8, play: (s) => lobbyA(s, true) },
  { bars: 8, play: (s) => lobbyB(s, true) },
] }

// ---------------------------------------------------------------- think: light and curious, leaves room for the host's voice
const T_P = 'GM7 A F#m7 Bm7 GM7 A D D', T_Q = 'Em7 A7 DM7 Bm7 Em7 F#m7 GM7 A'
const T_M = `-:4 b4:1 d5 f#5:2 e5:4 - | -:4 c#5:2 e5 a5:4 - | -:4 a4:1 c#5 e5:2 c#5:4 - | -:4 d5:2 f#5 b5 -:6 | b5:3 a5:1 g5:2 f#5 d5:4 - | e5:3 f#5:1 e5:2 c#5 a4:4 - | -:4 f#5:1 g5 a5:2 d5:4 - | -:16`
const T_O = `e4:4 g4:2 f#4 e4:6 -:2 | c#4:4 e4:2 d4 c#4:6 -:2 | d4:4 f#4:2 a4 f#4:6 -:2 | b3:4 d4:2 f#4 d4:6 -:2 | e4:3 f#4:1 g4:2 b4 a4:4 g4 | f#4:3 g4:1 a4:2 c#5 b4:4 a4 | g4:4 b4 d5:8 | c#5:4 b4:2 a4 e4:4 -`
const K1 = '0.2.1.3.2...4.2.', K2 = '0..2..3.4..2..1.', K3 = '0...3...1.2.4...'
const thinkBed = (s: Section, kal: string, o: { bass?: string; clock?: boolean; soft?: boolean } = {}) => {
  s.arp('kal', kal, { low: 62, v: 0.8 }).bass(o.bass ?? 'R:3 -:5 R:2 -:2 5:2 -:2', { v: 0.85 }).hit('shake', '3.6.3.6.3.6.3.64', { v: o.soft ? 0.5 : 0.75 })
  if (o.clock) s.hit('wood', '7...4...6...4...', { v: 0.5, n: 0 }).hit('wood', '..3...3...3...3.', { v: 0.4, n: 1 })
}
const think: Track = { bpm: 94, swing: 0.1, gain: 1.72, loop: 0, parts: [
  { bars: 8, play: (s) => { s.harmony(T_P); thinkBed(s, K1, { clock: true }); s.hold('pad', { from: 4, v: 0.7 }) } },
  { bars: 8, play: (s) => { s.harmony(T_P); thinkBed(s, K1); s.tune(alt(s) ? 'cel' : 'mar', T_M, { v: 0.85 }).hold('pad', { v: 0.7 }).hit('snap', TWO_FOUR, { v: 0.6 }).darbuka('d..k..t.d..k..t.', { v: 0.5 }) } },
  { bars: 8, play: (s) => { s.harmony(T_Q); thinkBed(s, K2, { bass: 'R:6 -:2 5:2 -:2 8:2 -:2' }); s.tune('oud', T_O, { v: 0.8 }).hold('pad', { v: 0.8 }).darbuka('d..k..t.d..k..tk', { v: 0.5 }) } },
  { bars: 8, play: (s) => { s.harmony('Bm7 Bm7 GM7 GM7 Em7 Em7 A7sus A7'); s.bass('R:2 -:6 8:2 -:6', { v: 1 }).hit('wood', '7...4...6...4...', { v: 0.55, n: 0 }).hit('wood', '..3...3...3...3.', { v: 0.4, n: 1 }).arp('pizz', '....2.......3.1.', { low: 64, v: 0.95, len: 2 }).arp('kal', '0.......2.......', { low: 62, v: 0.7 }).arp('cel', '..............5. ................', { low: 69, v: 0.5 }).hold('pad', { from: 4, v: 0.7 }) } },
  { bars: 8, play: (s) => { s.harmony(T_P); thinkBed(s, K3, { bass: 'R:4 -:2 R:2 -:4 5:2 -:2' }); s.tune('qan', T_M, { v: 0.7 }).hit('snap', TWO_FOUR, { v: 0.6 }).hit('riq', '5.2.4.2.5.2.4.23', { v: 0.6 }).hold('ep', { v: 0.6, mid: 64 }).darbuka('d..k..t.d..k..t.', { v: 0.55 }) } },
  { bars: 8, play: (s) => { s.harmony(T_Q); thinkBed(s, K1, { soft: true }); s.hold('pad', { v: 0.9 }).tune('nay', `b4:8 g4 | a4:12 -:4 | f#4:8 a4 | b4:12 -:4 | g4:4 b4 e5:8 | c#5:8 a4 | b4:6 a4:2 g4:4 b4 | a4:12 -:4`, { v: 0.55, oct: 12, slide: true }) } },
  { bars: 8, play: (s) => { s.harmony(T_P); thinkBed(s, K2, { clock: true }); s.tune('mar', T_M, { v: 0.8, with: [['pizz', -12, 0.7]] }).hold('pad', { v: 0.7 }).darbuka('d..k..t.d.k...tk', { v: 0.55 }).hit('snap', TWO_FOUR, { v: 0.6 }) } },
] }

// ---------------------------------------------------------------- clash: quick, generations against each other
const C_A = `d5:2 d5:1 e5 f5:2 e5 d5 a4 d5:4 | -:2 d5:1 e5 f5:2 g5 a5:3 g5:1 f5:2 e5 | d5:2 d5:1 f5 bb5:2 a5 g5 f5 g5:4 | a5:2 g5:1 f5 e5:2 c#5 e5:4 - | g5:2 g5:1 a5 bb5:2 a5 g5 d5 g5:4 | f5:2 f5:1 g5 a5:2 g5 f5 d5 a5:4 | bb5:3 a5:1 g5:2 f5 e5 f5 g5 e5 | f5:2 e5:1 d5 c#5:2 e5 d5:4 -`
const C_CALL = `a4:2 a4:1 bb4 c#5:2 d5 c#5:4 - | -:16 | bb4:2 bb4:1 c#5 d5:2 f5 d5:4 - | -:16 | d5:2 d5:1 e5 f5:2 g5 f5:4 - | -:16 | f5:2 e5:1 d5 e5:2 d5:1 c#5 d5:2 c#5:1 bb4 c#5:2 bb4 | a4:2 - a4 - a4:4 -`
const C_REPLY = `-:16 | -:4 e5:1 f5 g5 f5 e5 d5 c#5 d5 c#5 bb4 a4:2 | -:16 | -:4 c#5:1 d5 e5 f5 g5 a5 g5 f5 e5:4 | -:16 | -:4 e5:1 d5 c#5 d5 e5:2 g5 f5 e5 | f5:2 e5:1 d5 e5:2 d5:1 c#5 d5:2 c#5:1 bb4 c#5:2 bb4 | a4:2 - a5 - a5:4 -`
const C_C = `f5:2 d5:1 f5 bb5:4 a5:2 g5 f5:4 | g5:2 e5:1 g5 c6:4 bb5:2 a5 g5:4 | a5:2 f5:1 a5 d6:4 c6:2 bb5 a5:4 | f5:2 a5 d6 a5 f5:4 - | d6:3 c6:1 bb5:2 a5 bb5:4 f5 | c6:3 bb5:1 a5:2 g5 a5:4 e5 | a5:2 g5:1 f5 a5:2 c6 f5:4 a5 | a5:2 g5 e5 c#5 a5:4 -`
const C_CHA = 'Dm Dm Bb A Gm Dm Bb,A A,Dm', C_CHB = 'A A Bb A Gm A Bb A'
const clashBeat = (s: Section, last = FILL2) => s.darbuka('D.TkkkTkD.kkTkkk DkT.kkTkDDkkTkTk', { to: 7 }).darbuka(last, { from: 7 }).hit('kick', '9...9...9...9...', { v: 0.85 }).hit('hat', '..7...7...7...74', { v: 0.8 }).hit('riq', RIQ_BUSY, { v: 0.6 })
const BASS16 = 'R:1 -:1 R:2 8:1 -:1 R:2 -:2 R:2 5:2 8:2'
const clash: Track = { bpm: 126, gain: 0.93, loop: 0, parts: [
  { bars: 8, play: (s) => { s.harmony('Dm Dm Bb A Dm Dm Bb A'); clashBeat(s, FILL); s.bass(BASS16).arp('qan', '0121 3212 0121 4321', { low: 62, v: 0.6, len: 1.5 }).hit('crash', '7' + '.'.repeat(127), { v: 0.6 }).stab('brs', '9..5..7.........', { from: 4, v: 0.7, mid: 66 }).hit('clap', TWO_FOUR, { v: 0.8, from: 4 }) } },
  { bars: 8, play: (s) => { s.harmony(C_CHA); clashBeat(s); s.bass(BASS16).tune(alt(s) ? 'qan' : 'oud', C_A, { with: [['str', 0, 0.55]] }).hit('clap', TWO_FOUR, { v: 0.8 }).hold('pad', { v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(C_CHA); clashBeat(s); s.bass(BASS16).tune('str', C_A, { v: 0.95, with: [['str', -12, 0.65], ['qan', 0, 0.7]] }).hit('clap', TWO_FOUR, { v: 0.9 }).stab('brs', '9.....7.........', { v: 0.7, mid: 62 }).hit('crash', '7' + '.'.repeat(127), { v: 0.5 }) } },
  { bars: 8, play: (s) => { s.harmony(C_CHB).darbuka(SAIDI, { to: 7 }).darbuka(ROLL, { from: 7 }).hit('kick', '9.....9.9.......', { v: 0.85 }).hit('riq', RIQ_BUSY, { v: 0.7 }).hit('clap', TWO_FOUR, { v: 0.8 }).bass('R:2 -:4 R:2 R:3 -:1 5:2 8:2').tune('brs', C_CALL, { v: 0.9, with: [['brs', -12, 0.6]], short: 0.85 }).tune('qan', C_REPLY, { with: [['oud', -12, 0.7]] }) } },
  { bars: 8, play: (s) => { // the crowd holds its breath
    s.harmony('Dm Dm Dm Dm Gm Gm A A').bass('R:2 -:6 R:2 -:6', { to: 4 }).bass(BASS16, { from: 4 }).hit('wood', '7.4.7.4.7.4.7.4.', { v: 0.6 }).darbuka('D.k.k.T.D.k.T.k. D.k.k.T.kkT.TrTr', { to: 6, v: 0.85 }).darbuka('DrTrDrTr', { from: 6, to: 7 }).darbuka(ROLL, { from: 7 }).hit('clap', '....9.......9.9.', { v: 0.7 }).hit('kick', '9...9...9...9...', { from: 4, v: 0.75 })
    s.tune('pizz', `d4:2 - f4 - a4 - f4 - | d4:2 - f4 - bb4 - a4 - | d4:2 - f4 - a4 - d5 - | c5:2 - bb4 - a4 - f4 - | g4:2 - bb4 - d5 - bb4 - | g4:2 bb4 d5 bb4 g5 d5 bb4 d5 | a4:2 c#5 e5 c#5 a5 e5 c#5 e5 | a5:1 g5 f5 e5 d5 c#5 d5 e5 a4:8`, { v: 0.9 }).hit('swell', '9', { from: 6.8, to: 6.8125, v: 0.6 })
  } },
  { bars: 8, play: (s) => { s.harmony('Bb C Dm Dm Bb C F A'); clashBeat(s); s.bass(BASS16).tune('str', C_C, { slide: true, with: [['str', -12, 0.65], ['oud', 0, 0.6]] }).hold('pad').hit('clap', TWO_FOUR, { v: 0.9 }).stab('brs', '9.............7.', { v: 0.6, mid: 62 }).hit('crash', '8' + '.'.repeat(127), { v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(C_CHA); clashBeat(s); s.bass(BASS16).tune('mij', C_A, { v: 0.75, short: 0.92, with: [['oud', -12, 0.7]] }).hit('clap', DABKE_CLAP, { v: 0.6 }).hold('pad', { v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(C_CHB).darbuka(MALFOUF, { to: 7 }).darbuka(FILL2, { from: 7 }).hit('kick', '9...9...9...9...', { v: 0.8 }).hit('riq', RIQ_BUSY, { v: 0.7 }).hit('clap', TWO_FOUR, { v: 0.8 }).bass('R:3 5:3 8:2 R:3 5:3 8:2').tune('oud', C_CALL, { with: [['str', 0, 0.5]] }).tune('qan', C_REPLY).stab('brs', '................ 9..9..9.........', { v: 0.55, mid: 64 }) } },
] }

// ---------------------------------------------------------------- sneaky: tiptoeing around with a fake answer
const S_A = `a4:2 - c5 - b4:1 c5 b4:2 bb4 - | a4:2 - e4 - a4:4 - | d5:2 - f5 - e5:1 f5 e5:2 eb5 - | d5:2 - b4 g#4 e4:4 - | a4:2 - c5 - b4:1 c5 b4:2 bb4 - | a4:2 - c5 - f5:4 - | e5:2 d5 c5 b4 g#4 b4 d5 f5 | e5:2 - c5 - a4 - a3 -`
const S_B = `-:2 a5:1 - e5:2 - c5 - e5 - | -:2 a5:1 - e5:2 - c5:4 - | -:2 a5:1 - f#5:2 - d5 - f#5 - | -:2 a5:1 - f5:2 - c5:4 - | -:2 g#5:1 - e5:2 - b4 - e5 - | d5:2 - c5 - b4 - g#4 - | a4:2 b4 c5 d5 eb5 e5 g#5 b5 | a5:2 -:6 a4:2 -:6`
const S_CA = 'Am Am Dm E7 Am F E7 Am', S_CB = 'Am Am/G D/F# F E7 E7 Am,E7 Am'
const TIPTOE = 'R:2 -:2 5:2 -:2'
const sneaky: Track = { bpm: 98, swing8: 0.62, gain: 1.5, loop: 0, parts: [
  { bars: 8, play: (s) => { s.harmony(S_CA).bass(TIPTOE, { i: 'pizz', low: 40, v: 1 }).bass('R:2 -:14', { v: 0.6 }).hit('snap', TWO_FOUR, { v: 0.9 }).hit('shake', '..3...3...3...35', { v: 0.7, from: 4 }).tune('pizz', S_A, { from: 0, v: 0.95 }) } },
  { bars: 8, play: (s) => { s.harmony(S_CB).bass(TIPTOE, { i: 'pizz', low: 40 }).bass('R:4 -:12', { v: 0.7 }).hit('snap', TWO_FOUR, { v: 0.9 }).hit('shake', '..4...4...4...45', { v: 0.7 }).tune('mar', S_B, { v: 0.85 }).tune('pizz', `-:16 | -:8 -:2 e4:1 - c4:2 - | -:16 | -:8 -:2 c5:1 - a4:2 - | -:16 | -:16 | -:16 | -:16`, { v: 0.7 }) } },
  { bars: 8, play: (s) => { s.harmony(S_CA).bass(TIPTOE, { i: 'pizz', low: 40 }).bass('R:3 -:5 5:3 -:5', { v: 0.75 }).hit('snap', TWO_FOUR, { v: 0.8 }).darbuka('d...k.t.d.k.t...', { v: 0.65 }).hit('riq', '..3...3...3...3.', { v: 0.6 }).tune('oud', S_A, { oct: -12, v: 0.95 }).tune('cel', S_A, { oct: 12, v: 0.4 }).hold('pad', { v: 0.55 }) } },
  { bars: 8, play: (s) => { // freeze... nobody moves
    s.harmony('Am Am Am E7 Dm Dm E7 E7').bass('R:2 -:2 8:2 -:2 R:2 -:6', { i: 'pizz', low: 40, to: 3 }).hit('wood', '7.......5.......', { v: 0.6, to: 3 }).tune('cel', `-:16 | -:8 e6:1 f6 e6 f6 e6 f6 e6:2 | -:16 | -:16 | -:16 | -:8 a5:1 b5 a5 b5 a5 b5 a5:2 | -:16 | -:16`, { v: 0.55 })
    s.tune('pizz', `-:16 | -:16 | -:16 | -:12 g#4:2 b4 | d5:2 - a4 - f4 - a4 - | d5:2 - a4 - f4:4 - | e4:2 - g#4 - b4 - d5 - | e5:1 f5 e5 d5 b4 d5 b4 g#4 e4:4 -`, { v: 0.95 }).bass(TIPTOE, { i: 'pizz', low: 40, from: 4 }).hit('snap', TWO_FOUR, { v: 0.9, from: 4 }).hold('pad', { from: 4, v: 0.5 }).darbuka('t', { from: 3, to: 3.0625, v: 0.9 })
  } },
  { bars: 8, play: (s) => { s.harmony(S_CB).bass('R:3 -:1 8:2 -:2 R:2 -:2 5:2 -:2').hit('snap', TWO_FOUR, { v: 0.9 }).darbuka('d..kt.k.d..kt...', { v: 0.7 }).hit('riq', '4.3.4.3.4.3.4.35', { v: 0.6 }).tune('oud', S_B, { v: 0.9 }).tune('mar', S_B, { oct: -12, v: 0.55 }).hold('ep', { v: 0.55, mid: 62 }) } },
  { bars: 8, play: (s) => { s.harmony(S_CA).bass(TIPTOE, { i: 'pizz', low: 40 }).bass('R:3 -:5 5:3 -:5', { v: 0.75 }).hit('snap', TWO_FOUR, { v: 0.9 }).darbuka('d...k.t.d.k.t.k.', { v: 0.7 }).tune('nay', S_A, { v: 0.6, oct: 0, short: 0.6 }).tune('pizz', S_A, { v: 0.8 }).stab('pizz', '................ ..........7.7...', { mid: 69, v: 0.6 }) } },
] }

// ---------------------------------------------------------------- dance: strut to the stage. Starts with a bang.
const N_A = `d5:1 - d5 eb5 f#5:2 g5 a5 - a5 bb5 | a5:2 g5:1 a5 g5:2 f#5 eb5 f#5 d5 - | c5:1 - c5 d5 eb5:2 f#5 g5 - g5 a5 | g5:2 f#5:1 g5 f#5:2 eb5 d5:4 - | d5:1 - d5 eb5 f#5:2 g5 a5 - c6 bb5 | a5:2 bb5:1 a5 g5:2 a5:1 g5 f#5:2 g5 a5 - | g5:2 g5:1 a5 bb5:2 a5 g5 f#5 eb5 f#5 | d5:2 - d5 - d5:4 -`
const N_B = `f#5:3 f#5:1 g5:2 a5 f#5:4 d5 | g5:3 g5:1 a5:2 b5 g5:4 d5 | a5:3 a5:1 b5:2 a5 g5 f#5 e5:4 | f#5:2 a5 g5 e5 d5:4 - | f#5:3 f#5:1 g5:2 a5 f#5:4 d5 | g5:3 g5:1 a5:2 b5 d6:4 b5 | a5:2 b5 c#6 b5 a5 g5 f#5 e5 | d5:2 d5 a5 a5 d6:4 -`
const danceBeat = (s: Section, last = FILL) => s.darbuka(SAIDI, { to: 7 }).darbuka(last, { from: 7 }).hit('kick', '9.....7.9.......', { v: 0.9 }).hit('clap', TWO_FOUR).hit('riq', RIQ_BUSY, { v: 0.75 })
const STRUT = 'R:2 -:1 R:1 8:2 R:2 -:2 7:2 8:2 5:2'
const dance: Track = { bpm: 113, swing: 0.1, gain: 0.92, loop: 0, parts: [
  { bars: 8, play: (s) => { s.harmony('D D Cm D D Gm Cm D'); danceBeat(s); s.hit('crash', '9' + '.'.repeat(127)).hit('hit', '9' + '.'.repeat(127), { v: 0.6 }).bass(STRUT).tune('str', N_A, { with: [['str', -12, 0.7], ['oud', 0, 0.6]], slide: true }).stab('brs', '................ ........9.9.....', { v: 0.75, mid: 64 }) } },
  { bars: 8, play: (s) => { s.harmony('D D Cm D D Gm Cm D'); danceBeat(s, FILL2); s.bass(STRUT).tune(alt(s) ? 'qan' : 'mij', N_A, { v: alt(s) ? 1 : 0.8, with: [['oud', -12, 0.75]] }).hold('pad', { v: 0.7 }).stab('str', '9.......9.......', { v: 0.32, mid: 69, len: 6 }) } },
  { bars: 8, play: (s) => { s.harmony('D G A D D G A D'); danceBeat(s); s.hit('crash', '7' + '.'.repeat(127), { v: 0.7 }).bass('R:3 5:1 -:2 8:2 R:3 3:1 5:2 <:2').tune('brs', N_B, { v: 0.85, short: 0.9, with: [['str', 0, 0.6]] }).hold('pad').arp('qan', '0123 4321 2345 4321', { low: 62, v: 0.45, len: 2 }) } },
  { bars: 8, play: (s) => { // everyone on the drum
    s.harmony('D').bass('R:2 -:4 R:2 -:8').darbuka('D.T.k.D.D.k.T.k. TrT.TrT.D.TrTrS.', { to: 6 }).darbuka('DrTrDrTr', { from: 6, to: 7 }).darbuka(ROLL, { from: 7 }).hit('daf', '9.....7.9.......', { v: 0.9 }).hit('clap', '9...9...9.9.9...', { v: 0.8 }).hit('riq', RIQ_BUSY).hit('hey', '................ ............9...', { v: 0.7 })
    s.tune('oud', `-:16 | d4:1 eb4 f#4 g4 a4:2 f#4 -:8 | -:16 | a4:1 bb4 a4 g4 f#4:2 eb4 -:8 | -:16 | d5:1 c5 bb4 a4 g4:2 f#4 -:8 | -:16 | -:16`)
  } },
  { bars: 8, play: (s) => { s.harmony('Gm F Eb D Gm F Eb D'); danceBeat(s, FILL2); s.bass(STRUT).tune('str', `g5:3 g5:1 a5:2 bb5 a5 g5 d5:4 | f5:3 f5:1 g5:2 a5 g5 f5 c5:4 | eb5:3 eb5:1 f5:2 g5 bb5 a5 g5:4 | f#5:2 g5 a5 bb5 a5:4 - | bb5:3 bb5:1 a5:2 g5 a5 bb5 d6:4 | c6:3 c6:1 bb5:2 a5 g5 a5 f5:4 | g5:2 bb5 a5 g5 f5 eb5 g5:4 | a5:2 - a5 - f#5:4 -`, { slide: true, with: [['str', -12, 0.7], ['qan', 0, 0.6]] }).hold('pad').hit('crash', '7' + '.'.repeat(127), { v: 0.7 }) } },
  { bars: 8, play: (s) => { s.harmony('D G A D D G A D'); danceBeat(s); s.bass('R:3 5:1 -:2 8:2 R:3 3:1 5:2 <:2').tune('oud', N_B, { with: [['qan', 0, 0.7]] }).stab('brs', '..........9.9... ................', { v: 0.6, mid: 66 }).hold('cho', { v: 0.6, mid: 67, notes: 3 }) } },
] }

// ---------------------------------------------------------------- doodle: everybody draws badly
const O_A = `f#5:2 a5 d6 a5 b5:3 a5:1 f#5:4 | g5:2 b5 d6 b5 a5:6 -:2 | e5:2 g5 b5 g5 a5:3 g5:1 e5:4 | f#5:2 e5 d5 e5 a4:4 - | f#5:2 a5 d6 a5 b5:3 a5:1 f#5:4 | g5:2 b5 d6 e6 d6:6 -:2 | b5:3 a5:1 g5:2 e5 a5 g5 f#5 e5 | d5:4 a5:2 a5 d6:4 -`
const O_B = `b4:1 - d5 - g5:2 d5 b4 d5 g5:4 | a4:1 - d5 - f#5:2 d5 a4 d5 f#5:4 | b4:1 - d5 - g5:2 b5 a5 g5 b5:4 | a5:2 f#5 d5 f#5 a5:4 - | g5:2 e5 b4 e5 g5:4 b5 | f#5:2 d5 b4 d5 f#5:4 b5 | g5:1 a5 b5:2 d6 b5 g5 b5 d6:4 | c#6:2 a5 e5 a5 c#6:4 -`
const O_CA = 'D G Em A D G Em,A D', O_CB = 'G D G D Em Bm G A'
const OOMPAH = 'R:2 -:2 5:2 -:2'
const doodleBeat = (s: Section, v = 0.8) => s.darbuka('D..k..T.d..k..T. D..k..T.d..kT.T.', { v }).hit('shake', '3.6.3.6.3.6.3.64', { v: 0.8 }).hit('wood', '....7.......7.5.', { v: 0.5 })
const doodle: Track = { bpm: 116, swing: 0.16, gain: 1.42, loop: 0, parts: [
  { bars: 8, play: (s) => { s.harmony(O_CA).bass(OOMPAH, { v: 0.9 }); doodleBeat(s, 0.7); s.stab('pizz', '..6...6...6...6.', { mid: 66, v: 0.65 }).tune('mar', O_A, { v: 0.9 }) } },
  { bars: 8, play: (s) => { s.harmony(O_CA).bass(OOMPAH, { v: 0.9 }); doodleBeat(s); s.stab('pizz', '..6...6...6...6.', { mid: 66, v: 0.65 }).tune('whi', O_A, { v: 0.75, slide: true, short: 0.92 }).tune('mar', `-:16 | -:10 f#5:1 g5 a5:2 f#5 | -:16 | -:8 a4:2 c#5 e5 a5 | -:16 | -:8 -:2 b5:1 a5 g5:2 b5 | -:16 | -:16`, { v: 0.7 }) } },
  { bars: 8, play: (s) => { s.harmony(O_CB).bass(OOMPAH, { v: 0.9 }); doodleBeat(s); s.tune('pizz', O_B, { with: [['mar', 0, 0.55]] }).stab('ep', '..5...5...5...5.', { mid: 66, v: 0.6 }).hit('riq', '..5...5...5...55', { v: 0.6 }) } },
  { bars: 8, play: (s) => { // a small clumsy waltz of objects falling over
    s.harmony('Bm F#m G D Em D A A').bass('R:4 -:4 R:4 -:4', { v: 0.8 }).hit('wood', '7..5..7.5..7..5.', { v: 0.6 }).hit('snap', TWO_FOUR, { v: 0.7 }).arp('kal', '0.1.2.3.4.3.2.1.', { low: 62, v: 0.75 }).tune('cel', `-:8 f#6:2 d6 b5 - | -:8 c#6:2 a5 f#5 - | -:8 b5:2 g5 d5 - | -:8 a5:2 f#5 d5 - | -:8 g5:2 b5 e6 - | -:8 f#5:2 a5 d6 - | e5:1 a5 c#6 e6 c#6 a5 e5 a5 c#6:4 - | a5:2 - a5 - a5:1 b5 c#6 e6 -:4`, { v: 0.55 })
  } },
  { bars: 8, play: (s) => { s.harmony(O_CA).bass('R:3 5:1 -:2 8:2 R:2 -:2 5:2 -:2', { v: 0.9 }); doodleBeat(s, 0.95); s.hit('clap', TWO_FOUR, { v: 0.6 }).stab('pizz', '..6...6...6...6.', { mid: 66, v: 0.6 }).tune('qan', O_A, { v: 0.85, with: [['whi', 0, 0.4]] }).hold('pad', { v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(O_CB).bass(OOMPAH, { v: 0.9 }); doodleBeat(s); s.tune('oud', O_B, { v: 0.95 }).tune('whi', `-:12 d6:1 b5 d6:2 | -:12 d6:1 a5 d6:2 | -:16 | -:8 -:4 a5:1 b5 c#6:2 | -:12 e6:1 b5 e6:2 | -:12 d6:1 b5 d6:2 | -:16 | -:12 e6:2 a5`, { v: 0.5 }).hit('clap', TWO_FOUR, { v: 0.6 }).hold('pad', { v: 0.6 }) } },
] }

// ---------------------------------------------------------------- break: food, a breeze, old friends talking
const B_P = 'Dm9 Gm9 C9 FM7 BbM7 Gm7 A7sus A7', B_Q = 'BbM7 C Am7 Dm7 Gm7 C7 FM7 A7'
const B_N = `a4:6 d5:2 f5:4 e5 | d5:6 c5:2 bb4:8 | g4:4 bb4 e5:6 d5:2 | c5:12 -:4 | d5:6 f5:2 a5:4 g5 | f5:6 g5:2 d5:8 | e5:4 d5 e5 a5 | c#5:12 -:4`
const B_O = `d5:4 f5:2 d5 a4:6 -:2 | c5:4 e5:2 c5 g4:6 -:2 | a4:2 c5 e5:4 g5 e5 | f5:4 e5:2 d5 a4:6 -:2 | bb4:4 d5:2 f5 d5:6 -:2 | e5:4 d5:2 c5 bb4:4 g4 | a4:4 c5 f5:6 -:2 | e5:4 c#5 a4:6~ -:2`
const wahda = (s: Section, v = 0.7) => s.darbuka('D..k..t.k.d.t.k. D..k.kt.k.d.t...', { v }).hit('shake', '3.2.5.2.3.2.5.23', { v: 0.7 })
const chill: Track = { bpm: 80, swing: 0.2, gain: 1.58, loop: 0, parts: [
  { bars: 8, play: (s) => { s.harmony(B_P).hold('ep', { v: 0.75, mid: 62 }).bass('R:7 -:1 R:2 5:4 -:2', { v: 0.8 }).hit('shake', '3.2.5.2.3.2.5.23', { v: 0.6, from: 2 }).tune('oud', `-:2 d4 f4 a4 c5:3 a4:1 f4:4 | -:2 d4 g4 bb4 a4:6 -:2 | -:2 e4 g4 bb4 d5:3 bb4:1 g4:4 | -:2 c4 f4 a4 e4:6 -:2 | -:2 d4 f4 a4 bb4:3 a4:1 f4:4 | -:2 d4 g4 bb4 d5:6 -:2 | e4:2 a4 d5 e5 d5:4 a4 | c#5:2 a4 g4 e4 a4:4~ -:4`, { v: 0.8 }).darbuka('D..k..t.k.d.t.k.', { from: 4, v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(B_P).hold('pad', { v: 0.9 }).arp('ep', '0..2..3.1..2..4.', { low: 58, v: 0.55, len: 6 }).bass('R:7 -:1 R:2 5:4 -:2', { v: 0.85 }); wahda(s); s.tune(alt(s) ? 'str' : 'nay', B_N, { slide: true, v: alt(s) ? 0.6 : 0.95 }) } },
  { bars: 8, play: (s) => { s.harmony(B_Q).hold('ep', { v: 0.7, mid: 62 }).bass('R:6 5:2 8:4 5:2 <:2', { v: 0.85 }); wahda(s, 0.8); s.tune(alt(s) ? 'qan' : 'oud', B_O, { v: 0.9 }).hit('snap', TWO_FOUR, { v: 0.6 }).hold('pad', { v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(B_Q).hold('pad').hold('ep', { v: 0.6 }).bass('R:6 5:2 8:4 5:2 <:2', { v: 0.85 }); wahda(s, 0.8); s.tune('nay', B_O, { slide: true, v: 0.75 }).tune('qan', `-:12 a5:1 g5 f5 e5 | -:12 g5:1 f5 e5 d5 | -:16 | -:12 a5:1 f5 d5:2 | -:12 d5:1 f5 g5 bb5 | -:16 | -:12 c6:1 a5 f5 c5 | -:8 a5:4~ -:4`, { v: 0.55 }).hit('snap', TWO_FOUR, { v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony('Dm9 Dm9 BbM7 BbM7 Gm9 Gm9 A7sus A7').hold('pad', { v: 0.9 }).bass('R:12 -:4', { v: 0.8 }).arp('kal', '0.2.4.3.5.4.2.1.', { low: 57, v: 0.85 }).tune('cho', `a4:16 | f4:8 g4 | f4:16 | d4:8 f4 | g4:16 | bb4:8 a4 | a4:16 | g4:8 e4`, { v: 0.7 }).darbuka('d.....t.........', { from: 4, v: 0.6 }) } },
  { bars: 8, play: (s) => { s.harmony(B_P).hold('ep', { v: 0.7 }).bass('R:3 -:3 R:2 5:4 8:2 <:2', { v: 0.9 }); wahda(s, 0.85); s.hit('riq', '4.2.5.2.4.2.5.23', { v: 0.6 }).tune('oud', B_N, { v: 0.9, with: [['qan', 0, 0.4]] }).hold('pad', { v: 0.6 }).hit('snap', TWO_FOUR, { v: 0.6 }) } },
] }

// ---------------------------------------------------------------- finale: trophies, podium, tears
const F_A = `d5:6 e5:2 f#5:4 a5 | e5:8 -:2 c#5 d5 e5 | f#5:6 e5:2 d5:4 b4 | b4:6 d5:2 g5:8 | f#5:6 g5:2 a5:4 d6 | b5:8 a5:4 g5 | bb5:6 a5:2 g5:4 c6 | a5:12 -:4`
const F_H = `d5:4 eb5:2 f#5 g5:4 f#5 | a5:6 bb5:2 a5:4 g5:2 f#5 | eb5:4 g5:2 c6 bb5:4 a5:2 g5 | f#5:4 g5:2 f#5 eb5 f#5 d5:4 | bb5:6 a5:2 g5:4 d5 | g5:6 bb5:2 a5:4 g5 | c6:4 bb5:2 a5 g5 f#5 eb5 f#5 | d5:12 -:4`
const F_CA = 'D A/C# Bm G D G Bb,C D', F_CH = 'D D Cm D Gm Eb Cm D'
const FANFARE = `d4:3 d4:1 f#4:4 a4 d5 | a4:3 a4:1 d5:4 f#5:8 | g4:3 g4:1 b4:4 d5 g5 | f#5:4 e5 a5:8`
const grand = (s: Section, last = FILL2) => s.darbuka(MAQSUM, { to: 7, v: 0.9 }).darbuka(last, { from: 7 }).hit('kick', '9.......9.....7.', { v: 0.85 }).hit('clap', TWO_FOUR, { v: 0.85 }).hit('riq', RIQ_BUSY, { v: 0.7 }).hit('daf', '9.......9.......', { v: 0.6 })
const timps = (s: Section, bars: number[]) => { for (const b of bars) { [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].forEach((q, k) => s.put(b * 16 + 12 + q, 'timp', 45, 0.25 + k * 0.08)) } }
const finale: Track = { bpm: 104, gain: 0.92, loop: 2, parts: [
  { bars: 4, play: (s) => { s.harmony('D D G A').tune('brs', FANFARE, { v: 0.95, short: 0.9, with: [['brs', 12, 0.45]] }).hold('str', { v: 0.42 }).hit('timp', '9.......7.......', { n: 38, v: 0.9 }).hit('snare', '9.23.29.23233579', { v: 0.55 }).hit('crash', '9' + '.'.repeat(31), { v: 0.8 }).bass('R:14 -:2').darbuka(ROLL, { from: 3 }) } },
  { bars: 8, play: (s) => { s.harmony(F_CA); grand(s); s.hit('crash', '9' + '.'.repeat(127), { v: 0.8 }).bass('R:3 R:1 -:2 8:2 R:3 5:1 8:2 <:2').tune('str', F_A, { slide: true, with: [['str', -12, 0.75], ['brs', -12, 0.4]] }).hold('cho', { v: 0.8, mid: 66, notes: 3 }).arp('qan', '0123 4543 2345 6543', { low: 57, v: 0.42, len: 2 }); timps(s, [3, 7]) } },
  { bars: 8, play: (s) => { // names are being read: keep it warm and out of the way
    s.harmony('Bm G D A Bm G Em A').hold('pad').arp('qan', '0.2.4.2.3.5.4.2.', { low: 57, v: 0.6 }).bass('R:6 -:2 R:4 5:4', { v: 0.85 }).darbuka('D.....t.d.k.t.k.', { v: 0.7 }).hit('shake', '4.2.6.2.4.2.6.24', { v: 0.8 }).tune('nay', `f#5:8 d5 | b4:12 -:4 | a4:4 d5 f#5:8 | e5:12 -:4 | f#5:8 b5 | a5:6 g5:2 d5:8 | e5:4 f#5 g5 b5 | a5:12 -:4`, { v: 0.75, slide: true })
  } },
  { bars: 8, play: (s) => { s.harmony(F_CH).darbuka('D...D.T.k...T.k. D...k.T.k.T.T.kk', { to: 7 }).darbuka(FILL2, { from: 7 }).hit('daf', '9...9.......7...', { v: 0.9 }).hit('riq', RIQ, { v: 0.8 }).hit('timp', '9.......7.......', { n: 38, v: 0.7 }).bass('R:4 R:4 -:4 5:2 8:2').tune('str', F_H, { slide: true, with: [['str', -12, 0.8], ['oud', 0, 0.55]] }).stab('brs', '9...............', { v: 0.6, mid: 60, len: 5 }) } },
  { bars: 8, play: (s) => { s.harmony(F_CA); grand(s, FILL); s.bass('R:3 R:1 -:2 8:2 R:3 5:1 8:2 <:2').tune('oud', F_A, { with: [['qan', 0, 0.7]] }).hold('str', { v: 0.36, mid: 66 }).stab('brs', '................ ..........7.9...', { v: 0.6, mid: 66 }) } },
  { bars: 8, play: (s) => { // drums alone: somebody is about to win something
    s.harmony('D D D D Bb Bb C A').hold('pad', { v: 0.7 }).bass('R:4 -:4 R:4 -:4').darbuka('D.T.k.T.D.k.T.k. TrT.TrT.D.TrTrS.', { to: 6 }).darbuka('DrTrDrTr', { from: 6, to: 7 }).darbuka(ROLL, { from: 7 }).hit('daf', '9.......9...7...', { v: 0.9 }).hit('clap', '9...9...9...9.9.', { v: 0.8 }).hit('timp', '9.......9.......', { n: 38, v: 0.6, from: 4 }).tune('cho', `d5:16 | d5:16 | f#5:16 | a5:16 | bb5:8 a5 | f5:16 | g5:8 e5 | e5:16`, { oct: -12, v: 0.7 }).hit('swell', '9', { from: 7, to: 7.0625, v: 0.7 })
  } },
  { bars: 8, play: (s) => { s.harmony(F_CA); grand(s); s.hit('crash', '9' + '.'.repeat(127), { v: 0.9 }).bass('R:3 R:1 -:2 8:2 R:3 5:1 8:2 <:2').tune('brs', F_A, { v: 0.8, short: 0.95, with: [['str', 0, 0.75], ['str', 12, 0.25]] }).hold('cho', { mid: 66, notes: 3 }).arp('qan', '0123 4543 2345 6543', { low: 57, v: 0.45, len: 2 }); timps(s, [1, 3, 5, 7]) } },
  { bars: 8, play: (s) => { s.harmony('G A F#m Bm G A D D').hold('str', { v: 0.42 }).hold('pad').bass('R:6 5:2 8:4 5:2 <:2').darbuka(MAQSUM_SOFT, { v: 0.9, to: 7 }).darbuka(FILL, { from: 7 }).hit('snap', TWO_FOUR, { v: 0.8 }).hit('riq', RIQ, { v: 0.6 }).tune('qan', `b5:3 a5:1 b5:4 d6 b5 | c#6:3 b5:1 a5:4 e5:8~ | a5:3 g#5:1 a5:4 c#6 a5 | b5:3 a5:1 f#5:4 d5:8~ | g5:3 a5:1 b5:4 d6 e6 | e6:3 d6:1 c#6:4 a5:8~ | d6:3 a5:1 f#5:4 a5 d5 | d5:8~ -:8`, { v: 0.85 }).tune('oud', `-:16 | -:8 a4:2 c#5 e5 c#5 | -:16 | -:8 b3:2 d4 f#4 b4 | -:16 | -:8 a4:2 c#5 e5 a4 | -:16 | -:8 d4:1 e4 f#4 a4 d5:4`, { v: 0.7 }) } },
] }

// ---------------------------------------------------------------- final10: one hit a second, the last note climbing, then midnight
const final10: Track = { bpm: 60, gain: 1, loop: -1, parts: [{ bars: 4, play: (s) => {
  const climb = [56, 57, 58, 59, 60, 61, 62, 63, 64, 65]
  climb.forEach((n, k) => {
    const t = k * 4, u = k / 9
    s.put(t, 'timp', 38, 0.75 + 0.25 * u); s.put(t, 'kick', 0, 0.8 + 0.2 * u); s.put(t, 'daf', k % 2, 0.6 + 0.3 * u); s.put(t, 'clap', k % 3, 0.25 + 0.6 * u)
    s.put(t, 'brs', n, 0.4 + 0.6 * u, 1.2); s.put(t, 'brs', n - 12, 0.4 + 0.5 * u, 1.2); s.put(t, 'bass', 38, 0.8, 2)
    s.put(t, 'str', n + 12, 0.22 + 0.5 * u, 4); s.put(t, 'str', n, 0.25 + 0.45 * u, 4)
    // the clock runs faster and faster
    const per = k < 5 ? 2 : k < 8 ? 4 : 8
    for (let q = 0; q < per; q++) if (k < 9 || q < 6) s.put(t + (q * 4) / per, 'wood', q % 2, 0.45 + 0.3 * u)
    if (k >= 5) for (let q = 1; q < (k < 9 ? 8 : 6); q++) s.put(t + q / 2, q % 2 ? 'ka' : 'tek', q % 4, 0.2 + 0.12 * (k - 5) + q * 0.02)
    if (k >= 3) s.put(t + 2, 'dum', 1, 0.35 + 0.4 * u)
  })
  s.put(0, 'rise', 0, 0.9)
  for (const i of ['hit', 'crash', 'kick'] as const) s.put(40, i, 0, 1)
  s.put(40, 'timp', 38, 1)
  for (const n of [50, 57, 62, 66, 69, 74]) { s.put(40, 'brs', n, 0.75, 7); s.put(40, 'str', n, 0.7, 9) }
  for (const n of [62, 66, 69, 78]) s.put(40, 'cho', n, 0.7, 10)
  for (const e of s.ev) e.off = 0
} }] }

// ---------------------------------------------------------------- party: after midnight, the dabke line
const P_A = `d5:1 eb5 f#5 eb5 d5:2 f#5:1 g5 a5:2 g5:1 f#5 g5:2 f#5 | eb5:1 f#5 g5 f#5 eb5:2 d5 eb5:1 f#5 eb5 d5 d5:4 | a5:2 a5:1 bb5 a5:2 g5 f#5:1 g5 a5 g5 f#5:2 eb5 | d5:1 eb5 f#5 g5 f#5 eb5 d5:2 d5 - d5 -
 | d5:1 eb5 f#5 eb5 d5:2 f#5:1 g5 a5:2 bb5:1 a5 g5:2 a5 | c6:2 bb5:1 a5 bb5:2 a5 g5:1 a5 g5 f#5 g5:4 | a5:1 a5 bb5 a5 g5:2 f#5 g5:1 g5 a5 g5 f#5:2 eb5 | d5:1 eb5 f#5 g5 f#5 eb5 d5:2 d5 - d5 -`
const P_C = `g5:3 g5:1 a5:2 bb5 a5:3 g5:1 f5:4 | a5:3 a5:1 g5:2 f5 f5:3 eb5:1 c5:4 | g5:3 g5:1 f5:2 eb5 eb5:3 f5:1 g5:4 | a5:3 bb5:1 a5:2 g5 f#5:4 - | bb5:3 bb5:1 c6:2 d6 c6:3 bb5:1 a5:4 | c6:3 c6:1 bb5:2 a5 a5:3 g5:1 f5:4 | g5:3 a5:1 bb5:2 a5 g5 f5 eb5 g5 | f#5:2 a5 g5 f#5 d5:4 -`
const P_L = `d5:4 d5:2 c5 bb4:4 d5 | c5:4 c5:2 bb4 a4:8 | bb4:4 bb4:2 a4 g4:4 bb4 | a4:8 f#4:4 a4 | d5:4 d5:2 eb5 f5:4 d5 | c5:4 c5:2 d5 c5:8 | eb5:4 d5:2 c5 bb4:4 c5 | d5:12 -:4`
const P_CA = 'D D Cm D D Gm Cm D', P_CC = 'Gm F Eb D Gm F Eb,Cm D', P_CL = 'Bb F Gm D Bb F Cm D'
const dabke = (s: Section, last = FILL2) => s.darbuka('D.TkkkD.D.kkTkkk DkT.kkD.DkTkTrTk', { to: 7 }).darbuka(last, { from: 7 }).hit('kick', '9...9...9...9...').hit('daf', '9.....7.9.......', { v: 0.7 }).hit('clap', TWO_FOUR).hit('riq', RIQ_BUSY, { v: 0.85 }).hit('hat', '..7...7...7...7.', { v: 0.7 })
const STOMP = 'R:2 R:1 R:1 -:2 8:2 R:2 -:2 5:2 8:2', FIRST = '9' + '.'.repeat(127)
const party: Track = { bpm: 120, gain: 0.9, loop: 1, parts: [
  { bars: 8, play: (s) => { s.harmony(P_CL); dabke(s); s.hit('crash', '9' + '.'.repeat(63)).hit('hit', FIRST, { v: 0.7 }).bass(STOMP).tune('str', P_L, { slide: true, with: [['str', 12, 0.4], ['brs', 0, 0.6], ['cho', 0, 0.9]] }).hold('pad'); s.fx(8, 'zaghrouta', 0.75); s.hit('hey', '............9...', { from: 3, to: 4, v: 0.8 }).hit('hey', '............9.9.', { from: 7, v: 0.9 }) } },
  { bars: 8, play: (s) => { s.harmony(P_CA); dabke(s); s.hit('crash', FIRST, { v: 0.8 }).bass(STOMP).tune('mij', P_A, { short: 0.95, with: [['oud', -12, 0.7]] }).hit('hey', '................ ................ ................ ........9...9...', { v: 0.8 }) } },
  { bars: 8, play: (s) => { s.harmony(P_CA); dabke(s, FILL); s.bass(STOMP).tune('str', P_A, { with: [['str', -12, 0.75], ['mij', 0, 0.55], ['qan', 0, 0.6]] }).hit('clap', DABKE_CLAP, { v: 0.5 }).stab('brs', '................ ........9.......', { v: 0.7, mid: 62 }) } },
  { bars: 8, play: (s) => { s.harmony(P_CC); dabke(s); s.hit('crash', FIRST, { v: 0.9 }).bass('R:3 R:1 -:2 8:2 R:3 5:1 8:2 <:2').tune('str', P_C, { slide: true, with: [['str', -12, 0.75], ['oud', 0, 0.6]] }).hold('pad').tune('qan', `-:12 bb5:1 a5 g5 f5 | -:12 a5:1 g5 f5 eb5 | -:12 g5:1 a5 bb5 c6 | -:8 d6:2 c6 bb5 a5 | -:16 | -:12 a5:1 bb5 c6 a5 | -:16 | -:8 a5:4~ -:4`, { v: 0.6 }) } },
  { bars: 8, play: (s) => { // hands, feet and shouting
    s.harmony('D').bass('R:2 -:4 R:2 R:2 -:6').darbuka('D.T.k.D.D.k.T.k. TrT.TrT.D.TrTrS.', { to: 4 }).darbuka(AYOUB, { from: 4, to: 6 }).darbuka('DrTrDrTr', { from: 6, to: 7 }).darbuka(ROLL, { from: 7 }).hit('kick', '9.....9.9.......').hit('daf', '9.....9.9...7...').hit('clap', '9...9...9...9.9.', { v: 0.9 }).hit('riq', RIQ_BUSY).hit('hey', '9.......9....... ................', { v: 0.8, to: 4 }).hit('hey', '9.......9.......', { v: 0.8, from: 4, to: 7 }); s.fx(68, 'zaghrouta', 0.65)
    s.tune('mij', `-:16 | d5:1 eb5 f#5 eb5 d5 eb5 f#5 eb5 d5:4 - | -:16 | a5:1 g5 f#5 g5 f#5 eb5 f#5 eb5 d5:4 - | d5:1 eb5 f#5 eb5 d5:4 d5:1 eb5 f#5 eb5 d5:4 | f#5:1 g5 a5 g5 f#5:4 f#5:1 g5 a5 g5 f#5:4 | a5:1 bb5 a5 g5 f#5 g5 a5 g5 a5 bb5 a5 g5 f#5 g5 f#5 eb5 | d5:4 -:12`, { v: 0.95 })
  } },
  { bars: 8, play: (s) => { s.harmony(P_CL); dabke(s); s.hit('crash', FIRST, { v: 0.9 }).bass(STOMP).tune('cho', P_L, { with: [['cho', 12, 0.45], ['str', 0, 0.7], ['brs', -12, 0.5]] }).hold('pad').arp('qan', '0123 4321 2345 4321', { low: 62, v: 0.4, len: 2 }) } },
  { bars: 8, play: (s) => { s.harmony(P_CC); dabke(s, FILL); s.bass('R:3 R:1 -:2 8:2 R:3 5:1 8:2 <:2').tune('oud', P_C, { with: [['qan', 0, 0.75], ['str', -12, 0.5]] }).stab('brs', '..........9.9... ................', { v: 0.7, mid: 64 }).hold('pad') } },
  { bars: 8, play: (s) => { // a breath, then the big step
    s.harmony('Gm Gm Cm Cm Eb Eb D D').hold('pad').hold('str', { v: 0.3, mid: 67 }).bass('R:8 -:8', { to: 6 }).bass(STOMP, { from: 6 }).darbuka('D.....T.D...T.k.', { to: 4, v: 0.8 }).darbuka(AYOUB, { from: 4, to: 6 }).darbuka('DrTrDrTr', { from: 6, to: 7 }).darbuka(ROLL, { from: 7 }).hit('kick', '9...9...9...9...', { from: 4, v: 0.8 }).hit('clap', '9...9...9...9...', { from: 4, v: 0.7 }).hit('swell', '9', { from: 7, to: 7.0625, v: 0.8 })
    s.tune(alt(s) ? 'oud' : 'nay', `d5:6 eb5:2 d5:4 bb4 | g5:8 f5:4 d5 | eb5:6 f5:2 eb5:4 c5 | g5:12 -:4 | bb5:6 a5:2 g5:4 bb5 | a5:4 g5 f5 g5 | a5:8 bb5:4 a5 | d5:4 -:12`, { slide: true, v: 0.9 })
  } },
] }

export const TRACKS: Record<TrackName, Track> = { lobby, think, clash, sneaky, dance, doodle, break: chill, finale, final10, party }
