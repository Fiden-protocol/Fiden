// Draws the banknote patterns. Each <canvas data-pattern="name"> gets the drawing with that name below.
// People who turned animations off see them standing still. Add #move to the address to see them move anyway.

const TAU = Math.PI * 2;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches && location.hash !== '#move';

// the lines are a little thinner on phones
const line = () => innerWidth < 900 ? .55 : .72;

// the green to blue ink of every pattern
function ink(x, x0, y0, x1, y1) {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#0b6a4b'); g.addColorStop(.5, '#0d6f72'); g.addColorStop(1, '#23508f');
  return g;
}

// one engraved ring: K lines that swing between an outer and an inner wavy edge
// (ro, ao, no) = outer radius, height of its waves, number of waves; (ri, ai, ni) = the same for the inner edge
// w = how often each line swings, rot = how far the edges have turned
const N = 1800, cos = [], sin = [], mid = [], half = [], ws = [], wc = [];
for (let i = 0; i <= N; i++) { cos[i] = Math.cos(i / N * TAU); sin[i] = Math.sin(i / N * TAU); }

function ring(x, cx, cy, S, ro, ao, no, ri, ai, ni, w, K, rot = 0) {
  // first everything that is the same for all lines of this ring, so that moving rings cost little
  for (let i = 0; i <= N; i++) {
    const th = i / N * TAU, o = ro + ao * Math.cos(no * (th + rot)), n = ri + ai * Math.cos(ni * (th + rot));
    mid[i] = S * (o + n) / 2; half[i] = S * (o - n) / 2; ws[i] = Math.sin(w * th); wc[i] = Math.cos(w * th);
  }
  for (let k = 0; k < K; k++) {
    const fs = Math.sin(k / K * TAU), fc = Math.cos(k / K * TAU);
    x.beginPath();
    for (let i = 0; i <= N; i++) {
      const r = mid[i] + half[i] * (ws[i] * fc + wc[i] * fs);
      x.lineTo(cx + r * cos[i], cy + r * sin[i]);
    }
    x.stroke();
  }
}

// the same, but straight: K lines that swing between an upper and a lower wavy edge, from left to right
// top and bottom = functions that give the edge at a distance along the band; len = length of one swing
// end = function that gives the place where a line stops
function strip(x, W, top, bottom, len, K, end = () => W + 2) {
  for (let k = 0; k < K; k++) {
    const f = k / K * TAU, stop = end(k);
    x.beginPath();
    for (let X = -2; X <= stop; X += 2) {
      const a = top(X), b = bottom(X), Y = a + (b - a) * (.5 + .5 * Math.sin(X / len * TAU + f));
      X > -2 ? x.lineTo(X, Y) : x.moveTo(X, Y);
    }
    x.stroke();
  }
}

// the Fiden mark, pure black, with its middle at cx, cy
function mark(x, cx, cy, width) {
  const u = width / 209.6;
  x.fillStyle = '#000';
  for (const [a, b] of [[0, 0], [32, 69], [0, 138.1]]) {
    x.beginPath(); x.roundRect(cx + (a - 104.8) * u, cy + (b - 88.7) * u, 177.6 * u, 39.3 * u, 5 * u); x.fill();
  }
}

