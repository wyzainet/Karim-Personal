import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * The host's private link is /?host=<a long random word>. The word itself is never written down here, only its fingerprint,
 * so nobody can make the link from the code. A new link: put another fingerprint in HOST_LINK_HASH (sha256, hex).
 */
export const HOST_LINK = process.env.HOST_LINK_HASH ?? '5c81e0da4bbc7bb1132ee3ffe0cc0e3c1bc4cf872325f707b0c77d023c74c89b'
export const fingerprint = (word: string) => createHash('sha256').update(word).digest('hex')
export function opensHost(word: unknown, hash = HOST_LINK): boolean {
  if (typeof word !== 'string' || word.length < 16 || word.length > 100) return false
  const a = Buffer.from(fingerprint(word)), b = Buffer.from(hash)
  return a.length === b.length && timingSafeEqual(a, b)
}
