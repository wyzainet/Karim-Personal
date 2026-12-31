import { makeRng, type Rng } from '../../rng'
import { encode, penMs, type Stroke } from './strokes'

/**
 * What the pretend guests draw in rehearsals and tests: small drawings made by hand, with a shaky finger.
 * Paper is 1000 x 1250. A pen draws one stroke at a time: ring, line through points, scribble, dot.
 */
const [INK, BROWN, SKIN, RED, PINK, YELLOW, GREEN, BLUE] = [0, 1, 2, 3, 4, 5, 6, 7] as const

class Pen {
  s: Stroke[] = []
  private t = 400
  constructor(private r: Rng) {}
  private add(c: number, b: number, pts: [number, number][]) {
    const p: number[] = []
    let ms = 0
    pts.forEach(([x, y], i) => {
      const q = pts[i - 1], dt = q ? Math.max(8, Math.hypot(x - q[0], y - q[1]) * (0.9 + this.r() * 0.5)) : 0
      ms += dt
      p.push(Math.round(Math.min(990, Math.max(10, x))), Math.round(Math.min(1240, Math.max(10, y))), Math.round(dt))
    })
    this.s.push({ c, b, t: Math.round(this.t), p })
    this.t += ms + 250 + this.r() * 500
    return this
  }
  /** a ring that nearly closes */
  o(c: number, x: number, y: number, rx: number, ry = rx, b = 0, turns = 1.05) {
    const a1 = this.r() * 6, a2 = this.r() * 6, from = -1.5 + this.r(), n = Math.round(14 + Math.max(rx, ry) / 9), pts: [number, number][] = []
    for (let i = 0; i <= n * turns; i++) {
      const t = from + (2 * Math.PI * i) / n, k = 1 + 0.05 * Math.sin(3 * t + a1) + 0.03 * Math.sin(5 * t + a2) + (i / n) * 0.02
      pts.push([x + rx * k * Math.cos(t), y + ry * k * Math.sin(t)])
    }
    return this.add(c, b, pts)
  }
  /** a shaky line through points given as x, y, x, y … */
  l(c: number, b: number, ...xy: number[]) {
    const pts: [number, number][] = []
    for (let i = 0; i + 3 < xy.length; i += 2) {
      const [x1, y1, x2, y2] = [xy[i]!, xy[i + 1]!, xy[i + 2]!, xy[i + 3]!], n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 38))
      for (let k = 0; k < n; k++) pts.push([x1 + ((x2 - x1) * k) / n + (this.r() - 0.5) * 9, y1 + ((y2 - y1) * k) / n + (this.r() - 0.5) * 9])
    }
    pts.push([xy.at(-2)!, xy.at(-1)!])
    return this.add(c, b, pts)
  }
  /** colouring in: quick zigzags inside a box */
  z(c: number, x1: number, y1: number, x2: number, y2: number, n: number, b = 1) {
    const xy: number[] = []
    for (let i = 0; i <= n; i++) xy.push(x1 + ((x2 - x1) * i) / n, i % 2 ? y2 : y1)
    return this.l(c, b, ...xy)
  }
  dot(c: number, x: number, y: number, b = 1) { return this.o(c, x, y, 6, 6, b, 1) }
  eyes(x1: number, x2: number, y: number, r = 44, dx = 8) { return this.o(INK, x1, y, r).dot(INK, x1 + dx, y + 4).o(INK, x2, y - 6, r + 8).dot(INK, x2 - dx, y) }
}

