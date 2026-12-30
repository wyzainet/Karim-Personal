import { SECRETS } from '@/content/secrets'
import type { Player, PlayerId } from '../../types'

/** One thing somebody wrote in the lobby that is good enough for the TV. */
export interface Answer {
  /** "<player>:<question>", the id kept in the list of used answers */
  id: string
  player: PlayerId
  q: string
  /** exactly as they typed it */
  text: string
  /** the text without capitals and punctuation; two people with the same key wrote the same thing */
  key: string
}

/** Small letters, no accents, no punctuation, single spaces. */
export const plain = (t: string) => t.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const list = (t: string) => t.split(',').map(plain)
const LAUGH = /^((ha|he|hi)+h?|lo*l+|lmao|hm+|um+|euh|ه+)$/
/** Words that change nothing: "nothing really", "walla ma ba3rif", "idk sorry". */
const FILLER = new Set(list('sorry, really, honestly, walla, wallah, wallahi, ana, bro, please, pls, at, all, special, much, والله, انا'))
/** Kept to things that are never an answer: "Why?" and "Later!" are exactly what some people say ten times a day. */
const NOTHING = new Set(list(`
  no, nope, nah, naah, noo, nop, non, yes, yeah, yep, yup, ok, okay, oki, sure, na, n a, not applicable, no comment, no thanks, no thank you, hello, hi, hey,
  idk, i dk, dk, dunno, i dunno, dont know, i dont know, i do not know, dont no, dont know what to say, i dont know what to say, idk what to say, not sure, im not sure, no idea, i have no idea, no clue, who knows, good question,
  nothing, nothin, nthg, nth, nada, none, nothing to say, nothing to confess, nothing comes to mind, no one, i have none, i have nothing, i dont have, i dont have one, i dont have any, dont have one, dont have any, there is none, there is nothing,
  i forgot, forgot, i forget, cant remember, i cant remember, dont remember, i dont remember, cant think of anything, cant think of one, i cant think of anything, i cant think of one,
  something, anything, skip, pass, ask me later, tbd, todo, secret, its a secret, top secret,
  test, testing, tester, teste, test 1, test 123, testing 123, bla, blah, blabla, abc, abcd, abcde, abc 123, xyz, lorem ipsum,
  rien, aucune idee, je sais pas, je ne sais pas, jsp, chais pas, pas didee, oui,
  la, la2, la2a, laa, laa2, eh, ee, wala shi, wala she, wala chi, wala ishi, wla shi, wla chi, walashi, mafi, ma fi, mafi shi, ma fi shi, mafi chi, ma fi chi, ma 3ande, ma 3andi, ma 3ende, ma 3endi, ma 3inde, ma 3indi, ma 3ande shi, ma 3andi shi, mish 3aref, mesh 3aref, mich 3aref,
  لا, لاء, نعم, اي, ايه, ما بعرف, مابعرف, ما عرفت, ما في, مافي, ما في شي, مافي شي, ولا شي, ولاشي, لا شي, لا شيء, ولا شيء, لا اعرف, ما عندي, ما عندي شي, مش عارف, مش عارفة, معرفش, مدري, لا يوجد, تست`))
/** "ma ba3rif", "mab3ref", "ma3rafesh", "ma baaref" … however they spell it (spaces already taken out) */
const DONT_KNOW = /^m[ae]?b?[ae]?[3ae]+r[aei]*f[aeit]*(s|sh|ch)?$/
/** hands dropped on the keyboard: "asdf", "asdasd", "qwertyuiop" */
const MASH = /^(asd[fghjkl]*|qwe[rtyuiop]*|zxc[vbnm]*|sdf[ghjkl]*|dfg[hjkl]*|fgh[jkl]*|ghj[kl]*|hjkl?|jkl)+$/

/** "idk", "nothing", "no", "ma ba3rif", "test", "asdf", "???": not something the family can guess about. */
export function isNonAnswer(text: string): boolean {
  // "nooooo" is still "no", and so is "no no no"
  const words = [...new Set(plain(text).replace(/(\p{L})\1{2,}/gu, '$1').split(' '))]
  const rest = words.filter(w => !FILLER.has(w) && !LAUGH.test(w)).join(' '), tight = rest.replace(/ /g, '')
  return words.every(w => LAUGH.test(w)) || NOTHING.has(words.join(' ')) || NOTHING.has(rest) || DONT_KNOW.test(tight)
    || MASH.test(tight) || MASH.test([...tight].reverse().join('')) || new Set(words.join('')).size < 2
}

/** Words in a name that are not really the name: "The Boss" may still write "the". */
const LITTLE = new Set(['the', 'and', 'mrs', 'miss', 'abou', 'abu', 'umm', 'oum', 'imm', 'emm'])
/** True when the answer gives its writer away by name. */
export function namesWriter(text: string, name: string): boolean {
  const t = ` ${plain(text)} `, whole = plain(name)
  const has = (w: string) => t.includes(` ${w} `) || t.includes(` ${w}s `)
  return (whole.length > 1 && has(whole)) || whole.split(' ').some(w => w.length > 2 && !LITTLE.has(w) && has(w))
}

/** Can this answer be shown on the TV and guessed? */
export const isUsable = (text: string, name: string) => (text.match(/\p{L}/gu) ?? []).length >= 3 && !isNonAnswer(text) && !namesWriter(text, name)

/** Every good answer of these people. The same text from two people is in here twice, with the same key. */
export const usableAnswers = (players: Player[]): Answer[] => players.flatMap(p => p.secrets
  .filter((s, i) => p.secrets.findIndex(o => o.q === s.q) === i && SECRETS.some(q => q.id === s.q) && isUsable(s.a, p.name))
  .map(s => ({ id: `${p.id}:${s.q}`, player: p.id, q: s.q, text: s.a, key: plain(s.a) })))

/** What is left once these were on the TV. A text that was shown is gone for everybody who wrote it. */
export function unused(answers: Answer[], used: Iterable<string>): Answer[] {
  const gone = new Set(used), keys = new Set(answers.filter(a => gone.has(a.id)).map(a => a.key))
  return answers.filter(a => !keys.has(a.key))
}

export interface Leftover { id: string; player: PlayerId; q: string; /** our sentence, for example "A kitchen crime, never confessed until tonight:" */ show: string; text: string }
/** For the food break: good answers the game never got to, each text once. `used` is `state.used.who`. */
export function leftoverAnswers(players: Player[], used: Iterable<string> = []): Leftover[] {
  const seen = new Set<string>()
  return unused(usableAnswers(players.filter(p => !p.removed)), used).filter(a => !seen.has(a.key) && seen.add(a.key))
    .map(({ id, player, q, text }) => ({ id, player, q, show: SECRETS.find(s => s.id === q)!.show, text }))
}
