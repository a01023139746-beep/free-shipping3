/* 장바구니 왼쪽 '담은 상품' 표.
   처음에는 노트(4개)·색연필 세트·샤프 세 줄이고, 추가 상품 팝업에서 '선택 상품 담기'를 누르면 그 상품이 아래에 줄로 더해진다.
   표는 원본 그래픽의 거친 선·테두리·수량 칸을 잘라 쓴 그림(assets/cart-list)으로 만든다. 좌표는 장면 1440×900 기준 px(--u 단위). */
(() => {
  'use strict';
  const root = document.getElementById('cart-table');
  if (!root) return;
  const LOCAL = 'assets/cart-list/', ITEMS = LOCAL + 'items/';     // 상품 그림: 디자이너가 만든 SVG (viewBox 크기 = 장면 px)
  const W = {"가위": 125.47, "계산기": 68.16, "노트": 89.07, "딱풀": 49.54, "만년필": 95.21, "메모지": 108.08, "보드마커": 79.98, "볼펜": 62.85, "색연필 세트": 113.14, "샤프": 67.29, "수정테이프": 127.43, "스테이플러": 132.75, "스프링 노트": 108.22, "압정": 99.75, "연필": 60.77, "자 세트": 124.53, "지우개": 164.91, "커터칼": 71.38, "크레파스": 120.66, "클립 세트": 117.84, "형광펜": 106.08};   // 각 SVG의 가로(장면 px)
  const BASE_ROWS = [{ name: '노트', unit: 3000, qty: 4 }, { name: '색연필 세트', unit: 9000, qty: 1 }, { name: '샤프', unit: 6000, qty: 1 }];
  const BASE_TOTAL = BASE_ROWS.reduce((s, r) => s + r.unit * r.qty, 0);   // 27,000
  // 장바구니 줄: 처음 세 개 + 새로 담은 상품. 이미 있는 상품을 또 담으면 줄을 늘리지 않고 수량만 올린다.
  const rows = BASE_ROWS.map(r => ({ ...r }));
  const fmt = n => n.toLocaleString('ko-KR');
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

  const wrap = el('div', 'ct-wrap');
  wrap.append(el('span', 'ct-h ct-h1', '담은 상품'), el('span', 'ct-h ct-h2', '개수'), el('span', 'ct-h ct-h3', '가격'));
  const hl = el('img', 'ct-hline'); hl.src = LOCAL + 'line.png'; hl.alt = ''; hl.draggable = false; wrap.append(hl);
  const list = el('div', 'ct-list'); wrap.append(list); root.append(wrap);

  function row(r, i, fx) {
    const d = el('div', 'ct-row' + (fx.fresh.includes(r.name) ? ' ct-new' : ''));
    if (i > 0) { const l = el('img', 'ct-line'); l.src = LOCAL + 'line.png'; l.alt = ''; d.append(l); }
    const fr = el('img', 'ct-frame'); fr.src = LOCAL + 'frame.png'; fr.alt = ''; d.append(fr);
    const art = el('div', 'ct-art'), im = el('img'); im.src = encodeURI(ITEMS + r.name + '.svg'); im.alt = r.name; im.draggable = false;
    if (W[r.name]) im.style.width = `calc(${W[r.name]} * var(--u))`;   // 벡터라서 어떤 화면 크기에서도 선명하다
    art.append(im); d.append(art);
    const qb = el('img', 'ct-qbox'); qb.src = LOCAL + 'qty.png'; qb.alt = ''; d.append(qb);
    const q = el('span', 'ct-q' + (fx.bumped.includes(r.name) ? ' ct-bump' : ''), String(r.qty));
    d.append(q, el('span', 'ct-n', r.name), el('span', 'ct-p', fmt(r.unit * r.qty) + '원'));
    return d;
  }
  function render(fx = { fresh: [], bumped: [] }) {
    list.replaceChildren(...rows.map((r, i) => row(r, i, fx)));
    wrap.classList.toggle('ct-shift', rows.length > 3);   // 네 줄째부터 표 전체가 위로 올라가 PDF처럼 네 줄이 화면에 들어온다
  }
  // ── 오른쪽 분홍 패널: 담은 상품 목록 · 합계 · 배송비 · 결제 예정 금액 ──
  const cart = document.getElementById('cart'), sum = document.getElementById('cart-sum');
  const FREE = 30000, SHIP = 3000, pad2 = n => String(n).padStart(2, '0');
  function renderSum() {
    if (!sum) return;
    const n = rows.length, total = rows.reduce((s, r) => s + r.unit * r.qty, 0);
    const ship = total >= FREE ? 0 : SHIP, shift0 = 680 - 297.7;                       // 목록이 아래로 자라도 '결제 예정 금액'이 680px를 넘지 않게
    const pitch = Math.min(41.1, n > 3 ? shift0 / (n - 3) : 41.1), fs = 18 * Math.min(1, pitch / 26), d = (n - 3) * pitch;
    const t = (cls, y, txt, x) => { const e = el('span', 'cs ' + cls, txt); e.style.top = `calc(${y} * var(--u))`; e.style.fontSize = `calc(${fs} * var(--u))`; return e; };
    const out = [];
    rows.forEach((r, i) => {
      const y = 41.5 + pitch * i;
      out.push(t('cs-n', y, `${pad2(i + 1)} ${r.name}`), t('cs-p', y, fmt(r.unit * r.qty) + '원'));
    });
    const ln = (cls, y) => { const l = el('img', 'cs-line ' + cls); l.src = LOCAL + (cls === 'cs-l1' ? 'sum-line1.png' : 'sum-line2.png'); l.alt = ''; l.style.top = `calc(${y} * var(--u))`; return l; };
    out.push(ln('cs-l1', 157 + d), t('cs-n', 180.9 + d, '상품 합계'), t('cs-p', 180.9 + d, fmt(total) + '원'),
      t('cs-n', 220.4 + d, '배송비'), t('cs-p', 220.4 + d, fmt(ship) + '원'),
      ln('cs-l2', 254 + d), t('cs-n', 279.7 + d, '결제 예정 금액'), t('cs-p', 279.7 + d, fmt(total + ship) + '원'));
    sum.replaceChildren(...out);
  }
  // 담은 뒤 장바구니 상태: 30,000원 이상이면 안내 박스·추가 상품 둘러보기가 사라지고 게이지가 가득 찬 '무료배송 달성!!' 상태.
  // 팝업이 화면을 덮고 있는 동안(클릭 순간) 애니메이션 없이 바꿔서, 돌아왔을 때 이미 바뀌어 있게 한다.
  function applyState() {
    if (!cart) return;
    const total = rows.reduce((s, r) => s + r.unit * r.qty, 0), rem = Math.max(0, FREE - total), done = rem === 0;
    cart.classList.add('cart--instant', 'cart--back');
    cart.classList.toggle('cart--done', done);
    const t29 = cart.querySelector('.cart-text-29'); if (t29) t29.textContent = `${fmt(rem)}원 남았어요!!`;
    const fill = cart.querySelector('.cart-bar i'); if (fill) fill.style.transform = done ? '' : `scaleX(${(0.7 + (total - BASE_TOTAL) / (FREE - BASE_TOTAL) * 0.3).toFixed(3)})`;
    renderSum();
    clearTimeout(applyState.t); applyState.t = setTimeout(() => cart.classList.remove('cart--instant'), 1300);
  }
  window.__cart = {
    extraTotal: () => rows.reduce((s, r) => s + r.unit * r.qty, 0) - BASE_TOTAL,
    add(map) {                                    // map: 상품명 → 가격
      const fx = { fresh: [], bumped: [] };
      map.forEach((price, name) => {
        const r = rows.find(x => x.name === name);
        if (r) { r.qty++; fx.bumped.push(name); } else { rows.push({ name, unit: price, qty: 1 }); fx.fresh.push(name); }
      });
      render(fx); applyState();
      if (fx.fresh.length) setTimeout(() => list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' }), 700);
      root.dispatchEvent(new CustomEvent('cart:change', { bubbles: true }));
    }
  };
  render(); renderSum();
})();
