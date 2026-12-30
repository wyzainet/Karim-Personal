# The Countdown Show: final rules and build plan

**Goal:** a finished, beautiful party game show for one family on New Year's Eve 2026: six games, a leaderboard everyone understands, a finale, and a live countdown to midnight.

**Architecture:** pure rules in `src/engine` (no screens, no network), one server route that stores and hands out private views (`src/server`), and screens in `src/ui` that only draw what they are given. A laptop shows `/tv`; phones use `/`.

**Tech stack:** Next.js 16 App Router, React 19, TypeScript, Supabase (database + live updates), vitest.

**Spec:** [the design](../specs/2026-12-30-countdown-show-design.md). Where the two differ, **this page wins**: it holds what the family decided last.

## Rules for everything

- **Look:** "Snow Day in the Mountains". A snowy Lebanese mountain village: planks with snow on them, knitted scarves, yarn rings around faces, woolly hats, snowmen, sledges, a fireplace, a frozen lake. We are inside, it is snowing outside. Colours: night `#13204a`, cream `#fbe8c6`, red `#b8322a`, cedar `#23573f`, blue `#23508c`, amber `#ffc24d`, snow `#eef4ff`. Letters: Kavoon (names, titles), Averia Serif Libre bold (sentences), Rammetto One (numbers, capitals).
- **One points language.** Everything is worth **100** or **50**. No other number ever appears. Every award says why.
- Family-friendly English with a few Lebanese words. Never: politics, war, marriage, babies, alcohol, partying. Teasing is cheeky but kind.
- 6 to 60 people, 20 to 40 expected. Nothing may assume 30.
- TV text is never smaller than 34 px on the 1920 x 1080 stage. Phone text never under 16 px, touch targets at least 48 px.
- Only `transform` and `opacity` are animated. Entrances are worked out from the scene's start time (`useStart`, `useBeat`), so a reload lands in the right place.
- Phones never make sound and never download TV pictures or music. They may vibrate.
- A phone never receives anything its owner shouldn't know (who wrote it, which one is true, the word being acted).
- `prefers-reduced-motion`: no shaking or flying; fades only.
- The repository is public: no family names, photos or answers in it.

## Points

| Game | 100 | 50 |
|---|---|---|
| Most Likely To | You picked the family's top choice | You picked the second choice ("So close") |
| Generation Clash | Right answer | Quick: answered before the snowflake melts. Not your generation: a right answer from another generation's world |
| Who Said That? | Right person. Or: it was your secret and at least half the family got it wrong | |
| Act It Out | | Every word your team guesses, for everyone on the team. Actor: your team guessed at least one word. Referee: thank you. Bet: exactly right |
| Bluff | You found the truth. Or: your team's lie fooled the most people this round | Your team's lie fooled somebody. You wrote the lie your team used and it fooled somebody |
| Doodle Disaster | Right answer. Or: it was your drawing and at least half got it. Masterpiece. Biggest Disaster | |

How we explain it: **"A right answer is 100. Every bonus is 50."** If you can't answer because it is yours, you can earn your 100 another way.

- **Your score** is simply everything you earned tonight, added up. Nothing is scaled or averaged.
- **Same points?** Whoever has more right answers goes first (the board shows that count). Still the same: they share the place.
- **Game winner** (trophy): most points in that game, same tie rule. Act It Out is a team game: the whole winning team wins the trophy.
- **Team race:** after each game the teams are ranked by the average points of their players (each person counts only for the questions they were here for). With T teams the best team gets T marshmallows in its hot-chocolate mug, the next T-1, down to 1. Ties get the higher number. The fullest mug is the Team of the Night. Equally full mugs share the place, in the race and at the end.
- **Practice rounds** never touch the score. The phone still shows what it would have been worth.
- After the last game nobody sees totals until the podium.

## Teams

Fashionably Late (red), Five More Minutes (blue), On Our Way (yellow), Professional Nappers (white), Here for the Food (green), Main Characters (pink). In this order; with fewer people the first ones are used.

## The night

Lobby, welcome, teams, seats, then for each game: title, tutorial (three steps, told by the host), **practice round** (one short round, "Practice, no points"), "Now for real", the game, winners, leaderboard. Food break after Who Said That?. After Doodle Disaster there is no leaderboard: straight to the finale. When the finale ends the TV goes **by itself** to the live countdown.

