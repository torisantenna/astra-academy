# 아스트라 마법학교 — 온라인 배포 안내 (Render 무료 플랜) · v2

## v2 업데이트 요약 (기존 저장소·Render 서비스 그대로 사용)

**새 프론트엔드(`ASTRA_ACADEMY_FINAL_온보딩.html`)를 배포 버전에 통합했어요.**
시작 화면(로고) → 아르카가 안내하는 4단계 온보딩 → 시험 화면, 새 헤더 로고, 입학 허가서 로고가 적용돼요.
서버·환경변수·입장 암호·호출 제한·아르카 음성(Voice ID `xB0O8EWLuFeggCSi2eHV`, Eleven v3 우선)은 그대로예요.

### 변경된 파일

| 파일 | 변경 |
|---|---|
| `ASTRA_ACADEMY_FINAL.html` | **교체** — 새 온보딩 디자인 + 기존 배포 기능(서버 키 중계, 입장 암호 연동, 아르카 음성 진단, 기기 음성 캐시) 통합 |
| `README.md` | **수정** — 이 안내서 |
| 그 밖의 파일 (`server.js`, `login.html`, `package.json`, `package-lock.json`, `render.yaml`, `.env.example`, `.gitignore`, `voice-config.json`, `assets/`) | **변경 없음** |

> 파일 이름은 `ASTRA_ACADEMY_FINAL.html` 그대로예요. 서버가 이 이름의 파일을 보여 주기 때문에 이름을 바꾸지 마세요.

### 기존 GitHub 저장소에 업데이트하기 (웹 화면)

1. GitHub → 기존 `astra-academy` 저장소를 열어요.
2. **Add file → Upload files** 를 눌러요.
3. 압축을 푼 `astra-academy` 폴더에서 **`ASTRA_ACADEMY_FINAL.html` 과 `README.md` 두 파일**을 끌어다 놓아요. (같은 이름이라 덮어써져요)
4. 아래 **Commit changes** 를 눌러요.
5. 끝이에요. Render 가 변경을 감지해서 **자동으로 다시 배포**해요 (약 3~5분).

### Render 재배포

- 자동 배포(`autoDeployTrigger: commit`)가 켜져 있어서 GitHub 에 올리면 바로 시작돼요.
- 직접 하려면 Render → `astra-academy` 서비스 → **Manual Deploy → Deploy latest commit**.
- **접속 주소(`https://○○○.onrender.com`)와 환경변수는 바뀌지 않아요.** 다시 입력할 것도 없어요.
- 배포 로그 마지막에 `ASTRA ACADEMY 서버가 시작되었어요.` 가 보이면 완료예요.
- 이전 화면이 보이면 브라우저에서 새로고침(iPad: 주소창 새로고침 버튼)을 한 번 해 주세요.

### 배포 후 기능 검증 체크리스트

- [ ] 접속 링크 → **서신실 입장** 화면 → 입장 암호로 입장
- [ ] **시작 화면**: ASTRA Academy 로고 + **시작하기** 버튼
- [ ] **온보딩 4단계**: 아르카 말풍선이 단계마다 바뀌고, **다음 / 이전** 으로 이동
- [ ] 마지막 단계 **탐지경 연결**: API Key 입력칸이 **없고**, "서버 연결됨 · API Key 입력 없이…" 와 "아르카 전용 음성 연결됨 · 아르카 · eleven_v3" 표시
- [ ] **시험 시작하기** → 카메라·마이크 허용 → 아르카 인사가 **아르카 목소리**로 재생
- [ ] 상단: 새 로고 · 현재 봉인 · 남은 시간 (45:00 부터 감소)
- [ ] 책을 화면 중앙에 2초 → 원형 진행 → 금색 프레임 + "마력 흔적 기록 완료"
- [ ] 무전기를 누른 채 질문 → 손을 떼면 질문 문장 표시 → 아르카가 힌트를 말함
- [ ] 추천 질문 버튼 → 같은 아르카 목소리로 답함
- [ ] 무전기로 "정답은 3455" → 첫 번째 봉인 해제 연출 → 다음 봉인 안내
- [ ] 관리자 설정: `Shift`+`A` 또는 오른쪽 위 배지 **길게 누르기** → 아르카 음성 진단에서 "지금 실제 사용 엔진: ElevenLabs · eleven_v3"
- [ ] 관리자 암호 입력 → 모델 비교 버튼 재생, **음성 캐시 초기화** 동작
- [ ] iPad Safari·스마트폰에서도 위 흐름 확인 (소리가 안 나면 "▶ 아르카의 목소리 듣기" 버튼 한 번 터치)

