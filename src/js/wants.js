  /* ---------- wants and limits ----------
     The player's own sheet. It stays in this browser under its own key, goes to Venice inside the story request, and is
     left out of downloaded saves unless the player ticks the box. It can only narrow what happens: the hard limits stand. */
  const LS_WANTS = 'goodstanding.wants';
  const WHO = [['women', 'Women'], ['men', 'Men'], ['nonbinary', 'Nonbinary people'], ['anyone', 'Anyone']];
  const LIKES = [['slow', 'Slow burn'], ['banter', 'Banter'], ['rivals', 'Rivals'], ['pursued', 'Being pursued'], ['charge', 'Taking charge'], ['yield', 'Giving up control'],
    ['tender', 'Tenderness'], ['praise', 'Praise'], ['caught', 'Nearly being caught'], ['dressed', 'Dressing up'], ['care', 'Being looked after']];
  /* each has the words that give it away. "close" ones only count when a reply is intimate */
  const NEVERS = [
    ['pain', 'Pain', 'close', /\b(painful(ly)?|hurts?|spank\w*|slap(s|ped|ping)?|whip(s|ped|ping)?|bite[sd]?|biting)\b/i],
    ['restraint', 'Restraints', 'close', /\b(handcuff\w*|cuffs?|cuffed|ropes?|bound|blindfold\w*|gag(s|ged)?|restrain(s|ed|ts?)?|ties? (you|her|him|them|your|his|their)|tied (up|down|to))\b/i],
    ['choke', 'Choking', 'close', /\b(chok(e|es|ed|ing)|strangl\w*|(hands?|fingers) (around|closing on|closes on|tightens? on|tight on) (your|her|his|their) (throat|neck))\b/i],
    ['names', 'Degrading names', 'all', /\b(slut\w*|whore\w*|bitch\w*)\b/i],
    ['others', 'Anyone else joining in', 'close', /\b(threesome|foursome|joins? (you|us|in)|the three of you)\b/i],
    ['watched', 'Being watched', 'close', /\b(voyeur\w*|exhibition\w*|(someone|somebody|he|she|they)('s|’s|'re|’re| is| are) watching (you both|you two|the two of you))\b/i],
    ['jealous', 'Jealousy', 'all', /\b(jealous\w*|possessive\w*)\b/i],
    ['cheat', 'Cheating', 'all', /\b(cheat(s|ed|ing)? on|affair|unfaithful|infidelity)\b/i],
    ['blood', 'Blood', 'close', /\b(blood\w*|bleed(s|ing)?|bled)\b/i],
    ['tears', 'Crying', 'close', /\b(cry(ing)?|cries|cried|sob(s|bed|bing)?|weep(s|ing)?|wept|in tears)\b/i],
    ['pregnancy', 'Pregnancy', 'close', /\b(pregnan\w*|breed(s|ing)?|conceive[sd]?)\b/i]
  ];
  const PACES = [['slow', 'Slow burn'], ['steady', 'Steady'], ['fast', 'Fast']];
  const WORDING = [['suggestive', 'Suggestive'], ['plain', 'Plain'], ['blunt', 'Blunt']];
  const LEADS = [['you', 'I lead'], ['them', 'They lead'], ['varies', 'It varies']];
  function fixWants(o) {
    o = o && typeof o === 'object' ? o : {};
    const some = (list, from) => (Array.isArray(from) ? list.map((x) => x[0]).filter((k) => from.indexOf(k) >= 0) : []);
    const one = (list, v, d) => (list.some((x) => x[0] === v) ? v : d);
    const long = (s, n) => (typeof s === 'string' ? s.replace(/[^\S\n]+/g, ' ').trim().slice(0, n) : '');
    return { who: some(WHO, o.who), likes: some(LIKES, o.likes), likesOwn: underage(o.likesOwn) ? '' : long(o.likesOwn, 400), never: some(NEVERS, o.never), neverOwn: long(o.neverOwn, 400),
      pace: one(PACES, o.pace, 'steady'), words: one(WORDING, o.words, 'plain'), lead: one(LEADS, o.lead, 'varies'), set: !!o.set };
  }
  let wants, wantsWere = '';
  function readWants() { wants = fixWants(null); wantsWere = textAt(LS_WANTS); try { wants = fixWants(JSON.parse(wantsWere || 'null')); } catch (e) { /* start empty */ } }
  readWants();
  function keepWants() { try { if (wants.set) localStorage.setItem(LS_WANTS, JSON.stringify(wants)); else localStorage.removeItem(LS_WANTS); } catch (e) { /* kept for this visit */ } wantsWere = textAt(LS_WANTS); }
  function saveWants() { wants.set = true; keepWants(); Safe.kept(); }
  /* a limit that was set in another window of this browser counts here too, from the next look at this one */
  function followWants() { if (!$('wantsSheet').open && textAt(LS_WANTS) !== wantsWere) { readWants(); renderWantsLine(); } }
  const named = (list, keys) => list.filter((x) => keys.indexOf(x[0]) >= 0).map((x) => low(x[1]));
  const neverTerms = () => wants.neverOwn.split(/[,;\n]+/).map((t) => t.trim().replace(/^(no|never|not)\s+/i, '')).filter((t) => t.length > 2).slice(0, 14);
  const neverList = () => named(NEVERS, wants.never).concat(neverTerms());
  /* the first thing in the text that the player never wants, or '' */
  function neverHit(text, close) {
    const hit = NEVERS.find((n) => wants.never.indexOf(n[0]) >= 0 && (n[2] === 'all' || close) && n[3].test(text));
    if (hit) return low(hit[1]);
    return neverTerms().find((t) => t.split(/\s+/).length <= 3 && new RegExp('(^|[^\\p{L}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu').test(text)) || '';
  }
  function wantsBlock(close) {
    const lines = [], nevers = neverList();
    if (state.settings.tone !== 'standard') {
      const who = named(WHO, wants.who), likes = named(LIKES, wants.likes), bits = [];
      if (who.length) bits.push('Interested in ' + who.join(', ') + '.');
      if (likes.length) bits.push('Enjoys ' + likes.join(', ') + '.');
      if (wants.likesOwn) bits.push('In their own words: ' + wants.likesOwn.replace(/\s+/g, ' '));
      if (close || bits.length) bits.push('Pace: ' + ({ slow: 'slow burn, long tension before anything happens', steady: 'steady', fast: 'quick to get close' })[wants.pace] + '.');
      if (close) {
        bits.push('Wording: ' + ({ suggestive: 'suggestive, more felt than named', plain: 'plain, with bodies and acts called by their ordinary names', blunt: 'blunt, the coarse everyday words lovers use, in speech and in the telling' })[wants.words] + '.');
        bits.push('Who leads: ' + ({ you: 'mostly the player', them: 'mostly the other person', varies: 'it varies' })[wants.lead] + '.');
      }
      if (bits.length) lines.push('[WHAT THE PLAYER ENJOYS] ' + bits.join(' ') + (close ? '' : ' Let this colour who notices the character and how. Never announce it.'));
    }
    if (nevers.length) lines.push('[NEVER] The player does not want these in any form, not even hinted at: ' + nevers.join('; ') + '.');
    return lines.length ? '\n' + lines.join('\n') : '';
  }
