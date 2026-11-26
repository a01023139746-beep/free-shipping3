// 첫 장면: 문구류가 장바구니로 떨어지는 움직임을 물리 계산으로 미리 구워(bake) js/intro-drop-data.js 로 저장한다.
// 사용: node tools/bake-intro.js   (브라우저에서는 계산하지 않고, 스크롤 위치에 맞춰 구운 프레임을 재생한다.)
// 값을 바꾸고 싶으면 아래 CONFIG(크기·중력·떨어뜨리는 순서/위치)를 고치고 다시 실행하면 된다. 좌표는 1440 × 900 무대 기준.
const fs = require('fs'), path = require('path');
const shapes = JSON.parse(fs.readFileSync(path.join(__dirname, 'intro-shapes.json'), 'utf8'));

const CONFIG = {
  itemScale: 1.0,           // 문구류 기본 크기 (SVG 1단위 = 무대 1px)
  scales: { notebook: 1.4 }, // 물건별 크기(없으면 itemScale). 공책을 키우면 장바구니 위로 솟아오른다
  gravity: 3000,          // 중력 (px/s²). 클수록 빨리 떨어진다
  fps: 60,
  tailSec: 2.0,           // 마지막 물건이 떨어진 뒤 가라앉는 시간
  restitution: 0.18, friction: 0.7,
  // 장바구니 SVG(444.43×325.11)의 무대 배치: 왼쪽 위 (413, 213), 너비 614
  basket: { left: 413, top: 213, width: 614, vbW: 444.43 },
  // 순서대로 떨어진다. t=떨어지기 시작하는 시각(초), x=가로 위치, a=처음 기울기(rad), w=처음 회전(rad/s)
  drops: [
    { name: 'notebook',      t: 0.00, x: 590, a: -0.7,  w: 0.8, vx: -110 },
    { name: 'pencil-pink',   t: 0.60, x: 780, a: 0.03,  w: -0.05, vx: 0 },
    { name: 'pencil-blue',   t: 0.95, x: 794, a: -0.05, w: 0.05, vx: 0 },
    { name: 'pencil-yellow', t: 1.30, x: 768, a: 0.05,  w: -0.05, vx: 0 },
    { name: 'pencil-orange', t: 1.65, x: 790, a: -0.03, w: 0.05, vx: 0 },
    { name: 'pencil-green',  t: 2.00, x: 774, a: 0.04,  w: -0.05, vx: 0 },
    { name: 'pen',           t: 2.45, x: 790, a: 1.05,  w: 0.0,  vx: 0 }
  ],
  seed: 227,               // 낙하 모양 번호 (SEED=번호 node tools/bake-intro.js 로 다른 모양을 시험)
  spawnY: -430
};

