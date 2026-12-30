# The Countdown Show: design

A New Year's Eve game show for one big family. Everyone plays on their own phone, and the TV runs the show.

Status: being built. After seeing the design, the family asked for two changes, now included: adapt to any number of people, and run perfectly smoothly. Items marked **(my call)** were not decided by the family and can be changed.

## Why

About 30 relatives of all ages are together on New Year's Eve (December 31, 2026). The night should fill 1–2 hours with laughing, not waiting, and leave them with something to remember. It should feel as polished as Kahoot or Fibbage, but work for 30 people instead of 8.

**Goals**
- Six well-made games that mix knowledge, getting to know each other, and silliness.
- An accurate leaderboard that tracks every game's winners and the whole night.
- Quick, smooth and cute on any phone. No app to install and no account.
- One person can run it and still play.

**Not goals:** other languages, playing from separate homes, public sign-ups, reuse as a commercial product.

**This fails if:** people sit idle for more than about a minute and a half, a score is wrong, a locked phone loses someone's points, or a grandparent can't work out what to tap.

## Assumptions
- One TV or projector everyone can see, driven by a laptop in Chrome (HDMI or casting). Built-in TV browsers are not supported.
- 20 to 40 players expected, and the number isn't known in advance. Everything adapts to whoever joins; it must work from 6 to 60.
- Family-friendly English with Lebanese words in English letters (teta, jeddo, yalla). See "What the family chose".
- Children who can't read or type yet share a phone with someone older, under a joint name.
- Wi-Fi or mobile signal at the party that 30 phones can use at once.

## What the family chose

The party is at home in Lebanon. The family is Lebanese and Syrian; most grew up there, a few in London or New York. The host connects a laptop to the TV and plays on their own phone.