---

## 처음 배포하는 경우 (v1 안내)

이 안내를 끝까지 따라 하면 **`https://○○○.onrender.com` 같은 링크 하나**가 생겨요.
다른 컴퓨터, iPad, 스마트폰에서 프로그램 설치나 터미널 없이 링크로 접속해서 바로 시험을 진행할 수 있어요.

- 참가자는 **입장 암호**만 입력하면 돼요. API Key 는 입력하지 않아요.
- OpenAI·ElevenLabs API Key 는 **Render 서버에만** 저장돼요. HTML·JavaScript·GitHub 어디에도 들어가지 않아요.
- Render 가 HTTPS 주소를 주기 때문에 iPad·스마트폰에서도 카메라와 마이크가 작동해요.

---

## 0. 미리 준비할 것

| 준비물 | 어디서 | 메모 |
|---|---|---|
| GitHub 계정 | <https://github.com> → Sign up | 무료 |
| Render 계정 | <https://render.com> → Get Started | 무료 · GitHub 계정으로 가입하면 편해요 |
| OpenAI API Key | <https://platform.openai.com/api-keys> → Create new secret key | `sk-` 로 시작 · 사용한 만큼 요금이 나와요 |
| ElevenLabs API Key | <https://elevenlabs.io> → Developers → API Keys → Create Key | Text to Speech 권한 켜기 |
| **입장 암호** 하나 | 직접 정하기 | 참가자에게 알려 줄 비밀번호 (예: `owl-2026-seal`) |
| **관리자 암호** 하나 | 직접 정하기 | 운영자만 아는 비밀번호 (모델 비교·캐시 초기화용) |

> 키는 메모장에 잠깐 적어 두고, 배포가 끝나면 지우세요. 다른 사람에게 보내지 마세요.

---

## 1. ZIP 풀기

`astra-academy-deploy-v2.zip` 을 풀면 `astra-academy` 폴더가 생겨요.

```
astra-academy/
├─ ASTRA_ACADEMY_FINAL.html   게임 화면
├─ login.html                 입장 암호 화면
├─ server.js                  서버 (OpenAI 중계 · 아르카 음성 · 접속 암호 · 호출 제한)
├─ package.json               필요한 패키지 목록
├─ package-lock.json          패키지 버전 고정
├─ render.yaml                Render 자동 설정
├─ voice-config.json          관리자 화면에서 고른 음성 모델 저장용
├─ .env.example               환경변수 예시 (참고용 · 키 없음)
├─ .gitignore                 GitHub 에 올리면 안 되는 파일 목록
├─ assets/                    아르카 이미지
└─ README.md                  이 안내서
```

**Mac 에서 `.gitignore`, `.env.example` 이 안 보이면** Finder 에서 `Command` + `Shift` + `.` (마침표)를 누르세요. 숨김 파일이 보여요.

> ⚠️ 이 폴더에 예전에 만든 `.env` 파일이나 `node_modules` 폴더가 있다면 **업로드하지 마세요.**
> 웹 화면으로 올릴 때는 `.gitignore` 가 적용되지 않아서, 직접 빼야 해요.

---

## 2. GitHub 에 파일 올리기

1. GitHub 에 로그인 → 오른쪽 위 **+** → **New repository**
2. 이렇게 입력하고 **Create repository** 를 눌러요.
   - Repository name: `astra-academy`
   - **Private** 선택 (권장: 다른 사람이 코드를 보지 못해요)
   - 나머지는 그대로
3. 다음 화면에서 **uploading an existing file** 링크를 눌러요.
4. `astra-academy` 폴더 **안의 파일과 `assets` 폴더를 모두 선택해서** 끌어다 놓아요.
   (폴더 자체가 아니라 폴더 안의 내용물을 올려요. `assets` 폴더는 폴더째 끌어다 놓으면 돼요.)
5. 업로드 목록에 `server.js`, `render.yaml`, `package.json`, `assets/arca-owl.webp` 가 보이는지 확인해요.
   **`.env` 가 목록에 있으면 그 줄의 ✕ 를 눌러 빼세요.**
6. 아래 **Commit changes** 를 눌러요.

---

## 3. Render 에 배포하기

