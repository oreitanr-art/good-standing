  /* ---------- the world ---------- */
  const STATS = ['brawn', 'quick', 'wits', 'front', 'draw'];
  const STAT_NOTE = { brawn: 'Force, endurance, violence', quick: 'Stealth, reflexes, aim', wits: 'Wire, the Lattice, noticing', front: 'Charm, lies, nerve', draw: 'Dowsing the Tide' };
  const ORIGINS = [
    { id: 'dryfoot', name: 'Dryfoot', bonus: { wits: 1 }, hull: 0, line: 'Raised above the tideline. Unchanged.', tag: 'Wits +1, passes for listed', perk: 'Passable: can pass for a listed citizen in the Crown.' },
    { id: 'wrackborn', name: 'Wrackborn', bonus: { quick: 1 }, hull: 0, line: 'Born between tides. Faint glowing shoal-marks.', tag: 'Quick +1, feels the Tide', perk: 'Tide-sense: always knows what the Tide is doing and feels a draw nearby.' },
    { id: 'benthic', name: 'Benthic', bonus: { brawn: 1 }, hull: 1, line: 'Deep-changed. Heavy-boned, dark-adapted eyes.', tag: 'Brawn +1, hull +1', perk: 'Pressure-built: sees in the dark and holds breath for minutes. Stands out in the Crown.' },
    { id: 'undertone', name: 'Undertone', bonus: { front: 1 }, hull: 0, line: 'A voice that carries the Tide.', tag: 'Front +1, machines mishear you', perk: 'The Voice: compelling in person. Machines cannot parse their speech.' }
  ];
  const CALLINGS = [
    { id: 'breaker', name: 'Breaker', stats: { brawn: 3, quick: 1, wits: 0, front: 1, draw: 0 }, hull: 7, scrip: 60, salt: 0, line: 'Force, on purpose.', gear: ['Dock hook', 'Sawn riot gun', 'Plated longcoat'] },
    { id: 'slip', name: 'Slip', stats: { brawn: 0, quick: 3, wits: 1, front: 1, draw: 0 }, hull: 6, scrip: 80, salt: 0, line: 'In, out, never there.', gear: ['Picks and shims', 'Climbing line', 'Matte dry-suit'] },
    { id: 'latchkey', name: 'Latchkey', stats: { brawn: 0, quick: 1, wits: 3, front: 0, draw: 1 }, hull: 5, scrip: 100, salt: 0, line: 'Opens what the Lattice locks.', gear: ['Dry-sealed deck', 'Spoofed listing chip', 'Pocket drone called Gull'] },
    { id: 'grifter', name: 'Grifter', stats: { brawn: 0, quick: 1, wits: 1, front: 3, draw: 0 }, hull: 6, scrip: 140, salt: 0, line: 'Whoever the room needs.', gear: ['Three forged listings', 'Good coat, better shoes', 'Holdout pistol'] },
    { id: 'dowser', name: 'Dowser', stats: { brawn: 0, quick: 0, wits: 1, front: 1, draw: 3 }, hull: 5, scrip: 70, salt: 1, line: 'Draws the Tide. Pays in salt.', gear: ['Bone-and-copper rods', 'Tin of sea salt', 'Annotated tide table'] }
  ];
  const HOOKS = [
    { id: 'ledger', name: 'The Ledger Job', king: true, line: 'A Meridian adjuster keeps a private ledger of who gets written back onto the books. Someone wants it out of the Crown before tonight’s king tide.',
      brief: 'A pilot offers salvage: lift a Meridian Assurance adjuster’s private ledger (names due to be re-listed, and names due to be erased) from an office in the Crown before tonight’s king tide. The client is flying a flag.' },
    { id: 'deadweight', name: 'Deadweight', line: 'The Mutual hauled a sealed Halcyon cargo pod out of the Sump. Something inside is knocking. Three buyers, one night.',
      brief: 'The Mutual pulled a sealed Halcyon Deepwater cargo pod out of the Sump and something inside is knocking. Three parties want it tonight. The character is hired to move it, guard it or steal it.' },
    { id: 'lowwater', name: 'Low Water', line: 'You wake in a street doc’s back room with a new scar, no memory of last night and 900 scrip you did not have yesterday. Someone is at the door.',
      brief: 'The character wakes in a street doctor’s back room in the Wrack with a fresh surgical scar, no memory of last night and 900 unexplained scrip (add it in state). Someone is knocking at the door.' },
    /* its first scene is written in cast.js, one for each person */
    { id: 'someone', name: 'Someone first', line: 'No job yet. One other person, one place, and an hour with nowhere to be.' },
    { id: 'own', name: 'Your own opening', line: 'Write the first situation yourself.' }
  ];
  const DISTRICTS = {
    crown: { name: 'The Crown', off: -1, line: 'Sealed towers above the tideline. Dry air, flawless wire, listed citizens. The Tide runs one step weaker here.' },
    wrack: { name: 'The Wrack', off: 0, line: 'The between: stilt markets, ferry lines, flooded avenues, neon over black water. The Tide runs as the table says.' },
    sump: { name: 'The Sump', off: 1, line: 'The drowned old city under everything. The Tide never fully leaves, and it runs one step stronger.' }
  };
  const POWERS = [
    ['Halcyon Deepwater', 'The drilling consortium that cracked the trench. Now the tide utility. Owns the sluices that keep the Crown dry.'],
    ['Meridian Assurance', 'Insurer, bank and census. Its armed adjusters decide who is listed and who is written off.'],
    ['Okafor-Lindqvist Biologic', 'Studies the changed and harvests what it learns. Runs free clinics in the Wrack.'],
    ['Tessellate', 'Runs the Lattice. Sells identity, attention and silence.'],
    ['The Mutual', 'The Wrack looks after its own, for a cut. Half union, half racket.'],
    ['The Quiet Fathom', 'A tide church. Wants the sluices opened and the Crown let under.'],
    ['Breakwater', 'Contract police. Paid per arrest.'],
    ['The Lessors', 'Whatever signed the Deepwater Leases from below. Nobody has met one.']
  ];
  const TERMS = [
    ['The Tide', 'The second tide that came in after the Breach. It makes impossible things possible, on its own table.'],
    ['Draw', 'Any use of the Tide. Stronger at high water. Leaves salt in the body.'],
    ['Wire', 'Anything electronic: decks, drones, locks, grafts. Stutters at high water.'],
    ['Salt', 'Tide residue. At 3 you are Marked. At 6 the Tide has a claim on you.'],
    ['Written off', 'Declared lost in the flood. Legally dead, off the books.'],
    ['Listed', 'On the books. Has rights, records and a credit line.'],
    ['Wrecker', 'A written-off freelancer who takes deniable work.'],
    ['Salvage', 'A job. Lifting, sinking or surfacing something for pay.'],
    ['Pilot', 'A broker who brings salvage to wreckers and takes a tenth.'],
    ['Flying a flag', 'Hiring through a shell identity.'],
    ['Dowser', 'Someone who draws the Tide. Unlicensed dowsing is theft of service.'],
    ['Latchkey', 'Someone who opens systems on the Lattice.'],
    ['Graft', 'Body hardware. Flawless in the dry, glitchy in the wet.'],
    ['Scrip', 'Money.']
  ];
  const NAMES = ['Nadia Vark', 'Kofi Brine', 'Mara Lowe', 'Dov Harrow', 'Yuki Slate', 'Sol Ardent', 'Teodora Finch', 'Abel Quay'];
  const TONES = [['standard', 'Standard'], ['mature', 'Mature'], ['explicit', 'Explicit 18+']];
  const PICS = [['off', 'Off'], ['places', 'New places'], ['all', 'Every scene']];
  const SPEEDS = [[.85, 'Slow'], [1, 'Normal'], [1.15, 'Quick']];
  const STYLES = [['photo', 'Photo'], ['paint', 'Painted'], ['anime', 'Anime'], ['comic', 'Comic']];
  const STYLE = {
    photo: 'Photorealistic photograph, cinematic lighting, 35mm film, shallow depth of field, highly detailed',
    paint: 'Painterly digital concept art, dramatic lighting, visible brushwork, rich color',
    anime: 'Anime illustration, clean line art, cel shading, detailed background',
    comic: 'Graphic-novel illustration, inked lines, bold shadows, flat color'
  };
  const ORIGIN_LOOK = { dryfoot: '', wrackborn: 'faint glowing teal freckles across the cheekbones', benthic: 'heavy-boned, wide dark pupils', undertone: 'faint ripple-like marks on the throat' };
  /* `like`, in the settings below: draw people from their portraits */
  const CALLING_LOOK = { breaker: 'a plated longcoat with a dock hook over one shoulder', slip: 'a matte black dry-suit with the hood half up', latchkey: 'a worn jacket with a deck strap across the chest', grifter: 'a well-cut coat with the collar up', dowser: 'a worn coat with bone-and-copper rods at the collar' };
  const LS_KEY = 'goodstanding.save.v1', LS_ADULT = 'goodstanding.adult', LS_SET = 'goodstanding.settings', LS_VKEY = 'goodstanding.venice', LS_SPEND = 'goodstanding.spend';
  function fixSettings(s) {
    if (['off', 'places', 'all'].indexOf(s.pics) < 0) s.pics = 'all';
    if (['standard', 'mature', 'explicit'].indexOf(s.tone) < 0) s.tone = 'mature';
    if (!STYLE[s.style]) s.style = 'photo';
    if (typeof s.styleText !== 'string') s.styleText = STYLE[s.style];
    ['textModel', 'imageModel', 'sceneModel', 'voiceModel', 'voice', 'rival'].forEach((k) => { if (typeof s[k] !== 'string') s[k] = ''; });
    if (typeof s.volume !== 'number' || !(s.volume >= 0 && s.volume <= 100)) s.volume = 70;
    if (SPEEDS.every((x) => x[0] !== s.speed)) s.speed = 1;
    s.read = s.read === true; s.motion = s.motion !== false; s.like = s.like !== false;
    return s;
  }

