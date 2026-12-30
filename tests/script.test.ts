import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLUFFS, PRACTICE_BLUFF } from '@/content/bluff'
import { CLASH, CLASH_PRACTICE } from '@/content/clash'
import { LIKELY } from '@/content/likely'
import { SCRIPT } from '@/content/script'
import { SECRETS } from '@/content/secrets'
import { AWARDS } from '@/engine/awards'
import { GAME_ORDER } from '@/engine/types'
import { Night } from './night'

const upTo = (name: string, n: number) => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`)
const missing = (ids: Iterable<string>) => [...new Set(ids)].filter(id => !SCRIPT[id])

describe("the host's script", () => {
  it('has a line for everything the content and the frame can ask for', () => {
    expect(missing([
      'welcome', 'teams', 'seats', 'break', 'after', 'happy-new-year', ...upTo('ready', 3), ...upTo('won', 3), ...upTo('board', 4), ...upTo('count', 10),
      ...GAME_ORDER.flatMap(g => [`title-${g}`, ...upTo(`how-${g}`, 3)]),
      ...LIKELY.flatMap(p => [`likely-${p.id}`, `likely-crown-${p.id}`]), ...upTo('likely-speech', 4),
      ...[...CLASH, CLASH_PRACTICE].map(q => `clash-${q.id}`), ...SECRETS.map(q => `who-${q.id}`), ...[...BLUFFS, PRACTICE_BLUFF].map(f => `bluff-${f.id}`),
      ...AWARDS.filter(a => !a.card).map(a => `award-${a.id}`),
    ])).toEqual([])
  })

  it('has a line for everything written down in the code', () => {
    // every fixed id or numbered family of ids that stands next to "say" in the rules
    const files = (dir: string): string[] => readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [] })
    const lines = files('src/engine').flatMap(f => readFileSync(f, 'utf8').split('\n')).filter(l => /\bsay\b|\bSAY\b/.test(l))
    const fixed = lines.flatMap(l => [...l.matchAll(/'((?:act|bluff|clash|doodle|likely|who|finale|award)-[a-z0-9-]+)'/g)].map(m => m[1]!))
    const families = lines.flatMap(l => [...l.matchAll(/`([a-z]+(?:-[a-z]+)*-)\$\{/g)].map(m => m[1]!))
    expect(missing(fixed)).toEqual([])
    expect(families.filter(f => !Object.keys(SCRIPT).some(id => id.startsWith(f)))).toEqual([])
  })

  it('has a line for everything said in real nights', async () => {
    const said = new Set<string>()
    for (const n of [4, 8, 14, 26]) {
      const night = Night.memory()
      await night.open()
      for (let i = 0; i < n; i++) await night.join(`Guest ${String.fromCharCode(65 + i)}`)
      await night.playAll(night.ids, async () => { for (const id of (await night.state()).state.phase.say) said.add(id) })
    }
    expect(said.size).toBeGreaterThan(80)
    expect(missing(said)).toEqual([])
  }, 60_000)

  it('is short, and written the way it is spoken', () => {
    for (const [id, line] of Object.entries(SCRIPT)) {
      expect(line.length, id).toBeGreaterThan(2)
      expect(line.length, id).toBeLessThanOrEqual(220)
      expect(line, id).toBe(line.trim())
      // numbers and signs as words, no long dashes, no shouting, plain quotes
      expect(line, id).not.toMatch(/\d|[%&+=/@#*_<>[\]{}]|[—–…“”‘’]|!!|\s{2}/)
      expect(line, id).toMatch(/[.!?]["']?$/)
    }
  })
})
