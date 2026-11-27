/* 결제하기 → 흰 화면에서 영수증이 프린터 슬롯으로 한 줄씩 인출된다. */
(() => {
  const cart = document.getElementById('cart');
  const pay = cart?.querySelector('.cart-pay');
  const scene = document.getElementById('receipt-print');
  const paper = document.getElementById('rp-paper');
  const slot = document.getElementById('rp-slot');
  const svg = document.getElementById('rp-text');
  if (!cart || !pay || !scene || !paper || !svg) return;

  const NS = 'http://www.w3.org/2000/svg';
  const H = 1212, TOP = 12, FREE = 30000, SHIP = 3000, BASE = 27000;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function el(tag, attrs, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    svg.appendChild(n);
    return n;
  }
  const won = n => n.toLocaleString('en-US') + '원';
  // 영수증 글자 쓰기. mode 'print': 인출되는 영수증 / 'compare': 배송 안내 줄이 있는 비교용 영수증
  function writeSvg(svg, d, mode) {
    svg.textContent = '';
    const el = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      svg.appendChild(n);
    };
    const R = 549.77, c = mode === 'compare', o = c ? 39 : 0; // compare 는 아래쪽이 39 더 내려가 있다
    el('text', { class: 'rt rt-h1', x: 196.94, y: 116.8 }, 'SHOPPING');
    el('text', { class: 'rt rt-h1', x: 226.34, y: 173.8 }, 'RECEIPT');
    el('text', { class: 'rt', x: 350, y: 245.26, 'text-anchor': 'middle' }, 'ORDER NO.000001');
    el('text', { class: 'rt', x: 350, y: 273.11, 'text-anchor': 'middle' }, '결제 완료');
    el('text', { class: 'rt', x: 152.63, y: 337.2 }, '구매 내역');
    el('text', { class: 'rt', x: 154.37, y: 412.25 }, '02. 추가로 담은 상품');
    el('text', { class: 'rt', x: R, y: 379, 'text-anchor': 'end' }, won(d.base));
    el('text', { class: 'rt m-extra', x: R, y: 412.25, 'text-anchor': 'end' }, won(d.extra));
    el('text', { class: 'rt', x: 150.35, y: 475.61 }, '상품 합계');
    el('text', { class: 'rt', x: R, y: 475.61, 'text-anchor': 'end' }, won(d.sum));
    el('text', { class: 'rt', x: 151.47, y: 508.65 }, '배송비');
    el('text', { class: 'rt', x: R, y: 508.65, 'text-anchor': 'end' }, won(d.ship));
    if (c) {
      el('text', { class: 'rt', x: 150.35, y: 541.73 }, '배송 안내');
      el('text', { class: 'rt m-note', x: R, y: 541.73, 'text-anchor': 'end' }, d.ship === 0 ? '무료배송 적용' : '일반배송 적용');
    }
    el('text', { class: 'rt rt-total m-label', x: 148.13, y: 589 + o }, '총 결제 금액');
    el('text', { class: 'rt rt-total m-total', x: R, y: 589 + o, 'text-anchor': 'end' }, won(d.total));
    const stars = '*'.repeat(41);
    el('text', { class: 'rt', x: 150.35, y: 632.51 + o, textLength: 399.42, lengthAdjust: 'spacingAndGlyphs' }, stars);
    el('text', { class: 'rt', x: 150.35, y: 806.61 + o, textLength: 399.42, lengthAdjust: 'spacingAndGlyphs' }, stars);
    el('text', { class: 'rt rt-big', x: 350, y: 695.5 + o, 'text-anchor': 'middle' }, d.ship === 0 ? 'FREE' : 'PAID');
    el('text', { class: 'rt rt-big', x: 350, y: 769.5 + o, 'text-anchor': 'middle' }, 'SHIPPING');
    el('text', { class: 'rt', x: 352, y: 867.36 + o, 'text-anchor': 'middle' }, '주문해 주셔서 감사합니다.');
    el('text', { class: 'rt rt-small', x: 352, y: 892.05 + o, 'text-anchor': 'middle' }, 'THANK YOU FOR YOUR ORDER');
  }
  function dataNow() {
    const extra = window.__cart?.extraTotal?.() || 0;
    const sum = BASE + extra, ship = sum >= FREE ? 0 : SHIP;
    return { base: BASE, extra, sum, ship, total: sum + ship };
  }
  function fill() { const d = dataNow(); writeSvg(svg, d, 'compare'); return d; }
  window.__rcWrite = writeSvg;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const u = () => scene.clientWidth / 1440;           // 장면 1u = 화면 px
  let running = false;

  function setPaper(y, dx, rot) {
    paper.style.transform = `translate3d(${dx.toFixed(2)}px, ${(y * u()).toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)`;
  }

  // 한 줄(스텝)씩 밀려 나오는 시간표: [걸리는 시간, 이동량, 멈춤]
  function schedule(dist) {
    const segs = []; let d = 0;
    while (d < dist) {
      const step = Math.min(dist - d, rnd(22, 44));
      segs.push({ dur: rnd(55, 85), step, hold: Math.random() < .1 ? rnd(140, 260) : rnd(18, 55) });
      d += step;
    }
    return segs;
  }

  function printIt() {
    const data = fill();
    window.__receipt = data;
    const segs = schedule(H + TOP);
    let y = -(H + 10), si = 0, t0 = performance.now(), phase = 'move', from = y, seg = segs[0];
    let dx = 0, rot = 0;
    slot.classList.add('on');
    setPaper(y, 0, 0);
    paper.style.visibility = 'visible';
    function tick(now) {
      const el_ = now - t0;
      if (phase === 'move') {
        const k = Math.min(1, el_ / seg.dur), e = 1 - Math.pow(1 - k, 2.2);
        y = from + seg.step * e;
        setPaper(y, dx, rot);
        slot.style.transform = `translateY(${(Math.sin(now / 17) * .5).toFixed(2)}px)`;
        if (k >= 1) { phase = 'hold'; t0 = now; from = y; }
      } else {
        if (el_ >= seg.hold) {
          si++;
          if (si >= segs.length) return settle(now);
          seg = segs[si]; phase = 'move'; t0 = now; from = y;
          dx = rnd(-.7, .7); rot = rnd(-.14, .14);
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  function settle(now) {
    // 끝에서 살짝 더 나왔다가 돌아와 자리 잡는다
    const t0 = now, over = 5;
    (function f(n) {
      const k = Math.min(1, (n - t0) / 380);
      const y = TOP + over * Math.sin(Math.PI * k) * (1 - k);
      setPaper(y, 0, 0);
      if (k < 1) return requestAnimationFrame(f);
      paper.style.transform = `translate(0px, ${Math.round(TOP * u())}px)`;   // 소수점 위치 때문에 테두리가 번져 굵어 보이지 않게 정수 좌표로
      slot.style.transform = '';
      setTimeout(() => { slot.classList.remove('on'); }, 450);
      setTimeout(finish, 900);
    })(now);
  }
  function finish() { running = false; root.classList.remove('intro-locked'); scene.classList.add('rp-done'); window.__rcInit?.(dataNow()); }

  function start() {
    if (running) return;
    running = true;
    window.__rpActive = true;
    root.classList.add('rp-active', 'intro-locked');
    const cover = document.createElement('div'); cover.className = 'rp-cover'; document.body.appendChild(cover);
    requestAnimationFrame(() => requestAnimationFrame(() => cover.classList.add('on')));
    paper.style.visibility = 'hidden';
    scene.classList.remove('rp-done');
    // 카트가 흐려지는 동안 기다렸다가, 흰 화면으로 넘어가 인출 시작
    setTimeout(() => {
      root.classList.add('rp-swap');
      scrollTo(0, 0);
      cover.remove();
      setTimeout(() => {
        if (reduced.matches) { fill(); paper.style.visibility = 'visible'; setPaper(TOP, 0, 0); slot.classList.remove('on'); return finish(); }
        printIt();
      }, 700);
    }, 450);
  }
  pay.addEventListener('click', start);
  window.__receiptPrint = { start, fill };
})();