type Draw = (p: Pen) => Pen
const CATS: Draw[] = [
  // a proud round one
  p => p.o(INK, 500, 520, 270, 240).l(INK, 0, 270, 400, 250, 180, 400, 300).l(INK, 0, 600, 300, 760, 170, 740, 400).eyes(400, 610, 480).l(PINK, 0, 470, 580, 540, 580, 505, 625, 470, 580).l(INK, 0, 505, 625, 440, 680, 400, 650).l(INK, 0, 505, 625, 570, 685, 620, 650)
    .l(INK, 0, 330, 570, 90, 530).l(INK, 0, 330, 610, 100, 660).l(INK, 0, 680, 570, 920, 520).l(INK, 0, 680, 610, 910, 660).z(YELLOW, 330, 830, 690, 1040, 9).o(INK, 510, 930, 230, 190).l(INK, 0, 730, 980, 880, 900, 860, 760, 940, 720),
  // a sausage with ears, seen from the side
  p => p.o(INK, 560, 720, 340, 130).z(BROWN, 300, 650, 830, 800, 11).o(INK, 210, 560, 130, 120).l(INK, 0, 120, 480, 110, 340, 200, 440).l(INK, 0, 240, 440, 320, 330, 320, 490).dot(GREEN, 165, 540).dot(GREEN, 260, 540).l(INK, 0, 190, 610, 230, 610).l(INK, 0, 320, 830, 310, 1030)
    .l(INK, 0, 420, 850, 430, 1040).l(INK, 0, 680, 850, 690, 1040).l(INK, 0, 790, 820, 810, 1030).l(INK, 0, 890, 690, 960, 520, 900, 420),
  // a potato that is very disappointed in you
  p => p.o(INK, 480, 640, 300, 350).l(INK, 0, 230, 420, 260, 250, 380, 330).l(INK, 0, 590, 320, 700, 230, 730, 430).l(INK, 1, 330, 480, 450, 540).l(INK, 1, 520, 540, 650, 470).dot(INK, 400, 590).dot(INK, 580, 590).l(PINK, 1, 480, 690, 495, 700).l(INK, 0, 390, 810, 480, 750, 590, 820)
    .l(INK, 0, 300, 700, 120, 690).l(INK, 0, 670, 700, 860, 680).l(INK, 0, 660, 740, 850, 770),
  // a cat from behind, which nobody understands
  p => p.z(INK, 330, 560, 670, 1030, 13).o(INK, 500, 790, 230, 270).o(INK, 500, 420, 150, 140).l(INK, 0, 390, 320, 380, 190, 470, 280).l(INK, 0, 540, 280, 620, 190, 620, 330).l(INK, 1, 640, 1040, 860, 1080, 900, 900, 800, 820),
]
const FACES: Draw[] = [
  // a man who is mostly moustache
  p => p.o(INK, 500, 560, 280, 360).z(SKIN, 330, 420, 680, 760, 9).eyes(390, 610, 470).l(INK, 0, 500, 500, 450, 630, 530, 640).z(BROWN, 260, 690, 750, 760, 13).l(INK, 0, 420, 810, 590, 810).l(INK, 1, 320, 380, 450, 360).l(INK, 1, 560, 350, 690, 380).l(INK, 0, 400, 930, 380, 1080).l(INK, 0, 600, 930, 620, 1080),
  // grandma with sunglasses and a serious bun
  p => p.o(BROWN, 500, 180, 170, 120, 1, 2.4).o(INK, 500, 580, 280, 330).z(BROWN, 240, 330, 760, 400, 13).z(INK, 280, 500, 460, 590, 9).z(INK, 540, 500, 720, 590, 9).l(INK, 0, 460, 530, 540, 530).l(INK, 0, 500, 590, 470, 690, 530, 690).l(RED, 1, 400, 780, 500, 760, 610, 780, 500, 830, 400, 780)
    .o(YELLOW, 205, 700, 26, 40, 0, 2).o(YELLOW, 795, 700, 26, 40, 0, 2).z(BLUE, 250, 1010, 760, 1080, 9),
  // very proud, enormous ears, party hat
  p => p.o(INK, 500, 640, 240, 300).o(INK, 200, 640, 80, 120).o(INK, 810, 620, 90, 130).z(SKIN, 340, 520, 660, 830, 9).eyes(400, 600, 580, 50).l(INK, 1, 320, 460, 470, 480, 690, 430).l(INK, 0, 500, 600, 450, 740, 530, 750).l(INK, 0, 370, 810, 500, 870, 640, 800, 370, 810).l(INK, 0, 450, 815, 455, 855).l(INK, 0, 540, 815, 545, 860)
    .l(RED, 0, 330, 360, 480, 60, 650, 350, 330, 360).l(YELLOW, 1, 400, 250, 580, 220).dot(BLUE, 480, 50),
  // a boy made of hair and teeth
  p => p.z(INK, 230, 160, 790, 360, 21).z(INK, 260, 110, 750, 300, 17).o(INK, 500, 620, 260, 290).dot(INK, 400, 560).dot(INK, 610, 550).l(INK, 0, 500, 590, 520, 680, 480, 690).l(INK, 0, 340, 740, 670, 725, 640, 840, 370, 850, 340, 740).l(INK, 0, 410, 740, 415, 845).l(INK, 0, 480, 735, 482, 845).l(INK, 0, 550, 732, 550, 842).l(INK, 0, 615, 730, 612, 838).z(GREEN, 280, 1000, 740, 1070, 7),
  // a lady, or possibly an owl
  p => p.o(INK, 500, 600, 300, 330).o(INK, 380, 530, 120, 115).o(INK, 630, 520, 120, 120).dot(INK, 400, 545).dot(INK, 600, 530).l(YELLOW, 1, 470, 650, 540, 650, 505, 720, 470, 650).l(INK, 0, 320, 390, 290, 320).l(INK, 0, 390, 380, 385, 300).l(INK, 0, 620, 370, 630, 290).l(INK, 0, 690, 390, 730, 320).l(INK, 0, 400, 810, 500, 850, 610, 800).l(PINK, 1, 220, 330, 500, 170, 790, 320),
  // curls, freckles, one tooth
  p => p.o(INK, 500, 620, 250, 280).o(BROWN, 260, 420, 80, 80, 1, 2).o(BROWN, 380, 310, 90, 80, 1, 2).o(BROWN, 540, 270, 90, 80, 1, 2).o(BROWN, 690, 340, 85, 80, 1, 2).o(BROWN, 770, 470, 75, 80, 1, 2).eyes(410, 600, 570, 38, 0).dot(RED, 350, 690, 0).dot(RED, 390, 720, 0).dot(RED, 640, 690, 0).dot(RED, 670, 720, 0)
    .l(INK, 0, 380, 760, 500, 840, 630, 750).l(INK, 0, 490, 830, 490, 780, 530, 780, 530, 825),
  // bald, tiny glasses, very long neck
  p => p.o(INK, 500, 400, 230, 270).o(INK, 430, 400, 48, 40).o(INK, 580, 395, 48, 40).l(INK, 0, 478, 398, 532, 396).dot(INK, 430, 402, 0).dot(INK, 580, 398, 0).l(INK, 0, 500, 440, 480, 510, 530, 510).l(INK, 0, 440, 580, 570, 570).l(INK, 0, 430, 660, 420, 1010, 200, 1090).l(INK, 0, 580, 660, 600, 1000, 810, 1090).l(RED, 1, 430, 920, 510, 960, 590, 910).z(RED, 470, 960, 550, 1130, 5)
    .l(INK, 0, 480, 130, 470, 60).l(INK, 0, 520, 130, 540, 70),
  // a king, or somebody with a fork on the head
  p => p.l(YELLOW, 1, 270, 380, 250, 170, 380, 290, 500, 130, 620, 290, 760, 160, 730, 380, 270, 380).o(INK, 500, 640, 250, 270).eyes(410, 600, 590, 46, 14).l(INK, 0, 500, 640, 460, 720, 540, 730).z(BROWN, 330, 800, 680, 960, 15).l(RED, 0, 430, 790, 500, 815, 580, 785).z(PINK, 280, 1040, 730, 1120, 9),
]
const SCENES: Draw[] = [
  // the house every child draws
  p => p.l(INK, 0, 250, 560, 250, 1020, 750, 1020, 750, 560, 250, 560).l(RED, 1, 200, 560, 500, 260, 800, 560, 200, 560).z(RED, 330, 420, 670, 530, 9).l(BROWN, 1, 440, 1010, 440, 780, 570, 780, 570, 1010).o(BLUE, 340, 680, 50, 50).o(BLUE, 660, 680, 50, 50).l(INK, 0, 640, 390, 640, 240, 710, 240, 710, 450).o(INK, 700, 160, 60, 40).o(INK, 780, 90, 80, 50).z(GREEN, 60, 1050, 940, 1110, 19),
  // a camel who has seen better days
  p => p.l(BROWN, 0, 200, 700, 330, 480, 440, 680, 560, 470, 690, 690, 760, 720, 780, 860, 220, 860, 200, 700).z(YELLOW, 260, 640, 720, 830, 13).l(BROWN, 0, 760, 720, 850, 470, 840, 330).o(BROWN, 880, 300, 90, 60).dot(INK, 890, 280, 0).l(INK, 0, 920, 330, 950, 325).l(BROWN, 0, 280, 860, 270, 1100).l(BROWN, 0, 370, 860, 380, 1100).l(BROWN, 0, 640, 860, 640, 1100).l(BROWN, 0, 730, 860, 745, 1100).l(BROWN, 0, 200, 710, 130, 830),
  // a fish with a leash
  p => p.o(BLUE, 380, 480, 250, 150).l(BLUE, 0, 620, 480, 800, 350, 790, 620, 620, 480).z(BLUE, 260, 430, 540, 540, 9).dot(INK, 230, 440).l(INK, 0, 140, 520, 220, 540).l(INK, 0, 380, 630, 520, 860).o(BROWN, 640, 940, 170, 80).o(BROWN, 830, 860, 70, 60).l(BROWN, 0, 540, 1010, 530, 1130).l(BROWN, 0, 740, 1010, 750, 1130).dot(INK, 850, 850, 0),
  // a snowman and the sun, both worried
  p => p.o(INK, 480, 870, 230, 210).o(INK, 480, 540, 160, 150).o(INK, 480, 310, 110, 105).dot(INK, 440, 290, 0).dot(INK, 520, 285, 0).l(RED, 1, 480, 320, 640, 340).o(INK, 480, 375, 24, 18).l(BROWN, 0, 330, 510, 130, 400).l(BROWN, 0, 630, 510, 850, 420).o(YELLOW, 830, 170, 90, 90, 1, 2).l(YELLOW, 0, 700, 200, 620, 220).l(YELLOW, 0, 760, 290, 700, 370).l(YELLOW, 0, 860, 300, 880, 400).l(BLUE, 1, 60, 1130, 250, 1100, 440, 1140, 640, 1100, 940, 1130),
  // a car with square wheels
  p => p.l(RED, 0, 120, 780, 130, 620, 320, 600, 400, 440, 660, 440, 740, 600, 890, 620, 900, 780, 120, 780).z(RED, 180, 660, 850, 750, 15).l(INK, 0, 230, 780, 230, 950, 390, 950, 390, 780).l(INK, 0, 640, 780, 640, 950, 800, 950, 800, 780).l(BLUE, 0, 430, 480, 520, 480, 520, 590, 400, 590, 430, 480).o(SKIN, 600, 530, 45, 50).l(INK, 0, 580, 555, 625, 550).z(INK, 60, 1000, 940, 1010, 9, 0),
  // something with a very long neck
  p => p.z(YELLOW, 330, 760, 700, 920, 11).o(INK, 510, 840, 230, 120).l(INK, 0, 660, 760, 720, 260).l(INK, 0, 730, 790, 800, 280).o(INK, 780, 210, 110, 70).dot(INK, 800, 190, 0).l(INK, 0, 740, 140, 730, 70).l(INK, 0, 800, 140, 810, 65).z(RED, 690, 330, 790, 640, 11).l(INK, 0, 350, 940, 340, 1170).l(INK, 0, 440, 950, 440, 1170).l(INK, 0, 580, 950, 590, 1170).l(INK, 0, 670, 930, 690, 1170),
  // a banana on the phone
  p => p.l(YELLOW, 1, 260, 300, 270, 560, 390, 800, 620, 930, 790, 910, 720, 820, 560, 730, 440, 540, 400, 300, 260, 300).z(YELLOW, 330, 420, 480, 760, 9).l(BROWN, 1, 300, 290, 310, 200).dot(INK, 370, 520, 0).dot(INK, 450, 510, 0).l(INK, 0, 410, 610, 480, 590).l(INK, 0, 560, 480, 640, 480, 640, 680, 570, 680, 560, 480).l(INK, 0, 620, 480, 630, 400).l(INK, 0, 480, 640, 570, 600),
  // a ghost, a sock, or the end of a very long day
  p => p.l(INK, 0, 290, 940, 280, 480, 380, 280, 540, 240, 690, 330, 740, 520, 760, 950, 660, 870, 580, 960, 480, 870, 390, 960, 290, 940).dot(INK, 430, 480).dot(INK, 590, 470).o(INK, 510, 620, 50, 70).o(INK, 860, 1080, 60, 36).l(INK, 0, 920, 1090, 980, 1050).l(BLUE, 0, 770, 560, 900, 480),
  // grandma on something with wheels
  p => p.o(INK, 280, 960, 130, 130).o(INK, 740, 960, 130, 130).l(RED, 1, 280, 950, 460, 760, 660, 780, 740, 950).l(INK, 0, 660, 780, 720, 620, 800, 600).o(INK, 480, 370, 100, 110).o(BROWN, 480, 230, 60, 50, 1, 2).l(PINK, 1, 480, 490, 470, 740).l(INK, 0, 480, 560, 720, 620).dot(INK, 520, 360, 0).l(INK, 0, 480, 420, 550, 410).l(INK, 0, 90, 800, 190, 800).l(INK, 0, 60, 880, 150, 880),
]

export const PRETEND = { cat: CATS, portrait: FACES, scene: SCENES }

/** One pretend drawing, a little different every time: mirrored, moved, drawn bigger or smaller. */
export function pretend(kind: keyof typeof PRETEND, rng: Rng, which = rng.int(PRETEND[kind].length)): { body: string; n: number; ms: number } {
  const s = PRETEND[kind][which % PRETEND[kind].length]!(new Pen(makeRng(kind, which, rng.int(1e6)))).s
  const flip = rng() < 0.4, k = 0.84 + rng() * 0.16, dx = (rng() - 0.5) * 60, dy = (rng() - 0.5) * 60
  for (const q of s) for (let i = 0; i < q.p.length; i += 3) {
    const x = flip ? 1000 - q.p[i]! : q.p[i]!
    q.p[i] = Math.round(Math.min(990, Math.max(10, 500 + (x - 500) * k + dx)))
    q.p[i + 1] = Math.round(Math.min(1240, Math.max(10, 625 + (q.p[i + 1]! - 625) * k + dy)))
  }
  return { body: encode(s), n: s.length, ms: penMs(s) }
}
