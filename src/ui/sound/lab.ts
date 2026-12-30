/** For the dev page and for measuring: render music or effects faster than real time, through the same desk the show uses. */
import { Bank } from './bank'
import type { Fx } from './effects'
import { Band, Desk, Stage, type Seat } from './player'
import type { TrackName } from './tracks'

let bank: Bank | undefined
export async function shelf() { bank ??= new Bank(); await Promise.all([bank.want('effects')]); return bank }
async function offline(sec: number, play: (desk: Desk, tape: Bank['tape']) => void) {
  const b = await shelf(), ctx = new OfflineAudioContext(2, Math.round(sec * 48000), 48000), desk = new Desk(ctx)
  desk.echo.buffer = b.tape.get('room:0')!
  play(desk, b.tape)
  return ctx.startRendering()
}
export async function renderTrack(name: TrackName, sec: number, seat?: Seat) {
  await (await shelf()).want(name)
  return offline(sec, (desk, tape) => {
    const band = new Band(desk, tape, name, 0, seat), ctx = desk.ctx as OfflineAudioContext
    band.fill(0.2)
    // book notes a little ahead, as the live player does
    for (let t = 0.1; t < sec; t += 0.1) void ctx.suspend(t).then(() => { band.fill(t + 0.2); void ctx.resume() })
  })
}
export const renderEffect = (name: Fx, sec = 4) => offline(sec, (desk, tape) => new Stage(desk).play(tape.get(`fx:${name}`)!, 0, { gain: 1 }))
export const renderDesk = offline
