  /* ---------- Vantry and Marchbanks House ----------
     Where it all happens, and who you can be there. Only data, so it can be tested without the page. What the player chooses about the page
     itself is in js/settings.js */
  const STATS = ['nerve', 'charm', 'wits', 'hustle', 'heart'];
  const STAT_NOTE = { nerve: 'Dares, trespass, keeping a straight face', charm: 'Flirting, lies, working a room', wits: 'Research, noticing, fixing things', hustle: 'Money, bets, favours', heart: 'Honesty, comfort, saying the hard thing' };
  /* why you are here */
  const ORIGINS = [
    { id: 'final', name: 'Final year', bonus: { wits: 1 }, energy: 0, line: 'One year left, and it was meant to be quiet.', tag: 'Wits +1, library after hours', perk: 'Reader’s card: the library stacks never close to you.' },
    { id: 'postgrad', name: 'Postgraduate', bonus: { heart: 1 }, energy: 0, line: 'You teach on Tuesdays and hide on Wednesdays.', tag: 'Heart +1, people confide', perk: 'Office hours: once a week somebody tells you something they shouldn’t.' },
    { id: 'late', name: 'Came back late', bonus: { hustle: 1 }, energy: 1, line: 'You had a job and a life first. This is the second go.', tag: 'Hustle +1, energy +1', perk: 'Been worse: the first time each week your energy would hit 0, it stops at 1.' },
    { id: 'transfer', name: 'Transferred under a cloud', bonus: { nerve: 1 }, energy: 0, line: 'Nobody here knows why you left. Yet.', tag: 'Nerve +1, starts with a rumour', perk: 'Reputation: rumour starts at 1, and you choose what it says.' }
  ];
  /* what you are known for */
  const CALLINGS = [
    { id: 'host', name: 'The host', stats: { nerve: 1, charm: 3, wits: 0, hustle: 1, heart: 0 }, energy: 5, cash: 60, line: 'Every good night starts in your room.', gear: ['A speaker that is too loud', 'Address book', 'One good jacket'] },
    { id: 'schemer', name: 'The schemer', stats: { nerve: 1, charm: 0, wits: 1, hustle: 3, heart: 0 }, energy: 5, cash: 120, line: 'You know what it costs and who will pay.', gear: ['Two phones', 'A pack of cards', 'Someone else’s keys'] },
    { id: 'daredevil', name: 'The daredevil', stats: { nerve: 3, charm: 1, wits: 0, hustle: 0, heart: 1 }, energy: 6, cash: 40, line: 'Somebody had to go first.', gear: ['Climbing rope', 'Plasters', 'A very bright torch'] },
    { id: 'swot', name: 'The swot', stats: { nerve: 0, charm: 0, wits: 3, hustle: 1, heart: 1 }, energy: 5, cash: 70, line: 'You read the charter for fun.', gear: ['Annotated notebook', 'Library cards, plural', 'Thermos'] },
    { id: 'confidant', name: 'The confidant', stats: { nerve: 0, charm: 1, wits: 1, hustle: 0, heart: 3 }, energy: 6, cash: 50, line: 'People tell you things at three in the morning.', gear: ['Spare blankets', 'Decent biscuits', 'A door that shuts'] }
  ];
  /* off: how much later, or earlier, a place plays than the clock says. shut: hours it is closed */
  const PLACES = {
    common: { name: 'The common room', off: 0, shut: [], back: 'house', line: 'Sagging velvet, a dead piano, a stove that never goes out.', use: 'House meetings, the Dare Jar, film nights that get out of hand.' },
    rooms: { name: 'The bedrooms', off: 0, shut: [], back: 'house', line: 'Nine doors, each decorated by its owner.', use: 'One-to-one scenes. What is on the walls gives people away.' },
    bathhouse: { name: 'The bathhouse', off: 1, shut: [], back: 'bathhouse', line: 'Tiled Victorian pools under the house, full of steam. Swimwear, by order of the porter.', use: 'Overheard confessions, bad timing, slow conversations.' },
    laundry: { name: 'The laundry', off: 0, shut: [], back: 'house', line: 'One working dryer, and somebody else’s clothes in it.', use: 'Chance pairings the game picks for you.' },
    quorum: { name: 'The Quorum', off: 1, shut: ['day'], from: 4, back: 'bar', line: 'The basement bar. Low brick, brass taps, a licence from 1933.', use: 'Parties, money, music, arguments.' },
    greenhouse: { name: 'The roof greenhouse', off: 0, shut: [], back: 'greenhouse', line: 'Lemon trees and fogged glass above the snow.', use: 'Privacy, and the best view of who is coming home with whom.' },
    stacks: { name: 'The library stacks', off: -1, shut: ['late'], back: 'library', line: 'Seven levels down, brass lamps, study rooms to book.', use: 'Research, clues, whispering.' },
    boathouse: { name: 'The boathouse', off: 0, shut: ['late'], back: 'town', line: 'Weights upstairs, racing shells below, ice on the lake.', use: 'Riley’s bets, training, the regatta.' },
    refectory: { name: 'The night refectory', off: 0, shut: [], back: 'house', line: 'Terrible soup, open all night.', use: 'Where everyone ends up at three in the morning and tells the truth.' },
    funicular: { name: 'The funicular', off: 0, shut: [], back: 'town', line: 'A two-bench cable car between campus and town.', use: 'Ten minutes alone with someone, or stuck with them.' },
    tunnels: { name: 'The steam tunnels', off: 1, shut: [], back: 'tunnels', line: 'Pipes, chalk marks, doors that should not exist.', use: 'Exploration, shortcuts, the plot’s deepest secrets.' },
    town: { name: 'Vantry Spa', off: 0, shut: [], back: 'town', line: 'A faded grand hotel, a pawnshop, the assessor’s office.', use: 'Dates away from the house, money, enemies.' }
  };
  /* canon for the game master. Shown to the player on the Campus tab in the same words, so there is one copy, not two */
  const CANON = [
    ['Vantry University', 'fills an old spa resort on a mountain lake. Hot springs run under the campus: steam in the streets, warm stone underfoot, snow on the roofs. Term runs from September fog to December blizzard.'],
    ['Marchbanks House', 'is a crumbling residence with nine bedrooms, a stove that never goes out and a charter from 1933 that nobody has read in decades. Every clause is still binding.'],
    ['The licence', 'lets the house sell drink, and so requires every resident to be 21 or over. It is the house for final-years, postgraduates and people who came back late. Everyone in this game is an adult, and looks and behaves like one.'],
    ['The notice', 'condemns the house. It went up on move-in day. The hearing is in week twelve.'],
    ['The Jar', 'stands in the common room and holds dares. Anybody can pass, passing costs one chore, and a dare that involves someone else needs that person’s yes first.'],
    ['Small Hours', 'is the anonymous gossip column. It comes out every weekend and gets everything slightly wrong. It never says who sleeps with whom.'],
    ['Larch House', 'is the rival: newer, richer, smug. Its members are also over 21.'],
    ['Tone', 'is comedy first: quick, warm, a little filthy in its humour, with real stakes underneath. Nobody is a joke to themselves.']
  ];
  /* what the game picks for the first scene when the player doesn't start with a person */
  const HOOKS = [
    { id: 'box', name: 'The wrong box', line: 'Your boxes got swapped on move-in day, and the wrong one has burst open on the main stairs.',
      brief: 'Move-in day at Marchbanks House. The character’s boxes were swapped with Maya Serrano’s, and hers has burst open on the stairs in front of everyone: theatre props and a few novelty adult gifts. Amber arrives with a clipboard. Before the scene ends, a man nails a notice to the front door: the house is condemned.' },
    { id: 'notice', name: 'The notice', line: 'You arrive just as somebody nails a condemnation notice to the front door of your new home.',
      brief: 'The character reaches Marchbanks House with their bags as a university workman nails a condemnation notice to the door. Dot Marchbanks is holding his ladder and offers him tea. The residents come out one at a time.' },
    { id: 'jar', name: 'First dare', line: 'You have been in the house an hour when a jar is put in front of you.',
      brief: 'First evening in the common room of Marchbanks House. By custom a new resident draws from the Dare Jar. The residents watch. The first dare is silly, and the character may pass at the cost of a chore. The condemnation notice is on the table, being used as a coaster.' },
    { id: 'someone', name: 'Someone first', line: 'No plot yet. One other person, one place, and an hour with nowhere to be.' },
    { id: 'own', name: 'Your own opening', line: 'Write the first situation yourself.' }
  ];
