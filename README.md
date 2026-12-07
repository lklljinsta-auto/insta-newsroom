# 인스타 자동 뉴스룸

[뉴스룸 시작](https://lklljinsta-auto.github.io/insta-newsroom/) · [Google 실행본 바로 열기](https://script.google.com/macros/s/AKfycbx-tFCNPrKBTypFOe9UT2jQAC4Ncc9qrH7OEOOlFVDgmo0ASaOYblTB1MZ9qQJiNWqw/exec)

공통 시작 화면과 메뉴, Google Apps Script 배포 원본을 관리하는 저장소입니다. 사용자별 계정, 원고, 이미지, 게시 기록은 여기에 커밋하지 않습니다.

- 공통 관리 화면은 `ui/`에서 수정하고 `npm run build`로 `docs/`에 빌드합니다. GitHub Pages와 Google 로그인을 거친 화면 모두 같은 화면 파일을 사용합니다. `apps-script/Desk.gs`가 로그인 계정의 Drive를 조회합니다.
- 웹 앱은 Google에 로그인한 방문자 권한으로 실행합니다. 자료는 방문자 본인의 **내 드라이브 / 인스타 자동 뉴스룸** 아래에 만듭니다.
- 수집 시트에는 수집 회차, 선정 기록, 수집 계정 탭이 있습니다. 제작 지침은 Google 문서입니다. 카드 원고와 JPEG, 게시 결과는 카드뉴스 하위에, 제작 지침과 양식 사진은 프롬프트 하위에, 연동 설정과 실행 상태는 설정 하위에 저장합니다.
- Instagram 토큰과 AI API 키는 계정별로 암호화해 개인 Drive에 저장합니다. Apps Script에는 배포 공통 암호화 비밀값과 Google이 관리하는 사용자별 예약 트리거가 있습니다. 실행 시 GitHub API를 호출하지 않습니다.
- 카드는 FLASH REPORT 두 장을 사용합니다. 첫 장은 이미지와 큰 제목, 둘째 장은 이미지와 한국어 기사 본문입니다. 기사 사진은 명암과 색조를 재가공해 사용합니다. 사진을 구하거나 재가공할 수 없으면 검증된 기사 내용을 바탕으로 설명 일러스트를 제작합니다. 두 장 모두 이미지의 제작 방식을 표시합니다.
- 운영자는 변경된 소스를 이 저장소에 커밋하고 Google Apps Script 웹 앱의 배포 버전을 갱신합니다. 개인 자료를 읽는 서버 코드가 바뀌면 Google 배포 버전도 갱신합니다.
