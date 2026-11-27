/* 추가 상품 팝업(ADD MORE): 직접 만든 PNG를 그대로 재현한다.
   assets/popup/ 의 header / tab-0~3 / 상품 화면(recommend, pen-1·2, note, etc-1·2) / footer 를 위치 그대로 쌓은 것.
   - 탭을 누르면 상품 화면이 프레임째 옆으로 슬라이드되고, 탭 줄 그림이 바뀐다.
   - 상품 화면 PNG를 여러 장 이어 붙인 탭(필기류·기타)은 위아래로 스크롤된다.
   - 닫기: X, '장바구니로 돌아가기', Esc.
   좌표는 PNG(컨테이너 3400×2465 px)를 기준으로 한 퍼센트다. */
(() => {
  'use strict';
  const cart = document.querySelector('#cart');
  if (!cart) return;

  const W = 3400, H = 2465;
  const PANELS = [
    { strips: ['recommend'],       tab: [18, 358] },     // 추천 상품
    { strips: ['pen-1', 'pen-2'],  tab: [378, 718] },    // 필기류 (4줄 → 스크롤)
    { strips: ['note'],            tab: [739, 1079] },   // 노트 · 메모
    { strips: ['etc-1', 'etc-2'],  tab: [1085, 1425] }   // 기타 (3줄 → 스크롤)
  ];
  // 상품 화면 PNG 안의 칸 위치(PNG px)와 상품. 같은 상품은 탭이 달라도 하나로 취급한다.
  const COLS = [[5, 535], [556, 1064], [1085, 1616]], ROWS = [[6, 313], [332, 640]];
  const ITEMS = {
    'recommend': [['지우개', 4500], ['메모지', 5000], ['크레파스', 6000], ['계산기', 10000], ['커터칼', 6000], ['만년필', 15000]],
    'pen-1':     [['연필', 1500], ['샤프', 6000], ['형광펜', 2500], ['볼펜', 4000], ['보드마커', 2000], ['만년필', 15000]],
    'pen-2':     [['수정테이프', 4000], ['색연필 세트', 9000], ['크레파스', 6000], ['지우개', 4500]],
    'note':      [['스프링 노트', 4500], ['노트', 3000], ['메모지', 5000]],
    'etc-1':     [['가위', 2000], ['클립 세트', 2000], ['딱풀', 2500], ['자 세트', 6000], ['스테이플러', 7000], ['압정', 2500]],
    'etc-2':     [['계산기', 10000], ['커터칼', 6000]]
  };
  const BASE0 = 27000, GOAL = 30000, BASE_FILL = 84.4;   // 헤더 PNG의 게이지는 84.4%만 채워져 있다
  const selected = new Map();                            // 상품명 → 가격 (여러 개 선택 가능)
  const fmt = n => n.toLocaleString('ko-KR');
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const img = (name, cls) => { const i = el('img', cls); i.alt = ''; i.draggable = false; i.src = `assets/popup/${name}.png`; return i; };
  const pctX = x => (x / W * 100) + '%', pctY = y => (y / H * 100) + '%';
  const area = (cls, x0, x1, y0, y1, label, fn) => {
    const b = el('button', 'pp-hit ' + cls); b.type = 'button'; b.setAttribute('aria-label', label);
    b.style.cssText = `left:${pctX(x0)};width:${pctX(x1 - x0)};top:${pctY(y0)};height:${pctY(y1 - y0)}`;
    if (fn) b.addEventListener('click', fn); return b;
  };

  const root = el('div', 'layer cart-pop pp2');
  root.append(el('div', 'pp2-card'), img('header', 'pp2-header'));
  // 무료배송 바: 상품을 고르면 이 층이 헤더 PNG의 바를 덮고 문구·게이지·금액을 바꾼다
  const bar = el('div', 'pp2-bar');
  bar.innerHTML = '<span class="pp2-bar-msg"></span><span class="pp2-bar-track"><i></i></span><span class="pp2-bar-sum"></span>';
  root.append(bar);
  const msg = bar.querySelector('.pp2-bar-msg'), fill = bar.querySelector('i'), sum = bar.querySelector('.pp2-bar-sum');
  // 글씨 크기는 헤더 PNG의 문구 폭에 맞춰 보정한다(서체가 달라도 같은 크기로 보이게)
  function calibrate() {
    const W0 = root.offsetWidth; if (!W0) return;
    // 글자 폭이 PNG와 같아질 때까지 실제 크기에서 두 번 다시 재어 보정한다(작은 글자는 폭이 크기에 정확히 비례하지 않는다)
    const probe = (cls, text, targetFrac) => {
      const s = el('span', cls); s.textContent = text;
      s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0';
      root.append(s);
      let fs = 18;
      for (let i = 0; i < 3; i++) { s.style.fontSize = fs + 'px'; const w = s.getBoundingClientRect().width / (root.getBoundingClientRect().width / W0); if (!w) break; fs *= W0 * targetFrac / w; }
      s.remove(); return fs + 'px';
    };
    const a = probe('pp2-bar-msg', '무료배송까지 3,000원 남았어요!!', 496 * 2 / 3400);
    const b = probe('pp2-bar-sum', '27,000 / 30,000원', 205 * 2 / 3400);
    if (a) msg.style.fontSize = a; if (b) sum.style.fontSize = b;
  }
  new ResizeObserver(calibrate).observe(root);
  document.fonts?.ready.then(calibrate);
  function toggle(name, price) {
    selected.has(name) ? selected.delete(name) : selected.set(name, price);
    refresh();
  }
  function refresh() {
    let add = 0; selected.forEach(v => { add += v; });
    const base = BASE0 + (window.__cart?.extraTotal() || 0);   // 이미 장바구니에 담은 추가 상품 포함
    const total = base + add, rem = Math.max(0, GOAL - total), done = rem === 0;
    bar.classList.toggle('on', selected.size > 0 || base > BASE0);
    msg.textContent = done ? '무료배송 달성!!' : `무료배송까지 ${fmt(rem)}원 남았어요!!`;
    sum.textContent = `${fmt(total)} / ${fmt(GOAL)}원`;
    fill.style.width = (done ? 100 : BASE_FILL + (total - BASE0) / (GOAL - BASE0) * (100 - BASE_FILL)) + '%';
    root.querySelectorAll('.pp-cell').forEach(b => {
      const on = selected.has(b.dataset.name); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    root.dispatchEvent(new CustomEvent('pp:change', { bubbles: true, detail: { items: [...selected], total } }));
  }
  const tabImgs = PANELS.map((_, i) => { const t = img(`tab-${i}`, 'pp2-tab'); root.append(t); return t; });
  const view = el('div', 'pp2-view'); root.append(view);
  root.append(img('footer', 'pp2-footer'));

  const panels = [];
  let active = 0;
  PANELS.forEach((p, i) => {
    const panel = el('div', 'pp-panel');
    if (p.strips.length > 1) panel.classList.add('pp-scroll');
    p.strips.forEach(name => {
      const sw = el('div', 'pp-sw'); sw.append(img(name, 'pp-strip'));
      const SH = name === 'etc-2' ? 326 : 652;
      ITEMS[name].forEach(([nm, price], n) => {
        const r = ROWS[Math.floor(n / 3)], c = COLS[n % 3], PAD = 12;   // 버튼은 프레임보다 PAD px 넓게
        const b = el('button', 'pp-cell'); b.type = 'button'; b.dataset.name = nm; b.dataset.price = price;
        b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', `${nm} ${fmt(price)}원`);
        const bw = c[1] - c[0] + PAD * 2, bh = r[1] - r[0] + PAD * 2, bx = c[0] - PAD, by = r[0] - PAD;
        b.style.cssText = `left:${bx / 1620 * 100}%;width:${bw / 1620 * 100}%;top:${by / SH * 100}%;height:${bh / SH * 100}%`;
        // 선택하면 같은 PNG의 '테두리만 붉게 물들인 버전'을 이 칸 크기로 잘라 얹는다(질감 그대로, 색만 변경)
        const clip = el('span', 'pp-cell-red'), ri = img(name + '-red', '');
        ri.style.cssText = `width:${1620 / bw * 100}%;left:${-bx / bw * 100}%;top:${-by / bh * 100}%`;
        clip.append(ri);
        b.append(clip);
        b.insertAdjacentHTML('beforeend', '<img class="pp-cell-chk" src="assets/popup/check.svg" alt="" draggable="false">');
        b.addEventListener('click', () => toggle(nm, price));
        sw.append(b);
      });
      panel.append(sw);
    });
    view.append(panel); panels.push(panel);
    root.append(area('pp-tabhit', p.tab[0], p.tab[1], 620, 712, ['추천 상품', '필기류', '노트 · 메모', '기타'][i], () => select(i)));
  });
  const close = () => window.__intro?.closeBrowse?.();
  // 선택 상품 담기: 고른 상품을 장바구니 왼쪽 표에 더하고 팝업을 닫는다 (고른 게 없으면 아무 일도 없다)
  root.append(area('pp-add', 2254, 3356, 2202, 2352, '선택 상품 담기', () => {
    if (!selected.size) return;
    window.__cart?.add(new Map(selected)); selected.clear(); refresh(); close();
  }));
  root.append(area('pp-back', 2540, 3060, 2390, 2465, '장바구니로 돌아가기', close));

  function select(i) {
    active = i;
    panels.forEach((p, k) => { p.scrollTop = 0; p.style.transform = `translateX(calc(${k - i} * (100% + 1.4cqw)))`; p.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
    tabImgs.forEach((t, k) => t.classList.toggle('on', k === i));
  }
  const anchor = cart.querySelector('.cart-dim');
  (anchor ? anchor.after.bind(anchor) : cart.append.bind(cart))(root);
  panels.forEach(p => { p.style.transition = 'none'; });
  select(0); refresh(); calibrate();
  requestAnimationFrame(() => panels.forEach(p => { p.style.transition = ''; }));
  // 팝업이 열릴 때 항상 '추천 상품'부터 보여준다
  new MutationObserver(() => { if (!cart.classList.contains('cart--browse')) setTimeout(() => select(0), 700); })
    .observe(cart, { attributes: true, attributeFilter: ['class'] });
})();
