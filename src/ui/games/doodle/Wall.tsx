'use client'
import { memo, useEffect, useMemo } from 'react'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit/Face'
import { Board, Plus, Puff, Rope, Sprite, Sweater } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Clock, Confetti, CrowdStrip, music, Tag, useCues, useStart } from '../../tv/parts'
import s from './doodle.module.css'
import { fetchDrawing } from './ink'
import { useStep, type Card, type DoodleTv } from './Tv'
import { Ice, Sketch, tall, Window } from './Window'

/** Splits a list into pages of nearly the same length, never more than `max` on one. */
function pages<T>(list: T[], max: number): T[][] {
  const n = Math.max(1, Math.ceil(list.length / max)), out: T[][] = []
  for (let i = 0; i < n; i++) out.push(list.slice(Math.round((i * list.length) / n), Math.round(((i + 1) * list.length) / n)))
  return out
}
const say = (d: DoodleTv) => (d.kind === 'portrait' ? 'Which portrait is the masterpiece?' : 'Which one is the biggest disaster?')

/** One screenful of the wall. Its own component, so a vote coming in doesn't start its entrance again. */
const Page = memo(function Page({ set, start, first, out, many, two }: { set: Card[]; start: number; first?: boolean; out?: boolean; many: boolean; two: boolean }) {
  const at = useStart(), who = usePeople()
  // a big family gets two rows, and the clock and the counter their own column on the right
  const rows = many ? 2 : 1, per = Math.ceil(set.length / rows), H = (two ? 842 : 878) - 146, h = H / rows, words2 = many && set.some(c => c.text), w = words2 ? 216 : many ? 250 : set.length > 4 ? 336 : set.length === 4 ? 388 : 402, step = many ? 400 : Math.min(1880 / per, w * 1.44), mid = many ? 820 : 960, cap = many ? 388 : Math.min(step - 10, 520), ch = words2 ? 128 : many ? 98 : 150
  return (
    <div className={out ? snow.out : undefined} style={{ position: 'absolute', inset: 0 }}>
      {set.map((c, j) => {
        const r = Math.floor(j / per), inRow = r ? set.length - per : Math.min(per, set.length), x = mid + (j % per - (inRow - 1) / 2) * step, y = 146 + r * h + (many ? 0 : (h - tall(w) - ch + 14) / 2), words = c.text ?? who(c.who)?.name ?? 'Somebody'
        return (
          <div key={c.id} className={out ? undefined : first ? snow.drop : snow.pop} style={{ ...at(start + j * (first ? 110 : 70)), position: 'absolute', left: x - w / 2, top: y, width: w, height: tall(w) }}>
            <Sketch x={0} y={0} w={w} seed={j} id={c.id} label={words} />
            <Board kind="tag" x={(w - cap) / 2} y={tall(w) - 34} w={cap} h={ch} size={many ? 42 : 52} lines={2}>{words}</Board>
          </div>
        )
      })}
    </div>
  )
})