| Question | Answer |
|---|---|
| Language | English with Lebanese words in English letters |
| Trivia | Mostly worldwide, with some Lebanese and Syrian questions |
| Difficulty | Mixed: easy to start, a few that cause arguments at the end |
| Never mention | Politics and war; marriage and babies; alcohol and partying |
| Children | A few aged 5 to 9, sharing a phone with someone older; easier words for them |
| Teasing | Cheeky but kind |
| Secret questions | Funny. The point is to laugh; at most one in ten is warm |
| Family's own questions | Not needed; all content is written for them |
| Start | Around 10:00 pm |
| Break | One, after game three |
| Teams | Mixed by the app, adjustable by the host |
| Connection | Power may cut. Guests use Wi-Fi or 3G |
| Look | Beirut rooftop at night, ending in realistic fireworks over Raouche |
| People appear as | Selfies, which must be quick and reliable |
| Sound | Music and effects, plus a recorded host with a realistic voice (added later, at the family's request) |
| Learning the games | A cute animated tutorial before every game, so nobody is lost |

**What that changes**
- **Finish on time.** With a 10:00 pm start, the winners are crowned by 11:45 pm, then the TV goes to the midnight countdown. Before each game the app compares the clock with the time left and sets the number of rounds to fit. The host sees the expected finish and can override it. Starting late shortens games rather than dropping one.
- **Power cuts.** Everything is saved as it happens. When the TV or a phone comes back it returns to the same moment, and the show pauses by itself while the TV is missing. If the router is down, the laptop can use a phone's hotspot.
- **3G.** Phones load a small page first and very little after it. Nothing heavy (music, backdrop, fireworks) is ever sent to a phone.
- **Selfies.** The phone's own camera opens, the picture is shrunk on the phone to a few kilobytes before sending, and it shows instantly while it uploads in the background with retries. If someone declines or it fails, they get an animal character and can add a selfie later. Photos appear in a decorated round frame with a party hat. They are private to the night's link, and the host can delete them all.

**The spoken host**
- One warm, funny presenter welcomes everyone, explains each game, reads every question aloud, reacts to results, and leads the midnight countdown.
- Recorded in advance and played by the TV only, so there is no delay on the night. Nothing depends on it: every spoken line is also on screen, and the host can mute the voice separately from the music.
- It can't say people's names or read answers they typed, because those don't exist until the night.
- Music dips while the voice speaks. A question's timer starts only after it has been read out.

**The tutorials**
- Before each game the TV plays a 20-second cartoon in three steps. The animal characters play a pretend round on a giant phone, so people see exactly what they will tap. The host narrates.
- Phones show the same three steps as pictures, with a "Got it" button. The TV shows who is ready.
- The host can replay it or skip it.
- Act It Out gets a short extra tutorial before each of its three rounds, because the rules change.

## Content standard

Every question, prompt and word has to earn its place:
- It gets a laugh, starts an argument, or teaches something worth repeating. "Fine" is not enough.
- It is specific. "Most likely to say 'we're leaving' and stay two more hours at the door" is good; "most likely to be funny" is not.
- It is clear the first time it is read aloud, by a 10-year-old and a 75-year-old, and by a cousin who grew up in New York.
- It is true and checked, if it is a fact. No trick wording and no two defensible answers.
- It fits this family: Sunday lunches, teta's kitchen, WhatsApp voice notes, relatives who arrive with six bags. No clichés that make fun of being Arab.
- It never touches the topics on the family's list.

Two reviewers read every item, one for quality and one for facts and sensitivity. Weak items are cut, not polished.

## The night

The games count down to midnight: 6, 5, 4, 3, 2, 1, then the finale.

| # | Game | Mostly | About |
|---|---|---|---|
| – | Lobby: join, pick a character, answer 3 secret questions | – | while people arrive |
| 6 | Most Likely To | Know each other | 7 min |
| 5 | Generation Clash | Knowledge | 9 min |
| 4 | Who Said That? | Know each other | 11 min |
| – | Food break (optional) | – | host decides |
| 3 | Act It Out | Funny, on your feet | 24 min |
| 2 | Bluff | Funny + knowledge | 13 min |
| 1 | Doodle Disaster | Funny | 13 min |
| 0 | Finale: awards, podium, fireworks | – | 8 min |

With intros and leaderboards between games, that is about 95 minutes, or 1 hour 50 with a 15-minute break. The host can set any game to Short (roughly half) or skip it. The finale should end before midnight, so a 9:00 pm start leaves about an hour to spare. The host's phone shows the expected finish time and warns if the show would run past 11:45 pm.

## Adapting to the number of people

Nothing is fixed at 30. The app works everything out from who is in the room when each game starts, and again when people arrive or leave.

| People | Teams | Act It Out | Who Said That? | Show length before the break |
|---|---|---|---|---|
| 20 | 3 (6-7 each) | 9 turns of 75 s | 8 rounds | about 1 h 25 |
| 25 | 4 (6-7 each) | 12 turns of 70 s | 8 rounds | about 1 h 30 |
| 30 | 5 (6 each) | 15 turns of 60 s | 10 rounds | about 1 h 35 |
| 35 | 6 (5-6 each) | 18 turns of 50 s | 12 rounds | about 1 h 40 |
| 40 | 6 (6-7 each) | 18 turns of 50 s | 12 rounds | about 1 h 40 |

- Teams = people / 6, rounded, never fewer than 2 or more than 6. Rounds of Who Said That? = people / 3, between 8 and 12.
- Bluff always shows at least four choices; with few teams the game adds its own fakes.
- Points are per person and team results are averages, so a team of 5 and a team of 7 compete fairly.
- Someone arriving late joins the smallest team from the next question. Someone who leaves is never waited for, chosen to act, or counted against their team.
- Player grids, the leaderboard and the TV lobby are laid out for 6, 20, 40 and 60 people.

## Joining, characters and teams

1. The TV shows a QR code and a 4-letter code. Scanning opens the game in the phone's browser.
2. Enter a name and take a selfie, then pick a party hat and colour. Anyone can use an animal character instead. Duplicate names are refused with a suggestion ("Sam 2").
3. Pick a generation: **Kids** (under 13), **Teens & Twenties**, **Grown-ups** (30s–50s), **Legends** (60+).
4. Answer 3 secret questions (used in Who Said That?).
5. The player's picture pops up on the rooftop on the TV. (Below, "character" means the selfie in its frame, or the animal.)

**Teams for the night.** When the host presses Start, the app makes teams of about six (30 people = five teams; never fewer than two teams or more than six), spreading each generation across the teams as evenly as the numbers allow. Each team has a colour, a mascot and a silly name. The host can move people. Late arrivals join the smallest team and play from the next question.

## The six games

Every question ends early once all connected players have answered. "Speed bonus" means up to 50 extra points, falling steadily to 0 as the timer runs out. It is never doubled.

### 6. Most Likely To
Warm-up; no typing.
- 8 prompts, for example "Most likely to fall asleep before midnight".
- Phones show every player's character in a scrolling grid, A–Z. Pick one person in 20 seconds. Voting for yourself is allowed.
- TV reveals third, second, then first place. The winner gets a crown on their character until the next prompt, and a "Defend yourself!" 10-second spotlight that the host can skip.
- **Points:** 100 for voting for the winner; 50 for being crowned. If people tie for first, all of them are crowned and any vote for them counts.

### 5. Generation Clash
- 12 four-choice questions, 3 from each generation's world: cassette tapes and old TV for the Legends, slang and apps for the kids. 15 seconds each.
- After each question the TV shows how each generation did as a percentage, so a big generation has no advantage.
- **Points:** 100 for correct, plus speed bonus. A correct answer from another generation's world is doubled ("Time Traveller").
- The Generation Cup goes to the generation with the highest percentage correct, exactly as shown on the TV. Speed and doubling don't affect it.

### 4. Who Said That?
- 10 rounds. The TV shows a question and one real answer from the lobby. Phones show four names; pick the author in 20 seconds.
- Decoy names come from the same generation or team where possible, so it isn't obvious.
- The author's phone says "Shh, it's you. Act natural!" and lets them tap a decoy so nobody notices.
- Drumroll, then the author's character bursts out.
- **Points:** 100 for correct plus speed bonus. The author gets 5 for each person fooled (about 90 in a typical round, similar to a good guess, so being picked doesn't decide the game).
- No author is featured twice until everyone eligible has been featured. Answers not used appear, with names, in the break gallery on the TV.
- A word filter blocks rude answers when they are typed, and the host can skip any answer instantly.

### 3. Act It Out
One person gets a word and their team must guess it. Three rounds; every team plays one 60-second turn per round, so five teams play 15 turns.

| Round | What the actor may do |
|---|---|
| **1. Silent** | Act only. No sounds. |
| **2. Nonsense** | Act, but the only words they may say are three random ones shown on the TV, such as "banana, Tuesday, moustache". |
| **3. Everybody Acts** | The whole team acts, silently, and one person guesses. The word is on the TV and the guesser stands with their back to it. |

- The app picks who acts, choosing someone who hasn't yet. Anyone can tap "Pass" and the app picks someone else on the team.
- In rounds 1 and 2 the word shows on the actor's phone. Kids get easier words.
- **Referee:** one person from another team gets three buttons: **Got it**, **Skip** and **Foul**. The actor's hands stay free, and nobody scores their own team. Foul (they talked, mouthed or pointed at the answer) drops that word. The host can undo the last tap. The referee doesn't bet, and gets a flat 15 points instead.
- **No waiting:** the next actor and referee are told during the turn before, so the changeover takes about 35 seconds.
- **Everyone else:** they see the word on their own phones, so they are in on the joke, and before each turn they bet on how many words the team will get.
- Two free skips per turn; more are allowed but cost 50 each. A foul also costs 50, so it is never better than skipping. A turn never scores below 0.
- A round always finishes, so every team gets the same number of turns. Short mode drops round 2. If the host ends the game mid-round, that round doesn't count.
- **Points:** 100 per word for everyone on the team, plus 20 per word for the actor (in round 3, the guesser). Bets: 30 for exactly right, 10 for one off.

**Why teams of about six.** Three formats were compared for 30 people and roughly 20 minutes (about 15 turns, at 60 seconds plus a changeover):

| Format | What happens |
|---|---|
| Pairs (15 pairs) | One turn each. You play for 1 minute and watch for 20. Shy people are put on the spot. |
| Two teams of 15 | Only half the family ever acts, and 14 people shout guesses at once. |
| **Five teams of six (chosen)** | Three turns per team, everyone performs in round 3, and everyone else is betting or refereeing. |

Published guidance found in search points the same way: partygames.guide suggests 4–6 per team, guides for large groups name waiting around as the main problem, and "reverse charades" (whole team acts) is often recommended for crowds. These were read as search excerpts; the pages themselves could not be opened.

### 2. Bluff
- 6 rounds. The TV shows a strange true fact with a missing word.
- Everyone types a fake answer (45 seconds). Teammates see each other's ideas appear and tap the ones they like. The most-liked idea becomes the team's fake; ties go to the earliest.
- If someone types the real answer, the game accepts it normally and quietly leaves it out of the team's ideas. Refusing it would give the answer away.
- The TV lists the fakes and the real answer in random order. Everyone picks alone, in 25 seconds. Your own team's fake is greyed out.
- Reveal one fake at a time, showing who fell for it and which team wrote it, then the truth.
- **Points:** 100 for finding the truth. Every member of a team gets 25 per person their fake fooled, up to 150. The writer gets 50 more if their line fooled anyone.
- If two teams write the same fake, it is shown once and both get the credit. If a team writes nothing, the game supplies a fake that earns nobody points.

### 1. Doodle Disaster
- **Round 1, Silly Scenes:** everyone gets a different secret prompt ("A cat who is late for work") and 75 seconds to draw with a finger. Colours, two brush sizes and undo.
- **Round 2, Family Portraits:** everyone secretly draws another player. Each person is drawn exactly once, so everyone gets a portrait.
- After each round, 6 drawings are featured. The TV redraws each one stroke by stroke while everyone picks what (or who) it is from four choices, in 20 seconds.
- **Points:** 100 for correct plus speed bonus. The artist gets 4 per correct guess, about the same as a typical guesser earns.
- **Museum of Disasters:** every drawing from the night appears on a TV wall, several at a time, and on phones to browse while voting. Everyone gives one vote for Masterpiece and one for Biggest Disaster, not for themselves. Each winner gets 100.
- Drawings save as you go, so running out of time or locking the phone loses nothing.

### 0. Finale
1. **Silly awards** from what really happened: Best Liar, Mind Reader, Fastest Thumbs, Sloth of the Year, Most Crowned, Time Traveller, Masterpiece, Biggest Disaster.
2. **Trophy cabinet:** the winners of all six games.
3. **Team of the Night**, then the **podium**: third, second, first, with fireworks.
4. Every phone shows a personal card: final place, best game and one title earned that night, so nobody leaves with nothing.

## Leaderboard and scoring

- **Each game is worth the same.** Within a game, players earn the points above. When it ends, the best score becomes 1,000 night points and everyone else is scaled to match. No single game can decide the night.
- **Two races:** Player of the Night (total night points) and Team of the Night (for each game, the average of the team members who played it, added up). Averages keep uneven teams fair.
- **Every game has winners:** top player and top team, kept in the trophy cabinet. Ties share the trophy.
- **Overall ties** go to whoever has more game trophies; if still tied, they share the crown.
- **Accuracy:** every award is saved as its own line (who, game, question, reason, points), and one player can never be paid twice for the same thing. All totals are added up from those lines, never kept as a running number, so they can always be rechecked. The host can add a correction line, or remove a player.
- The TV shows the board after every game, with characters climbing and falling. Phones always show your own place and your points for the last question.

## What makes it memorable
- **Midnight takeover:** at any moment the host can switch the TV to a giant countdown with fireworks. The game waits and picks up where it stopped. At 11:50 pm the host's phone suggests it. It uses the TV laptop's clock.
- **Time capsule:** during the break everyone writes a wish or prediction for 2027. It stays sealed on the keepsake page until December 31, 2027.
- **Keepsake page:** a private link with the final standings, awards, best answers, every drawing and a group photo the host takes at the end. Each person can save their portrait.
- **Reactions:** tap an emoji and it floats up the TV.
- **Sound:** music and effects from the TV only, with a mute button.

## Running it
- **Host remote:** the host's phone has the normal game plus a drawer: Next, Pause, Skip, Undo, Move player, Correct score, Midnight. A PIN protects it.
- **Rehearsal mode:** fills the room with pretend players so the host can try everything alone beforehand.
- **Dropped phones:** reopening the link returns you to the same player, score and question. The game never waits for a disconnected phone.
- **TV reload:** the show resumes exactly where it was.

## Look and feel **(my call)**
- **The setting is a rooftop party in Beirut.** String lights, plants and a low wall in front; the city and the sea behind, with the Raouche rocks. The sky moves from sunset to deep night as the games count down from 6 to 0, so the room feels midnight getting closer.
- **The midnight fireworks are realistic:** rockets that climb, burst, droop and fade, light the skyline and reflect in the sea, with the boom arriving just after the flash.
- Guests appear as selfies in round frames with party hats. Sixteen drawn animal characters stand in for anyone without a photo and are the team mascots.
- Each game has its own accent colour and title card within the same rooftop world.
- Chunky rounded lettering, readable from across a room. On phones, one task per screen and large buttons.
- Movement is quick and bouncy, and never delays an answer. Phones set to reduce motion get simple fades.
- The lobby and the first game are built first, so the look can be corrected before the rest follows.

## Content
- At least twice what one night uses, so a second run doesn't repeat: 40 Most Likely prompts, 60 generation questions, 12 secret questions, 250 words to act, 25 bluff facts, 90 drawing prompts with decoys.
- Every trivia answer and bluff fact is checked against a source, and the source is recorded next to it.
- No alcohol, crude or hurtful prompts; Most Likely prompts tease but never insult.

## How it is built **(my call)**

| Approach | Trade-off |
|---|---|
| **Vercel app + Supabase for live updates and storage (chosen)** | Both accounts are already connected. The plan allows 500 live messages a second, far above what 30 phones need. |
| Vercel app holding its own live connections, plus a Redis store | Fewer moving parts at run time, but needs a new service set up and handling for connections that expire mid-game. |
| The TV laptop runs the game | Fastest, but if the laptop sleeps or reloads, the night is lost. |

- Next.js app on the existing Vercel Pro team, in a **new, separate** Supabase project so nothing touches business data. It is billed by the hour on the existing Pro plan; the exact price is shown for approval before it is created.
- After the party, the keepsake page and time capsule move to private file storage on Vercel and the Supabase project can be deleted, so it isn't paid for all year.
- The server decides everything: it holds the game state, checks each answer, and awards points. Phones and the TV only display and send taps. Secrets (who wrote an answer, which answer is true, the word being acted) are never sent to a phone that shouldn't have them.
- Timers are sent as end times and count down on each device, so a slow connection doesn't shorten anyone's turn. The server accepts answers up to 1 second late.
- Reactions and "has answered" ticks go only to the TV, not to all phones, to keep traffic low.
- The app and database both sit in Frankfurt, the nearest region to Lebanon that both offer.
- The code repository is public, so no family names, photos or answers are ever committed to it.

## Smoothness targets

| What | Target | How |
|---|---|---|
| Tapping a button | Reacts within 100 ms | The phone responds at once, then confirms with the server. |
| Everyone sees a question together | Within 250 ms of each other | Each change is sent slightly ahead with a shared start time; every device measures its clock difference from the server. |
| Answer saved | Under 400 ms on normal Wi-Fi; retried automatically if not | Each answer has a unique key, so a retry can never count twice. |
| Animation | 60 frames a second on the TV, no visible stutter on a five-year-old phone | Only movement and fading are animated; phones get lighter effects than the TV. |
| Lost connection | Back in the right place within 3 seconds of signal returning | The phone asks for its current screen; nothing is stored only on the phone. |

**How a change travels**
- The server holds one state per room with a version number. A change is saved only if the version hasn't moved, so two simultaneous taps cannot both advance the show.
- Answers go into their own table, one row per person per question, so 40 people answering at once never queue behind each other.
- After each change the server works out what each person may see and sends every phone its own private view, and the TV its own. Devices never fetch all at once, and secrets never leave the server. Older versions arriving late are ignored.
- Each device also checks in every few seconds. If live updates are blocked, it switches to checking every second.
- Timers live on every device. When one ends, the TV asks the server to move on; if the TV is gone, phones do it after a short delay. The server checks the clock itself.
- Rules are written separately from screens and network, so whole nights can be played in tests in seconds.

## Checking it works
- Pretend players run through all six games with 6, 20, 27, 33, 40 and 60 people, with some joining late, leaving and reconnecting; a separate calculation must match every leaderboard.
- Refresh, lock and disconnect phones in the middle of questions; reload the TV in every game.
- Try it at iPhone and Android sizes, and with text enlarged.
- The host does a real test on a few phones before the party.

## If time runs short
Build in this order, so there is always something complete to play: lobby, scoring, host remote and rehearsal; Most Likely To; a simple podium; Act It Out; Generation Clash; Who Said That?; Bluff; Doodle Disaster; the full finale; then midnight takeover, keepsake page, time capsule, reactions.

## Left to the builder
Screen layouts, exact wording, sound design, animation details, team names, code structure, and any number above that testing shows feels too long or too short.
