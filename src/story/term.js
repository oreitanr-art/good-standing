  /* ---------- the term ----------
     Twelve weeks of six slots, two scenes to a slot. Everything here is either data or a sum with no side effects, so it can be tested
     without the page. Stage 1 builds js/clock.js on top of it, in place of js/tide.js. */
  const SCENES_PER_SLOT = 2;
  /* level: 0 day, 1 evening, 2 late, 3 a big night */
  const SLOTS = [
    { id: 'midday', name: 'Midweek, day', hour: 'day', level: 0 }, { id: 'midevening', name: 'Midweek, evening', hour: 'evening', level: 1 }, { id: 'midlate', name: 'Midweek, late', hour: 'late', level: 2 },
    { id: 'endday', name: 'Weekend, day', hour: 'day', level: 0 }, { id: 'endevening', name: 'Weekend, evening', hour: 'evening', level: 1 }, { id: 'endlate', name: 'Weekend, late', hour: 'late', level: 2 }
  ];
  /* what the hour does to a roll, by level. The same sums as Kingtide's DRAW_MOD and WIRE_MOD */
  const MISCHIEF_MOD = [-1, 0, 1, 2], FOCUS_MOD = [0, 0, -1, -2];
  /* big: the weekend's late slot is a big night. clause: what comes into force. sets: what it leaves behind. event: for the game master */
  const WEEKS = [
    { n: 1, name: 'Condemned', big: false, clause: 'The Jar must be kept full.', event: 'Move-in day. Boxes get swapped, and the wrong one bursts open in the hall. Then the notice goes up on the door.', sets: 'You meet the house at its worst.' },
    { n: 2, name: 'The Naming Supper', big: false, clause: 'Nobody eats alone on Sundays.', event: 'New residents are given a house name at supper and can’t refuse it. They can argue.', sets: 'First alliances, first nickname.' },
    { n: 3, name: 'Open Doors', big: true, clause: 'A closed door is law.', event: 'A custom from 1933: for one night each resident hangs a card on their door that says who is welcome, and to what: talk, a drink, a dance, or to be asked. Cards are written sober, can be turned at any moment, and a card is an invitation to ask, never an answer.', sets: 'Flirting, wrong rooms, a real secret overheard.' },
    { n: 4, name: 'The Quorum', big: true, clause: 'The house may sell drink, but never at a profit.', event: 'The basement bar reopens, badly and brilliantly. Rent is due.', sets: 'Money, Sofia’s offer, the first big party.' },
    { n: 5, name: 'The Assessor', big: false, clause: 'A guest who stays seven nights is a resident.', event: 'Imogen Crane arrives with a clipboard and is given the room next to the character’s.', sets: 'An enemy at breakfast.' },
    { n: 6, name: 'The Regatta', big: true, clause: 'A lost bet must be paid in public.', event: 'A race against Larch House on a freezing lake. The terms were agreed by everyone they touch.', sets: 'Riley’s shoulder, Theo’s terms.' },
    { n: 7, name: 'The Masquerade', big: true, clause: 'What is said in a mask is not repeated.', event: 'The whole campus in masks, in the bathhouse and the grand hotel.', sets: 'Two people tell you things meant for someone else.' },
    { n: 8, name: 'The Leak', big: false, clause: 'An accusation needs two witnesses.', event: 'A confidential house document turns up in the university’s file. Suspicion falls on Lexi. Rent is due.', sets: 'Friendships crack.' },
    { n: 9, name: 'Snowed In', big: false, clause: 'In an emergency the porter commands.', event: 'Three days without power or a way out. One stove, and everybody around it.', sets: 'The slowest, closest week of the game.' },
    { n: 10, name: 'The Thaw', big: false, clause: 'Whoever leaves may always return.', event: 'The road opens, half the house leaves, and the character chooses who to go with.', sets: 'One trip away, one relationship changed.' },
    { n: 11, name: 'The Tunnels', big: false, clause: 'The spring belongs to whoever tends it.', event: 'Finals above ground. Below it, the missing page of the charter.', sets: 'The proof, and the name of the leak.' },
    { n: 12, name: 'Last Call', big: true, clause: 'The house votes on everything, once.', event: 'The hearing by day, the last party by night.', sets: 'The ending.' }
  ];
  const RENT_WEEKS = [4, 8], RENT = 80;

  /* where a scene count falls. After the last scene it stays there and says `over` */
  function clockAt(scenes) {
    const per = SLOTS.length * SCENES_PER_SLOT, last = WEEKS.length * per, n = Math.min(Math.max(0, Math.floor(scenes) || 0), last - 1), inWeek = n % per, i = Math.floor(inWeek / SCENES_PER_SLOT);
    return { week: WEEKS[Math.floor(n / per)], slot: SLOTS[i], left: SCENES_PER_SLOT - inWeek % SCENES_PER_SLOT, over: scenes >= last };
  }
  /* how late it plays: the slot, a big night if the week has one, and the place */
  function levelAt(at, off) { const base = at.week.big && at.slot.id === 'endlate' ? 3 : at.slot.level; return Math.min(3, Math.max(0, base + (off || 0))); }
  /* two dice the same, late: something nobody planned happens as well */
  const isTwist = (dice, level) => level >= 2 && dice[0] === dice[1];

  /* The nine ties. warm: -2 enemies to 2 close, where they stand in week 1. Each can move without the player */
  const TIES = [
    { a: 'zoe', b: 'riley', warm: 1, what: 'Zoe has liked Riley for a year and has turned it into a running joke so nobody will ask.' },
    { a: 'riley', b: 'theo', warm: -1, what: 'Old race rivals. Each still knows the other’s times by heart.' },
    { a: 'theo', b: 'sofia', warm: 0, what: 'They ran a bar together for one summer. Each tells the end of it differently.' },
    { a: 'lexi', b: 'maya', warm: 2, what: 'Best friends, with one big lie each: the column, and the enrolment.' },
    { a: 'maya', b: 'sofia', warm: 1, what: 'Exes who stayed close, and are a little too proud of it.' },
    { a: 'sofia', b: 'amber', warm: 0, what: 'Amber signs the bar’s accounts and has started reading them.' },
    { a: 'amber', b: 'imogen', warm: 0, what: 'Amber’s weekly reports go to Imogen, who has noticed what they leave out.' },
    { a: 'imogen', b: 'hannah', warm: -2, what: 'Together once, and it ended badly. Neither has told the house.' },
    { a: 'hannah', b: 'lexi', warm: 1, what: 'Hannah knows who writes the column. She has said so to Lexi, and to nobody else.' }
  ];

  /* Who is selling the house out: picked when a life starts, kept in the save, and never told to the game master or the player before
     week 11. Only a clue that is due goes into the prompt. `else` is why it looked bad, when it was somebody else */
  const LEAKS = {
    amber: { why: 'The university makes her report on the house and has begun asking for more.', clues: [
      { week: 3, what: 'Amber posts two envelopes on a Monday instead of one.', else: 'The second is to her mother, about not coming home.' },
      { week: 5, what: 'Imogen knows about a broken boiler that nobody has reported.', else: 'Imogen can hear it through the wall.' },
      { week: 6, what: 'The clipboard is locked in a drawer, and it never used to be.', else: 'There is a letter of resignation in it.' },
      { week: 8, what: 'The leaked page has a paper-clip mark exactly where Amber’s would be.', else: 'She clips everything in the house, the menus too.' },
      { week: 10, what: 'Amber says she has never been in the assessor’s office. Her umbrella is there.', else: 'Imogen borrowed it.' }] },
    sofia: { why: 'The developer has offered her a bar of her own, for a favour.', clues: [
      { week: 3, what: 'Sofia takes a call in the greenhouse and says “after the hearing” twice.', else: 'It was the brewery, about credit.' },
      { week: 5, what: 'Somebody has paid Sofia’s old debt at the pawnshop.', else: 'Theo did, and asked that she shouldn’t know.' },
      { week: 6, what: 'The bar’s takings are short by exactly the price of a copy of the house deeds.', else: 'She ordered a copy to see whether the lease could be fought.' },
      { week: 8, what: 'The leaked page smells of the bar’s lime cordial.', else: 'The house meeting was held in the bar.' },
      { week: 10, what: 'There is a set of new keys in her coat, on a hotel fob.', else: 'She has been sleeping at the hotel to think.' }] },
    theo: { why: 'His father’s firm is the developer, and his father asks him questions.', clues: [
      { week: 3, what: 'Theo knows which stair creaks at Marchbanks.', else: 'He comes at night to play the piano.' },
      { week: 5, what: 'A drawing of the house lies in Theo’s music case.', else: 'He took it from his father’s desk so that nobody could use it.' },
      { week: 6, what: 'Theo bets on something only a resident could have known.', else: 'Riley told him, and forgot.' },
      { week: 8, what: 'The leaked page was folded in three, the way his family folds letters.', else: 'So does everyone who uses hotel envelopes.' },
      { week: 10, what: 'Theo is seen with the developer’s surveyor.', else: 'He was telling him to go home.' }] }
  };
  const cluesDue = (who, week) => LEAKS[who].clues.filter((c) => c.week <= week);

  /* What the hearing counts, 0 to 5 each */
  const HEARING = { money: 'Money', members: 'Members', record: 'Record', proof: 'Proof' };
  /* the deal is Sofia's, or the character's to take: signing it settles the matter whatever else was done */
  function endingOf(h, tookDeal) {
    const strong = Object.keys(HEARING).filter((k) => h[k] >= 4);
    return tookDeal ? 'sold' : strong.length >= 3 ? 'saved' : h.money >= 4 && h.members >= 4 ? 'bought' : 'lost';
  }
  const ENDINGS = {
    saved: 'The house stays, and the university pays rent for its own hot water.',
    bought: 'The residents own the place, and now have to run it.',
    lost: 'The house closes. The people in it find another roof, together.',
    sold: 'You took the deal. It is a good deal, and everyone knows.'
  };

  /* The Dare Jar. bold: 0 silly to 3. from: the first week it can be drawn. with: it involves someone, who is asked first and may say no at
     no cost to anybody. Passing costs one chore. Nobody who is drunk or asleep is ever part of one */
  const DARES = [
    { id: 'moustache', bold: 0, from: 1, text: 'Wear one of Maya’s moustaches until somebody asks. Then deny it.' },
    { id: 'inventory', bold: 0, from: 1, text: 'Give a museum tour of the burst box, with a straight face.' },
    { id: 'soup', bold: 0, from: 1, text: 'Finish a bowl of the refectory soup and describe it like a wine.' },
    { id: 'compliment', bold: 0, from: 5, with: 1, text: 'Give the assessor one sincere compliment.' },
    { id: 'ballgown', bold: 1, from: 4, text: 'Work a full shift at The Quorum in a ballgown.' },
    { id: 'serenade', bold: 1, from: 2, with: 1, text: 'Serenade somebody who has agreed to be serenaded. Badly is fine.' },
    { id: 'truth', bold: 1, from: 2, text: 'Answer one question from the room truthfully.' },
    { id: 'kisswho', bold: 1, from: 2, text: 'Say who in the house you would kiss, and why. Names optional, reasons not.' },
    { id: 'kiss', bold: 2, from: 2, with: 1, text: 'Ask someone for a kiss. If it’s a yes, collect.' },
    { id: 'dance', bold: 2, from: 3, with: 1, text: 'A slow dance with somebody who wants one, no music.' },
    { id: 'swap', bold: 2, from: 4, with: 1, text: 'Swap rooms for a night. Everyone whose room it touches agrees first, and any of them can call it off.' },
    { id: 'apron', bold: 2, from: 4, with: 1, text: 'After closing, among people who all said they’re in: serve one round in an apron and swimwear.' },
    { id: 'letter', bold: 3, from: 5, with: 1, text: 'Write somebody the letter you wouldn’t send. They decide whether to open it.' },
    { id: 'invitation', bold: 3, from: 5, with: 1, text: 'Tell someone plainly what you’d like to do with your evening. They answer, and the answer stands.' }
  ];
  const daresFor = (week, bold) => DARES.filter((d) => d.from <= week && d.bold <= bold);

  /* Who meets whom at the dryer: anyone but the last two it picked. `roll` is 0 to 1 */
  function laundryPick(keys, recent, roll) { const left = keys.filter((k) => recent.slice(-2).indexOf(k) < 0), from = left.length ? left : keys; return from[Math.min(from.length - 1, Math.floor(roll * from.length))]; }
