import type { LikelyPrompt } from './types'

/**
 * Game 6. Strongest first: the first eight are the best openers, and a real show deals mostly from the top half.
 * The openers are spread on purpose, so a child, a teenager, an uncle and a teta can each win one.
 */
export const LIKELY: LikelyPrompt[] = [
  { id: 'shower-text', text: `text "I'm on my way" from the shower`, crown: 'Late, but very, very clean.' },
  { id: 'door-goodbye', text: `say "yalla, we're leaving" and still be at the door 45 minutes later`, crown: "Six goodbyes so far, and now there's coffee." },
  { id: 'secret-bill', text: 'pretend to wash their hands and secretly pay the whole bill', crown: 'Hands still dirty. Bill already paid.' },
  { id: 'teta-court', text: 'call teta the second their parents say no', crown: 'The court of teta has ruled: ice cream for all.' },
  { id: 'forehead-call', text: 'show only their forehead for a whole video call', crown: 'A forehead loved in four countries.' },
  { id: 'midnight-bathroom', text: 'be in the bathroom at exactly midnight tonight', crown: 'Goes in this year. Comes out next year.' },
  { id: 'remote-call', text: 'call you from another room to pass them the remote', crown: 'The remote was touching their foot.' },
  { id: 'surprise-orange', text: 'peel fruit for the whole room without asking who wants any', crown: "You didn't want an orange. You've had three." },

  { id: 'broken-game', text: 'say "this game is broken" as soon as they start losing', crown: 'It worked perfectly while they were winning.' },
  { id: 'tv-snore', text: 'snore in front of the TV, then shout "I was watching that!"', crown: 'Eyes closed. Full concentration.' },
  { id: 'biscuit-tin', text: 'break your heart with a biscuit tin full of sewing thread', crown: 'Butter cookies on the lid. Buttons inside.' },
  { id: 'group-chat-oops', text: 'complain about the family group chat in the family group chat', crown: 'Deleted in four seconds. Everybody saw.' },
  { id: 'labneh-tub', text: 'send you home with food in a labneh tub, then ask for the tub back', crown: 'The food is a gift. The tub is a loan.' },
  { id: 'wrong-names', text: 'shout four wrong names before they reach yours', crown: "One of them was the cat's." },
  { id: 'road-chat', text: 'stop the car in the middle of the road to chat through the window', crown: 'Eleven cars are waiting. Two have joined in.' },
  { id: 'blue-ticks', text: 'reply "sorry, just saw this" after three weeks', crown: 'The blue ticks tell a different story.' },
  { id: 'jacket', text: 'make you wear a jacket because THEY are cold', crown: "It's August. Take a scarf too." },
  { id: 'manoushe-turn', text: "turn the whole car around because they smelled a man'oushe", crown: "We're late now, but we're late with zaatar." },
  { id: 'far-new-york', text: 'shout on the phone because New York is far away', crown: 'New York heard it without the phone.' },
  { id: 'football-rule', text: 'be the reason for the "no football in the house" rule', crown: "The vase still won't talk about it." },
  { id: 'voice-note', text: 'send an eight-minute voice note that starts with "quick question"', crown: 'Part two is still uploading.' },
  { id: 'plumber-two', text: 'have "Plumber 2, the good one" saved in their phone', crown: "We don't talk about Plumber 1." },
  { id: 'charger', text: 'unplug your phone at 4% to charge theirs at 80%', crown: 'It was an emergency. It nearly dropped to 79.' },
  { id: 'untouched-sofa', text: 'keep one room so perfect that nobody is allowed to sit in it', crown: "Beautiful sofa. We've seen it in photos." },
  { id: 'own-joke', text: 'laugh so hard at their own joke that nobody hears the ending', crown: "We laughed too. We still don't know why." },
  { id: 'ghost-brake', text: "press a brake that isn't there from the passenger seat", crown: "That pedal isn't real, but it saved us all." },
  { id: 'missing-leaf', text: 'roll 200 stuffed grape leaves and notice when one is missing', crown: 'There were 200. Now 199. Nobody leaves this room.' },
  { id: 'old-directions', text: 'give directions using a bakery that closed 20 years ago', crown: `"Everybody knows it!" It's a phone shop now.` },
  { id: 'one-lemon', text: 'go out for one lemon and come home with everything but the lemon', crown: 'Went back for the lemon. Came home with a lamp.' },

  { id: 'three-trays', text: `hear "don't bring anything" and arrive with three trays of sweets`, crown: `"It's nothing!" It took two people to carry.` },
  { id: 'last-knafeh', text: 'refuse the last piece of knafeh three times, then eat it', crown: '"No, no, you have it." And then it was gone.' },
  { id: 'bag-of-bags', text: 'own a bag full of bags, next to another bag full of bags', crown: 'You need a bag? What size? What year?' },
  { id: 'story-wolf', text: 'tell the same story every year, but now with a wolf in it', crown: 'Last year, the wolf was a cat.' },
  { id: 'loud-backgammon', text: 'slam the backgammon pieces so hard the neighbours know the score', crown: 'The third floor says: well played.' },
  { id: 'off-and-on', text: "fix teta's phone by turning it off and on again", crown: "Teta now tells everyone they're an engineer." },
  { id: 'habibi-name', text: "chat for ten minutes with someone whose name they've forgotten", crown: '"Habibi!" It works on everybody.' },
  { id: 'barbecue-boss', text: "stand beside someone else's barbecue and give orders", crown: '"Turn it now. No, now! Too late."' },
  { id: 'napkin-dabke', text: 'lead the dabke with a napkin and refuse to stop dancing', crown: 'The song ended. The napkin is still spinning.' },
  { id: 'food-photo', text: 'make a hungry table wait while they photograph the food', crown: 'The rice is cold now, but it looks famous.' },
  { id: 'interesting', text: 'taste your tabbouleh, stop chewing and say "interesting"', crown: 'The cook has left the room.' },
  { id: 'plane-cousin', text: 'sit next to a stranger on a plane and discover a shared cousin', crown: 'Took off as strangers. Landed as family.' },
  { id: 'dawn-rose', text: 'send the whole family a sparkly "good morning" rose at 5 am', crown: "Good morning to you too. It's still dark." },
  { id: 'four-potatoes', text: 'invite twelve people to lunch and forget to tell the cook', crown: "They're at the door. We have four potatoes." },
  { id: 'coffee-cup', text: 'read your fortune in a coffee cup and always see a long journey', crown: 'The cup says: you will wash this cup.' },
]