// 한꺼번에 우르르 떨어지는 무작위 낙하: SEED 번호마다 모양이 다르다. 마음에 드는 번호를 CONFIG.seed에 적는다.
function rng(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
if (CONFIG.seed != null || process.env.SEED) {
  const R = rng(+(process.env.SEED || CONFIG.seed));
  const order = ['pencil-pink', 'pencil-blue', 'pencil-yellow', 'pencil-orange', 'pencil-green', 'pen', 'notebook'];
  CONFIG.drops = order.map((name, i) => ({
    name, t: 0, y: -380 - i * 150 - R() * 60,
    x: 580 + R() * 340, a: (R() - .5) * (name === 'notebook' ? 0.9 : 0.6), w: (R() - .5) * 2.4, vx: (R() - .5) * 110
  }));
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];

class Body {
  constructor(name, verts, isStatic) {
    this.name = name; this.isStatic = !!isStatic;
    let A = 0, cx = 0, cy = 0;
    for (let i = 0; i < verts.length; i++) {
      const p = verts[i], q = verts[(i + 1) % verts.length], c = cross2(p, q);
      A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c;
    }
    if (A < 0) { verts = verts.slice().reverse(); A = -A; cx = -cx; cy = -cy; }
    A /= 2; cx /= 6 * A; cy /= 6 * A;
    this.lv = verts.map(p => [p[0] - cx, p[1] - cy]);        // 무게중심 기준
    this.pos = [cx, cy]; this.angle = 0; this.vel = [0, 0]; this.w = 0;
    let I = 0;
    for (let i = 0; i < this.lv.length; i++) {
      const p = this.lv[i], q = this.lv[(i + 1) % this.lv.length];
      I += cross2(p, q) * (dot(p, p) + dot(p, q) + dot(q, q));
    }
    I = Math.abs(I) / 12;
    this.invM = isStatic ? 0 : 1 / A; this.invI = isStatic ? 0 : 1 / I;
    this.active = !!isStatic;
    this.update();
  }
  update() {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    this.v = this.lv.map(p => [this.pos[0] + c * p[0] - s * p[1], this.pos[1] + s * p[0] + c * p[1]]);
    this.n = this.v.map((p, i) => {
      const q = this.v[(i + 1) % this.v.length];
      const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
      return [dy / l, -dx / l];
    });
  }
}

function maxSep(A, B) {
  let best = -Infinity, bi = 0;
  for (let i = 0; i < A.v.length; i++) {
    const n = A.n[i], v = A.v[i];
    let s = Infinity;
    for (const w of B.v) { const d = (w[0] - v[0]) * n[0] + (w[1] - v[1]) * n[1]; if (d < s) s = d; }
    if (s > best) { best = s; bi = i; }
  }
  return [best, bi];
}
const MARGIN = 0.6;
function collide(A, B) {
  const [sa, ea] = maxSep(A, B); if (sa > MARGIN) return [];
  const [sb, eb] = maxSep(B, A); if (sb > MARGIN) return [];
  let R, I, e, flip;
  if (sb > sa + 0.3) { R = B; I = A; e = eb; flip = true; } else { R = A; I = B; e = ea; flip = false; }
  const rn = R.n[e];
  let j = 0, m = Infinity;
  for (let k = 0; k < I.v.length; k++) { const d = dot(I.n[k], rn); if (d < m) { m = d; j = k; } }
  let p1 = I.v[j], p2 = I.v[(j + 1) % I.v.length];
  const v1 = R.v[e], v2 = R.v[(e + 1) % R.v.length];
  const tl = Math.hypot(v2[0] - v1[0], v2[1] - v1[1]) || 1, t = [(v2[0] - v1[0]) / tl, (v2[1] - v1[1]) / tl];
  const lo = dot(t, v1), hi = dot(t, v2);
  const lerp = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
  let d1 = dot(t, p1), d2 = dot(t, p2);
  if (d1 < lo && d2 < lo) return []; if (d1 > hi && d2 > hi) return [];
  let a = p1, b = p2;
  if (d1 < lo) a = lerp(p1, p2, (lo - d1) / (d2 - d1)); else if (d2 < lo) b = lerp(p1, p2, (lo - d1) / (d2 - d1));
  d1 = dot(t, a); d2 = dot(t, b);
  if (d1 > hi) a = lerp(a, b, (hi - d1) / (d2 - d1)); else if (d2 > hi) b = lerp(a, b, (hi - d1) / (d2 - d1));
  const out = [];
  for (const p of [a, b]) {
    const sep = dot(rn, [p[0] - v1[0], p[1] - v1[1]]);
    if (sep <= MARGIN) out.push({ A, B, p, n: flip ? [-rn[0], -rn[1]] : rn, sep });
  }
  return out;
}

// ---- 장바구니 벽(정적) ----
const bk = CONFIG.basket, kb = bk.width / bk.vbW;
const toStage = (x, y) => [bk.left + x * kb, bk.top + y * kb];
const xl = y => 2.3 + (y - 125) * 0.1369 + 1.3;       // 왼쪽 벽 안쪽 (SVG 좌표)
const xr = y => 441.8 - (y - 125) * 0.1810 - 1.3;     // 오른쪽 벽 안쪽
const FLOOR = 321.0, RIM = 118, TOP = -1200; // 장바구니 밖으로 튀어 나가지 않게 보이지 않는 벽을 위로 길게 세운다
const statics = [
  new Body('wallL', [toStage(xl(RIM) - 90, RIM), toStage(xl(RIM), RIM), toStage(xl(FLOOR + 2), FLOOR + 2), toStage(xl(FLOOR) - 90, FLOOR + 90)], true),
  new Body('wallLup', [toStage(xl(RIM) - 90, TOP), toStage(xl(RIM), TOP), toStage(xl(RIM), RIM + 1), toStage(xl(RIM) - 90, RIM + 1)], true),
  new Body('wallR', [toStage(xr(RIM), RIM), toStage(xr(RIM) + 90, RIM), toStage(xr(FLOOR) + 90, FLOOR + 90), toStage(xr(FLOOR + 2), FLOOR + 2)], true),
  new Body('wallRup', [toStage(xr(RIM), TOP), toStage(xr(RIM) + 90, TOP), toStage(xr(RIM) + 90, RIM + 1), toStage(xr(RIM), RIM + 1)], true),
  new Body('floor', [toStage(xl(FLOOR) - 90, FLOOR), toStage(xr(FLOOR) + 90, FLOOR), toStage(xr(FLOOR) + 90, FLOOR + 120), toStage(xl(FLOOR) - 90, FLOOR + 120)], true)
];
// 바닥/벽 안쪽 면을 정확히 SVG 선에 맞추기 위해 정적 몸체는 중심을 옮기지 않고 월드 좌표 그대로 쓴다.
statics.forEach(b => { b.pos = b.pos.slice(); b.lv = b.lv; b.update(); });

// ---- 문구류 ----
const kOf = n => (CONFIG.scales && CONFIG.scales[n]) || CONFIG.itemScale;
const items = CONFIG.drops.map(d => {
  const s = shapes[d.name];
  const body = new Body(d.name, s.poly.map(p => [p[0] * kOf(d.name), p[1] * kOf(d.name)]), false);
  // 이미지 안에서 무게중심의 위치(SVG 단위) — 화면에서 그림을 맞출 때 쓴다
  body.cSvg = s.c.slice();
  body.cfg = d;
  return body;
});

const dt = 1 / 240, SUB = 4, ITER = 24, BETA = 0.2, SLOP = 0.4;
const mu = CONFIG.friction, rest = CONFIG.restitution;

function step(time) {
  for (const b of items) {
    if (!b.active && time >= b.cfg.t) {
      b.active = true; b.pos = [b.cfg.x, b.cfg.y ?? CONFIG.spawnY]; b.angle = b.cfg.a; b.vel = [b.cfg.vx, 0]; b.w = b.cfg.w; b.update();
    }
  }
  const act = items.filter(b => b.active);
  for (const b of act) { b.vel[1] += CONFIG.gravity * dt; }
  // 접촉 수집
  const cs = [];
  for (let i = 0; i < act.length; i++) {
    for (const s of statics) cs.push(...collide(act[i], s));
    for (let j = i + 1; j < act.length; j++) cs.push(...collide(act[i], act[j]));
  }
  for (const c of cs) {
    const { A, B, p, n } = c;
    c.rA = [p[0] - A.pos[0], p[1] - A.pos[1]]; c.rB = [p[0] - B.pos[0], p[1] - B.pos[1]];
    c.t = [n[1], -n[0]];
    const rnA = cross2(c.rA, n), rnB = cross2(c.rB, n), rtA = cross2(c.rA, c.t), rtB = cross2(c.rB, c.t);
    c.mN = 1 / (A.invM + B.invM + A.invI * rnA * rnA + B.invI * rnB * rnB);
    c.mT = 1 / (A.invM + B.invM + A.invI * rtA * rtA + B.invI * rtB * rtB);
    const dv = relVel(c);
    const vn0 = dot(dv, n);
    c.bias = -(BETA / dt) * Math.min(0, c.sep + SLOP);
    if (vn0 < -80) c.bias += -rest * vn0;
    c.Pn = 0; c.Pt = 0;
  }
  for (let it = 0; it < ITER; it++) {
    for (const c of cs) {
      const { A, B, n, t } = c;
      let dv = relVel(c);
      const vn = dot(dv, n);
      let dPn = c.mN * (-vn + c.bias);
      const Pn0 = c.Pn; c.Pn = Math.max(Pn0 + dPn, 0); dPn = c.Pn - Pn0;
      applyImpulse(c, [n[0] * dPn, n[1] * dPn]);
      dv = relVel(c);
      const vt = dot(dv, t);
      let dPt = c.mT * (-vt);
      const maxPt = mu * c.Pn, Pt0 = c.Pt;
      c.Pt = Math.max(-maxPt, Math.min(maxPt, Pt0 + dPt)); dPt = c.Pt - Pt0;
      applyImpulse(c, [t[0] * dPt, t[1] * dPt]);
    }
  }
  for (const b of act) {
    b.vel[0] *= 0.9995; b.vel[1] *= 0.9995; b.w *= 0.998;
    b.pos[0] += b.vel[0] * dt; b.pos[1] += b.vel[1] * dt; b.angle += b.w * dt; b.update();
  }
}
function relVel(c) {
  const { A, B, rA, rB } = c;
  return [B.vel[0] - B.w * rB[1] - A.vel[0] + A.w * rA[1], B.vel[1] + B.w * rB[0] - A.vel[1] - A.w * rA[0]];
}
function applyImpulse(c, P) {
  const { A, B, rA, rB } = c;
  A.vel[0] -= A.invM * P[0]; A.vel[1] -= A.invM * P[1]; A.w -= A.invI * cross2(rA, P);
  B.vel[0] += B.invM * P[0]; B.vel[1] += B.invM * P[1]; B.w += B.invI * cross2(rB, P);
}

// ---- 구워내기 ----
const last = Math.max(...CONFIG.drops.map(d => d.t));
const total = last + CONFIG.tailSec + 1.2;
const frames = Math.ceil(total * CONFIG.fps) + 1;
const rec = items.map(() => []);
let time = 0, settleFrame = frames;
for (let f = 0; f < frames; f++) {
  items.forEach((b, i) => {
    const pose = b.active ? [b.pos[0], b.pos[1], b.angle] : [b.cfg.x, b.cfg.y ?? CONFIG.spawnY, b.cfg.a];
    rec[i].push(pose);
  });
  for (let s = 0; s < SUB; s++) { step(time); time += dt; }
}
// 마지막 프레임에서 거의 멈췄다면 그 뒤는 같은 자세로 고정(미세한 떨림 방지)
let maxV = 0; items.forEach(b => { maxV = Math.max(maxV, Math.hypot(b.vel[0], b.vel[1]), Math.abs(b.w) * 50); });
const fixedFrom = (() => {
  // 마지막 물건이 떨어진 뒤 tailSec가 지난 프레임부터 마지막 자세로 고정
  return Math.min(frames - 1, Math.round((last + CONFIG.tailSec) * CONFIG.fps));
})();
rec.forEach(r => { for (let f = fixedFrom + 1; f < r.length; f++) r[f] = r[fixedFrom]; });
const finalFrames = fixedFrom + 1;

const data = {
  fps: CONFIG.fps, frames: finalFrames,
  dropStart: CONFIG.drops.map(d => d.t),
  items: items.map((b, i) => ({
    name: b.name, k: kOf(b.name), w: shapes[b.name].w, h: shapes[b.name].h, c: shapes[b.name].c,
    pose: [].concat(...rec[i].slice(0, finalFrames).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 1000) / 1000]))
  }))
};
fs.writeFileSync(path.join(__dirname, '..', 'js', 'intro-drop-data.js'),
  '// tools/bake-intro.js 로 만든 파일입니다. 직접 고치지 말고 스크립트를 수정한 뒤 다시 실행하세요.\nwindow.INTRO_DROP = ' + JSON.stringify(data) + ';\n');
