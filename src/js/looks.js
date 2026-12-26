  /* ---------- how people look ----------
     Everyone has one line that says how they look. It is written once and kept: every picture is drawn from it and the game master
     reads it, so nobody changes between two scenes. The game master may add what is missing. Only the player changes what is there. */
  const LOOK_MAX = 260, WEAR_MAX = 120, NOUN = { she: 'woman', he: 'man', they: 'androgynous person' };
  const PERSON_WORD = /\b(woman|man|person|female|male|lady|guy|adult)\b/i;
  const AGE_WORD = /\b[2-9]\d\b|\b(twenties|thirties|forties|fifties|sixties|seventies|eighties|middle-aged|elderly)\b/i;
  const CLOTHES = /\b(wearing|dressed|clothes|\w*coats?|jackets?|blazer|\w*suits?|t-?shirts?|shirts?|blouse|tops?(?! of)|turtleneck|roll-neck|corset|sweater|jumper|hoodie|cardigan|dress|gown|skirt|trousers|pants|jeans|shorts|leggings|overalls|coveralls|dungarees|uniform|apron|boots?|shoes|heels|gloves?|hat|cap|beanie|hood|scarf|shawl|cloak|robes?|vest|waistcoat|oilskins?|leathers|collar|sleeves?|belt|harness|stockings|tights|tie|kimono|poncho|parka|anorak|slacks|sandals|sneakers|trainers|bandana|goggles|mask|armou?r)\b/i;
  const TRAIT = {
    skin: /\bskin(ned)?\b|\bcomplexion\b|^(very |deeply )?(pale|fair|tanned|dark)$|\b(black|white|asian|african|latin[ao]|hispanic|arab|indian|mediterranean|nordic) (woman|man|person|lady|guy)\b/i,
    hair: /\bhair(ed)?\b|\b(bald|balding|shaved head|bob|curls|curly|wavy|braids?|braided|plaits?|pigtails|ponytail|bun|topknot|chignon|cornrows|locs|dreads|dreadlocks|afro|crop(?! top)|cropped|buzz ?cut|mohawk|quiff|undercut|pixie|blonde?|brunette|redhead(ed)?)\b/i,
    beard: /\b(beard(ed)?|stubble|mou?stache|goatee|clean-shaven)\b/i,
    eyes: /\beyes?\b|-eyed\b/i,
    bust: /\b(bust(y|ed)?|chest(ed)?|breast(s|ed)?|buxom)\b/i,
    glasses: /\b(glasses|spectacles|eyepatch|monocle)\b/i,
    mark: /\b(freckle[sd]?|scars?|scarred|tattoo(s|ed)?|pierc\w+|earrings?|nose ring|birthmark|moles?|shoal-marks?|marks?|gills|webbed|pupils)\b/i
  };
  const TALL = /\b(tall|short|petite|lanky|height|\d ?(ft|feet|foot|cm)|towering)\b/i;
  const BUILT = /\b(lean|slim|slender|thin|skinny|wiry|athletic|muscular|stocky|broad|broad-shouldered|heavy|heavyset|heavy-set|heavy-boned|fat|plump|curvy|petite|lanky|rangy|willowy|sturdy|strong|stout|slight|build|built|shoulders)\b/i;
  /* an age said outright in a look: "woman of 34", "aged 34", "34 years old", or a number on its own between commas */
  const SAID_AGE = new RegExp('\\b(?:wom[ae]n|m[ae]n|person|female|male|lady|guy|adult) (?:of|aged?) (\\d{1,3})\\b|\\baged? (\\d{1,3})\\b|\\b(\\d{1,3})[ -]?(?:years?[ -]old|yo\\b|y\\/o)|(?:^|,)\\s*(\\d{2})\\s*(?=,|$)', 'i');
  const ageSaid = (t) => { const m = String(t || '').match(SAID_AGE); return m ? Number(m[1] || m[2] || m[3] || m[4]) : 0; };
  /* the line says the age that is on record, not another one */
  const withAge = (look, age) => (age && ageSaid(look) ? String(look).replace(SAID_AGE, (m) => m.replace(/\d+/, age)) : look);
  const partsOf = (t) => String(t || '').split(/\s*[,;]\s*/).map((x) => x.trim().replace(/[.\s]+$/, '')).filter(Boolean);
  /* what one part of the line is about */
  function traitsOf(part) {
    const out = Object.keys(TRAIT).filter((k) => TRAIT[k].test(part)), w = part.search(PERSON_WORD);
    /* "short" is about the body in "short woman", and about something else in "short grey hair" or "short coat" */
    const body = w >= 0 ? part.slice(0, w) : out.length || CLOTHES.test(part) ? '' : part;
    if (TALL.test(body)) out.push('height');
    if (BUILT.test(body)) out.push('build');
    if (w >= 0) out.push('who');
    if (AGE_WORD.test(part)) out.push('age');
    return out;
  }
  const says = (look) => new Set(partsOf(look).flatMap(traitsOf));
  /* cut to length between two parts, never inside one */
  function clip(t, max) {
    const s = str(t, 2000); if (s.length <= max) return s;
    const i = s.slice(0, max + 1).lastIndexOf(',');
    return s.slice(0, i > max / 3 ? i : max).trim();
  }
  /* adds to a look whatever it doesn't already say */
  function fillLook(look, extra) {
    const out = partsOf(look), have = says(look);
    partsOf(extra).forEach((p) => { const t = traitsOf(p); if (t.length && !t.some((k) => have.has(k))) { out.push(p); t.forEach((k) => have.add(k)); } });
    return clip(out.join(', '), LOOK_MAX);
  }
  /* a line reads best when it says who first: "woman of 34, ..." */
  function whoFirst(look) { const p = partsOf(look), i = p.findIndex((x) => PERSON_WORD.test(x)); if (i > 0) p.unshift(p.splice(i, 1)[0]); return p.join(', '); }
  /* clothes change from scene to scene and the body doesn't, so they are kept apart */
  function splitLook(text) {
    const look = [], wear = [];
    partsOf(text).forEach((p) => (CLOTHES.test(p) && !traitsOf(p).length ? wear : look).push(p));
    return { look: clip(look.join(', '), LOOK_MAX), wear: clip(wear.join(', ').replace(/^(wearing|dressed in|in)\s+/i, ''), WEAR_MAX) };
  }

  /* the choices on the creation screen. The words are what the picture model reads */
  const SKINS = [['very pale skin', 'Very pale', '#f1dfd4'], ['fair skin', 'Fair', '#e7c2a6'], ['light olive skin', 'Light olive', '#d0a47b'], ['tan skin', 'Tan', '#b27c53'], ['brown skin', 'Brown', '#85553a'], ['dark brown skin', 'Dark brown', '#593726'], ['very dark skin', 'Very dark', '#342019']];
  const HAIRS = [['black', 'Black', '#16120f'], ['dark brown', 'Dark brown', '#3b2518'], ['light brown', 'Light brown', '#80583a'], ['auburn', 'Auburn', '#73301b'], ['red', 'Red', '#b04a1f'], ['blonde', 'Blonde', '#d6b06a'], ['silver', 'Silver', '#aeb3b3'], ['white', 'White', '#f0ede6']];
  const CUTS = [['shaved', 'Shaved', () => 'shaved head'], ['cropped', 'Cropped', (c) => 'close-cropped ' + c + ' hair'], ['short', 'Short', (c) => 'short ' + c + ' hair'], ['curls', 'Curls', (c) => 'chin-length ' + c + ' curls'], ['bob', 'Bob', (c) => c + ' chin-length bob'], ['shoulder', 'To the shoulder', (c) => 'shoulder-length ' + c + ' hair'], ['long', 'Long', (c) => 'long straight ' + c + ' hair'], ['wavy', 'Long and wavy', (c) => 'long wavy ' + c + ' hair'], ['tied', 'Tied back', (c) => c + ' hair tied back'], ['braids', 'Braids', (c) => 'long ' + c + ' braids']];
  const EYES = [['dark brown', 'Dark brown', '#33201a'], ['brown', 'Brown', '#6d4526'], ['hazel', 'Hazel', '#8a7437'], ['green', 'Green', '#4f7a4d'], ['blue', 'Blue', '#4d7ea8'], ['grey', 'Grey', '#8c979c']];
  const TALLS = [['short', 'Short'], ['average height', 'Average'], ['tall', 'Tall']];
  const BUILDS = [['slender', 'Slender'], ['lean', 'Lean'], ['athletic', 'Athletic'], ['average', 'Average'], ['sturdy', 'Sturdy'], ['heavy', 'Heavy']];
  const BUSTS = [['small bust', 'Small'], ['medium bust', 'Medium'], ['full bust', 'Full']], FLAT = ['flat chest', 'Flat'];
  const BEARDS = [['clean-shaven', 'Clean-shaven'], ['stubble', 'Stubble'], ['short beard', 'Short beard'], ['full beard', 'Full beard']];
  const GLASSES = [['', 'None'], ['round wire-rimmed glasses', 'Round, wire'], ['dark-framed glasses', 'Dark frames']];
  /* somebody the player hasn't thought about yet starts out as anyone at all */
  function anyPicks(who) {
    const one = (list) => list[Math.floor(Math.random() * list.length)][0], skin = one(SKINS), deep = SKINS.findIndex((s) => s[0] === skin) > 2;
    return { who: who, age: 0, skin: skin, hair: one(deep ? HAIRS.slice(0, 2) : HAIRS), cut: one(who === 'he' ? CUTS.slice(0, 4) : CUTS), eyes: one(EYES), tall: one(TALLS), build: one(BUILDS), bust: who === 'they' ? FLAT[0] : one(BUSTS), beard: one(BEARDS), glasses: '' };
  }
  const newPicks = () => ({ who: 'she', age: 32, skin: 'light olive skin', hair: 'dark brown', cut: 'shoulder', eyes: 'brown', tall: 'average height', build: 'lean', bust: 'medium bust', beard: 'stubble', glasses: '' });
  const hairText = (cut, colour) => (CUTS.find((c) => c[0] === cut) || CUTS[2])[2](colour);
  const buildWord = (b) => (b === 'average' ? 'average build' : b);
  /* whatever `look` leaves open, filled in from the picks. What it says already is never touched */
  function fromPicks(look, k) {
    const have = says(look), t = have.has('height') ? '' : k.tall, b = have.has('build') ? '' : buildWord(k.build);
    const he = have.has('who') ? readPro('', look) === 'he' : k.who === 'he', who = have.has('who') ? '' : NOUN[k.who], age = have.has('age') || !k.age ? '' : k.age;
    return whoFirst(fillLook(look, [who ? who + (age ? ' of ' + age : '') : age ? 'aged ' + age : '', k.skin, hairText(k.cut, k.hair), k.eyes + ' eyes', t && b ? t + ' and ' + b : t || b, he ? k.beard : k.bust, k.glasses].filter(Boolean).join(', ')));
  }
  /* what a look still leaves open is settled once, from the name, so that a picture never has to guess. Guesses differ every time */
  function settledLook(look, who, name) {
    let s = 7; for (const c of String(name)) s = (s * 31 + c.codePointAt(0)) >>> 0;
    const pick = (list) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return list[(s >>> 8) % list.length][0]; };
    return fromPicks(look, { who: NOUN[who] ? who : 'they', age: 0, skin: pick(SKINS), hair: pick(HAIRS), cut: pick(CUTS), eyes: pick(EYES), tall: pick(TALLS), build: pick(BUILDS), bust: who === 'she' ? pick(BUSTS) : FLAT[0], beard: pick(BEARDS), glasses: '' });
  }
  const NEEDED = [['skin', 'skin'], ['hair', 'hair'], ['eyes', 'eyes'], ['height', 'height'], ['build', 'build']];
  /* in words, what the line doesn't say yet */
  function lookLacks(look, who) { const have = says(look); return NEEDED.concat(who === 'she' ? [['bust', 'bust']] : []).filter((n) => !have.has(n[0])).map((n) => n[1]); }

  /* ---------- from a scene to the words of a picture ----------
     The game master names people in a picture and leaves their looks out. Here each name turns into that person's line, the same
     words every time: in full where they first come up, as "the woman" after that */
  const nounOf = (p) => { if (p.lock) return 'person'; const m = String(p.look || '').match(/\b(woman|female|lady|man|male|guy)\b/i); return m ? (/^(woman|female|lady)$/i.test(m[0]) ? 'woman' : 'man') : p.pro === 'they' || !NOUN[p.pro] ? 'person' : NOUN[p.pro]; };
  function lookText(p) {
    /* someone locked is never dressed up in words: the age is said outright, so that every later check sees it */
    if (p.lock) return (trim(p.look) || 'someone') + (p.age ? ' (aged ' + p.age + ')' : '');
    const parts = partsOf(p.look), i = parts.findIndex((x) => PERSON_WORD.test(x)), head = i >= 0 ? parts.splice(i, 1)[0] : NOUN[p.pro] || 'adult';
    const aged = !p.age || AGE_WORD.test(p.look), bare = new RegExp(PERSON_WORD.source + '$', 'i').test(head);
    if (!aged && !bare) parts.unshift('aged ' + p.age);
    const h = /^[A-Z][a-z]/.test(head) ? head.charAt(0).toLowerCase() + head.slice(1) : head;
    return (/^(an?|the)\b/i.test(h) ? '' : /^[aeiou]/i.test(h) ? 'an ' : 'a ') + h + (!aged && bare ? ' of ' + p.age : '') + (parts.length ? ' (' + parts.join(', ') + ')' : '');
  }
  /* everyone a picture could name. The player's character goes by "the protagonist" */
  function sitters() {
    const me = { me: 1, id: 'me', name: state.pc.name, look: pcLook(), pro: readPro('', pcLook()) }, used = new Set();
    const known = state.contacts, others = CAST.filter((c) => !known.some((p) => p.cast === c.key)).map((c) => Object.assign({ id: c.key, cast: c.key }, c));
    return known.concat(me, others).map((p) => {
      const f = firstName(p), names = [p.name];
      if (f.length > 2 && !used.has(f) && known.filter((x) => firstName(x) === f).length < 2) names.push(f);
      used.add(f);
      const safe = names.filter((n) => n && n.length > 2).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      /* what the player reads in the picture's text */
      const call = names[names.length - 1];
      return { p: p, call: call, re: safe.length ? new RegExp('(^|[^\\p{L}\\p{N}])(?:' + safe.join('|') + ')(?![\\p{L}\\p{N}])', 'gu') : null };
    });
  }
  const TONES_OF = '(?:(?:very|deep|deeply|dark|light|pale|fair|medium|warm|cool|rich|golden|olive|brown|black|white|tan|tanned|bronze|copper|ebony|ivory|porcelain|caramel|honey|amber|sallow)[\\s-]+(?:and\\s+)?)+';
  const SIZES_OF = '(?:(?:small|large|big|full|flat|heavy|ample|generous|modest|tiny|huge)[\\s-]+)+';
  const COLOURS_OF = '(?:(?:jet[\\s-]black|black|dark|light|pale|brown|blonde?|golden|red|auburn|ginger|copper|chestnut|raven|platinum|silver|silvery|grey|gray|white|blue|green|hazel|amber)[\\s-]+)+';
  /* takes out talk of skin, hair and eye colour and of figure, which the record decides */
  const UNLOOK = [
    ['\\bwith\\s+' + TONES_OF + 'skin\\s+and\\s+', 'with '], ['(?:\\s*,)?\\s*\\bwith\\s+' + TONES_OF + '(?:skin|complexion)\\b', ''], [',\\s*' + TONES_OF + '(?:skin|complexion)(?=\\s*(?:[,.;)]|$))', ''],
    ['\\b' + TONES_OF + '(?=(?:skin|complexion)\\b)', ''], ['\\b' + TONES_OF + 'skinned\\s+', ''],
    ['\\b' + COLOURS_OF + '(?=(?:hair|curls|braids?|locs|ponytail|eyes)\\b)', ''],
    ['\\b(her|his|their)\\s+' + SIZES_OF + '(?=(?:bust|breasts?|chest|figure)\\b)', '$1 '], ['\\b(?:busty|buxom|curvy|full-figured|' + SIZES_OF + '(?:breasted|busted|chested))\\s+', '']
  ].map((r) => [new RegExp(r[0], 'gi'), r[1]]);
  const unlook = (t) => UNLOOK.reduce((s, r) => s.replace(r[0], r[1]), String(t));
  /* "a slender woman with a black bob" only repeats the record. "hair loose" or "leaning on the rail" belongs to the scene */
  const OF_THE_SCENE = /\b\w+ing\b|\b(loose|wet|soaked|closed|shut|open|on|at|over|under|against|hunched|bare|undone|pinned|down|up|away|lit)\b/i;
  const repeats = (part) => traitsOf(part).length > 0 && !OF_THE_SCENE.test(part) && !CLOTHES.test(part);
  const LOOK_NOUN = '(?:(?:a|an|her|his|their)\\s+)?(?:[\\w\u2019\'-]+\\s+){0,4}?(?:hair|bob|curls|braids?|ponytail|locs|beard|stubble|glasses|spectacles|freckles|eyes|skin)';
  const WITH_LOOKS = new RegExp('(\\u0001\\d+\\u0002)\\s+with\\s+' + LOOK_NOUN + '(?:\\s+and\\s+' + LOOK_NOUN + ')?\\b', 'gi');
  const STRANGER = /\b(a|an|another|two|three|some|several|other)\s+([\w\u2019'-]+\s+){0,4}((wo)?m[ae]n|persons?|people|figures?|clerks?|guards?|officers?|sailors?|divers?|strangers?|crowd)\b/i;
  const IN = '\u0001', OUT = '\u0002';
  /* The game master lists who is in a picture. When it described one of them instead of naming them, the name goes in here, once, so
     that the record decides how they look and the player sees who it is */
  const NOT_SAID_OF = '(?!(?:an?|the|one|another|and|or|but|while|as|with|in|on|at|of|to|by|for|from|under|over|behind|beside|near|into|through|across|against|her|his|their|its|is|are)\\b)';
  function nameThem(shot, who) {
    let text = str(shot, 600); const all = sitters(), words = (t) => new Set((low(t).match(/[a-z]{4,}/g) || []).filter((w) => !PERSON_WORD.test(w)));
    let left = (Array.isArray(who) ? who : []).slice(0, 6).map((n) => low(n) && all.find((s) => (s.p.me && /\bprotagonist\b/i.test(n)) || low(s.p.name) === low(n) || low(firstName(s.p)) === low(n)))
      .filter((s, i, list) => s && list.indexOf(s) === i && !(s.p.me && ME_IN.test(text)) && !(s.re && text.search(s.re) >= 0));
    while (left.length) {
      let best = null;
      left.forEach((s) => {
        const kind = nounOf(s.p), said = kind === 'woman' ? 'woman|lady' : kind === 'man' ? 'man|guy' : 'person|figure|adult|woman|man', mine = words(s.p.look + ' ' + (s.p.wear || '') + ' ' + (s.p.note || ''));
        for (const m of text.matchAll(new RegExp('\\b(an?|the|one|another)\\s+(?:' + NOT_SAID_OF + '[\\w\\u2019\'-]+,?\\s+){0,6}?(?:' + said + ')\\b', 'gi'))) {
          const near = m[0] + text.slice(m.index + m[0].length).split(/[.;!?]|\band an?\b|\bwhile\b/)[0], n = [...words(near)].filter((w) => mine.has(w)).length;
          if (!best || n > best.n) best = { n: n, s: s, at: m.index, len: m[0].length, big: /^[A-Z]/.test(m[0]) };
        }
      });
      if (!best) break;
      text = text.slice(0, best.at) + (!best.s.p.me ? best.s.call : best.big ? 'The protagonist' : 'the protagonist') + text.slice(best.at + best.len);
      left = left.filter((s) => s !== best.s);
    }
    const got = marked(text);
    return got.text.replace(/\u0001(\d+)\u0002/g, (m0, i, at) => { const n = got.call(Number(i)); return /(^|[.!?]\s+)$/.test(got.text.slice(0, at)) ? cap(n) : n; });
  }
  const ME_IN = /\b(the protagonist|the player character|my character|protagonist)\b/i;
  /* names turned into marks, and talk that repeats the record, or gets it wrong, taken out. The player's own words are left as they are */
  function marked(shot, mine) {
    const met = [], all = sitters(), put = (p) => { let i = met.indexOf(p); if (i < 0) i = met.push(p) - 1; return IN + i + OUT; };
    let text = String(shot || '').replace(/[\u0001\u0002]/g, '');
    all.forEach((s) => {
      if (s.p.me) text = text.replace(new RegExp(ME_IN.source, 'gi'), () => put(s.p));
      if (s.re) text = text.replace(s.re, (m0, before) => before + put(s.p));
    });
    if (!mine) text = text.replace(/(\u0001\d+\u0002)\s*\(([^)]*)\)/g, (m0, t, said) => (repeats(said) ? t : m0)).replace(WITH_LOOKS, (m0, t) => (OF_THE_SCENE.test(m0) ? m0 : t))
      .replace(/(\u0001\d+\u0002)((?:,\s*[^,.;:\u0001]+)+)/g, (m0, t, tail) => { const parts = tail.split(',').slice(1); let n = 0; while (n < parts.length && repeats(parts[n])) n++; return n ? (t + ' ' + parts.slice(n).join(',').trim()).trim() : m0; })
      .replace(/(\u0001\d+\u0002)([^\u0001.;!?]*)/g, (m0, t, tail) => { const i = tail.search(STRANGER); return t + (i < 0 ? unlook(tail) : unlook(tail.slice(0, i)) + tail.slice(i)); });
    return { text: text, met: met, call: (i) => { const p = met[i]; return p.me ? 'the protagonist' : all.find((s) => s.p === p).call; } };
  }
  /* What the player says about someone in their own picture replaces that part of the record, for that picture only */
  const SAID_OF = Object.entries({ skin: TONES_OF + '(?:skin|skinned|complexion)\\b', hair: COLOURS_OF + '(?:hair|curls|braids?|locs|ponytail|bob|crop)\\b|\\b(?:blonde?|brunette|redhead|bald|shaved|bob|buzz ?cut|braids?|curls|ponytail|pigtails|pixie|mohawk|dreadlocks|afro)\\b', eyes: COLOURS_OF + 'eyes\\b',
    bust: SIZES_OF + '(?:bust|chest)\\b', glasses: '\\b(?:glasses|spectacles|eyepatch)\\b', beard: '\\b(?:beard(?:ed)?|stubble|shaven|mou?stache)\\b', build: '\\b(?:slim|slender|curvy|heavy|muscular|athletic|thin|stocky)\\b' }).map((r) => [r[0], new RegExp(r[1], 'i')]);
  function pictured(shot, mine) {
    const got = marked(shot, mine), met = got.met; let text = got.text;
    const own = met.map((p, i) => { const about = mine ? [...text.matchAll(new RegExp(IN + i + OUT + '([^\\u0001.;!?]*)', 'g'))].map((m) => m[1].slice(0, 160).split(STRANGER)[0]).join(' . ') : ''; return SAID_OF.filter((r) => r[1].test(about)).map((r) => r[0]); });
    const line = (i) => lookText(own[i].length ? Object.assign({}, met[i], { look: partsOf(met[i].look).filter((x) => { const t = traitsOf(x); return !t.length || t.some((k) => own[i].indexOf(k) < 0); }).join(', ') }) : met[i]);
    const nouns = met.map(nounOf), order = [], full = new Set();
    const tag = (i) => {
      if (nouns.filter((n) => n === nouns[i]).length < 2) return 'the ' + nouns[i];
      const parts = partsOf(met[i].look), hair = parts.find((x) => TRAIT.hair.test(x) && !PERSON_WORD.test(x)) || (parts.join(', ').match(/\bwith (?:an? |the )?((?:[\w\u2019'-]+ ){0,3}(?:hair|head|bob|curls|braids?|ponytail|locs))\b/i) || [])[1];
      return 'the ' + (hair ? nouns[i] + ' with the ' + hair : ['first', 'second', 'third', 'fourth'][order.filter((k) => nouns[k] === nouns[i]).indexOf(i)] + ' ' + nouns[i]);
    };
    text = text.replace(/\u0001(\d+)\u0002(['\u2019]s\b)?/g, (m0, n, owns) => {
      const i = Number(n); if (order.indexOf(i) < 0) order.push(i);
      if (owns || full.has(i)) return tag(i) + (owns || '');
      full.add(i); return line(i);
    });
    /* someone who only came up as "Juno's hand" */
    order.forEach((i) => { if (!full.has(i)) text = trim(text) + '. ' + cap(tag(i)) + ': ' + line(i); });
    return { text: text.replace(/[^\S\n]{2,}/g, ' ').trim().replace(/(^|[.!?]\s+)(an?|the)\b/g, (m0, a, w) => a + cap(w)), people: order.map((i) => ({ p: met[i], tag: tag(i), changed: own[i].length > 0 })) };
  }
