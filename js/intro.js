// 첫 장면: 스크롤을 내리는 만큼 (1) 글자가 타자 치듯 나오고 (2) 장바구니가 나타나고
// (3) 문구류가 중력으로 떨어져 담기고 (4) 마지막 문장이 타이핑된다.
// 낙하는 tools/bake-intro.js 가 물리 계산으로 미리 구워둔 프레임(js/intro-drop-data.js)을 스크롤 위치에 맞춰 재생한다.
// 그래서 스크롤을 올리면 물건들이 거꾸로 올라가고, 멈추면 그 자리에서 멈춘다.
(() => {
  // 스크롤 구간: 단위는 화면 높이(vh). 0 = 이 장면의 맨 처음. 숫자를 키우면 더 오래 내려야 한다.
  const TIMING = {
    line1: [4, 50],     // "필요한 문구류 좀 사야겠다." 타이핑
    line2: [58, 94],     // "딱 필요한 것만 담아야지." 타이핑
    basket: [104, 134],  // 장바구니가 나타난다
    drop: [144, 150],    // 이 지점을 지나는 순간 문구류가 영상처럼 한 번에 떨어진다 (스크롤은 낙하가 끝날 때까지 잠깐 멈춘다)
    dropSpeed: 1,        // 낙하 재생 속도 (1 = 계산된 속도, 작을수록 느리게)
    line3: [164, 264],   // "이제 결제해볼까?" 타이핑 (길수록 천천히 쳐진다)
    cartFade: 110,       // (카트 트랙 배치용) 카트 장면 앞쪽 겹침 길이
    cartGap: 20,         // 마지막 문장이 끝난 뒤, 이만큼 더 내리면 카트 장면으로 넘어간다
    cartMs: 2600,        // 카트 장면으로 넘어가는 시간(ms). 스크롤 한 번으로 시작해서 영상처럼 재생된다. 클수록 느리다.
    cartHold: 60,        // 카트 화면이 나타난 뒤 고정되어 머무는 길이
    // 스크롤 한 번에 한 단계가 영상처럼 재생되는 시간(ms). 클수록 느리다.
    stage1Ms: 2800,      // 첫 두 문장 타이핑
    stage2Ms: 1600,      // 장바구니 등장 (그 뒤 문구류 낙하가 이어진다)
    stage3Ms: 1400,      // "이제 결제해볼까?" 타이핑
    holdBeforeCartMs: 1300, // 마지막 문장이 끝난 뒤 카트 장면으로 넘어가기 전 머무는 시간
    inputGapMs: 500      // 한 단계가 끝난 직후 이 시간 동안은 스크롤을 무시 (관성 스크롤 방지)
  };
  const scene = document.querySelector('#intro');
  const track = scene?.closest('.intro-scroll-track');
  const world = scene?.querySelector('.intro-world');
  const data = window.INTRO_DROP;
  if (!scene || !track || !world || !data) return;

  const STAGE_W = 1440;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ramp = (x, a, b) => clamp((x - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const totalVh = TIMING.line3[1] + TIMING.cartGap + TIMING.cartFade;
  // 카트 장면: 첫 장면이 풀리기(totalVh) 직전 cartFade 만큼 앞에서부터 겹쳐 시작한다.
  const cartTrack = document.querySelector('.cart-scroll-track');
  const cartPin = cartTrack?.querySelector('.cart-pin-viewport');
  if (cartTrack) {
    const h = 100 + TIMING.cartFade + TIMING.cartHold, overlap = 100 + TIMING.cartFade;
    for (const u of ['vh', 'dvh']) { cartTrack.style.height = h + u; cartTrack.style.marginTop = -overlap + u; }
  }
  let cartState = 0, cartElapsed = 0; // 0: 아직 / 1: 재생 중 / 2: 끝
  const cartStartVh = () => TIMING.line3[1] + TIMING.cartGap;
  const cartY = () => track.getBoundingClientRect().top + scrollY + cartStartVh() * innerHeight / 100;
  function cartEnter() {
    if (!cartTrack) return;
    const f = cartState === 1 ? ease(clamp(cartElapsed / TIMING.cartMs)) :
      ease(clamp(-cartTrack.getBoundingClientRect().top / (TIMING.cartFade * innerHeight / 100)));
    put(cartPin, 'opacity', f.toFixed(3));
    put(cartPin, 'visibility', f > 0 ? 'visible' : 'hidden');
    put(cartPin, 'pointerEvents', f >= 1 ? 'auto' : 'none');
  }
  track.style.height = (100 + totalVh) + 'vh';
  track.style.height = (100 + totalVh) + 'dvh';

  // ---- 한글 타자: 자음 → 자음+모음 → 받침 순서로 한 글자씩 조립된다 ----
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function typingStates(text) {
    const states = [''];
    let done = '';
    for (const ch of text) {
      const code = ch.charCodeAt(0) - 0xAC00;
      if (code >= 0 && code <= 11171) {
        const L = Math.floor(code / 588), V = Math.floor((code % 588) / 28), T = code % 28;
        states.push(done + CHO[L]);
        states.push(done + String.fromCharCode(0xAC00 + (L * 21 + V) * 28));
        if (T) states.push(done + ch);
      } else states.push(done + ch);
      done += ch;
    }
    return states;
  }
  const lines = [['.intro-first', TIMING.line1], ['.intro-second', TIMING.line2], ['.intro-third', TIMING.line3]].map(([sel, range]) => {
    const el = scene.querySelector(sel);
    const full = el.textContent.trim();
    el.textContent = '';
    const hidden = document.createElement('span'); hidden.className = 'sr-only'; hidden.textContent = full;
    const typed = document.createElement('span'); typed.setAttribute('aria-hidden', 'true');
    const caret = document.createElement('span'); caret.className = 'caret'; caret.setAttribute('aria-hidden', 'true');
    el.append(hidden, typed, caret);
    return { el, typed, caret, range, states: typingStates(full), shown: -1, caretOn: null };
  });

  // ---- 문구류 ----
  const FPS = data.fps, FRAMES = data.frames;
  const basket = world.querySelector('.intro-basket');
  const items = data.items.map((it, i) => {
    const el = world.querySelector(`[data-item="${it.name}"]`);
    const K = it.k;
    el.style.width = (it.w * K) + 'px';
    el.style.height = (it.h * K) + 'px';
    return { el, it, start: data.dropStart[i], pre: `translate(${-it.c[0] * K}px,${-it.c[1] * K}px)` };
  });
  const put = (el, prop, val) => {
    const c = el._put || (el._put = {});
    if (c[prop] !== val) { c[prop] = val; el.style[prop] = val; }
  };

  let dropState = 0, dropElapsed = 0; // 0: 아직 / 1: 재생 중 / 2: 끝
  const DROP_SEC = (FRAMES - 1) / FPS;
  function render(P) {
    // 타이핑: 가장 마지막으로 시작한 줄에만 커서를 둔다
    let activeLine = -1;
    lines.forEach((ln, i) => {
      const [a, b] = ln.range;
      if (P >= a) activeLine = i;
      const idx = Math.floor(ramp(P, a, b) * (ln.states.length - 1) + 1e-6);
      if (idx !== ln.shown) { ln.shown = idx; ln.typed.textContent = ln.states[idx]; }
    });
    lines.forEach((ln, i) => {
      const on = i === activeLine;
      if (on !== ln.caretOn) { ln.caretOn = on; ln.caret.style.display = on ? '' : 'none'; }
    });
    // 장바구니
    const bt = ease(ramp(P, TIMING.basket[0], TIMING.basket[1]));
    put(basket, 'opacity', bt.toFixed(3));
    put(basket, 'transform', `translateY(${((1 - bt) * 36).toFixed(1)}px)`);
    // 낙하: 스크롤 위치 → 구워둔 프레임 (프레임 사이는 보간)
    const f = clamp((dropState === 1 ? dropElapsed : dropState === 2 ? DROP_SEC : 0) / DROP_SEC) * (FRAMES - 1);
    const f0 = Math.floor(f), f1 = Math.min(f0 + 1, FRAMES - 1), k = f - f0;
    const time = f / FPS;
    for (const m of items) {
      const p = m.it.pose;
      const x = p[f0 * 3] + (p[f1 * 3] - p[f0 * 3]) * k;
      const y = p[f0 * 3 + 1] + (p[f1 * 3 + 1] - p[f0 * 3 + 1]) * k;
      const a = p[f0 * 3 + 2] + (p[f1 * 3 + 2] - p[f0 * 3 + 2]) * k;
      const born = dropState > 0 && time >= m.start;
      put(m.el, 'visibility', born ? 'visible' : 'hidden');
      put(m.el, 'opacity', born ? clamp((time - m.start) / .12).toFixed(2) : '0');
      put(m.el, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${a.toFixed(4)}rad) ${m.pre}`);
    }
  }

  // ---- 무대 크기: 장면 너비에 맞춰 1440 × 900 무대를 통째로 줄이고 늘린다 ----
  const cartScene = document.querySelector('#cart');
  function fit() {
    put(world, 'transform', `scale(${scene.clientWidth / STAGE_W})`);
    // 카트 장면: 화면이 장면보다 넓으면 그만큼 분홍 패널을 오른쪽으로 민다
    if (cartPin && cartScene) cartScene.style.setProperty('--cart-shift', Math.max(0, cartPin.clientWidth - cartScene.offsetWidth) + 'px');
  }

  // ---- 단계 재생: 스크롤(휠·터치·키) 한 번에 한 단계가 영상처럼 끝까지 재생된다 ----
  // 1) 첫 두 문장 타이핑  2) 장바구니 등장 + 문구류 낙하  3) "이제 결제해볼까?" 타이핑  4) 카트 장면으로 전환
  const STAGES = [
    { from: 0, to: TIMING.line2[1], ms: TIMING.stage1Ms },
    { from: TIMING.line2[1], to: TIMING.drop[0], ms: TIMING.stage2Ms, drop: true },
    { from: TIMING.line3[0], to: TIMING.line3[1], ms: TIMING.stage3Ms }
  ];
  const lockCls = document.documentElement.classList;
  let P = 0, stageIdx = 0, cur = null, raf = 0, last = 0, endAt = performance.now() + 400;
  function finishStage() {
    P = cur.st.to; cur = null; stageIdx++; endAt = performance.now();
  }
  function finishAll() {
    // 새로고침·중간 위치로 들어온 경우: 재생 없이 완성된 모습
    P = TIMING.line3[1]; cur = null; stageIdx = 4; dropState = 2; cartState = 2;
    lockCls.remove('intro-locked'); render(P); cartEnter();
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, Math.max(.001, (now - (last || now - 16)) / 1000)); last = now;
    if (cur) {
      if (cur.dropping) {
        dropElapsed += dt * TIMING.dropSpeed;
        if (dropElapsed >= DROP_SEC) { dropState = 2; finishStage(); }
      } else {
        cur.t += dt * 1000;
        const k = clamp(cur.t / cur.st.ms);
        P = cur.st.from + (cur.st.to - cur.st.from) * k;
        if (k >= 1) {
          if (cur.st.drop) { cur.dropping = true; dropState = 1; dropElapsed = 0; } else finishStage();
        }
      }
    } else if (cartState === 1) {
      cartElapsed += dt * 1000;
      if (cartElapsed >= TIMING.cartMs) {
        cartState = 2; stageIdx = 4;
        scrollTo(0, cartY() + TIMING.cartFade * innerHeight / 100);   // 잠금은 그대로: 결제하기 버튼을 눌러야 다음 장면으로 간다
      }
    }
    render(P); cartEnter();
    if (cur || cartState === 1) raf = requestAnimationFrame(frame); else last = 0;
  }
  function advance() {
    if (cur || cartState === 1 || stageIdx >= 4) return;
    if (performance.now() - endAt < (stageIdx === 3 ? TIMING.holdBeforeCartMs : TIMING.inputGapMs)) return; // 관성 스크롤로 다음 단계가 바로 시작되지 않게
    if (stageIdx < 3) cur = { st: STAGES[stageIdx], t: 0, dropping: false };
    else {
      lockCls.remove('intro-locked'); scrollTo(0, cartY()); lockCls.add('intro-locked');
      cartState = 1; cartElapsed = 0;
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  const isLocked = () => stageIdx < 4;
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented) return;
    if (stageIdx >= 4) { if (e.deltaY < 0 && scrollY <= minY() + 1 && e.cancelable && !cartScene?.classList.contains('cart--browse')) e.preventDefault(); return; } // 팝업 안에서는 위·아래 스크롤 모두 허용
    if (!isLocked()) return;
    if (e.deltaY > 0) { if (e.cancelable) e.preventDefault(); advance(); }
    else if (e.deltaY < 0 && e.cancelable) e.preventDefault();
  }, { passive: false });
  let touchY;
  addEventListener('touchstart', e => { touchY = e.touches.length === 1 ? e.touches[0].clientY : undefined; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!isLocked() || e.touches.length !== 1 || touchY === undefined) return;
    if (e.cancelable) e.preventDefault();
    if (e.touches[0].clientY < touchY - 8) { touchY = e.touches[0].clientY; advance(); }
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!isLocked() || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey ||
        e.target?.closest?.('input, textarea, select, button, a, [contenteditable="true"]')) return;
    if (['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key)) { e.preventDefault(); advance(); }
    else if (['ArrowUp', 'PageUp', 'Home'].includes(e.key)) e.preventDefault();
  });
  // 카트 장면으로 넘어간 뒤에는 위로 스크롤해도 첫 장면으로 돌아가지 않는다 (카트가 완전히 보이는 위치가 맨 위 한계).
  const minY = () => window.__rpActive ? -1e9 : cartY() + TIMING.cartFade * innerHeight / 100;
  addEventListener('scroll', () => {
    if (stageIdx < 4 || window.__rpActive) return;
    if (scrollY < minY() - 1) scrollTo(0, minY());
    cartEnter();
  }, { passive: true });
  addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(scene);
  fit();
  if (scrollY > 2 || reduced.matches) finishAll();
  else {
    lockCls.add('intro-locked'); render(P); cartEnter();
    // 스크롤 없이 영상처럼 자동 재생: 한 단계가 끝나면 다음 단계를 스스로 시작한다
    const auto = setInterval(() => { if (stageIdx >= 4) return clearInterval(auto); advance(); }, 120);
  }
  addEventListener('load', () => { fit(); if (scrollY > 2 && stageIdx < 4 && !cur) finishAll(); });
  // 결제하기 클릭 → 흐렸던 카트가 선명해지고, "잠깐! 무료배송까지 3000원 남았어요!!" 박스가 뜬 뒤 '추가 상품 둘러보기' 버튼이 생긴다.
  const cta = cartScene?.querySelector('.cart-cta');
  cta?.addEventListener('click', () => {
    cartScene.classList.remove('cart--entry');
    cartScene.classList.add('cart--popup');
    lockCls.add('intro-locked');          // 이 장면에서는 버튼을 눌러야만 다음으로 넘어간다 (스크롤로는 안 넘어간다)
  });
  // 추가 상품 둘러보기 → 카트가 어두워지고 상품 선택 팝업이 뜬다. ×, '장바구니로 돌아가기', Esc로 닫는다.
  // 팝업이 열려 있는 동안에는 페이지가 아래로 스크롤되지 않게 잠근다 (팝업 안 스크롤만 동작)
  const openBrowse = () => { cartScene.classList.add('cart--browse'); lockCls.add('intro-locked'); };
  const closeBrowse = () => { if (!cartScene.classList.contains('cart--browse')) return; cartScene.classList.remove('cart--browse'); };
  cartScene?.querySelector('.cart-cta2')?.addEventListener('click', openBrowse);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeBrowse(); });
  window.__intro = { closeBrowse, openBrowse, TIMING, get progress() { return P; } };
})();