### 6. Most Likely To (snowmen on the village square)
8 prompts (short 4, practice 1). Vote for a person, 20 to 30 s. A place needs at least two votes; none: "Nobody agrees!". First, tie included, is crowned with a woolly hat; second place gets 50 for its voters; nobody else scores. Then a 9 s "What do you say for yourself?" if one to three people are crowned.

### 5. Generation Clash (sledge race)
12 questions, 3 from each generation's world (short 8, practice 1 easy one). Read aloud, then 20 s. Quick = the first 7 s after answers open, shown as a snowflake that melts on the timer. After each question the sledges show each generation's percentage. Groups under three people are joined (Kids + Teens and Twenties = "Young Ones", Grown-ups + Legends = "Wise Ones"). Generation Cup: the group with the best percentage wins the question's star (ties each); most stars, then best overall percentage, then shared. No cup if only one group.

### 4. Who Said That? (by the fire)
A third of the people as rounds, between 8 and 12 (short 5, practice 1 with a made-up answer from "the goat"). Four names, 20 s. Skipped entirely with fewer than 4 usable answers. Never use answers under 3 letters, non-answers ("idk", "nothing"), the writer's own name, or duplicates. No author twice before everyone eligible was used; decoys from the same generation or team first. The author's phone looks the same except one line: "It's you. Act natural and tap anyone." Their tap never counts. The TV shows only how many have answered, never who.

### 3. Act It Out (the snow stage)
Three rounds; every team plays one turn a round (short: rounds 1 and 3).
1. **Silent:** act only.
2. **Nonsense:** act, and the only words you may say are three silly ones shown on the TV.
3. **Everybody acts:** the whole team acts, one person guesses with their back to the TV. The word is on the TV.

- **The one sentence:** "One person acts out the secret word. Their team shouts guesses. Every word they get is 50 points for the whole team." Never explain it in a longer way.
- One **referee** from another team has the buttons **Got it** (bottom half of the screen), **Skip** and **Foul** above it, dead for 600 ms after each tap, plus **Undo last**. The referee sees the word large, with the parts that must be said in CAPITALS; Arabic guesses count. Skips: three a turn. A foul (they talked, or mouthed it) just means the word doesn't count. No minus points anywhere.
- Actor and next actor are chosen fairly and told a turn ahead; "Swap" picks someone else. The turn starts when the actor (round 3: anyone in the team) or the host taps Start, unlocked 8 s after the last turn; then 3-2-1. After 35 s of waiting the TV says "Waiting for Sam" and the host can swap.
- Turn length: 75 s with up to 3 teams, 70 s with 4, 60 s with 5, 50 s with 6. Two seconds of grace after the buzzer.
- Everyone who isn't playing sees "Tap to peek" (3 s) and bets how many words the team will get, open until Start. The guessing team's phones never show the word. In round 3 the word stays hidden until everyone confirms "Our guesser has turned round".
- After every turn the TV lists each word with a tick or a cross; the host can fix any of them from their phone.
- Every team gets the same mix of easy, medium and hard; kids get easy words. A team with fewer than 3 people here plays last.
- Practice: one 20 s silent turn by the first team, no bets.

### 2. Bluff (on the frozen lake)
5 facts (short 3, practice 1). 45 s to write a lie; teammates see each other's ideas live and tap the ones they like; an unsent draft counts. 12 s: the team's favourite is chosen (most likes, then earliest). Then everybody picks from the lies and the truth, in capitals, at most 30 letters, teams + 1 choices and never fewer than 4. Your own team's lie is greyed out. Reveal: one plank of ice after another cracks, showing who fell in and who wrote it, then the truth.
Someone who types the truth is told nothing now; at the reveal the TV says who "wrote the TRUTH!" and they get the 100 for finding it. Truth check: ignore capitals, punctuation, articles and a final s; one wrong letter only in words of 7 or more with the same first letter. The same lie from two teams is shown once and both get the credit. No idea from a team: the game's own fake is used and earns nothing.

### 1. Doodle Disaster (frosted windows)
Round 1, silly scenes: everyone gets a different prompt, 75 s. Round 2, family portraits: everyone secretly draws one other person, each person exactly once, 75 s. After each round some drawings are redrawn stroke by stroke on the TV while everyone picks from four answers, 20 s: scenes 4, portraits 6 (short: 3 and 3). Only drawings with at least 3 strokes or 2 s of drawing are used. Then votes, 25 s each: Biggest Disaster among the scenes, Masterpiece among the portraits, never your own. After the last vote your portrait arrives on your phone: "Hold it up next to your face!", with "Keep this one private". Practice: draw a cat in 15 s, then the TV shows six cats; no voting.