1. <https://dashboard.render.com> 에 로그인해요 (GitHub 계정으로 로그인 권장).
2. 오른쪽 위 **New +** → **Blueprint** 를 눌러요.
3. **Connect GitHub** → 권한 화면에서 `astra-academy` 저장소를 허용해요 (Only select repositories → astra-academy).
4. 저장소 목록에서 `astra-academy` 옆 **Connect** 를 눌러요.
5. Render 가 `render.yaml` 을 읽고 서비스 이름(`astra-academy`, Free 플랜)을 보여줘요.
   아래 칸에 값을 입력해요.

   | 이름 | 넣을 값 |
   |---|---|
   | `APP_PASSWORD` | 정해 둔 **입장 암호** |
   | `ADMIN_PASSWORD` | 정해 둔 **관리자 암호** |
   | `OPENAI_API_KEY` | `sk-` 로 시작하는 OpenAI 키 |
   | `ELEVENLABS_API_KEY` | ElevenLabs 키 |

   `SESSION_SECRET` 은 자동으로 만들어져요. 나머지 값(`eleven_v3`, 호출 한도)은 그대로 두세요.
6. **Apply** (또는 **Deploy Blueprint**)를 눌러요.
7. 3~5분 정도 기다리면 로그 마지막에 이런 줄이 보여요.
   ```
   ASTRA ACADEMY 서버가 시작되었어요.
   · 접속 주소:       https://astra-academy-xxxx.onrender.com
   · 아르카 음성:     "아르카" (generated) ✓
   ```

> Blueprint 메뉴가 안 보이면 **New + → Web Service** 로 만들어도 돼요.
> 저장소 선택 → Runtime `Node` · Build Command `npm install --omit=dev` · Start Command `npm start` · Instance Type **Free**
> → **Environment Variables** 에 위 4개와 `SESSION_SECRET`(아무 긴 문자열)을 넣고 **Deploy**.

---

## 4. 접속 링크 만들기 · 나눠 주기

1. Render 대시보드에서 `astra-academy` 서비스를 누르면 위쪽에 **`https://astra-academy-xxxx.onrender.com`** 주소가 있어요. 이게 접속 링크예요.
2. 링크를 열면 **서신실 입장** 화면이 나와요 → 입장 암호를 입력하면 시작 화면이 열려요.
3. **시작하기** → 온보딩 4단계를 넘기면 마지막 **탐지경 연결** 단계에 **"서버 연결됨 · API Key 입력 없이 바로 시험을 시작할 수 있어요."** 와 **"아르카 전용 음성 연결됨"** 이 보이면 준비 완료예요.
4. 참가자에게는 **링크 + 입장 암호**만 알려 주세요. (관리자 암호는 알려 주지 마세요)

iPad·스마트폰에서는 Safari/Chrome 공유 버튼 → **홈 화면에 추가** 를 누르면 앱처럼 열 수 있어요.

---

## 5. 처음 접속했을 때 확인하기 (체크리스트)

1. `https://(내 주소)/healthz` → `ok` 가 보이면 서버가 켜진 거예요.
2. 링크 접속 → 입장 암호 → 게임 화면이 열리는지
3. 시작하기 → 온보딩 → **시험 시작하기** → 카메라·마이크 권한 **허용** → "아르카와 연결되었습니다" 연출 후 아르카가 인사하는지 (아르카 목소리)
4. 책을 화면 중앙에 2초 비추기 → 금색 프레임 + "마력 흔적 기록 완료"
5. 무전기를 누른 채 질문 → 손을 떼면 질문 문장이 보이고 아르카가 답하는지
6. 관리자 화면: `Shift` + `A` (iPad 는 오른쪽 위 ASTRA ACADEMY 배지를 **길게** 누르기)
   → **아르카 음성 진단** → "지금 실제 사용 엔진: ElevenLabs · eleven_v3", 오늘 사용량, 남은 글자 확인
   → 관리자 암호를 넣으면 **모델 비교 · 이 모델 적용 · 음성 캐시 초기화**를 쓸 수 있어요.

---

## 6. 기기별 안내

| 기기 | 안내 |
|---|---|
| Mac / Windows Chrome | 주소창 왼쪽 자물쇠 → 카메라·마이크 **허용** |
| iPad / iPhone Safari | 처음 시작할 때 카메라·마이크 **허용**. 거부했다면 설정 → Safari → 카메라·마이크 → **묻기/허용** 후 새로고침 |
| Android Chrome | 권한 팝업에서 **허용** (사이트 설정 → 권한에서 바꿀 수 있어요) |
| 소리가 안 나요 (iPad) | 화면을 한 번 터치해야 소리가 나는 브라우저 규칙이 있어요. 아르카 답변 아래 **▶ 아르카의 목소리 듣기** 가 보이면 한 번 눌러 주세요. 무음 스위치·볼륨도 확인해요 |

---

## 7. Render 무료 플랜에서 알아 둘 점

