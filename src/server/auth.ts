import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const newId = (n = 6) => randomBytes(n).toString('base64url').replace(/[-_]/g, 'x')
const sign = (secret: string, text: string) => createHmac('sha256', secret).update(text).digest('hex').slice(0, 32)

/** A pass is "ROOM.who.signature". It names one player, or the TV, in one room, and can't be made up. */
export const makePass = (secret: string, code: string, who: string) => `${code}.${who}.${sign(secret, `pass|${code}|${who}`)}`
export function readPass(secret: string, pass: unknown): { code: string; who: string } | null {
  if (typeof pass !== 'string') return null
  const [code, who, mac] = pass.split('.')
  if (!code || !who || !mac) return null
  const want = sign(secret, `pass|${code}|${who}`)
  return mac.length === want.length && timingSafeEqual(Buffer.from(mac), Buffer.from(want)) ? { code, who } : null
}
/** The same join ticket always gives the same player id, and nobody can work out an id from the outside. */
export const ticketId = (secret: string, code: string, ticket: string) => sign(secret, `join|${code}|${ticket}`).slice(0, 12)
/** The live channel's name is itself a secret: only the device it belongs to is told. */
export const topicFor = (secret: string, code: string, who: string) => `show-${sign(secret, `topic|${code}|${who}`)}`

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
export const newCode = () => [...randomBytes(4)].map(b => LETTERS[b % LETTERS.length]).join('')
export const newPin = () => String(1000 + (randomBytes(2).readUInt16BE() % 9000))