console.log('frames', finalFrames, 'seconds', (finalFrames / CONFIG.fps).toFixed(2), 'residual speed', maxV.toFixed(2));
// 디버그: 최종 자세 출력
items.forEach((b, i) => { const p = rec[i][finalFrames - 1]; console.log(b.name.padEnd(14), p.map(v => v.toFixed(1)).join(' '), 'deg', (p[2] * 180 / Math.PI % 360).toFixed(0)); });
if (process.argv[2] === 'debug') {
  // 확인용 이미지: 윤곽선만 그린 contact sheet (tools/debug-sheet.svg)
  const times = [0.9, 1.5, 2.1, 2.7, 3.2, 99];
  const cols = ['#d33', '#e39', '#39e', '#cb0', '#e70', '#3c7', '#888'];
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1000" viewBox="0 0 2880 2000"><rect width="2880" height="2000" fill="#fff"/>';
  times.forEach((tm, k) => {
    const f = Math.min(finalFrames - 1, Math.round(tm * CONFIG.fps));
    const ox = (k % 3) * 960, oy = Math.floor(k / 3) * 1000;
    svg += `<g transform="translate(${ox} ${oy}) scale(0.6667) translate(0 400)"><rect x="0" y="-400" width="1440" height="1300" fill="none" stroke="#ccc"/>`;
    svg += `<path d="M${toStage(xl(RIM), RIM)} L${toStage(xl(FLOOR), FLOOR)} L${toStage(xr(FLOOR), FLOOR)} L${toStage(xr(RIM), RIM)}" fill="none" stroke="#000" stroke-width="3"/>`;
    items.forEach((b, i) => {
      const s2 = shapes[b.name]; const pose = rec[i][f];
      const c = Math.cos(pose[2]), sn = Math.sin(pose[2]);
      const pts = s2.poly.map(p => { const kk = kOf(b.name), lx = (p[0] - s2.c[0]) * kk, ly = (p[1] - s2.c[1]) * kk; return [pose[0] + c * lx - sn * ly, pose[1] + sn * lx + c * ly].map(v => v.toFixed(1)).join(','); }).join(' ');
      svg += `<polygon points="${pts}" fill="${cols[i]}" fill-opacity=".55" stroke="#222"/>`;
    });
    svg += '</g>';
  });
  svg += '</svg>';
  require('fs').writeFileSync(path.join(__dirname, 'debug-sheet.svg'), svg);
}
