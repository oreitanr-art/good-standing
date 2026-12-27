  /* ---------- settings ----------
     What the player can choose about the page, and the names everything is kept under. The story's own data is in src/story/ */
  /* for a player who leaves the name empty */
  const NAMES = ['Nadia Brandt', 'Dov Harrow', 'Mina Takahara', 'Abel Quayle', 'Ingrid Solberg', 'Kofi Adeyemi', 'Petra Novak', 'Ruth Ashworth'];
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
  /* what the character usually wears, until the player says otherwise */
  const CALLING_LOOK = {
    host: 'a velvet jacket over a black t-shirt, dark jeans', schemer: 'a well-cut second-hand blazer over a shirt, dark trousers', daredevil: 'a scuffed canvas jacket over a jumper, jeans',
    swot: 'a wool cardigan with ink on one cuff, corduroy trousers', confidant: 'a big soft jumper with the sleeves pushed up, jeans'
  };
  /* What a save calls itself, and where this browser keeps things. The owner's other game can share this browser, so no name here is ever one of
     that game's. Lives from the starter, which still played its city, stay under the older v1 names and are never written over */
  const GAME = 'good-standing', LS_KEY = 'goodstanding.save.v2', LS_ADULT = 'goodstanding.adult', LS_SET = 'goodstanding.settings', LS_VKEY = 'goodstanding.venice', LS_SPEND = 'goodstanding.spend';
  /* `like`: draw people from their portraits */
  function fixSettings(s) {
    if (['off', 'places', 'all'].indexOf(s.pics) < 0) s.pics = 'all';
    if (['standard', 'mature', 'explicit'].indexOf(s.tone) < 0) s.tone = 'mature';
    if (!STYLE[s.style]) s.style = 'photo';
    if (typeof s.styleText !== 'string') s.styleText = STYLE[s.style];
    ['textModel', 'imageModel', 'sceneModel', 'voiceModel', 'voice', 'rival'].forEach((k) => { if (typeof s[k] !== 'string') s[k] = ''; });
    if (typeof s.volume !== 'number' || !(s.volume >= 0 && s.volume <= 100)) s.volume = 70;
    if (SPEEDS.every((x) => x[0] !== s.speed)) s.speed = 1;
    s.read = s.read === true; s.like = s.like !== false;
    return s;
  }

