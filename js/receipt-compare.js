/* 인쇄된 영수증을 끝까지 내려 무대가 고정되면, 스크롤(휠·터치·키) 한 번에 한 단계씩 영상처럼 자동 재생된다.
   1 영수증 오른쪽으로 이동  2 빨간 박스  3 비교 영수증 등장  4 선명해지며 박스 사라짐
   5~8 동그라미·밑줄·동그라미  9 +추가지출 손글씨 */
(() => {
  const track = document.getElementById('rc-track');
  const pin = document.getElementById('rc-pin');
  const stage = document.getElementById('rc-scene');
  const user = document.getElementById('rc-user');
  const left = document.getElementById('rc-left');
  const note = document.getElementById('rc-note');
  const printScene = document.getElementById('receipt-print');
  const origWrap = document.getElementById('rp-shadow');
  const origPaper = document.getElementById('rp-paper');
  if (!track || !pin || !stage || !user || !left || !note || !printScene || !origPaper) return;

  const TAIL_VH = 80;            // 모든 단계가 끝난 뒤 이 무대에서 더 스크롤할 수 있는 길이 (화면 높이의 배수)
  const HOLD_AT = .77;           // 영수증 아랫변이 화면 이 높이(0.77)쯤 올라왔을 때 이동이 시작된다
  const FINAL_Y = -96; const NOTE_DY = 18;          // PDF 7쪽: 영수증이 위로 올라가 제목이 잘린 채 놓인다 (장면 u 단위)
  const RIGHT_X = 798, LEFT_X = 210.4;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ramp = (x, a, b) => clamp((x - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const note2 = document.getElementById('rc-note2'), n2a = document.getElementById('rc-n2a');
  const layA = user.querySelector('.rc-lay-a'), layB = user.querySelector('.rc-lay-b');
  let L = null, ready = false;

  window.__rcInit = data => {
    window.__rcWrite(layA.querySelector('svg'), data, 'print');
    window.__rcWrite(layB.querySelector('svg'), data, 'compare');
    window.__rcWrite(left.querySelector('svg'), { base: 27000, extra: 0, sum: 27000, ship: 3000, total: 30000 }, 'compare');
    ready = true; L = null; layout(); resetAll();
    (document.fonts?.ready || Promise.resolve()).then(() => { buildMarks(data); render(); });
    locked = true; endAt = performance.now(); lockCls.add('intro-locked'); render();   // 인쇄가 끝난 그 화면에서 멈춘다
  };

  // ---- 빨간 표시: 8쪽의 동그라미·밑줄·"+얼마" ----
  const MK = 'assets/scenes/receipts/marks/';
  const marks = { list: [], hand: null, extra: 0 };
  const marksBox = document.getElementById('rc-marks');
  const handSvg = document.getElementById('rc-hand');
  function mkImg(src, x, y, w, h) {
    const im = document.createElement('img');
    im.src = MK + src; im.alt = ''; im.draggable = false;
    im.style.cssText = `left:${(x - 124).toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;opacity:0`;
    marksBox.appendChild(im); return im;
  }
  function buildMarks(data) {
    marksBox.querySelectorAll('img').forEach(n => n.remove());
    handSvg.textContent = ''; marks.list = []; marks.hand = null;
    marks.extra = data.total - 30000;
    n2a.textContent = `배송비는 ${data.ship.toLocaleString('en-US')}원, 추가한 상품은 ${(data.extra || 0).toLocaleString('en-US')}원.`;   // 추가로 담은 상품 합계                       // 안 담았더라면 30,000원이었다 → 더 낸 금액
    if (!(data.extra > 0) || marks.extra <= 0) return;
    const bb = c => layB.querySelector('.' + c).getBBox();
    const circ = (b, k, src, cx0, cy0, ratio, kind, from, sq) => {   // b: 글자 상자, 타원의 중심이 글자 중심에 오도록 (sq: 세로로 납작하게)
      const W = b.width * k, H = W * ratio * sq, cx = b.x + b.width / 2, cy = b.y + b.height / 2 - 4;
      const im = mkImg(src, cx - cx0 * W, cy - cy0 * H, W, H); marks.list.push({ im, kind, from });
    };
    circ(bb('m-extra'), 1.42, 'circle.png', .497, .37, 160 / 224, 'circle', 125, .62);
    circ(bb('m-note'), 1.22, 'circle.png', .497, .37, 160 / 224, 'circle', 125, .62);
    const lb = bb('m-label'), W = lb.width * 1.18, H = W * 48 / 292;
    marks.list.push({ im: mkImg('underline.png', lb.x - W * .03, lb.y + lb.height - 3, W, H), kind: 'line' });
    circ(bb('m-total'), 1.5, 'circle-big.png', .5, .42, 149 / 332, 'circle', 122, .8);
    // +얼마 (3000원이면 보내주신 원본 그대로, 그 밖에는 같은 느낌으로 직접 쓴다)
    const txt = '+' + marks.extra;
    {
      const hgt = 60, probe = window.__hand.draw(handSvg, txt, 0, 0, hgt);
      const wdt = probe.width, sc = Math.min(1, 232 / wdt);
      handSvg.textContent = '';
      marks.hand = window.__hand.draw(handSvg, txt, 425 - wdt * sc / 2, 680, hgt * sc);
      window.__hand.progress(marks.hand, 0);
    }
  }

  const lockCls = document.documentElement.classList;
  const V = { n2: 0, mv: 0, box: 0, boxOut: 0, left: 0, crisp: 0, m: [0, 0, 0, 0, 0] };   // 각 연출의 진행도 0~1
  const SEQ = [[0, .15], [.14, .29], [.28, .41], [.40, .56], [.55, 1]];     // 동그라미·동그라미·밑줄·동그라미·+얼마 가 이어서 쭈욱
  const STEPS = [
    { dur: 1800, set: t => { V.mv = t; } },
    { dur: 700, set: t => { V.box = t; } },
    { dur: 1500, set: t => { V.left = t; } },
    { dur: 1300, set: t => { V.crisp = ramp(t, 0, .6); V.boxOut = ramp(t, .55, 1); } },
    { dur: 1900, set: t => { SEQ.forEach(([a, b], i) => { V.m[i] = ramp(t, a, b); }); } },
    { dur: 900, set: t => { V.n2 = t; } }
  ];
  let k = 0, cur = null, raf = 0, last = 0, endAt = 0, locked = false;
  const INPUT_GAP = 450;       // 한 단계가 끝난 직후 이 시간 동안은 스크롤을 무시 (관성 스크롤)
  const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);       // 시작·끝이 아주 부드러운 곡선

  const pen = t => 1 - Math.pow(1 - t, 3.2);          // 샥 — 시작이 가장 빠르고 끝에서 살짝 감속
  function mark(kind, im, t, from) {
    im.style.opacity = t > 0 ? '1' : '0';
    if (kind === 'circle') { const a = t * 360; const g = `conic-gradient(from ${from}deg at 50% 40%, #000 ${a.toFixed(1)}deg, transparent ${a.toFixed(1)}deg)`; im.style.webkitMaskImage = g; im.style.maskImage = g; }
    else im.style.clipPath = `inset(0 ${((1 - t) * 100).toFixed(1)}% 0 0)`;
  }
  function render() {
    if (!L) return;
    const shown = locked || k > 0;
    origWrap.style.opacity = shown ? '0' : '';
    user.style.visibility = shown ? 'visible' : 'hidden'; user.style.opacity = 1;
    // 1) 내 영수증: 있던 자리에서 오른쪽으로 스르륵
    const e = smooth(V.mv);
    const ey = smooth(ramp(V.mv, .3, 1));
    const x = L.x0 + (L.x1 - L.x0) * e, y = L.y0 + (L.y1 - L.y0) * ey, sc = (L.u1 + (L.u2 - L.u1) * e) / L.u2;
    user.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${sc.toFixed(5)})`;
    const f = smooth(ramp(V.mv, .8, 1));           // 이동하는 중간에 배송 안내 줄이 있는 모습으로 바뀐다
    layA.style.display = 'none'; layB.style.opacity = '1';   // 아래 장이 항상 불투명 → 크로스페이드 중에도 테두리가 옅어지지 않는다
    const b2 = smooth(V.n2);
    note2.style.opacity = b2.toFixed(3);
    note2.style.transform = `translateY(${(innerHeight / 2 - 522.5 * L.u2 + (1 - b2) * 14 * L.u2).toFixed(1)}px)`;
    // 2) 빨간 박스: 나타났다가, 왼쪽 영수증이 선명해진 뒤 사라진다
    const bi = smooth(V.box), bo = smooth(V.boxOut);
    note.style.opacity = (bi * (1 - bo)).toFixed(3);
    note.style.transform = `translateY(${(NOTE_DY * L.u2 + (1 - bi) * 14 * L.u2).toFixed(1)}px)`;
    // 3) 비교 영수증: 왼쪽에서 서서히 → 선명해진다
    const c = smooth(V.left), cr = smooth(V.crisp);
    left.style.visibility = c > 0 ? 'visible' : 'hidden';
    left.style.opacity = (c * (.38 + .62 * cr)).toFixed(3);
    left.style.transform = `translate3d(${(L.lx - (1 - c) * 170 * L.u2).toFixed(2)}px,${L.ly.toFixed(2)}px,0) scale(1)`;
    // 4) 동그라미 · 밑줄 · +얼마 (색연필로 채점하듯 한 번에 한 개씩)
    marks.list.forEach((m, i) => mark(m.kind, m.im, pen(V.m[i < 4 ? i : 4]), m.from));
    if (marks.hand) window.__hand.progress(marks.hand, pen(V.m[4]));
  }
  function frame(now) {
    raf = 0;
    if (cur) {
      const t = Math.min(1, (now - cur.t0) / STEPS[cur.i].dur);
      STEPS[cur.i].set(t);
      if (t >= 1) { k = cur.i + 1; cur = null; endAt = now; if (k >= STEPS.length) release(); }
    }
    render();
    if (cur) raf = requestAnimationFrame(frame);
  }
  function advance() {
    if (!locked || cur || k >= STEPS.length || !ready) return;
    if (performance.now() - endAt < INPUT_GAP) return;
    cur = { i: k, t0: performance.now() };
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function release() { locked = false; lockCls.remove('intro-locked'); }
  function resetAll() {
    cur = null; k = 0; locked = false;
    V.mv = V.box = V.boxOut = V.left = V.crisp = V.n2 = 0; V.m = [0, 0, 0, 0, 0];
    if (L) render();
  }
  function engage() {                              // 영수증 끝이 보이는 위치에 도달하면 무대를 고정한다
    if (!ready || !L) return;
    const y = scrollY;
    if (k >= STEPS.length) { if (y < L.S0 - 4) resetAll(); return; }       // 위로 돌아가면 처음부터 다시
    if (y >= L.S0 - 1) {
      if (!locked) { locked = true; endAt = performance.now(); lockCls.add('intro-locked'); }
      if (Math.abs(y - L.S0) > 1) scrollTo(0, L.S0);
      render();
    } else if (locked) { locked = false; lockCls.remove('intro-locked'); }
    else if (k > 0) resetAll();
  }

  function layout() {
    if (!ready) return;
    track.style.marginTop = '0px';
    const vh = innerHeight;
    track.style.height = (vh * (1 + TAIL_VH / 100)) + 'px';
    const sr = printScene.getBoundingClientRect();
    const pr = origPaper.getBoundingClientRect();
    const u1 = sr.width / 1440;                    // 인쇄 장면의 1u (화면 px)
    const sceneBottom = sr.bottom + scrollY;
    const S0 = L ? L.S0 : scrollY;                    // 무대는 인쇄가 끝난 그 스크롤 위치에서 고정된다
    track.style.marginTop = (S0 - sceneBottom) + 'px';
    const u2 = stage.offsetWidth / 1440;
    pin.style.setProperty('--su', u2 + 'px');
    L = {
      S0, u1, u2,
      x0: L ? L.x0 : pr.left, y0: L ? L.y0 : pr.top + scrollY - S0,
      x1: stage.offsetLeft + RIGHT_X * u2, y1: FINAL_Y * u2,
      lx: stage.offsetLeft + LEFT_X * u2, ly: FINAL_Y * u2
    };
    track.style.marginBottom = Math.max(0, (FINAL_Y + 1212) * u2 - vh + 48 * u2).toFixed(0) + 'px';   // 영수증이 끝(아래 테두리)까지 온전히 보이도록
    user.style.width = left.style.width = '452px';
    marksBox.style.transform = `translate3d(${L.x1.toFixed(2)}px,${L.y1.toFixed(2)}px,0) scale(${u2.toFixed(5)})`;
  }

  addEventListener('wheel', e => {
    if (!locked) return;
    if (e.ctrlKey) return;
    if (e.cancelable) e.preventDefault();
    if (e.deltaY > 0) advance();
  }, { passive: false });
  let ty;
  addEventListener('touchstart', e => { ty = e.touches.length === 1 ? e.touches[0].clientY : undefined; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!locked || ty === undefined || e.touches.length !== 1) return;
    if (e.cancelable) e.preventDefault();
    if (e.touches[0].clientY < ty - 8) { ty = e.touches[0].clientY; advance(); }
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!locked || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key)) { e.preventDefault(); advance(); }
    else if (['ArrowUp', 'PageUp', 'Home'].includes(e.key)) e.preventDefault();
  });
  addEventListener('scroll', engage, { passive: true });
  addEventListener('resize', () => { layout(); render(); });
  window.__rc = { layout, engage, advance, get step() { return k; }, get locked() { return locked; }, S0: () => L && L.S0 };
})();
