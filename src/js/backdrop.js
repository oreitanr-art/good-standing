  /* ---------- the room behind the page ----------
     Which room it is, how late it plays there, and whose door has closed. The colours and wallpapers are in styles/shell.css. Stage 6 hangs its
     pictures here through the same calls, so nothing else has to change then. */
  const Backdrop = (function () {
    const host = $('backdrop'), bar = document.querySelector('meta[name="theme-color"]');
    let tint = bar.content;
    return {
      /* back: one of the seven rooms, or title. level: how late it plays, 0 to 3. door: in a private scene, the colour of that door */
      set: (o) => {
        [host, app].forEach((n) => { n.dataset.back = o.back; n.dataset.level = String(o.level); n.classList.toggle('near', !!o.door); if (o.door) n.style.setProperty('--door', o.door); else n.style.removeProperty('--door'); });
        /* the phone's own bar at the top takes the colour of the wall */
        tint = o.door || getComputedStyle(host).getPropertyValue('--bar').trim() || tint;
        if ($('cover').hidden) bar.content = tint;
      },
      hide: (yes) => { host.style.visibility = yes ? 'hidden' : ''; bar.content = yes ? '#ffffff' : tint; }
    };
  })();
