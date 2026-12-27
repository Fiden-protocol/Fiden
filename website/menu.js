// The menu on phones closes after a click on a link, with Escape, and when the focus leaves it.
const menu = document.querySelector('.menu');
document.querySelector('.bar').addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });

// Links to a place on this page glide there. The browser can do this too, but not when animations are off in the system.
// A turn of the wheel, a touch or a key stops it. After a click on Pause, the page jumps, for people who do not want movement.
const root = document.documentElement;
let glide = 0;
const stay = () => { cancelAnimationFrame(glide); glide = 0; };
for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(name, stay, { passive: true });
addEventListener('popstate', stay);

document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]:not(.skip)');
  if (!link || stopped || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const target = document.querySelector(link.hash);
  if (!target) return;
  e.preventDefault();
  stay();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash); // so that Back returns to where the click was
  const from = scrollY;
  let last = performance.now(), passed = 0;
  const place = () => Math.max(0, Math.min(target.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(root).scrollPaddingTop), root.scrollHeight - innerHeight));
  const time = Math.min(1100, 500 + Math.abs(place() - from) * .12); // longer ways take a little longer
  const step = now => {
    passed += Math.min(32, Math.max(0, now - last)); // after a slow frame the page goes on calmly, it does not leap
    last = now;
    const p = Math.min(1, passed / time), ease = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    scrollTo({ top: from + (place() - from) * ease, behavior: 'instant' });
    if (p < 1) glide = requestAnimationFrame(step);
    else { glide = 0; location.replace(link.hash); } // the page is already there; this lets the Tab key continue from this place
  };
  glide = requestAnimationFrame(step);
});
