// 좌표는 참고 아트보드(1286 × 804) 기준. 각 인물의 번호는 두 대형 사이에서도 같다.
(() => {
  // 연출 타이밍 (1000ms = 1초)
  const TIMING = {
    entranceMs: 4100, // 1,000명이 모이는 전체 시간 (작을수록 빠름)
    xDelayMs: 120,    // O 출발 후 X가 출발하기까지
    markSlideMs: 540, // 각 기호가 제자리까지 들어오는 시간
    splitMs: 2400,    // 인물이 두 그룹으로 이동하는 시간
    // 분리 이후: X 회색 → X 퇴장 → O 중앙 이동 (스크롤 한 번으로 시작, 시작 시점 기준)
    // (X 인물의 회색 변화는 O/X로 이동하는 동안 함께 일어난다 — splitMs)
    exitStartMs: 300,   // X 퇴장 시작 (회색으로 도착한 뒤 잠깐 머문다)
    exitMs: 1900,       // X 전원이 화면 밖으로 나가는 총 시간 (사람마다 출발이 조금씩 다름)
    centerStartMs: 2300,// O 중앙 이동 시작 (X가 거의 빠진 뒤)
    centerMs: 2400,     // O 전원이 중앙에 자리잡는 총 시간
    marksOutStartMs: 0, // O/X 기호가 바깥으로 되돌아 나가기 시작 (X 회색 처리와 동시)
    marksOutMs: 1500,   // O/X 기호가 완전히 사라지는 시간
    // 통계 장면: 흰색 레이어 → 질문 → 막대 → 막대 비율 이동 → 설명 문단
    veilStartMs: 5000,  // 흰색 레이어가 서서히 올라오기 시작 (O가 자리잡은 직후)
    veilMs: 1100,
    veilAlpha: .86,     // 흰색 레이어의 최종 진하기 (클수록 사람들이 더 흐려짐)
    questionStartMs: 5700, questionMs: 700,
    barStartMs: 6300, barFadeMs: 600,
    barMoveStartMs: 6700, barMoveMs: 1700, // 빨강:회색 비율이 움직이는 시간
    barStartRed: 50,    // 막대가 처음 나타날 때 빨강 비율(%) → 최종 73.5%
    paragraphStartMs: 7800, paragraphMs: 900,
    // 다음 장면(스크롤 한 번 더): 글자가 사라지고 흰색 레이어가 걷히며 O 735명만 남는다.
    // 이때 사람들은 애니메이션용 그림에서 정지된 벡터(SVG)로 바뀐다 (확대 장면 준비).
    revealTextMs: 700,
    revealVeilStartMs: 300, revealVeilMs: 1000,
    // 확대 장면: 스크롤 양(트랙 길이는 style.css의 .survey-scroll-track 높이)이 곧 확대 정도.
    // zoomSmoothSec가 클수록 멈출 때 더 오래 미끄러진다(영상처럼 부드럽게).
    zoomSmoothSec: .2,
    zoomGirlType: 72,     // 마지막에 혼자 남는 여자아이 인물 유형(번호)
    zoomGirlRow: 5, zoomGirlCol: 37, // 735명 덩어리에서 여자아이 자리 (75열 × 10행의 한가운데)
    zoomGirlHeight: .8,   // 전신 단계에서 여자아이가 차지하는 세로 비율
    // 확대 구간(0~1) 나누기: 0~zoomBodyEnd 전신까지 확대, ~zoomFaceEnd 얼굴까지 확대, 그 뒤 실루엣만 남는다.
    zoomBodyEnd: .64, zoomFaceEnd: .9,
    // 스크롤 구간(화면 높이의 %): 스크롤을 내리는 만큼만 진행되고, 올리면 거꾸로 돌아간다.
    // scrubVh: X 퇴장 + O 735명 중앙 이동 / zoomVh: 확대. 클수록 더 길게 내려야 하고 천천히 움직인다.
    // (브라우저의 실제 스크롤 위치와 1:1로 연결된다. 마우스 휠, 트랙패드, 스크롤바 드래그 모두 같다.)
    scrubVh: 300, zoomVh: 640,
    scrubSmoothSec: .12 // 스크롤을 따라가는 부드러움(작을수록 손에 붙는다)
  };
  const scene = document.querySelector('#survey');
  const crowd = scene?.querySelector('.survey-graphic-01');
  if (!crowd) return;
  const track = scene.closest('.survey-scroll-track');
  const stage = scene.parentElement;
  const marks = [...scene.querySelectorAll('.survey-mark')];
  const captions = [...scene.querySelectorAll('.survey-text-01, .survey-text-02')];
  const summary = scene.querySelector('.survey-summary');
  const stats = stage.querySelector('#statistics');
  const pick = sel => [...stats.querySelectorAll(sel)];
  const veil = stats.querySelector('.stats-veil');
  const questionEls = pick('.statistics-text-09, .statistics-text-10, .statistics-text-11');
  const barEls = pick('.statistics-graphic-01, .statistics-bar-outline, .statistics-bar-gray, .statistics-text-12, .statistics-text-13');
  const paragraphEls = pick('.statistics-text-01, .statistics-text-02, .statistics-text-03, .statistics-text-04, .statistics-text-05, .statistics-text-06, .statistics-text-07, .statistics-text-08');
  const grayBar = stats.querySelector('.statistics-bar-gray');
  const redPct = stats.querySelector('.statistics-text-12');
  const grayPct = stats.querySelector('.statistics-text-13');
  const FINAL_RED = 73.5;
  // 막대 시작 시 회색 칸 너비 배율: 빨강 barStartRed% 지점에서 시작 (SVG 좌표 286.6~1188.8, 회색 칸은 최종 약 909~1189)
  const GRAY_START_SCALE = (1188.8 - (286.6 + (1188.8 - 286.6) * TIMING.barStartRed / 100)) / (1188.8 - 909);
  // 살짝 지나쳤다가 제자리로 돌아오는 움직임 (t=1에서 정확히 1)
  const spring = t => t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(8 * t);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const art = scene.querySelector('#survey-result-art');
  const xmlns = 'http://www.w3.org/2000/svg';
  const figures = CROWD_ART.types.map(type => {
    const use = document.createElementNS(xmlns, 'use');
    use.setAttribute('href', '#crowd-type-' + type);
    art.append(use);
    return use;
  });
  const W = 1286, H = 804;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ramp = (x, a, b) => clamp((x - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  let startTime, entrance = 0, pending = 0;
  let comparisonStart;
  let complete = false;
  let revealStart, finished = false, staticFinal = false, offsetNow = 0;
  let zoom = 0, lastRender, girlId = -1, zoomMax = 20, zoomFocus = [643, 402];
  let viewBox = [0, 0, 1286, 804]; // 고정된 화면(창) 전체가 덮는 장면 좌표 영역
  let facePoint = [643, 402], faceOffset = [0, 0], faceScale = 80;
  // 라이브러리의 '여자아이 머릿속' 실루엣은 이 인물을 눈·귀 간격 기준 87.03배(1440×900 기준)로 키운 그림이다.
  // 얼굴 단계의 최종 화면이 그 실루엣과 정확히 겹치도록 화면 중앙에 오는 점과 배율을 계산한다.
  const SIL = { scale: 87.03, bun: [0.76, -26.48], stageBun: [799.1, 144.1], stageCenter: [720, 450] };
  const postDuration = TIMING.paragraphStartMs + TIMING.paragraphMs;
  // postElapsed는 '가상 시계'다: 앞부분(0~scrubSpan)은 스크롤 진행도 × scrubSpan, 이후 통계 장면은 실제 시간.
  const scrubSpan = TIMING.centerStartMs + TIMING.centerMs;
  let scrub = 0, scrubTarget = 0, scrubVel = 0, zoomVel = 0, statsStart;
  const trackVh = 100 + TIMING.scrubVh + TIMING.zoomVh;
  track.style.height = trackVh + 'vh';
  track.style.height = trackVh + 'dvh';
  // 스크롤 목표를 따라가는 2차 감쇠(처음엔 서서히 붙고, 멈출 땐 부드럽게 선다)
  function smoothDamp(cur, target, vel, smoothTime, dt) {
    const w = 2 / Math.max(.0001, smoothTime), x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
    const change = cur - target, tmp = (vel + w * change) * dt;
    return [target + (change + tmp) * e, (vel - w * tmp) * e];
  }
  // 같은 값을 다시 쓰지 않는다 (프레임마다 불필요한 스타일 갱신 방지)
  const put = (el, prop, val) => {
    const c = el._put || (el._put = {});
    if (c[prop] !== val) { c[prop] = val; el.style[prop] = val; }
  };
  const revealDuration = TIMING.revealVeilStartMs + TIMING.revealVeilMs;
  const splitStart = TIMING.xDelayMs + TIMING.markSlideMs;
  const comparisonDuration = splitStart + TIMING.splitMs;
  // 한 번 섞은 목적지 번호를 화면 크기가 바뀌거나 다시 스크롤해도 유지한다.
  const slots = figures.map((_, i) => i);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  // 이동이 끝나 정지 그림으로 바뀐 뒤에도 X 쪽 인물은 연한 회색을 유지한다.
  const grayFilter = document.createElementNS(xmlns, 'filter');
  grayFilter.id = 'crowd-gray';
  grayFilter.setAttribute('color-interpolation-filters', 'sRGB');
  const grayMatrix = document.createElementNS(xmlns, 'feColorMatrix');
  grayMatrix.setAttribute('type', 'matrix');
  grayMatrix.setAttribute('values', [0,1,2].map(() => '.0837 .1644 .0319 .72 0').join(' ') + ' 0 0 0 1 0');
  grayFilter.append(grayMatrix);
  art.prepend(grayFilter);
  const xLayer = document.createElementNS(xmlns, 'g');
  xLayer.setAttribute('filter', 'url(#crowd-gray)');
  art.append(xLayer);
  // 확대 장면용 층: O 735명(oLayer) 위에 여자아이(girlLayer)를 따로 올리고, 둘을 zoomLayer로 묶어 한 번에 확대한다.
  // 층 순서: 주변 사람들(oLayer) → 흰색 막(fadeRect, 주변을 흐리게) → 여자아이(girlLayer). 두 확대 층은 같은 변환을 쓴다.
  const zoomLayer = document.createElementNS(xmlns, 'g');
  const oLayer = document.createElementNS(xmlns, 'g');
  const girlZoomLayer = document.createElementNS(xmlns, 'g');
  const girlLayer = document.createElementNS(xmlns, 'g');
  const fadeRect = document.createElementNS(xmlns, 'rect');
  fadeRect.setAttribute('width', W); fadeRect.setAttribute('height', H);
  fadeRect.setAttribute('fill', '#fff'); fadeRect.style.display = 'none';
  zoomLayer.append(oLayer);
  girlZoomLayer.append(girlLayer);
  const silhouette = art.querySelector('#girl-silhouette');
  art.append(zoomLayer, fadeRect, girlZoomLayer, silhouette);
  // 정지 벡터 인물도 장면이 아니라 '창 전체'를 덮게 한다. (확대할 때 사이트 바깥 공간까지 쓴다)
  art.setAttribute('class', 'survey-art-wide');
  stage.append(art);
  // 여자아이는 735명 덩어리의 정중앙 자리의 사람이다. 처음부터 그 모습이라 확대 때 바뀌는 사람이 없다.
  girlId = slots.indexOf(TIMING.zoomGirlRow * 75 + TIMING.zoomGirlCol);
  CROWD_ART.types[girlId] = TIMING.zoomGirlType;
  // 주인공 말고는 비슷한 여자아이가 보이지 않도록: 같은 유형은 모두 바꾸고, 주인공 주변(가로 ±12칸, 세로 ±3줄)에서는 올림머리 유형도 다른 인물로 바꾼다.
  {
    const SIMILAR = new Set([21, 40, 53, 57, 61, 65, 67, 70, 72, 78, 79, 81, 86]);
    const OTHERS = [20, 22, 23, 24, 30, 33, 42, 47, 62, 66, 73, 75, 84, 76, 17, 55, 87, 69, 18, 49, 50, 35, 60];
    const gr = TIMING.zoomGirlRow, gc = TIMING.zoomGirlCol;
    CROWD_ART.types.forEach((t, i) => {
      if (i === girlId) return;
      const r = Math.floor(slots[i] / 75), c = slots[i] % 75;
      const near = Math.abs(r - gr) <= 3 && Math.abs(c - gc) <= 12;
      if (t === TIMING.zoomGirlType || (near && SIMILAR.has(t))) { CROWD_ART.types[i] = OTHERS[(i * 7 + 3) % OTHERS.length]; figures[i].setAttribute('href', '#crowd-type-' + CROWD_ART.types[i]); }
    });
    // 주인공 바로 양옆 두 명씩은 서로 다른 인물로 (좌우가 대칭으로 같아 보이지 않게)
    [[-2, 18], [-1, 66], [1, 87], [2, 35]].forEach(([d, t]) => {
      const id = slots.indexOf(gr * 75 + gc + d);
      if (id < 0 || id === girlId) return;
      CROWD_ART.types[id] = t;
      figures[id].setAttribute('href', '#crowd-type-' + t);
    });
  }
  figures[girlId].setAttribute('href', '#crowd-type-' + TIMING.zoomGirlType);
  figures.forEach((fig, i) => {
    (i === girlId ? girlLayer : slots[i] >= 735 ? xLayer : oLayer).append(fig);
  });
  const culled = new Uint8Array(figures.length);
  let renderer;
  let visible = false, pinned = false;
  let lastTop = track.getBoundingClientRect().top;
  let rendererReady = false;
  let people = [];
  let lastSize = [0, 0, 0, 0], lastRenderer;
  function measure() {
    const bounds = scene.getBoundingClientRect();
    const pinSize = stage.parentElement.getBoundingClientRect();
    // 장면·창 크기와 렌더러가 그대로면 다시 계산하지 않는다 (캔버스가 지워져 깜빡이는 것 방지)
    if (people.length && renderer === lastRenderer && lastSize.every((v, i) =>
        Math.abs(v - [bounds.width, bounds.height, pinSize.width, pinSize.height][i]) < .5)) {
      syncPosition();
      return;
    }
    lastSize = [bounds.width, bounds.height, pinSize.width, pinSize.height];
    lastRenderer = renderer;
    const box = crowd.getBoundingClientRect();
    const ratio = W / bounds.width;
    // 그리는 캔버스는 장면이 아니라 '고정된 화면 전체(창)'를 덮는다.
    // 그래서 사람들이 장면 가장자리가 아니라 실제 사이트(창) 바깥에서 들어오고, 창 바깥으로 나간다.
    const pin = stage.parentElement.getBoundingClientRect();
    const view = [(pin.left - bounds.left) * ratio, (pin.top - bounds.top) * ratio, pin.width * ratio, pin.height * ratio];
    if (renderer) {
      const density = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / (pin.width * pin.height))));
      const cv = renderer.canvas;
      cv.style.left = (pin.left - bounds.left) + 'px';
      cv.style.top = (pin.top - bounds.top) + 'px';
      cv.style.width = pin.width + 'px';
      cv.style.height = pin.height + 'px';
      cv.width = Math.max(1, Math.round(pin.width * density));
      cv.height = Math.max(1, Math.round(pin.height * density));
      renderer.setView(view);
    }
    viewBox = view;
    art.setAttribute('viewBox', view.join(' '));
    art.style.left = (pin.left - bounds.left) + 'px';
    art.style.top = (pin.top - bounds.top) + 'px';
    art.style.width = pin.width + 'px';
    art.style.height = pin.height + 'px';
    for (const [k, v] of [['x', view[0]], ['y', view[1]], ['width', view[2]], ['height', view[3]]]) fadeRect.setAttribute(k, v);
    const edge = { left: view[0], right: view[0] + view[2], bottom: view[1] + view[3] };
    const scale = Math.min(box.width / 822.11, box.height / 626.8);
    const left = (box.left - bounds.left + (box.width - 822.11 * scale) / 2) * ratio;
    const top = (box.top - bounds.top + (box.height - 626.8 * scale) / 2) * ratio;
    // 두 대형 모두 같은 SVG 좌표계의 인물 크기와 중심 간 간격을 사용한다.
    const gridScale = scale * ratio;
    const stepX = 16.51 * gridScale, stepY = 31.52 * gridScale;
    const groupLeft = (W - 74 * stepX) / 2;
    people = Array.from({ length: 1000 }, (_, id) => {
      const row = Math.floor(id / 50), col = id % 50;
      const footX = 6.56 + col * 16.51, footY = 27.95 + row * 31.52;
      const slot = slots[id];
      const local = slot < 735 ? slot : slot - 735;
      const noise = salt => {
        const n = Math.sin(id * 31.71 + salt * 83.21) * 43758.5453;
        return n - Math.floor(n);
      };
      const bottom = noise(1) < .25;
      const finalX = groupLeft + (local % 75) * stepX;
      const isX = slot >= 735;
      return { type: CROWD_ART.types[id], isX, rate: 10 + noise(9) * 4,
        startX: bottom ? edge.left + noise(2) * (edge.right - edge.left) : (col + noise(3) * 12 < 31 ? edge.left - 25 : edge.right + 25),
        startY: bottom ? edge.bottom + 36 : H * (.28 + .72 * noise(4)),
        gridX: left + footX * scale * ratio, gridY: top + footY * scale * ratio,
        gridScale, finalX,
        finalY: (slot < 735 ? 81 : 541) + Math.floor(local / 75) * stepY,
        // X: 바깥쪽으로 살짝 벌어지며 아래 화면 밖으로 / O: 735명 덩어리의 중심이 화면 정중앙
        exitX: finalX + (finalX < W / 2 ? -1 : 1) * noise(10) * 120,
        exitY: edge.bottom + 60,
        centerY: H / 2 + 13.5 * gridScale - 4.5 * stepY + Math.floor(local / 75) * stepY,
        delay: noise(5), walkFraction: (1650 + noise(8) * 1500) / 4100, phase: noise(6) * 8, stride: 19 + noise(7) * 8 };
    });
    people.forEach((p,i) => figures[i].setAttribute('transform',
      'translate('+p.finalX+' '+(staticFinal ? p.centerY : p.finalY)+') scale('+p.gridScale+')'));
    focusGirl();
    renderer?.configure(people);
    syncPosition();
  }

  // 확대의 목적지(여자아이의 몸 중심)와 마지막 배율을 계산한다.
  function focusGirl() {
    const p = people[girlId], gs = p.gridScale;
    let bb;
    try { bb = figures[girlId].getBBox(); } catch (e) { /* 아직 그려지지 않은 경우 */ }
    if (!bb || !bb.height) bb = { x: -6.5, y: -27.5, width: 13, height: 28 };
    zoomFocus = [p.finalX + (bb.x + bb.width / 2) * gs, p.centerY + (bb.y + bb.height / 2) * gs];
    zoomMax = Math.max(2, (TIMING.zoomGirlHeight * H) / (bb.height * gs));
    // 얼굴 단계: 실루엣과 같은 크기(art 좌표 = 1440×900 기준 × 1286/1440)가 되는 배율과 화면 중앙에 올 점
    const q = [SIL.bun[0] + (SIL.stageCenter[0] - SIL.stageBun[0]) / SIL.scale,
               SIL.bun[1] + (SIL.stageCenter[1] - SIL.stageBun[1]) / SIL.scale];
    facePoint = [p.finalX + gs * q[0], p.centerY + gs * q[1]];
    faceScale = SIL.scale * (W / 1440) / gs;
    faceOffset = [zoomMax * (facePoint[0] - zoomFocus[0]), zoomMax * (facePoint[1] - zoomFocus[1])];
  }
  // z: 0(확대 전) ~ 1(여자아이만 크게). 배율은 지수적으로 늘려 확대 속도가 일정하게 느껴지게 한다.
  function applyZoom(z) {
    const zb = TIMING.zoomBodyEnd, zf = TIMING.zoomFaceEnd;
    const zA = ramp(z, 0, zb);               // 전신까지(0~1)
    let s, fx, fy;
    if (z <= zb) {
      s = Math.pow(zoomMax, zA);
      // 여자아이를 제자리에 둔 채 그 점을 기준으로 확대하면서, 그 아이가 화면 중앙으로 서서히 들어오게 한다.
      const c = ramp(zA, 0, .85), centered = c * c * (3 - 2 * c);
      const w = 1 - (1 - centered) / s;
      fx = W / 2 + (zoomFocus[0] - W / 2) * w;
      fy = H / 2 + (zoomFocus[1] - H / 2) * w;
    } else {
      // 얼굴까지: 배율을 계속 키우면서 얼굴 중심점이 화면 한가운데로 들어온다.
      const t = ramp(z, zb, zf), e = t * t * (3 - 2 * t);
      s = zoomMax * Math.pow(faceScale / zoomMax, t);
      fx = facePoint[0] - faceOffset[0] * (1 - e) / s;
      fy = facePoint[1] - faceOffset[1] * (1 - e) / s;
    }
    const tf = 'translate(' + W / 2 + ' ' + H / 2 + ') scale(' + s + ') translate(' + (-fx) + ' ' + (-fy) + ')';
    zoomLayer.setAttribute('transform', tf);
    girlZoomLayer.setAttribute('transform', tf);
    // 주변 사람들은 흰색 막으로 서서히 가려진다. (그룹 투명도보다 가볍고 깜빡임이 없다)
    const t1 = ramp(zA, .55, .9), fade = t1 * t1 * (3 - 2 * t1);
    fadeRect.setAttribute('opacity', fade);
    fadeRect.style.display = fade > 0 ? '' : 'none';
    oLayer.style.display = fade >= .999 ? 'none' : '';
    // 마지막: 얼굴의 색과 표정이 사라지고 같은 모양의 실루엣만 남는다. (다음 장면의 바탕)
    const t2 = ramp(z, zf, 1), sil = t2 * t2 * (3 - 2 * t2);
    silhouette.style.opacity = sil;
    silhouette.style.display = sil > 0 ? '' : 'none';
    girlZoomLayer.style.display = sil >= .999 ? 'none' : '';
    if (fade >= .999) return;
    // 확대하면 화면 밖으로 나간 사람은 그리지 않는다.
    people.forEach((p, i) => {
      if (p.isX || i === girlId) return;
      const sx = W / 2 + s * (p.finalX - fx), sy = H / 2 + s * (p.centerY - fy), g = s * p.gridScale;
      const hide = sx + 10 * g < viewBox[0] || sx - 10 * g > viewBox[0] + viewBox[2] ||
        sy + 3 * g < viewBox[1] || sy - 30 * g > viewBox[1] + viewBox[3] ? 1 : 0;
      if (hide !== culled[i]) { culled[i] = hide; figures[i].style.display = hide ? 'none' : ''; }
    });
  }

  // 정지된 벡터 인물을 최종 모습(O 735명만, 화면 중앙)으로 맞춘다.
  function applyStaticFinal() {
    if (staticFinal) return;
    staticFinal = true;
    people.forEach((p, i) => {
      if (!p.isX) figures[i].setAttribute('transform',
        'translate('+p.finalX+' '+p.centerY+') scale('+p.gridScale+')');
    });
    xLayer.style.display = 'none';
  }
  function requestPaint() {
    if (!pending) pending = requestAnimationFrame(render);
  }
  function render(now) {
    pending = 0;
    if (!visible) return;
    const dt = Math.min(.05, lastRender === undefined ? .016 : (now - lastRender) / 1000);
    lastRender = now;
    const trackRect = track.getBoundingClientRect();
    const vh = window.innerHeight / 100, scrubPx = TIMING.scrubVh * vh, zoomPx = TIMING.zoomVh * vh;
    offsetNow = -trackRect.top;
    if (entrance < 1) {
      if (startTime === undefined) {
        if (!pinned || (!rendererReady && !reduced.matches)) return;
        startTime = now;
      }
      entrance = reduced.matches || !renderer ? 1 : clamp((now-startTime)/Math.max(1,TIMING.entranceMs));
    }

    const elapsed = comparisonStart === undefined ? 0 :
      reduced.matches || !renderer ? comparisonDuration : Math.max(0, now - comparisonStart);
    const layer = (from, to) => ease(ramp(elapsed, from, to));
    const split = ramp(elapsed, splitStart, comparisonDuration);
    complete = split === 1;
    // 스크롤로 조작하는 구간: 스크롤 위치가 목표(scrubTarget)이고, 화면은 그것을 부드럽게 따라간다.
    if (complete) {
      const instant = reduced.matches || !renderer;
      scrubTarget = statsStart !== undefined || instant ? 1 : offsetNow >= scrubPx - 2 ? 1 : clamp(offsetNow / (scrubPx - 2)); // 끝에서 2px 이내면 끝난 것으로 본다(소수점 스크롤 위치에서 멈춰 통계가 안 뜨던 문제)
      if (instant) { scrub = scrubTarget; scrubVel = 0; }
      else [scrub, scrubVel] = smoothDamp(scrub, scrubTarget, scrubVel, TIMING.scrubSmoothSec, dt);
      if (Math.abs(scrubTarget - scrub) < .0005) { scrub = scrubTarget; scrubVel = 0; }
      if (scrub >= 1 && statsStart === undefined) statsStart = now;
    }
    const postElapsed = !complete ? 0 :
      reduced.matches || !renderer ? postDuration :
      scrub < 1 ? scrub * scrubSpan : scrubSpan + Math.max(0, now - statsStart);
    // O/X 기호: 들어왔던 길(O는 왼쪽 위, X는 오른쪽 아래)로 되돌아 나가며 사라진다.
    const markOut = ease(ramp(postElapsed, TIMING.marksOutStartMs, TIMING.marksOutStartMs + TIMING.marksOutMs));
    captions.forEach(el => put(el, 'opacity', 1 - layer(0, 430)));
    marks.forEach((el, i) => {
      const begin = i * TIMING.xDelayMs;
      const amount = layer(begin, begin + TIMING.markSlideMs) * (1 - markOut);
      const shift = (1 - amount) * (i ? 1 : -1);
      put(el, 'visibility', comparisonStart !== undefined && elapsed >= begin && markOut < 1 ? 'visible' : 'hidden');
      put(el, 'opacity', markOut > 0 ? .157 * (1 - ramp(markOut, .5, 1)) : '');
      put(el, 'transform', 'translate(' + shift * 105 + '%, ' + shift * 24 + '%)');
    });
    const post = [
      0,
      ramp(postElapsed, TIMING.exitStartMs, TIMING.exitStartMs + TIMING.exitMs),
      ramp(postElapsed, TIMING.centerStartMs, TIMING.centerStartMs + TIMING.centerMs)
    ];
    const revealElapsed = revealStart === undefined ? 0 :
      reduced.matches || !renderer ? revealDuration : Math.max(0, now - revealStart);
    const revealing = revealElapsed > 0;
    finished = revealStart !== undefined && revealElapsed >= revealDuration;
    updateLock();
    // 확대: 중앙 이동 구간(scrubPx) 다음부터의 스크롤 위치가 목표, 화면은 그 목표를 부드럽게 따라간다.
    const zoomTarget = finished ? clamp((offsetNow - scrubPx) / zoomPx) : 0;
    if (reduced.matches) zoom = zoomTarget;
    else [zoom, zoomVel] = smoothDamp(zoom, zoomTarget, zoomVel, TIMING.zoomSmoothSec, dt);
    if (Math.abs(zoomTarget - zoom) < .0004) { zoom = zoomTarget; zoomVel = 0; }
    if (finished || zoom > 0) applyZoom(zoom);
    const showGrid = entrance === 1 && split === 0;
    // 마지막 장면에서는 움직이는 그림 대신 정지된 벡터 인물만 쓴다.
    const moving = entrance < 1 || (split > 0 && split < 1) || (postElapsed > 0 && !revealing);
    put(crowd, 'visibility', showGrid ? 'visible' : 'hidden');
    put(art, 'visibility', split === 1 && (postElapsed === 0 || !renderer || revealing) ? 'visible' : 'hidden');
    if (revealing || (!renderer && postElapsed > 0)) applyStaticFinal();
    if (renderer) {
      put(renderer.canvas, 'visibility', moving ? 'visible' : 'hidden');
      if (moving) renderer.draw(entrance,split,(now-startTime)/1000,post);
    }
    // 통계 장면: 남은 735명 위로 흰색 레이어가 깔리고, 질문·막대·문단이 차례로 나타난다.
    const fadeIn = (from, ms) => ease(ramp(postElapsed, from, from + ms));
    // 다음 장면: 글자는 먼저, 흰색 레이어는 조금 늦게 사라진다.
    const textOut = 1 - ease(ramp(revealElapsed, 0, TIMING.revealTextMs));
    const veilOut = 1 - ease(ramp(revealElapsed, TIMING.revealVeilStartMs, TIMING.revealVeilStartMs + TIMING.revealVeilMs));
    put(stats, 'opacity', postElapsed > TIMING.veilStartMs && !finished ? 1 : 0);
    if (postElapsed > TIMING.veilStartMs) {
      put(veil, 'opacity', TIMING.veilAlpha * fadeIn(TIMING.veilStartMs, TIMING.veilMs) * veilOut);
      const q = fadeIn(TIMING.questionStartMs, TIMING.questionMs) * textOut;
      questionEls.forEach(el => put(el, 'opacity', q));
      const bar = fadeIn(TIMING.barStartMs, TIMING.barFadeMs) * textOut;
      barEls.forEach(el => put(el, 'opacity', bar));
      const para = fadeIn(TIMING.paragraphStartMs, TIMING.paragraphMs) * textOut;
      paragraphEls.forEach(el => put(el, 'opacity', para));
      // 빨강:회색 비율이 움직이다 최종 73.5 : 26.5로 자리잡는다.
      const v = spring(ramp(postElapsed, TIMING.barMoveStartMs, TIMING.barMoveStartMs + TIMING.barMoveMs));
      put(grayBar, 'transform', 'scaleX(' + (GRAY_START_SCALE + (1 - GRAY_START_SCALE) * v) + ')');
      const red = TIMING.barStartRed + (FINAL_RED - TIMING.barStartRed) * v;
      const redText = red.toFixed(1) + '%', grayText = (100 - red).toFixed(1) + '%';
      if (redPct.textContent !== redText) redPct.textContent = redText;
      if (grayPct.textContent !== grayText) grayPct.textContent = grayText;
    }
    const message = split === 1 ? '있다 735명, 없다 265명' : '';
    if (summary.textContent !== message) summary.textContent = message;
    if ((startTime !== undefined && entrance < 1) ||
        (comparisonStart !== undefined && elapsed < comparisonDuration) ||
        (complete && (scrub !== scrubTarget || (statsStart !== undefined && postElapsed < postDuration))) ||
        (revealStart !== undefined && revealElapsed < revealDuration) ||
        zoom !== zoomTarget) requestPaint();
  }

  track.classList.add('is-interactive');
  const atlas = new Image();
  function install(next) {
    renderer = next;
    rendererReady = true;
    if (renderer) {
      const layer = renderer.canvas;
      layer.className = 'survey-walk-canvas';
      layer.style.visibility = 'hidden';
      layer.setAttribute('aria-hidden', 'true');
      stage.append(layer); // 장면 밖(창 전체)을 덮어야 해서 장면이 아닌 스테이지에 붙인다.
      layer.addEventListener('webglcontextlost', () => {
        layer.remove();
        install(canvasRenderer(document.createElement('canvas'), atlas));
      }, {once:true});
    }
    measure();
    requestPaint();
  }
  atlas.onload = () => {
    try {
      install(createCrowdRenderer(atlas));
    } catch {
      install(canvasRenderer(document.createElement('canvas'), atlas));
    }
  };
  atlas.onerror = () => install(null);
  if (!reduced.matches) atlas.src = CROWD_ART.image;
  else rendererReady = true;
  measure();
  crowd.style.visibility = 'hidden';
  // 조작 구간(X 퇴장·O 중앙 이동)과 확대 구간은 브라우저의 기본 스크롤을 그대로 쓴다.
  // 입장·분리·통계·글자 사라짐처럼 시간으로 진행되는 단계에서만 스크롤을 잠근다.
  function isScrubPhase() {
    return complete && statsStart === undefined && offsetNow < TIMING.scrubVh * window.innerHeight / 100 - 2;
  }
  function isLocked() { return pinned && !finished && !isScrubPhase(); }
  function updateLock() {
    document.documentElement.classList.toggle('survey-locked', isLocked());
  }
  // 각 단계에서 스크롤할 수 있는 범위를 벗어나면(스크롤바, 관성 스크롤, PageDown) 경계로 되돌린다.
  function syncPosition(fromScroll = false) {
    const rect = track.getBoundingClientRect();
    const wasPinned = pinned;
    pinned = rect.top <= 0.5 && rect.bottom > 0;
    visible = rect.top < window.innerHeight && rect.bottom > 0;
    offsetNow = -rect.top;
    const scrubPx = TIMING.scrubVh * window.innerHeight / 100;
    let min = -Infinity, max = Infinity;
    if (!finished) {
      if (!complete) max = 0;
      else if (statsStart !== undefined) min = max = scrubPx;
      else max = scrubPx;
    }
    if ((offsetNow > max + 0.5 && (wasPinned || lastTop > 0 || visible)) || (pinned && offsetNow < min - 0.5)) {
      const anchor = window.scrollY + rect.top;
      window.scrollTo({ top: anchor + Math.min(Math.max(offsetNow, min), max), behavior: 'instant' });
      pinned = visible = true;
      if (fromScroll && wasPinned) advance();
    }
    lastTop = rect.top;
    updateLock();
  }
  function startComparison() {
    if (pinned && !complete && entrance === 1 && comparisonStart === undefined) {
      comparisonStart = performance.now();
      requestPaint();
    }
  }
  function startReveal() {
    // 통계 장면이 끝난 뒤 0.5초가 지나야 시작 (관성 스크롤 방지)
    if (pinned && statsStart !== undefined && revealStart === undefined &&
        performance.now() - statsStart >= postDuration - scrubSpan + 500) {
      revealStart = performance.now();
      requestPaint();
    }
  }
  // 시간으로 진행되는 단계는 스크롤 한 번으로 시작한다:
  // 분리(시간) → X 퇴장·O 중앙 이동(스크롤 위치) → 통계 장면(시간) → 글자·흰색 레이어 사라짐(시간) → 확대(스크롤 위치)
  function advance() {
    if (comparisonStart === undefined) startComparison();
    else if (statsStart !== undefined) startReveal();
  }
  const unlockUp = () => document.documentElement.classList.remove('survey-locked');
  function lockedDown(event) {
    if (event.cancelable) event.preventDefault();
    advance();
  }
  function lockedUp(event) {
    if (!complete && comparisonStart === undefined) unlockUp();
    else if (event.cancelable) event.preventDefault();
  }
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.defaultPrevented || !isLocked()) return;
    if (event.deltaY > 0) lockedDown(event);
    else if (event.deltaY < 0) lockedUp(event);
  }, { passive: false });
  let touchY;
  window.addEventListener('touchstart', event => {
    touchY = event.touches.length === 1 ? event.touches[0].clientY : undefined;
  }, { passive: true });
  window.addEventListener('touchmove', event => {
    if (event.touches.length !== 1) { touchY = undefined; return; }
    const y = event.touches[0].clientY;
    if (isLocked() && touchY !== undefined) {
      if (y < touchY) lockedDown(event);
      else if (y > touchY) lockedUp(event);
    }
    touchY = y;
  }, { passive: false });
  window.addEventListener('keydown', event => {
    if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || !isLocked() ||
        event.target?.closest?.('input, textarea, select, button, a, [contenteditable="true"]')) return;
    if (['ArrowDown', 'PageDown', ' ', 'End'].includes(event.key)) lockedDown(event);
    else if (['ArrowUp', 'PageUp', 'Home'].includes(event.key)) lockedUp(event);
  });
  window.addEventListener('scroll', () => {
    syncPosition(true);
    requestPaint();
  }, { passive: true });
  new ResizeObserver(() => { measure(); requestPaint(); }).observe(stage);
  reduced.addEventListener('change', () => {
    if (!reduced.matches && !atlas.src) atlas.src = CROWD_ART.image;
    requestPaint();
  });
  requestPaint();
})();
