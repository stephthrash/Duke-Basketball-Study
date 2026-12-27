// The picture: court, crowd, hoop, player and ball, drawn as chunky pixels.
// World units are feet. x runs across the court, y is height, z runs from the baseline (0) toward the camera.
const CAM = { y: 13, z: 54 };
const HOOP = { x: 0, y: 10, z: 5.25 };
const C = {
  duke: '#00539B', navy: '#012169', deep: '#01164a', white: '#ffffff', ice: '#cfe0f5', ink: '#0a1030',
  wood: '#e3a963', wood2: '#d99c55', woodDark: '#b97a3a', rim: '#f0561d', ball: '#e8772e', ballDark: '#9c4413', gold: '#f3c64e', red: '#ff3b30',
};
const FONT = { 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71111', 8: '75757', 9: '75717', A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', '!': '22202', "'": '22000', '+': '02720', '-': '00700', '*': '52500' };
export const SKINS = ['#f6cfa8', '#e0a878', '#b97a4c', '#8a5532', '#5c3620'];
const HAIR = ['#2a1a12', '#5b3518', '#b5762c', '#e8c46a', '#15131a', '#8c2f1b'];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
const pick = l => l[Math.floor(Math.random() * l.length)];
const spread = n => (Math.random() * 2 - 1) * n;

export const SPOTS = {
  2: [[0, 19], [-8, 19], [8, 19], [-10, 12], [10, 12], [-9, 7], [9, 7], [-4, 15], [4, 15], [-14, 9], [14, 9], [0, 13]],
  3: [[0, 28.6], [-9, 26.6], [9, 26.6], [-16, 22.6], [16, 22.6], [-20.5, 16.5], [20.5, 16.5], [-23, 6], [23, 6]],
};

