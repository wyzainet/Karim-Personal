/** Straight quotes, single spaces, no control characters or invisible marks. */
export const cleanText = (t: unknown, max: number) =>
  String(t ?? '').normalize('NFC').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u0000-\u001F\u007F\u200B-\u200D\u2028-\u202E\u2060-\u2069\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().match(/./gsu)?.slice(0, max).join('').trim() ?? ''
export const cleanName = (t: unknown) => cleanText(t, 14)

const RUDE = ['fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'porn', 'sex', 'whore', 'slut', 'nigg', 'fag', 'rape', 'boob', 'asshole', 'wank',
  'sharmout', 'charmout', 'sharmut', 'ayre', 'ayri', 'kess', 'kiss emm', 'kes emm', 'kos omm', 'manyak', 'manyek', 'manyouk', 'nik', 'nayek', 'zebb', 'zeb', '3ars', 'khara', 'khra', 'tiz', 'teez', 'a7a', 'kalb ibn',
  'كس', 'كسم', 'كسمك', 'كسامك', 'كس ام', 'كساخت', 'زب', 'زبي', 'زبك', 'طيز', 'طيزي', 'طيزك', 'خرا', 'خراء', 'اير', 'ايري', 'ايرك', 'نيك', 'منيك', 'منيوك', 'منايك', 'عرص', 'قحبة', 'قحبه', 'شرموط', 'شراميط']
const SAFE = ['kissing', 'cocktail', 'peacock', 'cockroach', 'hancock', 'zebra', 'unique', 'nikon', 'nike', 'niko', 'nikola', 'sussex', 'essex', 'scunthorpe', 'grape', 'drape', 'picnik', 'technik', 'dickens', 'moby dick', 'boobook', 'khrain']
/** Catches the obvious in English and Lebanese. The host can still skip anything that slips through. */
export function isRude(t: string): boolean {
  let s = ` ${t.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/[@]/g, 'a').replace(/[$]/g, 's').replace(/[0]/g, 'o').replace(/[1!]/g, 'i')} `
  for (const w of SAFE) s = s.replaceAll(w, ' ')
  const flat = s.replace(/[^a-z0-9؀-ۿ ]/g, '')
  return RUDE.some(w => (w.length <= 4 ? new RegExp(`(^| )${w}( |$|s |ing |ed |er )`).test(flat) : flat.includes(w)))
}