- 15분 동안 아무도 접속하지 않으면 서버가 잠들어요. 다음 접속 때 **깨어나는 데 약 1분** 걸려요.
  → 참가자가 오기 전에 운영자가 링크를 한 번 열어 두세요.
- 서버가 잠들거나 다시 시작하면 서버에 저장한 파일이 초기화돼요. 그래서
  - **아르카 음성 캐시**: 서버 쪽은 사라지지만, **각 기기(iPad 등)에 저장한 음성은 남아 있어서** 같은 문장은 다시 만들지 않아요.
  - **하루 사용량 카운터**도 0부터 다시 세요.
  - 관리자 화면에서 고른 **모델**도 처음 값으로 돌아가요. 영구적으로 바꾸려면 Render → Environment → `ELEVENLABS_MODEL_ID` 를 바꾸세요.
- 한 달 무료 사용 시간은 750시간이에요. 서비스 하나만 쓰면 충분해요.

---

## 8. 무단 사용 · 크레딧 소진 방지 장치

- **입장 암호**: 입장하지 않은 브라우저는 게임 화면과 API 를 쓸 수 없어요. 입장은 12시간 유지돼요. 10분에 8번 넘게 틀리면 잠시 막혀요.
- **Render 에 `APP_PASSWORD` 가 없으면** 서버가 접속을 막아요 (실수로 공개되는 것 방지).
- **분당 제한**: AI 60회/분, 아르카 음성 20회/분 (기기별)
- **하루 한도**: AI 3,000회, 새로 만드는 아르카 음성 2,000자 (저장된 음성 재생은 세지 않아요)
- **허용 모델만 사용**: 서버는 게임이 쓰는 모델(`OPENAI_ALLOWED_MODELS`)만 중계해요.
- 한도는 Render → Environment 에서 바꾸면 자동으로 다시 시작돼요.
- OpenAI 쪽에도 사용 한도(Usage limits)를 정해 두는 것을 권해요.

## 9. 아르카 음성 (기존 설정 유지)

- Voice ID `xB0O8EWLuFeggCSi2eHV` 고정, **Eleven v3 우선**, ElevenLabs 에 저장된 아르카 음성 설정을 그대로 사용해요.
- ElevenLabs 가 실패하면 **다른 목소리로 바꾸지 않고** 힌트를 글로 보여줘요. (관리자 화면에서 대체 음성을 직접 켤 때만 브라우저 음성 사용)
- 같은 문장은 서버·기기에 저장해서 다시 만들지 않아요. 힌트는 1~3문장으로 짧게 읽어요.

---

## 10. 수정하고 다시 배포하기

GitHub 저장소에서 바꿀 파일을 열고 **Add file → Upload files** 로 새 파일을 올려 덮어쓰면, Render 가 자동으로 다시 배포해요 (약 3~5분).

암호나 키를 바꿀 때는 Render → 서비스 → **Environment** 에서 값을 바꾸고 저장하면 돼요.

---

## 11. 문제 해결

| 증상 | 해결 |
|---|---|
| 링크가 1분 가까이 로딩만 돼요 | 무료 서버가 깨어나는 중이에요. 잠시 기다려요 |
| "APP_PASSWORD 를 설정해야 접속할 수 있어요" | Render → Environment 에 `APP_PASSWORD` 추가 |
| 시험 안내창에 API Key 입력칸이 보여요 | `OPENAI_API_KEY` 가 없거나 틀렸어요 → Environment 확인 후 저장 |
| "서버에서 허용하지 않은 모델" | 관리자 화면에서 힌트/인식 모델을 바꿨다면 `OPENAI_ALLOWED_MODELS` 에 그 모델을 추가 |
| 아르카 목소리가 안 나고 글만 보여요 | 관리자 화면 → 아르카 음성 진단 → **최근 음성 오류** 확인 (API Key 오류 / 권한 오류 / 크레딧 부족 / 오늘의 음성 한도 초과) |
| 카메라·마이크가 안 켜져요 | 주소가 `https://` 인지, 브라우저 권한이 허용인지 확인 |
| "입장 시간이 끝났어요" | 12시간이 지났어요. 다시 입장 암호를 입력해요 |
| 배포 로그에 `npm ERR` | `package.json`, `package-lock.json` 이 저장소 맨 위에 있는지 확인 |

---

## (선택) 내 컴퓨터에서 실행해 보기

Node.js(LTS) 설치 → 폴더에서 터미널 → `npm install` → `.env.example` 을 `.env` 로 복사해 값 입력 → `npm start` → <http://localhost:3000>