const drawings = {
  // 1. first screen: the ring fills its canvas, and style.css decides where the canvas stands
  rings(x, W, H, t) {
    const S = W / 2.1, cx = W / 2, cy = H / 2, m = t * .05;
    x.strokeStyle = ink(x, cx - S, cy - S * .5, cx + S * .7, cy + S * .6);
    x.lineWidth = line();
    ring(x, cx, cy, S, 1.0, .045, 12, .80, .05, 12, 36, 16, m);
    ring(x, cx, cy, S, .80, .05, 12, .60, .035, 24, 24, 18, m);
    ring(x, cx, cy, S, .585, .035, 24, .44, .03, 12, 36, 12, -m);
    ring(x, cx, cy, S, .42, .03, 12, .335, .012, 24, 48, 8, -m);
    mark(x, cx, cy, S * .34);
  },

  // 2. the band across the page
  band(x, W, H, t) {
    const u = H / 126, m = t * 12;
    const wave = (y, a, len, move) => X => u * (y + a * Math.cos((X + move) / (len * u) * TAU));
    x.strokeStyle = ink(x, 0, 0, W, 0);
    x.lineWidth = line();
    strip(x, W, wave(9, 8, 120, m), wave(59, 9, 120, m), 48 * u, 12);
    strip(x, W, wave(59, 9, 120, m), wave(91, 6, 60, m), 60 * u, 10);
    strip(x, W, wave(96, 6, 60, m), wave(121, 4, 120, m), 40 * u, 7);
  },

  // 3. a closed ring (private) and an open ring (public); Fiden is where they meet
  pair(x, W, H) {
    const S = Math.min(W / 3.3, H / 2.12), a = W / 2 - S * .6, b = W / 2 + S * .6, y = H / 2;
    const n = K => Math.round(K * Math.min(1.3, Math.max(.7, S / 195))); // smaller rings need fewer lines
    x.strokeStyle = ink(x, a - S, H * .2, b + S, H * .8);
    x.lineWidth = line();
    ring(x, a, y, S, 1.0, .045, 12, .72, .05, 12, 36, n(11));
    ring(x, a, y, S, .72, .05, 12, .47, .035, 24, 24, n(11));
    ring(x, a, y, S, .45, .035, 24, .25, .03, 12, 24, n(8));
    ring(x, a, y, S, .23, .03, 12, .04, .012, 12, 12, n(8));
    ring(x, b, y, S, 1.0, .045, 12, .72, .05, 12, 36, 3);
    ring(x, b, y, S, .72, .05, 12, .47, .035, 24, 24, 3);
    ring(x, b, y, S, .45, .035, 24, .25, .03, 12, 24, 2);
  },

  // 5 and 6. the numbers of the steps and the big figures (data-text), cut out of a high version of the band;
  // the ink runs from the first to the last one
  number(x, W, H, t, c) {
    const n = +c.dataset.number, text = c.dataset.text ?? String(n), all = c.closest('.steps').children.length;
    const u = c.dataset.text ? H / 110 : H / 210; // the figures are lower, so they show a smaller part of the band
    const wave = (y, a, len) => X => u * (y + a * Math.cos((X / u + n * 37) / len * TAU));
    x.strokeStyle = ink(x, (1 - n) * W, 0, (all + 1 - n) * W, H);
    x.lineWidth = line();
    strip(x, W, wave(-8, 7, 90), wave(38, 8, 90), 44 * u, 12);
    strip(x, W, wave(38, 8, 90), wave(76, 6, 45), 52 * u, 10);
    strip(x, W, wave(82, 6, 45), wave(128, 8, 90), 44 * u, 12);
    strip(x, W, wave(128, 8, 90), wave(168, 6, 45), 52 * u, 10);
    strip(x, W, wave(174, 6, 45), wave(222, 7, 90), 44 * u, 12);
    // keep only the part inside the number, and draw its edge
    const font = size => { x.font = '700 ' + size + 'px "Frank Ruhl Libre",Georgia,serif'; };
    font(100); font((H - 8) / x.measureText('1').actualBoundingBoxAscent * 100);
    const left = x.measureText(text).actualBoundingBoxLeft + 1;
    x.globalCompositeOperation = 'destination-in'; x.fillText(text, left, H - 3);
    x.globalCompositeOperation = 'source-over'; x.lineWidth = 1; x.strokeText(text, left, H - 3);
  },

  // 10. a band that is not finished: all lines above step 1 (built), half of them above step 2 (next), and a few after that
  progress(x, W, H) {
    const u = H / 126, step = W / 5;
    const wave = (y, a, len) => X => u * (y + a * Math.cos(X / (len * u) * TAU));
    // the lines do not all stop at the same place, as if somebody is still drawing them
    const end = k => k % 6 === 0 ? W + 2 : step * ((k % 2 ? 1.1 : 2.1) - .3 * (k * 5 % 12) / 12);
    x.strokeStyle = ink(x, 0, 0, W, 0);
    x.lineWidth = line();
    strip(x, W, wave(9, 8, 120), wave(59, 9, 120), 48 * u, 12, end);
    strip(x, W, wave(59, 9, 120), wave(91, 6, 60), 60 * u, 12, end);
    strip(x, W, wave(96, 6, 60), wave(121, 4, 120), 40 * u, 6, end);
  },
};

const moving = ['rings', 'band'];

// the button on the first screen stops the movement, and starts it again where it stopped
const wake = [];
let stopped = 0, lost = 0;
const button = document.querySelector('.pause');
button.hidden = still;
button.addEventListener('click', () => {
  if (stopped) { lost += performance.now() - stopped; stopped = 0; wake.forEach(ask => ask()); }
  else stopped = performance.now();
  button.textContent = stopped ? 'Play' : 'Pause';
  button.ariaLabel = stopped ? 'Play the movement' : 'Pause the movement';
});

for (const c of document.querySelectorAll('canvas[data-pattern]')) {
  const name = c.dataset.pattern, x = c.getContext('2d'), moves = moving.includes(name) && !still;
  let visible = false, waiting = 0;
  const draw = t => {
    waiting = 0;
    const D = Math.min(devicePixelRatio, 2), W = c.clientWidth, H = c.clientHeight;
    if (c.width !== (W * D | 0) || c.height !== (H * D | 0)) { c.width = W * D; c.height = H * D; }
    x.setTransform(D, 0, 0, D, 0, 0);
    x.clearRect(0, 0, W, H);
    drawings[name](x, W, H, moves ? ((stopped || t) - lost) / 1000 : 0, c);
    if (moves && visible && !stopped) ask();
  };
  const ask = () => { waiting ||= requestAnimationFrame(draw); };
  wake.push(ask);
  // the numbers need the font of the site
  if (name === 'number') document.fonts.load('700 100px "Frank Ruhl Libre"', '0123456789%\u2013').then(ask);
  // draw when the size changes, and keep moving only while the pattern is on the screen
  new ResizeObserver(ask).observe(c);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) ask(); }).observe(c);
}
