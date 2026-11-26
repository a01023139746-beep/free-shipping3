영수증 교체 수정본
압축을 풀고 폴더 전체를 VS Code에서 열어 index.html을 Live Server로 실행하세요.
한글 SVG 파일명 유지. 무료배송 금액은 HTML의 receipt-price 항목에서 개별 수정 가능합니다.
금액은 크레파스 6,000원 추가 예시이며 JavaScript 자동 계산은 아직 없습니다.
도입 화면 포함, 나머지 기존 11개 화면 유지.


[추가 정리] 폴더 구조와 스크롤 흐름
- assets/ 구조는 assets/README.txt 참고 (scenes / library / _unused).
- 1000명 장면(js/survey.js)은 스크롤로 한 단계씩 진행한다.
  분리(O/X, 시간) → X 퇴장·O 중앙 이동(스크롤 양으로 조작, 되돌리면 거꾸로) → 통계 장면(시간)
  → 글자 사라짐·정지 벡터 인물(시간) → 확대 구간(스크롤 양)
- 움직이는 인물(캔버스)과 정지 벡터 인물(svg)은 장면이 아니라 고정된 '창 전체'를 덮는다.
  그래서 사람들이 사이트 바깥(창 가장자리)에서 들어오고, 확대할 때도 창 전체를 쓴다.
- 확대 구간: 스크롤 양이 곧 확대 정도이고, 화면은 TIMING.zoomSmoothSec만큼 부드럽게 따라간다.
  확대 구간의 길이는 css/style.css의 .survey-scroll-track 높이(520vh = 화면 1개 + 확대 420vh)로 조절한다.


[스크롤 연동 방식]
- 분리(O/X)·통계 장면·글자 사라짐은 시간으로 진행되고, 이 동안 스크롤은 잠긴다.
- X 퇴장 + O 735명 중앙 이동(scrubVh)과 확대(zoomVh)는 브라우저의 실제 스크롤 위치와 1:1로 연결된다.
  내린 만큼만 진행되고 올리면 거꾸로 돌아간다. 길이는 js/survey.js 맨 위 TIMING의 scrubVh, zoomVh로 조절한다.


[첫 장면(intro) — 스크롤 연동 타이핑 + 문구류 낙하]
- index.html #intro / js/intro.js / js/intro-drop-data.js / assets/scenes/intro/*.svg
- 스크롤을 내리는 만큼 타이핑과 장바구니 등장이 진행되고, 문구류는 스크롤 한 번으로 한꺼번에 우르르 떨어져 튕기고 흩어지며 영상처럼 재생된다(그동안 스크롤은 잠깐 잠김). 흩어지는 모양은 tools/bake-intro.js 의 seed 번호로 바꾼다.
  올리면 거꾸로 돌아간다. 구간 길이는 js/intro.js 맨 위 TIMING(단위: 화면 높이 vh)에서 바꾼다.
- 낙하는 중력 물리 계산을 미리 구운 데이터다. 떨어지는 순서·위치·크기·중력을 바꾸려면 tools/bake-intro.js 의 CONFIG를 고치고
  `node tools/bake-intro.js` 를 실행하면 js/intro-drop-data.js 가 다시 만들어진다. (Node.js가 있어야 한다. 사이트 실행에는 필요 없음)
- 색연필 세트는 낱개 5자루(assets/scenes/intro/pencil-*.svg)로 나눠서 각각 따로 떨어진다.
