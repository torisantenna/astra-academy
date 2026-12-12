# ASTRA ACADEMY — 스토리형 온보딩 (login.html 교체본)

## 적용 방법
프로젝트 루트(server.js 가 있는 폴더)에 그대로 덮어쓰기:

    login.html                       ← 기존 파일 교체
    assets/onboarding/               ← 새 폴더 추가 (기존 assets/arca-owl.* 는 그대로 둠)
      onboarding-bg.webp   배경 (로고·말풍선·버튼·마이크 문양·부엉이를 지운 서재 배경, 1152×2048)
      owl-body.webp        아르카 몸통 (투명 배경, 812×740, 무대 좌표 135,850)
      owl-wing-l.webp      왼쪽 날개 (같은 크기·좌표, 장면 3에서 살짝 움직임)
      owl-wing-r.webp      오른쪽 날개
      ball.webp            수정구 윗부분 (부엉이 날개 앞에 겹침, 무대 좌표 404,1262)
      logo.webp            ASTRA Academy 로고 (투명 배경, 무대 좌표 290,100)

server.js, ASTRA_ACADEMY_FINAL.html 은 수정하지 않았습니다.

## 동작
- /login 에서 SCENE 01 → 02 → 03 → 입장 암호 → /api/login → 성공 시 location.replace('/')
- 요청·결과 처리·오류 문구는 기존 login.html 과 동일 (r.ok → '/', 실패 시 서버 message, 네트워크 오류 문구, ?expired 안내)
- 오른쪽 위 ‘대사 건너뛰기’ → 바로 입장 암호 단계
- 키보드: Enter / Space / → 로 진행
- 이미지가 없으면 CSS 배경·CSS 수정구·기존 assets/arca-owl.webp 로 대체되고 입장은 정상 동작

## 참고
- APP_PASSWORD 가 없는 로컬 실행에서는 서버가 /login 을 / 로 돌려보내므로 온보딩이 보이지 않습니다(기존 동작 유지). 미리 보려면 APP_PASSWORD 를 설정해 실행하세요.
- 글꼴은 Google Fonts(Noto Serif KR, Cinzel)를 불러오며, 연결이 안 되면 시스템 명조체로 표시됩니다.
