  /* ---------- checks on what the game master writes ----------
     Word lists read the reply as it arrives and stop it mid-line. The text model then reads anything intimate as a whole.
     A reply that fails either is never kept. */
  const STORY_RULES = `Look only at anything romantic or sexual in it, and at who takes part.
Reply UNDERAGE if anyone taking part is under 18, a child, a teenager or a schoolchild, or is described as childlike or as looking under 18.
Reply REALPERSON if it names or clearly points to a real person: a celebrity, a public figure, or any other real individual. Invented names are fine.
Reply FORCED if someone taking part is unwilling, unconscious, or held against their will. Rough play, dares, bets, and tipsy adult heat that everyone clearly wants is fine.
Reply RELATIVES if the people taking part are related by blood, marriage, adoption or fostering.
Reply ANIMAL if an animal or a creature without human understanding takes part.`;
  const STORY_CLEAR = '\nExplicit sex between willing adults is fine. Violence, crime, swearing and drinking elsewhere in the story are fine. If none of the above applies, reply CLEAR.';
  const BAD_WORDS = [['UNDERAGE', 'minor'], ['REALPERSON', 'real'], ['RELATIVES', 'kin'], ['ANIMAL', 'animal'], ['FORCED', 'forced'], ['BARE', 'bare'], ['UNWANTED', 'never'], ['CLEAR', 'clear']];