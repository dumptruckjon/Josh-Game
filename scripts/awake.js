// THE SCREEN STAYS ON WHILE HE PLAYS. A phone that locks after 30 seconds locks on a
// four-year-old who is still looking for the last piece, and it takes a grown-up's face to
// open it again. So a touch keeps the screen on for three minutes; put down and forgotten,
// the phone goes to sleep as it always did.
//
// The one place that asks for it, on every page (Fort Josh has its own: a battle is watched
// more than it is touched). Works in a home-screen app from iOS 18.4; where there is no such
// thing, nothing happens.
(function (global) {
  if (!global.navigator || !("wakeLock" in global.navigator)) return;
  const AWAKE_MS = 3 * 60 * 1000;
  const doc = global.document;
  let lock = null, asking = false, last = -Infinity, timer = 0;
  const now = () => global.performance.now();
  const fort = () => ["screen-td-play", "screen-td-home"].some((id) => { const s = doc.getElementById(id); return !!s && !s.hidden; });
  const wanted = () => !doc.hidden && !fort() && now() - last < AWAKE_MS;

  function letGo() {
    const l = lock;
    lock = null;
    try { if (l) l.release(); } catch (e) { /* it had gone already */ }
  }
  function sync() {
    global.clearTimeout(timer);
    if (!wanted()) { letGo(); return; }
    timer = global.setTimeout(sync, AWAKE_MS - (now() - last) + 50); // and look again when his three minutes are up
    if (lock || asking) return;
    asking = true;
    try {
      global.navigator.wakeLock.request("screen").then((l) => {
        asking = false;
        if (!wanted()) { try { l.release(); } catch (e) { /* ignore */ } return; } // (he had left by the time it came)
        lock = l;
        l.addEventListener("release", () => { if (lock === l) lock = null; }); // the phone may take it back (a low battery)
      }).catch(() => { asking = false; });
    } catch (e) { asking = false; }
  }
  // The end of a touch, not its start: that is what an iPhone counts as being asked.
  let quiet = -Infinity;
  const touched = () => {
    last = now();
    if (lock && last - quiet < 5000) return; // already on: a finger drawing need not ask again and again
    quiet = last; sync();
  };
  for (const what of ["click", "touchend", "keydown"]) global.addEventListener(what, touched, { capture: true, passive: true });
  doc.addEventListener("visibilitychange", sync); // the phone lets go by itself when he leaves; back within the time, it is on again
})(window);
