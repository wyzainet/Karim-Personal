/** One picture for each award in public/snow/t. Titles that only appear on cards borrow one. */
const BORROWED: Record<string, string> = { sport: 'goat', writer: 'pencil', gallery: 'palette', team: 'star' }
export const trophy = (award: string, small = false) => `/snow/t/${BORROWED[award] ?? award}${small ? '-s' : ''}.webp`
/** height / width of every trophy */
export const TALL = 860 / 640
/** Fetches the pictures of the next awards while something else is on. */
export const fetchTrophies = (awards: string[]) => { for (const a of awards) { const i = new Image(); i.src = trophy(a) } }
