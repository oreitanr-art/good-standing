  /* ---------- quick hide ----------
     One tap or Escape puts a plain page over everything, stops the sound and changes the tab's name. */
  const realTitle = document.title;
  function hideGame() {
    if (!$('cover').hidden) return;
    Voice.stop(); Sound.off(); Sound.silence();
    if (zoomEl) { zoomEl.remove(); zoomEl = null; }
    if ($('wantsSheet').open) $('wantsSheet').close();
    app.inert = true; app.style.visibility = 'hidden'; $('cover').hidden = false; Backdrop.hide(true);
    document.title = 'Notes'; document.body.classList.add('covered');
    $('coverText').focus({ preventScroll: true }); $('coverText').blur();
  }
  function showGame() {
    $('cover').hidden = true; app.inert = false; app.style.visibility = ''; Backdrop.hide(false);
    document.title = realTitle; document.body.classList.remove('covered');
    $('hideBtn').focus({ preventScroll: true });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || zoomEl) return;
    e.preventDefault(); hideGame();
  });
