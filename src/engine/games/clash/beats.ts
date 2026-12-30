/**
 * When things happen on the reveal screen, in ms from its start. The rules need it (how long, when phones may tell) and the TV draws by it.
 * Everybody jumps onto the board they picked, the wrong boards drop into the snow one by one, the right one lights up, the fact, then the sledge race.
 */
export const BEATS = {
  faces: 250,
  drop: [1500, 2150, 2800],
  /** the punchline */
  right: 3600,
  fact: 4600,
  /** the boards make way for the piste */
  piste: 7300,
  go: 8300,
  /** the best sledges have arrived and get their star */
  star: 10500,
  remark: 11200,
  end: 14000,
  /** after the last question: the Generation Cup */
  cup: 14000,
  winner: 17000,
  cupEnd: 21800,
}
/** How long a sledge slides. The further, the longer, so the best one always stops last. */
export const slideMs = (pct: number) => 700 + Math.round(13 * pct)