export function makeScene(canvas, sound) {
  let g = canvas.getContext('2d');
  const screen = g;
  let W = 480, H = 270, F = 400, HY = 62, rows = 7;
  let backdrop = null;
  let clock = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const look = { number: '6', skin: 2, kit: 'white', crowd: 100 };

  /* ---------- pixels ---------- */
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  function poly(pts, c) {
    g.fillStyle = c;
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    lo = Math.max(0, Math.round(lo)); hi = Math.min(H, Math.round(hi));
    for (let y = lo; y < hi; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], m = y + 0.5;
        if ((a[1] <= m) !== (b[1] <= m)) xs.push(a[0] + (m - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x = Math.max(-2, Math.round(xs[i])), e = Math.min(W + 2, Math.round(xs[i + 1]));
        if (e > x) g.fillRect(x, y, e - x, 1);
      }
    }
  }
  function disc(cx, cy, rx, ry, c) {
    g.fillStyle = c;
    for (let y = Math.round(cy - ry); y < cy + ry; y++) {
      const k = 1 - ((y + 0.5 - cy) / ry) ** 2;
      if (k <= 0) continue;
      const w = rx * Math.sqrt(k), x = Math.round(cx - w);
      g.fillRect(x, y, Math.max(1, Math.round(cx + w) - x), 1);
    }
  }
  function limb(a, b, w, c) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, k = w / 2;
    const ox = -dy / n * k, oy = dx / n * k;
    poly([[a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], [b[0] - ox, b[1] - oy], [a[0] - ox, a[1] - oy]], c);
    R(a[0] - k, a[1] - k, w, w, c); R(b[0] - k, b[1] - k, w, w, c);
  }
  const textW = (s, k) => s.length * 4 * k - k;
  function text(s, x, y, c, k = 1, center = true) {
    if (center) x -= textW(s, k) / 2;
    x = Math.round(x); y = Math.round(y);
    g.fillStyle = c;
    for (const ch of s) {
      const rows = FONT[ch];
      if (rows) for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (+rows[r] & (4 >> b)) g.fillRect(x + b * k, y + r * k, k, k);
      x += 4 * k;
    }
  }

  /* ---------- camera ---------- */
  const P = (x, y, z) => { const d = CAM.z - z; return [W / 2 + F * x / d, HY + F * (CAM.y - y) / d, F / d]; };
  const floor = (pts, c) => poly(pts.map(([x, z]) => P(x, 0, z)), c);
  function floorArc(cx, cz, r, from, to, w, c) {
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = lerp(from, to, i / n), b = lerp(from, to, (i + 1) / n);
      const at = (t, q) => [cx + Math.sin(t) * q, cz + Math.cos(t) * q];
      floor([at(a, r - w / 2), at(b, r - w / 2), at(b, r + w / 2), at(a, r + w / 2)], c);
    }
  }

  function paintBackdrop() {
    backdrop = document.createElement('canvas');
    backdrop.width = W; backdrop.height = H;
    g = backdrop.getContext('2d');
    // Rafters and upper wall
    R(0, 0, W, H, '#0b1c4d');
    const top = P(0, 2.7 + rows * 2.1, -6.2 - rows * 2.4)[1];
    const wallTop = top - 37;
    for (let x = -60; x < W + 60; x += 48) { limb([x, wallTop], [x + 24, wallTop - 26], 2, '#24407e'); limb([x + 24, wallTop - 26], [x + 48, wallTop], 2, '#24407e'); }
    for (let y = wallTop - 28; y > -30; y -= 30) R(0, y, W, 3, '#24407e');
    R(0, wallTop, W, 3, '#3d5f9f');
    R(0, wallTop + 3, W, H, '#b88a55');
    for (let x = 0; x < W; x += 12) R(x, wallTop + 3, 1, 60, '#96693a');
    R(0, top - 3, W, 3, C.gold); R(0, top, W, 2, '#8c6420');
    // Title banners
    const years = ['1991', '1992', '2001', '2010', '2015'];
    const gap = Math.min(54, W / 5.4);
    years.forEach((y, i) => {
      const x = W / 2 + (i - 2) * gap;
      R(x - 13, wallTop + 1, 26, 25, C.ink); R(x - 12, wallTop + 1, 24, 24, C.duke); R(x - 12, wallTop + 1, 24, 3, C.white);
      text(y, x, wallTop + 7, C.white); text('NCAA', x, wallTop + 15, C.ice);
    });
    // Risers behind the baseline
    for (let r = rows - 1; r >= 0; r--) {
      const z = -8 - r * 2.4, y = 3 + r * 2.1;
      const a = P(0, y + 2.1, z - 2.4)[1], b = P(0, y, z)[1];
      R(0, a, W, b - a + 1, r % 2 ? '#0a3a78' : '#0b4287');
      R(0, a, W, 1, '#2f69ab');
    }
    // Floor: blue apron, then boards
    const back = P(0, 0, -6.5)[1];
    R(0, back, W, H, C.duke);
    const near = 40;
    for (let x = -25; x < 25; x += 2.5) floor([[x, 0], [x + 2.5, 0], [x + 2.5, near], [x, near]], (x / 2.5) % 2 ? C.wood : C.wood2);
    for (let x = -25; x < 25; x += 2.5) for (let z = ((x * 7.3) % 9 + 9) % 9; z < near; z += 9) floor([[x, z], [x + 2.5, z], [x + 2.5, z + 0.14], [x, z + 0.14]], '#c78a47');
    // Light pooling on the boards
    g.globalAlpha = 0.16;
    for (const x of [-15, 0, 15]) { const [sx, sy, u] = P(x, 0, 21); disc(sx, sy, 5 * u, 1.3 * u, '#fff'); }
    g.globalAlpha = 1;
    // Lane and lines
    floor([[-8, 0], [8, 0], [8, 19], [-8, 19]], C.duke);
    const w = 0.34, L = C.white;
    const h = (x1, x2, z) => floor([[x1, z - w / 2], [x2, z - w / 2], [x2, z + w / 2], [x1, z + w / 2]], L);
    const v = (x, z1, z2) => floor([[x - w / 2, z1], [x + w / 2, z1], [x + w / 2, z2], [x - w / 2, z2]], L);
    h(-25, 25, 0.1); v(-25, 0, near); v(25, 0, near); v(-8, 0, 19); v(8, 0, 19); h(-8, 8, 19);
    for (const z of [7, 8, 11, 14, 17]) { h(-9, -8, z); h(8, 9, z); }
    floorArc(0, 19, 6, -Math.PI / 2, Math.PI / 2, w, L);
    floorArc(0, HOOP.z, 4, -Math.PI / 2, Math.PI / 2, w, L);
    const bend = Math.acos(4.7 / 22.15);
    v(-21.65, 0, HOOP.z + 4.7); v(21.65, 0, HOOP.z + 4.7);
    floorArc(0, HOOP.z, 22.15, -bend, bend, w, L);
    // Padded wall
    const [, wt, wu] = P(0, 3.4, -6.5);
    R(0, wt, W, back - wt, C.navy); R(0, wt, W, 2, C.white); R(0, back - 1, W, 1, C.ink);
    const k = Math.max(1, Math.floor(2.2 * wu / 5));
    const step = textW('DUKE', k) + 34 * k / 2 + 12;
    const ty = wt + 2 + Math.round((back - wt - 2 - 5 * k) / 2);
    for (let i = -8; i <= 8; i++) if (i && Math.abs(i) * step < 31 * wu) text('DUKE', W / 2 + (i - Math.sign(i) * 0.35) * step, ty, C.white, k);
    g = screen;
  }

  /* ---------- crowd ---------- */
  const SIGNS = ["LET'S GO", 'DUKE', 'CRAZIE', 'SWISH', '6TH MAN', 'BOOM', 'GO DUKE'];
  const fans = [], sides = [];
  function fan(x, y, z) {
    const painted = Math.random() < 0.2;
    return {
      x: x + spread(0.3), y, z, painted, r: Math.random(), beat: Math.random() * 6.28, pace: 5 + Math.random() * 4,
      skin: painted ? pick(['#1c6fc0', '#1c6fc0', '#eef4ff']) : pick(SKINS),
      shirt: pick([C.duke, '#0a62b4', C.white, C.white, '#eaf1fb', '#012a7a', C.duke]),
      hair: pick(HAIR), wig: Math.random() < 0.1 ? pick(['#2b8cff', '#ffffff']) : null,
      band: Math.random() < 0.18, letter: painted && Math.random() < 0.6 ? pick(['D', 'U', 'K', 'E']) : '',
      sign: Math.random() < 0.035 ? pick(SIGNS) : '',
    };
  }
  for (let r = 17; r >= 0; r--) for (let x = -66; x <= 66; x += 2.35) fans.push({ ...fan(x + (r % 2) * 1.1, 2.6 + r * 2.1, -8 - r * 2.4), row: r });
  for (const s of [-1, 1]) for (let r = 4; r >= 0; r--) for (let z = -6; z < 36; z += 2.6) sides.push({ ...fan(s * (33 + r * 2.4), 2 + r * 2, z), side: s });
  sides.sort((a, b) => a.z - b.z || Math.abs(b.x) - Math.abs(a.x));

  let mood = 'calm', moodAt = 0;
  const setMood = m => { mood = m; moodAt = clock; };

  // One student stands in the front row with a bigger sign than anyone else.
  const heckler = { ...fan(-12.5, 3.4, -7.4), x: -12.5, r: 0, painted: false, letter: '', wig: null, band: true, skin: SKINS[1], shirt: C.white, sign: '' };
  const HECKLE = ['F*CK ANDREJ', 'STOJAKOVIC'];
  function drawHeckler() {
    if (!look.crowd) return;
    drawFan(heckler);
    const [x, y0, u] = P(heckler.x, heckler.y, heckler.z);
    const w = textW(HECKLE[0], 1) + 8, y = y0 - 6.2 * u - 17 + (still.matches ? 0 : Math.round(Math.sin(clock * 5)));
    R(x - 1.25 * u, y + 14, 0.4 * u, 2.6 * u, heckler.skin); R(x + 0.85 * u, y + 14, 0.4 * u, 2.6 * u, heckler.skin);
    R(x - w / 2 - 1, y - 1, w + 2, 19, C.ink); R(x - w / 2, y, w, 17, C.white);
    text(HECKLE[0], x + 1, y + 2, '#c8101c'); text(HECKLE[1], x + 1, y + 10, C.navy);
  }

  function drawFan(f) {
    if (f.r * 100 >= look.crowd || f.row >= rows) return;
    let [x, y, u] = P(f.x, f.y, f.z);
    if (x < -20 || x > W + 20) return;
    const t = still.matches ? 0 : clock * f.pace + f.beat;
    const hop = { calm: 0.12, ask: 0.35, hush: 0, cheer: 1.5, groan: 0 }[mood];
    y -= Math.abs(Math.sin(t)) * hop * u;
    const w = 1.75 * u, hw = 1.12 * u, bodyTop = y - 3.4 * u, headTop = bodyTop - 1.2 * u, aw = Math.max(2, 0.5 * u);
    const arm = f.painted ? f.skin : f.shirt === C.white ? f.skin : f.shirt;
    const wave = Math.sin(t * 1.4) * 0.35 * u;
    let up = mood === 'cheer' || (mood === 'ask' && f.r < 0.35);
    // Everyone holds their spirit fingers out while the ball is in the air.
    const fingers = mood === 'hush';
    if (up || fingers) {
      const reach = (up ? 1.9 : 1.1) * u, q = fingers ? Math.sin(t * 2.5) * 0.15 * u : wave;
      R(x - w / 2 - aw + q, bodyTop - reach, aw, reach + u, arm); R(x + w / 2 + q, bodyTop - reach, aw, reach + u, arm);
      R(x - w / 2 - aw + q, bodyTop - reach - 1, aw, 2, f.skin); R(x + w / 2 + q, bodyTop - reach - 1, aw, 2, f.skin);
    } else if (mood !== 'groan') { R(x - w / 2 - aw * 0.6, bodyTop + 1, w + aw * 1.2, 1.9 * u, arm); }
    R(x - w / 2, bodyTop, w, 3.6 * u, f.painted ? f.skin : f.shirt);
    if (f.letter && u > 5) text(f.letter, x, bodyTop + 0.6 * u, f.skin === '#eef4ff' ? C.duke : C.white);
    else if (!f.painted && u > 5) R(x - w * 0.22, bodyTop + 0.8 * u, w * 0.44, Math.max(1, 0.4 * u), f.shirt === C.white || f.shirt === '#eaf1fb' ? C.duke : C.white);
    R(x - hw / 2, headTop, hw, 1.25 * u, f.skin);
    const hair = f.wig || f.hair;
    if (f.wig) { R(x - hw * 0.75, headTop - 0.45 * u, hw * 1.5, 0.75 * u, hair); R(x - hw * 0.75, headTop, hw * 0.28, 0.8 * u, hair); R(x + hw * 0.47, headTop, hw * 0.28, 0.8 * u, hair); }
    else R(x - hw / 2, headTop - 1, hw, Math.max(2, 0.42 * u), hair);
    if (f.band) R(x - hw / 2, headTop + 0.3 * u, hw, 1, f.wig ? C.navy : C.white);
    const ey = headTop + 0.6 * u;
    const dark = f.skin === '#eef4ff' ? C.duke : C.ink;
    R(x - hw * 0.28, ey, 1, 1, dark); R(x + hw * 0.18, ey, 1, 1, dark);
    if (up) R(x - 1, ey + 2, 2, 2, '#7a1420');
    if (mood === 'groan') { R(x - w / 2 - 1, headTop, aw, 1.7 * u, arm); R(x + w / 2 - aw + 1, headTop, aw, 1.7 * u, arm); }
    if (f.sign && !(f.row >= rows - 2) && mood !== 'groan') {
      const sw = textW(f.sign, 1) + 6, sy = headTop - 12 - (up ? 3 : 0) + wave * 0.5;
      R(x - sw / 2 - 1, sy - 1, sw + 2, 11, C.navy); R(x - sw / 2, sy, sw, 9, C.white); text(f.sign, x, sy + 2, C.duke);
    }
  }
  function drawSides() {
    for (const s of [-1, 1]) {
      const q = (x1, y1, x2, y2, c) => poly([P(s * x1, y1, -6.5), P(s * x1, y1, 38), P(s * x2, y2, 38), P(s * x2, y2, -6.5)], c);
      for (let r = 4; r >= 0; r--) q(32 + r * 2.4, 2.4 + r * 2, 34.4 + r * 2.4, 4.4 + r * 2, r % 2 ? '#0a3a78' : '#0b4287');
    }
    sides.forEach(drawFan);
    for (const s of [-1, 1]) {
      poly([P(s * 31, 0, -6.5), P(s * 31, 0, 38), P(s * 31, 3.4, 38), P(s * 31, 3.4, -6.5)], C.navy);
      poly([P(s * 31, 3.1, -6.5), P(s * 31, 3.1, 38), P(s * 31, 3.4, 38), P(s * 31, 3.4, -6.5)], C.white);
    }
  }

  /* ---------- hoop ---------- */
  let net = 0, rattle = 0, shake = 0, shotClock = '';
  function drawHoopBack() {
    const [bx, by, bu] = P(0, 0, -4);
    const [ax, ay] = P(0, 11, -4), [cx, cy, u] = P(0, 11, 4);
    R(bx - 1.1 * bu, by - 6.5 * bu, 2.2 * bu, 6.5 * bu, C.ink); R(bx - 1 * bu, by - 6.4 * bu, 2 * bu, 6.3 * bu, '#0a62b4'); R(bx - bu, by - 6.4 * bu, 0.5 * bu, 6.3 * bu, '#3f8fd8');
    text('D', bx + 1, by - 4 * bu, C.white, 1);
    limb([bx, by - 6.4 * bu], [ax, ay], 5, '#26365f'); limb([ax, ay], [cx, cy], 5, '#26365f');
    const l = cx - 3 * u, t = P(0, 13, 4)[1], w = 6 * u, h = 3.6 * u;
    g.globalAlpha = 0.42; R(l, t, w, h, '#dff0ff'); g.globalAlpha = 1;
    R(l, t, w, 2, C.white); R(l, t + h - 2, w, 2, C.white); R(l, t, 2, h, C.white); R(l + w - 2, t, 2, h, C.white);
    R(l, t + h, w, 2, C.duke);
    const iw = 2 * u, ih = 1.5 * u, iy = P(0, 11.6, 4)[1];
    R(cx - iw / 2, iy, iw, 1, C.white); R(cx - iw / 2, iy, 1, ih, C.white); R(cx + iw / 2 - 1, iy, 1, ih, C.white);
    R(cx - 11, t - 17, 22, 16, C.ink); R(cx - 10, t - 16, 20, 14, '#1b1f2e');
    if (shotClock !== '') text(String(shotClock), cx, t - 14, C.red, 2);
    const [rx, ry, ru] = P(0, 10, HOOP.z);
    disc(rx, ry + rattle, 0.95 * ru, 0.26 * ru, '#a33410');
    disc(rx, ry + rattle, 0.78 * ru, 0.14 * ru, '#54307a');
  }
  function drawHoopFront() {
    const [x, y0, u] = P(0, 10, HOOP.z), y = y0 + rattle;
    const flick = net > 0 ? Math.sin(net * 22) * net * 0.7 * u : 0;
    const n = 6, len = 1.7 * u - flick;
    for (let i = 0; i <= n; i++) {
      const a = lerp(-0.9, 0.9, i / n) * u, b = lerp(-0.5, 0.5, i / n) * u;
      const m = [x + lerp(a, b, 0.55) + (i % 2 ? 1 : -1), y + len * 0.5];
      g.fillStyle = C.white;
      for (const [p, q] of [[[x + a, y], m], [m, [x + b, y + len]]]) { const k = Math.ceil(q[1] - p[1]); for (let j = 0; j < k; j++) g.fillRect(Math.round(lerp(p[0], q[0], j / k)), Math.round(p[1] + j), 1, 1); }
    }
    for (const r of [0.35, 0.68, 0.98]) { const hw = lerp(0.9, 0.5, r) * u; for (let i = -hw; i < hw; i += 2) R(x + i, y + len * r, 1, 1, '#dbe6f7'); }
    R(x - 0.95 * u, y, 1.9 * u, Math.max(2, 0.24 * u), C.rim);
    R(x - 0.95 * u, y, 1.9 * u, 1, '#ff9a5c');
  }

  /* ---------- player ---------- */
  const me = { x: 0, z: 19, jump: 0, tilt: 0, spin: 0, pose: 'idle', at: 0, stride: 0, from: null, to: null, span: 0 };
  const ball = { x: 1.5, y: 3, z: 19, vx: 0, vy: 0, vz: 0, mode: 'hand', roll: 0, hot: false };
  let flight = null;
  const sparks = [];
  let pops = [];

  const SOAR = 0.52;
  /** Where the dunking hand is, from takeoff (0) to the rim (1). */
  function dunkHand(k) {
    if (me.move !== 'windmill') return [lerp(0.9, 0.6, k), lerp(4.6, 8, ease(Math.min(1, k * 1.5)))];
    const a = lerp(-0.6, -Math.PI * 2, ease(k));
    return [1.1 - Math.sin(a) * 1.7 - k * 0.4, 5.1 + Math.cos(a) * 2.9];
  }
  const pose = p => { me.pose = p; me.at = clock; };
  const local = (l, h) => { const c = Math.cos(me.tilt), s = Math.sin(me.tilt); return [l * c + h * s, h * c - l * s]; };

  function body() {
    const [bx, by, u] = P(me.x, 0, me.z);
    const q = (l, h) => { const [a, b] = local(l, h); return [bx + a * u, by - (b + me.jump) * u]; };
    const turn = Math.sin(Math.atan2(-me.x, me.z - HOOP.z));
    const t = clock - me.at, beat = clock * 6.2;
    let crouch = 0.12 + Math.sin(beat) * 0.05, legL = 0, legR = 0, headDip = 0;
    let handL = [-1.55, 2.9], handR = [1.55, 2.9 + (ball.mode === 'hand' ? Math.sin(beat) * 0.45 : 0)];
    if (me.pose === 'run') { const s = Math.sin(me.stride); legL = s * 0.75; legR = -s * 0.75; handL = [-1.6, 3.5 - s * 0.6]; }
    if (me.pose === 'load') { crouch = 0.75 * ease(clamp(t / 0.22, 0, 1)); handL = [-0.6, 4.7]; handR = [0.6, 4.7]; }
    if (me.pose === 'air') { crouch = -0.05; const flop = Math.sin(t * 9) * 0.25; handL = [-0.95 - t * 0.5, 7.2 + flop]; handR = [0.85, 7.7 - t * 0.4 - flop]; legL = -0.25; legR = 0.35 + flop * 0.5; }
    if (me.pose === 'happy') { const s = Math.sin(clock * 11); handL = [-1.5, 6.9 + s * 0.5]; handR = [1.5, 6.9 - s * 0.5]; legL = -0.2; legR = 0.2; }
    if (me.pose === 'sad') { headDip = 0.3; crouch = 0.35; handL = [-1.0, 6.0]; handR = [1.0, 6.0]; }
    if (me.pose === 'lost') { headDip = 0.15; handL = [-2.1, 3.9]; handR = [2.1, 3.9]; }
    if (me.pose === 'soar') { const k = clamp(t / SOAR, 0, 1); handR = dunkHand(k); handL = me.move === 'two hands' ? [-handR[0], handR[1]] : [-1.9, 3.6 + k]; legL = 0.9 - k * 0.5; legR = -0.6; }
    if (me.pose === 'hang') { const s = Math.sin(t * 13) * 0.3; handR = [-me.x + 0.15, 10 - me.jump]; handL = me.move === 'two hands' ? [-me.x - 0.6, 10 - me.jump] : [-1.8, 4.4 + s]; legL = 0.3 + s; legR = -0.3 + s; }
    const hip = 2.5 - crouch, sh = 4.75 - crouch, hx = turn * 0.2;
    const kit = look.kit === 'white' ? [C.white, '#cdd9ec', C.duke] : [C.duke, '#013f78', C.white];
    const skin = SKINS[look.skin], shade = ['#d8a67c', '#bb8456', '#945b34', '#693d21', '#432513'][look.skin];
    const elbow = (s, h) => { const m = [(s * 1.05 + h[0]) / 2, (sh - 0.2 + h[1]) / 2]; return [m[0] + s * 0.35, m[1] - 0.2]; };
    const shapes = [];
    const L = (a, b, w, c) => shapes.push(o => limb(q(...a), q(...b), w * u + o, o ? C.ink : c));
    const B = (pts, c) => shapes.push(o => { const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); poly(pts.map(p => { const [x, y] = q(...p); const [cx, cy] = q(...m); return o ? [x + Math.sign(x - cx), y + Math.sign(y - cy)] : [x, y]; }), o ? C.ink : c); });
    const kneeY = hip * 0.52;
    for (const [s, k] of [[-1, legL], [1, legR]]) {
      const foot = [s * 0.62 + k * 0.25, 0.22 + Math.max(0, k) * 0.7], knee = [s * (0.6 + crouch * 0.35) + k * 0.1, kneeY + Math.max(0, k) * 0.5];
      L([s * 0.5, hip], knee, 0.62, skin); L(knee, foot, 0.52, s < 0 ? skin : shade);
      L([foot[0] * 0.99, foot[1] + 0.55], [foot[0], foot[1] + 0.25], 0.54, C.white);
      B([[foot[0] - 0.42, foot[1] + 0.22], [foot[0] + 0.42, foot[1] + 0.22], [foot[0] + 0.46, foot[1] - 0.22], [foot[0] - 0.46, foot[1] - 0.22]], C.duke);
    }
    B([[-0.95, hip + 0.35], [0.95, hip + 0.35], [1.12 + legR * 0.2, hip - 0.95], [0.08, hip - 0.75], [-0.08, hip - 0.75], [-1.12 + legL * 0.2, hip - 0.95]], kit[0]);
    B([[0.72, hip + 0.35], [0.95, hip + 0.35], [1.12 + legR * 0.2, hip - 0.95], [0.8 + legR * 0.2, hip - 0.9]], kit[2]);
    const wide = 1.08 - Math.abs(turn) * 0.14;
    B([[-wide, sh], [wide, sh], [0.92, hip + 0.2], [-0.92, hip + 0.2]], kit[0]);
    for (const [s, h] of [[-1, handL], [1, handR]]) { const e = elbow(s, h); L([s * wide, sh - 0.22], e, 0.5, skin); L(e, h, 0.44, s < 0 ? skin : shade); }
    L([hx, sh], [hx, sh + 0.35], 0.6, shade);
    const hy = sh + 0.3 - headDip, hw = 0.82;
    B([[hx - hw, hy], [hx + hw, hy], [hx + hw, hy + 1.55], [hx - hw, hy + 1.55]], skin);
    g.globalAlpha = 0.28; { const [sx, sy] = P(me.x, 0, me.z); disc(sx, sy, (1.7 - me.jump * 0.18) * u, 0.42 * u, '#2b1405'); } g.globalAlpha = 1;
    shapes.forEach(s => s(2)); shapes.forEach(s => s(0));
    // Back of the head, with a sliver of face on the side that's turned to us
    const hl = hx - hw + Math.max(0, -turn) * 0.75, hr = hx + hw - Math.max(0, turn) * 0.75;
    poly([q(hl, hy + 0.55), q(hr, hy + 0.55), q(hr, hy + 1.6), q(hl, hy + 1.6)], '#1d1410');
    poly([q(hx - hw, hy + 1.2), q(hx + hw, hy + 1.2), q(hx + hw, hy + 1.6), q(hx - hw, hy + 1.6)], '#1d1410');
    poly([q(hx - hw, hy + 0.92), q(hx + hw, hy + 0.92), q(hx + hw, hy + 1.14), q(hx - hw, hy + 1.14)], C.white);
    if (Math.abs(turn) > 0.35) { const [ex, ey] = q(hx + Math.sign(turn) * 0.6, hy + 0.7); R(ex - 1, ey, 2, 2, C.ink); }
    // Back of the jersey
    const nk = Math.max(1, Math.round(1.25 * u / 5)), [nx, ny] = q(-turn * 0.35, sh - 0.95);
    text(look.number, nx, ny, kit[2], nk);
    const [tx, ty] = q(-turn * 0.3, sh - 0.3);
    if (u > 13) text('DUKE', tx, ty, kit[2], 1);
    return { q, u };
  }

  function drawBall() {
    const [x, y, u] = P(ball.x, ball.y, ball.z), r = Math.max(3, 0.56 * u);
    disc(x, y, r + 1, r + 1, C.ink); disc(x, y, r, r, C.ball); disc(x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.35, '#ffa65e');
    const a = ball.roll;
    for (let i = -r + 1; i < r; i++) { R(x + i * Math.cos(a), y + i * Math.sin(a), 1, 1, C.ballDark); const b = Math.sin((i / r + 1) * Math.PI / 2) * r * 0.45; R(x + i * Math.sin(-a) + b * Math.cos(a), y + i * Math.cos(a) + b * Math.sin(a), 1, 1, C.ballDark); }
  }
  function ballShadow() {
    const [x, y, u] = P(ball.x, 0, ball.z);
    g.globalAlpha = 0.25; disc(x, y, 0.6 * u, 0.2 * u, '#2b1405'); g.globalAlpha = 1;
  }

  /* ---------- movement ---------- */
  function step(dt) {
    clock += dt;
    net = Math.max(0, net - dt * 1.4);
    shake = Math.max(0, shake - dt * 2.2);
    rattle = rattle ? (Math.abs(rattle) < 0.4 ? 0 : -rattle * 0.8) : 0;
    me.spin += (-70 * me.tilt - 5.5 * me.spin) * dt; me.tilt = clamp(me.tilt + me.spin * dt, -0.45, 0.45);
    const t = clock - me.at;
    if (me.pose === 'run') {
      const k = clamp(t / me.span, 0, 1), e = ease(k);
      const nx = lerp(me.from[0], me.to[0], e);
      me.spin += (nx - me.x) * 0.55; me.stride += dt * 15;
      me.x = nx; me.z = lerp(me.from[1], me.to[1], e); me.jump = Math.abs(Math.sin(me.stride)) * 0.18;
      if (k === 1) { me.jump = 0; pose('idle'); const f = me.done; me.done = null; f?.(); }
    } else if (me.pose === 'load' && t > 0.24) { pose('air'); me.spin += spread(1.6); sound.play('jump'); }
    else if (me.pose === 'air') {
      me.jump = Math.max(0, 11.5 * t - 16 * t * t);
      if (ball.mode === 'held' && t > 0.3) release();
      if (t > 0.72) { me.jump = 0; me.spin += spread(1.2); pose('watch'); }
    } else if (me.pose === 'happy') me.jump = Math.abs(Math.sin(t * 7)) * 1.1;
    else if (me.pose === 'soar') {
      const k = clamp(t / SOAR, 0, 1);
      me.jump = 3 * Math.sin(k * Math.PI / 2); me.z = lerp(11, 6.7, k);
      if (k === 1) slam();
    } else if (me.pose === 'hang') { me.jump = 2.9; if (t > 0.6) pose('fall'); }
    else if (me.pose === 'fall') { me.jump = Math.max(0, 2.9 - 17 * t * t); if (!me.jump) { me.spin += spread(2); pose('happy'); } }
    else me.jump = 0;

    if (ball.mode === 'hand') {
      const s = Math.sin(clock * 6.2), up = Math.abs(s);
      const [l, h] = local(1.55, 0.5 + up * 2.3);
      if (ball.last < 0 !== s < 0) sound.play('dribble');
      ball.last = s; ball.x = me.x + l; ball.y = h; ball.z = me.z + 0.5; ball.roll += dt * 3;
    } else if (ball.mode === 'held' && me.pose === 'soar') {
      const [l, h] = local(...dunkHand(clamp(t / SOAR, 0, 1)));
      ball.x = me.x + (me.move === 'two hands' ? 0 : l); ball.y = h + 0.45 + me.jump; ball.z = me.z - 0.2;
    } else if (ball.mode === 'held') {
      const high = me.pose === 'air' ? 7.9 : lerp(3.4, 5.3, clamp(t / 0.2, 0, 1));
      const [l, h] = local(me.pose === 'air' ? 0.1 : 0.4, high);
      ball.x = me.x + l; ball.y = h + me.jump; ball.z = me.z + (me.pose === 'air' ? -0.3 : 0.4);
    } else if (ball.mode === 'flight') {
      const f = flight; f.t += dt;
      const k = Math.min(1, f.t / f.span), s = k * f.span;
      ball.x = lerp(f.from[0], f.to[0], k); ball.z = lerp(f.from[2], f.to[2], k);
      ball.y = f.from[1] + f.vy * s - f.g * s * s / 2; ball.roll -= dt * 9;
      if (k === 1) arrive();
    } else {
      ball.vy -= 34 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt; ball.roll += ball.vx * dt * 0.7;
      if (ball.y < 0.55 && ball.vy < 0) { ball.y = 0.55; if (ball.vy < -5) sound.play('dribble'); ball.vy *= -0.68; ball.vx *= 0.85; ball.vz *= 0.85; }
      if (ball.z < -5.5) { ball.z = -5.5; ball.vz = Math.abs(ball.vz) * 0.6; }
    }
    if (ball.hot && (ball.mode === 'flight' || me.pose === 'soar')) for (let i = 0; i < 2; i++) sparks.push({ x: ball.x + spread(0.3), y: ball.y + spread(0.3), z: ball.z, vx: spread(1), vy: 1 + Math.random() * 2, life: 0.45, c: pick(['#ff5a1f', '#ffb03a', '#ffe27a']), s: 3 });
    for (const p of sparks) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.fall) p.vy -= p.fall * dt; }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
    pops = pops.filter(p => clock - p.at < 1.5);
  }

  function release() {
    const from = [ball.x, ball.y, ball.z], aim = flight.aim;
    const span = 1.02 + Math.hypot(me.x, me.z - HOOP.z) * 0.01, grav = 30;
    Object.assign(flight, { from, to: [aim[0], aim[1], aim[2]], t: 0, span, g: grav, vy: (aim[1] - from[1]) / span + grav * span / 2 });
    ball.mode = 'flight'; sound.play('throw');
  }
  function arrive() {
    ball.mode = 'loose';
    const f = flight;
    if (f.made) { net = 1; Object.assign(ball, { vx: spread(0.6), vy: -9, vz: 0.8 }); sound.play('swish'); }
    else if (f.kind === 'rim') { rattle = 3; Object.assign(ball, { vx: Math.sign(f.aim[0] || spread(1)) * (4 + Math.random() * 5), vy: 9 + Math.random() * 5, vz: 4 + Math.random() * 5 }); sound.play('clank'); }
    else Object.assign(ball, { vx: spread(2), vy: -14, vz: -5 });
    if (!f.made) { pose('sad'); setMood('groan'); } else { pose('happy'); setMood('cheer'); }
    f.done();
  }

  function slam() {
    pose('hang'); ball.mode = 'loose'; net = 1.3; rattle = 4; shake = still.matches ? 0 : 1;
    Object.assign(ball, { x: 0, y: 10.2, z: HOOP.z, vx: spread(1.5), vy: -20, vz: 1.5 });
    sound.play('slam'); setMood('cheer'); flight.done();
  }

  /* ---------- frame ---------- */
  function draw() {
    if (!backdrop) paintBackdrop();
    const jolt = shake > 0 ? [Math.round(spread(4 * shake)), Math.round(spread(5 * shake))] : [0, 0];
    g.setTransform(1, 0, 0, 1, ...jolt);
    g.drawImage(backdrop, 0, 0);
    fans.forEach(drawFan);
    // A shade over the end stand, so the hoop and ball stand out
    g.globalAlpha = 0.34; R(0, 0, W, H, C.navy); g.globalAlpha = 1;
    drawHeckler();
    // Front wall again, so the first row stands behind it
    const [, a] = P(0, 3.4, -6.5), [, b] = P(0, 0, -6.5);
    const y0 = Math.round(a), hh = H - y0;
    g.drawImage(backdrop, 0, y0, W, hh, 0, y0, W, hh);
    drawSides();
    ballShadow();
    drawHoopBack();
    const inNet = ball.mode === 'loose' && flight?.made && ball.y > 7 && ball.y < 10.4;
    const far = ball.mode === 'flight' || ball.mode === 'loose' ? ball.z < me.z : false;
    if (inNet) drawBall();
    drawHoopFront();
    const dots = () => { for (const p of sparks) { const [x, y] = P(p.x, p.y, p.z); R(x, y, p.s, p.s, p.c); } };
    if (far) { dots(); if (!inNet) drawBall(); }
    body();
    if (!far) { dots(); drawBall(); }
    for (const p of pops) {
      const k = (clock - p.at) / 1.5, [hx, hy] = P(HOOP.x, 10, HOOP.z), x = p.big ? hx - 44 : hx, y = p.big ? hy - 44 : hy, yy = y - 6 - (still.matches ? 10 : 26 * ease(Math.min(1, k * 2)));
      for (const [i, j] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) text(p.s, x + i + 44, yy + j, C.ink, 4);
      text(p.s, x + 44, yy, p.c, 4);
    }
  }

  return {
    look,
    size(cssW, cssH) {
      const dpr = window.devicePixelRatio || 1;
      const px = Math.max(1, Math.round(cssH * dpr / 270));
      W = Math.max(120, Math.ceil(cssW * dpr / px)); H = Math.max(90, Math.ceil(cssH * dpr / px));
      canvas.width = W; canvas.height = H;
      canvas.style.width = `${W * px / dpr}px`; canvas.style.height = `${H * px / dpr}px`;
      F = Math.min(W * 0.85, H * 1.48); HY = H - H * 0.05 - F * CAM.y / (CAM.z - 27);
      // Tall screens get more rows of crowd instead of empty rafters.
      for (rows = 7; rows < 18 && P(0, 4.8 + rows * 2.1, -8.6 - rows * 2.4)[1] > 45;) rows += 1;
      backdrop = null;
      draw();
    },
    step, draw,
    clock: s => { shotClock = s; },
    mood: setMood,
    /** Calls off whatever is under way: the run, the shot and its callbacks. */
    rest() {
      Object.assign(me, { jump: 0, tilt: 0, spin: 0, done: null }); pose('idle');
      ball.mode = 'hand'; ball.hot = false; flight = null;
      Object.assign(ball, { x: me.x + 1.55, y: 2.8, z: me.z + 0.5 });
      net = 0; rattle = 0; shake = 0; sparks.length = 0; pops = []; setMood('calm');
    },
    /** Jog to a new spot with the ball. */
    moveTo([x, z], done) {
      const d = Math.hypot(x - me.x, z - me.z);
      Object.assign(me, { from: [me.x, me.z], to: [x, z], span: clamp(d / 17, 0.45, 1.3), done });
      ball.mode = 'hand'; flight = null; pose('run'); setMood('calm');
    },
    shoot({ made, hot }, done) {
      const kind = made ? '' : Math.random() < 0.78 ? 'rim' : 'air';
      const aim = made ? [0, 10.2, HOOP.z] : kind === 'rim' ? [pick([-0.95, 0.95]), 10.5, HOOP.z + spread(0.4)] : [spread(1.6), 8.6, HOOP.z + 1.8];
      flight = { made, kind, aim, done }; ball.mode = 'held'; ball.hot = hot; pose('load'); setMood('hush');
    },
    /** Drive to the basket and throw it down. */
    dunk({ hot }, done) {
      flight = { made: true, done }; ball.hot = hot; ball.mode = 'hand';
      me.move = pick(['one hand', 'two hands', 'windmill']);
      const to = [me.move === 'two hands' ? 0 : -0.7, 11];
      Object.assign(me, { from: [me.x, me.z], to, span: clamp(Math.hypot(me.x - to[0], me.z - 11) / 26, 0.25, 0.85), done: () => { pose('soar'); ball.mode = 'held'; sound.play('jump'); setMood('hush'); } });
      pose('run'); setMood('ask');
    },
    /** The clock ran out: the ball just slips away. */
    drop() { ball.mode = 'loose'; ball.hot = false; flight = null; Object.assign(ball, { vx: 3 + Math.random() * 2, vy: 3, vz: 1 }); pose('lost'); setMood('groan'); },
    pop(s, good, big = false) {
      pops.push({ s, big, at: clock, c: good ? C.white : '#ffb3ab' });
      if (good && !still.matches) for (let i = 0; i < 36; i++) sparks.push({ x: spread(7), y: 11 + Math.random() * 5, z: HOOP.z, vx: spread(5), vy: 3 + Math.random() * 6, fall: 14, life: 1 + Math.random() * 0.7, c: pick(['#ffffff', '#4aa3f0', '#cfe0f5']), s: 2 });
    },
  };
}