export function Vote({ d }: { d: DoodleTv }) {
  const at = useStart()
  const { view, live } = useTv()
  const p = view!.phase, two = view!.people.length > 34, many = d.wall.length > 24
  const sets = useMemo(() => pages(d.wall, d.wall.length <= 5 ? 5 : many ? 8 : 4), [d.wall, many])
  // the later pages are fetched while the first one is on, a few at a time
  useEffect(() => { const t = d.wall.map((x, i) => setTimeout(() => void fetchDrawing(x.id), 900 + i * 120)); return () => t.forEach(clearTimeout) }, [p.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // every page is on at least once before the time is up
  const each = Math.max(2600, Math.min(7000, ((p.endsAt ?? 25_000) - p.startsAt - 1800) / sets.length)), k = useStep(each, 700)
  const n = new Set<string>((live.answered as string[] | undefined) ?? view!.answered).size, all = view!.people.length
  useCues([[0, () => sound.music('doodle')], [350, () => sound.fx('slam', { gain: 0.6 })]])
  return (
    <>
      {k > 0 && sets.length > 1 && <Page key={`o${k - 1}`} set={sets[(k - 1) % sets.length]!} start={0} out many={many} two={two} />}
      <Page key={sets.length > 1 ? k : 0} set={sets[k % sets.length]!} start={700 + (sets.length > 1 && k > 0 ? k * each + 260 : 0)} first={k === 0} many={many} two={two} />
      <div className={snow.swing} style={{ ...at(60), position: 'absolute', left: 362, top: 0, width: 1180, height: 140 }}><Rope x={90} y2={40} /><Rope x={1090} y2={40} /><Board kind="plank" x={0} y={8} w={1180} h={134} size={72} lines={1}>{say(d)}</Board></div>
      <Tag x={40} y={24}>{`Round ${d.round}`}</Tag>
      <Clock x={many ? 1646 : 1670} y={6} size={many ? 250 : 212} />
      <CrowdStrip label={false} />
      <Board key={n >= all ? 'all' : n > 0 ? 'some' : 'none'} kind="tag" className={snow.pop} style={n ? undefined : at(1600)} {...(many ? { x: 1638, y: 290, w: 266, h: 190, size: 50, lines: 2 } : { x: 1440, y: two ? 768 : 804, w: 450, h: 104, size: 48 })}>{n >= all ? 'All in!' : n > 0 ? `${n} of ${all} have voted` : 'Vote on your phone'}</Board>
    </>
  )
}

export function Crown({ d }: { d: DoodleTv }) {
  const { view } = useTv(), punch = view!.phase.punch
  return d.winners.length ? <Winner d={d} punch={punch} /> : <Nobody d={d} punch={punch} />
}

const votes = (n = 0) => (n === 1 ? '1 vote' : `${n} votes`)
function Winner({ d, punch }: { d: DoodleTv; punch: number }) {
  const at = useStart(), who = usePeople(), { view } = useTv(), after = useBeat(punch + 1500)
  const k = d.winners.length, one = k === 1, w = one ? 700 : k === 2 ? 570 : 520, step = one ? 0 : w + 70, y = one ? 150 : 160, shown = d.winners.slice(0, 3), n = shown.length
  const title = d.kind === 'portrait' ? (one ? 'The Masterpiece' : 'The Masterpieces') : one ? 'The Biggest Disaster' : 'The Biggest Disasters', roll = punch - 2250
  const caption = (c: Card) => c.text ?? who(c.who)?.name ?? 'Somebody'
  useCues([
    [0, () => music('suspense')], [350, () => sound.fx('slam', { gain: 0.6 })], ...(one ? d.rest.map((_, i) => [900 + i * 600, () => sound.fx('pop', { pitch: i * 4 })] as [number, () => void]) : []),
    [roll, () => sound.fx('drumroll')], [punch, () => { sound.fx('tada'); sound.fx('cheer') }], [punch + 1400, () => sound.music('doodle')], [punch + 2500, () => sound.fx('ding')],
  ])
  return (
    <>
      {after && <Confetti />}
      {one && d.rest.map((c, i) => (
        <div key={c.id} className={after ? snow.out : snow.drop} style={{ ...(after ? {} : at(500 + i * 600)), position: 'absolute', left: i ? 1470 : 90, top: 300, width: 360, height: tall(360) }}>
          <Sketch x={0} y={0} w={360} seed={i + 1} id={c.id} label={caption(c)} /><Board kind="tag" x={30} y={tall(360) - 40} w={300} h={104} size={54}>{votes(c.votes)}</Board>
        </div>
      ))}
      {shown.map((c, i) => {
        const x = 960 + (i - (n - 1) / 2) * step - w / 2
        return (
          <div key={c.id} className={snow.up} style={{ ...at(200 + i * 120), position: 'absolute', left: x, top: y, width: w, height: tall(w) }}>
            <div className={snow.squash} style={{ ...at(punch), position: 'absolute', inset: 0 }}>
              <Sketch x={0} y={0} w={w} seed={i} id={c.id} label={caption(c)} ice={<Ice w={w} seed={i + 1} className={s.melt} style={at(punch - 350)} />} />
              <Board kind="tag" className={snow.slam} style={at(punch + 500)} x={(w - Math.min(w + 40, 760)) / 2} y={tall(w) - 66} w={Math.min(w + 40, 760)} h={136} size={66} tone="amber" lines={2}>{caption(c)}</Board>
            </div>
          </div>
        )
      })}
      <div className={snow.swing} style={{ ...at(60), position: 'absolute', left: 510, top: 0, width: 900, height: 150 }}><Rope x={90} y2={40} /><Rope x={810} y2={40} /><Board kind="plank" x={0} y={4} w={900} h={144} size={88} font="display">{title}</Board></div>
      {after && one && shown.map(c => {
        const p = who(c.by)
        return p && (
          <div key={c.id}>
            <div className={snow.up} style={{ ...at(punch + 1700), position: 'absolute', left: 150, top: 360 }}><Sweater p={p} w={290} teams={view!.teams} pose="cheer" crowned mood="love" /></div>
            <Board kind="tag" className={snow.pop} style={at(punch + 2000)} x={65} y={810} w={460} h={132} size={74} font="display" tone="amber">{p.name}</Board>
            <Board kind="tag" className={snow.pop} style={at(punch + 2200)} x={1400} y={200} w={470} h={150} size={84} font="num">{votes(c.votes)}</Board>
            <Plus n={100} reason={d.kind === 'portrait' ? 'Masterpiece' : 'Disaster'} className={snow.pop} style={at(punch + 2500)} w={300} x={1485} y={400} />
            <Board kind="panel" className={snow.up} style={at(punch + 2900)} x={1390} y={680} w={490} h={270} size={56}>{d.line}</Board>
          </div>
        )
      })}
      {after && !one && shown.map((c, i) => {
        const p = who(c.by), x = 960 + (i - (n - 1) / 2) * step
        return p && <div key={c.id} className={snow.up} style={{ ...at(punch + 1700 + i * 160), position: 'absolute', left: x - 265, top: y + tall(w) + 116, width: 530, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}><Face p={p} size={104} teams={view!.teams} crowned /><Board kind="tag" w={410} h={108} size={56} font="display">{`by ${p.name}`}</Board></div>
      })}
      {after && !one && <><Plus n={100} reason={`${votes(shown[0]!.votes)} each`} className={snow.pop} style={at(punch + 2500)} w={250} x={1640} y={10} />{k > n && <Board kind="tag" className={snow.pop} style={at(punch + 2200)} x={40} y={30} w={420} h={104}>{`and ${k - n} more`}</Board>}</>}
    </>
  )
}
function Nobody({ d, punch }: { d: DoodleTv; punch: number }) {
  const at = useStart()
  useCues([[0, () => music('suspense')], [punch, () => sound.fx('wahwah')], [punch + 600, () => sound.music('doodle')]])
  return (
    <>
      <Board kind="plank" className={snow.slam} style={at(punch - 250)} x={360} y={170} w={1200} h={240} size={150} font="display" tone="amber">Nobody agrees</Board>
      <Board kind="panel" className={snow.up} style={at(punch + 600)} x={360} y={480} w={1200} h={260} size={66}>{d.line}</Board>
      <div className={snow.slideR} style={{ ...at(punch + 1200), position: 'absolute', left: 1290, top: 712 }}><Sprite n="goat" w={330} flip /></div>
      <Puff at={punch} x={960} y={410} w={1200} />
    </>
  )
}

/** Everybody gets their own portrait. The TV shows them all next to the real faces, page after page. */
export function Gift({ d }: { d: DoodleTv }) {
  const at = useStart(), who = usePeople(), { view } = useTv()
  const sets = useMemo(() => pages(d.pairs, d.pairs.length <= 3 ? 3 : 6), [d.pairs]), each = Math.max(1700, 11_000 / sets.length), k = useStep(each, 500), i = Math.min(k, sets.length - 1), set = sets[i]!
  useCues([[0, () => sound.music('doodle')], [350, () => sound.fx('slam', { gain: 0.6 })], [700, () => sound.fx('sparkle')]])
  const rows = set.length > 3 ? 2 : 1, per = Math.ceil(set.length / rows), w = rows === 2 ? 300 : 400, step = 1880 / Math.max(per, 3), H = 850 / rows
  return (
    <>
      <div key={i} style={{ position: 'absolute', inset: 0 }}>
        {set.map((g, j) => {
          const p = who(g.who), r = Math.floor(j / per), inRow = r ? set.length - per : Math.min(per, set.length), x = 960 + (j % per - (inRow - 1) / 2) * step, f = w * 0.66
          return p && (
            <div key={g.id} className={i === 0 ? snow.drop : snow.pop} style={{ ...at((i === 0 ? 500 : 500 + i * each) + j * 70), position: 'absolute', left: x - (w + f) / 2 + 6, top: 210 + r * H + (H - tall(w)) / 2 - 14, width: w + f, height: tall(w) }}>
              <Sketch x={0} y={0} w={w} seed={j} id={g.id} label={`A portrait of ${p.name}`} />
              <div className={j < 6 ? snow.bob : undefined} style={{ ['--d' as string]: `${-j * 430}ms`, position: 'absolute', left: w - 14, top: tall(w) * 0.16, lineHeight: 0 }}><Face p={p} size={f} teams={view!.teams} big={f > 200} mood={(['smug', 'wow', 'happy', 'love'] as const)[j % 4]} /></div>
              <Board kind="tag" x={w - 84} y={tall(w) * 0.16 + f - 2} w={f + 152} h={98} size={50} font="display">{p.name}</Board>
            </div>
          )
        })}
      </div>
      <div className={snow.swing} style={{ ...at(60), position: 'absolute', left: 190, top: 0, width: 1540, height: 200 }}><Rope x={130} y2={50} /><Rope x={1410} y2={50} /><Board kind="plank" x={0} y={20} w={1540} h={180} fit={false}><span style={{ display: 'block', textAlign: 'center', lineHeight: 1.12 }}><span style={{ display: 'block', fontSize: 44 }}>Your portrait is on your phone.</span><span style={{ display: 'block', fontSize: 84, color: '#ffc24d' }}>Hold it up next to your face!</span></span></Board></div>
    </>
  )
}
