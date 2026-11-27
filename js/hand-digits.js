/* 크레용으로 쓴 듯한 손글씨 숫자 (+ 와 0~9). 획마다 pathLength=1 이라 stroke-dashoffset 으로 "써지는" 애니메이션을 줄 수 있다. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  // 60 x 100 상자, 획 목록. 살짝 기울여 쓴다.
  const G = {
    '+': ['M6 48 C22 46 38 46 56 44', 'M30 14 C29 38 30 64 28 86'],
    '0': ['M32 5 C12 3 5 30 5 54 C5 80 16 98 32 97 C50 96 56 70 56 46 C56 22 48 4 30 7'],
    '1': ['M12 26 C20 20 28 12 36 5', 'M36 5 C35 36 36 68 34 98'],
    '2': ['M7 26 C9 8 38 0 49 18 C58 36 30 62 6 96', 'M6 95 C22 94 38 95 56 93'],
    '3': ['M8 13 C26 -2 52 8 47 28 C43 44 28 47 20 47', 'M20 47 C42 46 57 62 52 80 C46 100 16 102 4 85'],
    '4': ['M40 4 C28 28 16 48 5 66', 'M5 66 C22 65 40 66 57 64', 'M43 28 C43 54 44 76 42 98'],
    '5': ['M50 7 C36 6 24 7 14 7', 'M14 7 C13 22 11 34 9 46', 'M9 46 C34 36 57 52 51 76 C46 96 18 100 4 86'],
    '6': ['M46 8 C24 6 8 32 6 64 C4 96 24 102 40 95 C58 87 55 56 36 52 C22 50 8 62 6 72'],
    '7': ['M6 9 C22 8 38 8 54 7', 'M54 7 C44 36 32 66 21 98'],
    '8': ['M30 48 C8 40 12 8 32 6 C54 6 52 38 30 48 C6 58 4 96 30 98 C56 98 58 62 30 48'],
    '9': ['M49 36 C42 6 10 8 8 30 C6 52 34 58 48 40', 'M49 36 C54 66 42 92 14 98']
  };
  const ADV = 56, XS = 0.96;      // 글자 간격
  function defs(svg) {
    if (svg.querySelector('#crayon')) return;
    const d = document.createElementNS(NS, 'defs');
    d.innerHTML = `<filter id="crayon" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="6.5" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 2.35" result="grain"/>
      <feComposite in="d" in2="grain" operator="in"/>
    </filter>`;
    svg.appendChild(d);
  }
  // text: '+4500' 같은 문자열. 반환: 글 전체 폭/높이(상자 단위)와 획 목록
  function build(text) {
    const strokes = [];
    let x = 0;
    for (const ch of text) {
      const gl = G[ch]; if (!gl) continue;
      for (const d of gl) strokes.push({ d, dx: x });
      x += ADV;
    }
    return { strokes, w: x - 4, h: 100 };
  }
  // svg 안에 <g> 로 그려 넣는다: x,y 는 왼쪽 위, height 는 글자 높이(svg 단위)
  // 같은 글자는 늘 같은 모양이 되도록 숫자로 시드를 만든 난수
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wobble = (d, r, amp) => d.replace(/-?\d+(\.\d+)?/g, n => (parseFloat(n) + (r() - .5) * 2 * amp).toFixed(1));
  function draw(svg, text, x, y, height, color) {
    defs(svg);
    const b = build(text), s = height / 100, r = rng(7 + text.length * 131 + text.charCodeAt(text.length - 1));
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `translate(${x} ${y}) scale(${s * XS} ${s}) rotate(-3 0 50) skewX(-8)`);
    g.setAttribute('filter', 'url(#crayon)');
    g.style.opacity = '0';
    const paths = [];
    for (const st of b.strokes) {
      const grp = document.createElementNS(NS, 'g');
      grp.setAttribute('transform', `translate(${st.dx + (r() - .5) * 5} ${(r() - .5) * 6}) rotate(${((r() - .5) * 7).toFixed(1)} 30 50)`);
      // 크레용을 두 번 겹쳐 눌러 쓴 것처럼: 굵기와 위치가 살짝 다른 두 획
      const pair = [];
      for (const [w, o] of [[11, 0], [7, 1.4]]) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', wobble(st.d, r, 2.2)); p.setAttribute('transform', `translate(${o} ${o * .6})`);
        p.setAttribute('fill', 'none'); p.setAttribute('stroke', color || '#ff1542');
        p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
        p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1 2'; p.style.strokeDashoffset = '1'; p.style.opacity = '0';
        grp.appendChild(p); pair.push(p);
      }
      g.appendChild(grp); paths.push(pair);
    }
    svg.appendChild(g);
    return { g, paths, width: b.w * s * XS, height };
  }
  // 진행도 t(0~1)만큼 써 내려간다 (아직 시작 안 한 획은 점도 보이지 않게 숨긴다)
  function progress(h, t) {
    const n = h.paths.length;
    h.g.style.opacity = t > 0 ? '1' : '0';
    h.paths.forEach((pair, i) => {
      const v = Math.min(1, Math.max(0, t * n - i));
      pair.forEach(p => { p.style.strokeDashoffset = String(1 - v); p.style.opacity = v > 0 ? '1' : '0'; });
    });
  }
  window.__hand = { draw, progress };
})();
