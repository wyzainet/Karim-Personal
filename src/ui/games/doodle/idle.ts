import type { Stroke } from '@/engine/games/doodle/strokes'

/** What the mitten draws on the TV's window while the family draws: nothing that helps anybody. */
type P = [number, number]
const S = (c: number, b: number, pts: P[]): Stroke => ({ c, b, t: 0, p: pts.flatMap(([x, y]) => [Math.round(x), Math.round(y), 12]) })
const arc = (x: number, y: number, r: number, from = 0, to = Math.PI * 2.04, ry = r, wob = 0.03): P[] => { const n = Math.max(8, Math.round(Math.abs(to - from) * (6 + r / 30))); return Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n, k = 1 + wob * Math.sin(3 * a + x); return [x + r * k * Math.cos(a), y + ry * k * Math.sin(a)] }) }
const L = (...xy: number[]): P[] => Array.from({ length: xy.length / 2 }, (_, i) => [xy[i * 2]!, xy[i * 2 + 1]!])
const zig = (x1: number, y1: number, x2: number, y2: number, n: number): P[] => Array.from({ length: n + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / n, i % 2 ? y2 : y1])

export const IDLE: Stroke[][] = [
  // a very happy face
  [S(5, 1, arc(500, 600, 340)), S(0, 1, arc(385, 500, 12)), S(0, 1, arc(615, 500, 12)), S(0, 0, arc(500, 620, 200, 0.25, Math.PI - 0.25)), S(0, 0, L(300, 655, 325, 690)), S(0, 0, L(675, 690, 700, 655)), S(3, 1, L(470, 830, 480, 900, 520, 905, 535, 830))],
  // noughts and crosses, badly played
  [S(0, 1, L(385, 270, 375, 960)), S(0, 1, L(630, 265, 620, 965)), S(0, 1, L(150, 500, 860, 490)), S(0, 1, L(145, 740, 865, 730)), S(3, 0, L(445, 555, 565, 675)), S(3, 0, L(565, 550, 440, 680)), S(7, 0, arc(260, 385, 70)), S(3, 0, L(190, 780, 320, 910)), S(3, 0, L(320, 785, 185, 905)), S(7, 0, arc(750, 610, 70)), S(3, 0, L(690, 320, 810, 440)), S(3, 0, L(815, 315, 690, 440)), S(5, 1, L(140, 960, 500, 610, 860, 270))],
  // the new year
  [S(3, 1, [...arc(200, 380, 95, Math.PI * 1.05, Math.PI * 2.1), [110, 640] as P, [310, 635] as P]), S(7, 1, arc(440, 485, 85, -1.5, 5, 165)), S(6, 1, [...arc(620, 380, 90, Math.PI * 1.05, Math.PI * 2.1), [540, 640] as P, [735, 635] as P]), S(5, 1, L(780, 320, 920, 315, 830, 650)), S(0, 0, L(120, 760, 890, 745)), S(4, 0, L(300, 850, 300, 1010)), S(4, 0, L(220, 930, 380, 930)), S(4, 0, L(245, 875, 355, 985)), S(4, 0, L(355, 875, 245, 985)), S(7, 0, L(690, 870, 690, 1050)), S(7, 0, L(600, 960, 780, 960)), S(7, 0, L(626, 896, 754, 1024)), S(7, 0, L(754, 896, 626, 1024))],
  // a flower that needs water
  [S(6, 1, L(500, 620, 520, 800, 490, 1050)), S(6, 0, [...arc(410, 880, 90, 0.4, 3.4, 40), [495, 930] as P]), S(4, 1, arc(500, 260, 95)), S(4, 1, arc(660, 385, 95)), S(4, 1, arc(600, 560, 95)), S(4, 1, arc(400, 560, 95)), S(4, 1, arc(340, 385, 95)), S(5, 1, zig(440, 380, 560, 480, 6)), S(0, 0, arc(470, 420, 9)), S(0, 0, arc(535, 420, 9)), S(0, 0, arc(502, 500, 34, Math.PI * 1.1, Math.PI * 1.9)), S(1, 1, L(330, 1060, 660, 1055))],
  // love
  [S(3, 1, [...arc(355, 450, 160, Math.PI * 0.85, Math.PI * 1.95, 160, 0), ...arc(655, 450, 160, Math.PI * 1.05, Math.PI * 2.15, 160, 0), [505, 900] as P, [205, 520] as P]), S(3, 1, zig(290, 440, 720, 620, 9)), S(0, 0, L(120, 980, 890, 330)), S(0, 0, L(810, 320, 895, 328, 880, 410)), S(0, 0, L(120, 980, 125, 1050)), S(0, 0, L(120, 980, 50, 985))],
  // a snowflake, more or less
  [S(7, 1, L(500, 250, 500, 1000)), S(7, 1, L(180, 440, 820, 810)), S(7, 1, L(820, 440, 180, 810)), S(7, 0, L(420, 330, 500, 410, 580, 330)), S(7, 0, L(420, 920, 500, 840, 580, 920)), S(7, 0, L(210, 560, 310, 520, 290, 410)), S(7, 0, L(790, 690, 690, 730, 710, 840)), S(7, 0, L(710, 410, 690, 520, 790, 560)), S(7, 0, L(290, 840, 310, 730, 210, 690))],
  // the sun has seen enough
  [S(5, 1, arc(500, 580, 210)), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.2; return S(5, 1, L(500 + 270 * Math.cos(a), 580 + 270 * Math.sin(a), 500 + 390 * Math.cos(a), 580 + 390 * Math.sin(a))) }), S(0, 1, zig(360, 520, 470, 590, 6)), S(0, 1, zig(530, 520, 640, 590, 6)), S(0, 0, L(350, 510, 660, 510)), S(3, 0, L(430, 690, 500, 712, 575, 680))],
  // dizzy
  [S(7, 1, Array.from({ length: 110 }, (_, i) => { const a = i * 0.22, r = 12 + i * 3.1; return [500 + r * Math.cos(a), 600 + r * Math.sin(a) * 1.05] as P })), S(3, 1, arc(500, 1080, 8)), S(3, 1, arc(400, 1070, 8)), S(3, 1, arc(600, 1070, 8))],
]