### 0. The finale (the village at night)
At most 4 minutes: 8 funny awards from what really happened (9 s each), the trophy cabinet (18 s), Team of the Night (12 s), podium third, second, first (40 s), everyone's card and the group photo (30 s).

## The countdown

When the finale is over, or 90 seconds before midnight if the show is still on, the TV goes to a full-screen snowy village at night with **one elegant timer in the middle**, counting real time to midnight in Beirut (server clock, not the laptop's). No snow digits, no characters along the bottom. The village grows more alive as midnight comes: windows light up one by one, lanterns, falling snow, soft moon. Last ten minutes, last minute (music starts that peaks exactly at zero), last ten seconds: the same elegant numerals, larger, each second with a soft pulse of light and the recorded count. Zero: real-looking fireworks over the mountains, "2027" and "Happy New Year" in the same glowing letters. After about a minute the fireworks become gentle and the scene stays until the host moves on.
In a rehearsal the countdown runs from 75 seconds.

## Sound

TV only, `import { sound } from '@/ui/sound'`. While people choose: the game's own track. When 10 s are left: `sound.loop('clock')`. When answers close: `sound.music('suspense')` under the reveal, `drumroll` before a punchline, then `correct`, `tada`, `wahwah`, `icecrack` and friends. The host's voice always ducks the music.

| Moment | Track |
|---|---|
| Lobby, welcome, teams, seats | lobby |
| The six games | likely, clash, who, act, bluff, doodle |
| Reveals | suspense |
| Winners, leaderboard | board |
| Food break | break |
| Awards, podium | awards |
| Waiting for midnight | snow |
| Last 60 seconds | lastminute |
| After midnight | party |

## Contracts

- `Phase.practice`: this screen belongs to a practice round. `GameCtx.practice`: `start()` must return a one-round game; when it says `over`, the show goes to "Now for real" and calls `start()` again without it.
- `Award.reason` is one of the reasons in `types.ts`; `POINTS[reason]` in `src/engine/points.ts` is the only place a number is written. Games award by reason: `give(game, key, player, reason)`.
- `PhoneView.earned`: what this phone just earned, `{ reason, label, points }[]`, or `null` when this screen pays nobody. Games don't compute it.
- `PhoneScreen.result?: { mood: 'right' | 'close' | 'wrong' | 'fooled' | 'star' | 'watch'; title: string; line?: string }`: the shared `<Result />` shows it after the TV's punchline (`phase.punch`), with the snow burst, the hat, `+100` and its reasons.
- Shared look: `src/ui/snow`. Nobody draws their own wood, wool or snow.
- Each game owns `src/engine/games/<id>/engine.ts`, `src/ui/games/<id>/{Tv,Phone,Tutorial}.tsx`, `tests/<id>.test.ts`.

## Review focus

1. A phone that is locked, reloads or loses signal in the middle of a question: same question, same answer, no lost points.
2. Two people tapping Next, Start or Got it at the same moment: one step, one word.
3. Long names, 60 people, 6 people, a team of 2: nothing cut off, nothing empty.
4. Everyone answers at once, nobody answers, or only the author is left: no dead screen.
5. The show runs late: games get shorter, then the show leaves games out by itself (Bluff, Doodle Disaster, Who Said That?, Generation Clash, in that order, never the last one left), so the winners come at least four minutes before midnight. Midnight always wins and nothing is lost.
6. The internet or the laptop goes at the end: the TV and the phones count down on their own from 40 seconds before midnight, and another laptop can carry on with the four letters and four numbers on the host's phone.

## Tasks

- [ ] Shared rules: points, practice rounds, earned lines, team names, countdown after the finale (`src/engine`, `tests/show.test.ts`)
- [ ] Snow look (`src/ui/snow`)
- [ ] Sound (`src/ui/sound`, `public/sound`) and voice (`src/content/script.ts`, `public/voice`)
- [ ] Countdown and fireworks (`src/ui/midnight`)
- [ ] Screens between games, lobby, phone frame, host remote (`src/ui/tv`, `src/ui/phone`)
- [ ] The six games
- [ ] Finale, keepsake page, time capsule
- [ ] Whole nights with pretend guests at 6, 20, 27, 33, 40 and 60; screenshots of every screen
- [ ] Live on Vercel, measured, rehearsed
