assets 폴더 구조
================
scenes/    코드(index.html)가 실제로 불러오는 장면별 그래픽. 장면 이름 폴더 = index.html의 섹션 id.
           intro(첫 장면: 장바구니·노트·색연필 5자루·샤프), cart, product-popup, receipts, survey, statistics, thoughts, loss-aversion, rationalization, free-effect
library/   디자이너 원본 SVG 모음(수정하지 않은 원본). 새 장면을 만들 때 여기서 꺼내 쓰고,
           코드에서 쓰기 시작하면 scenes/<장면>/ 으로 옮기거나 경로만 library/를 가리켜도 된다.
           (인물_1000명 파일은 survey 장면이 library/인물/에서 직접 불러온다.)
_unused/   지금 코드에서 쓰지 않는 파일(이전 내보내기·중복본). 삭제하지 않고 보관만 한다.

경로를 바꿀 때는 index.html의 src="assets/..." 도 같이 바꿔야 한다. (CSS/JS는 assets를 직접 부르지 않는다.)
