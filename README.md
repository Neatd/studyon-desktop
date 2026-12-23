# StudyOn Desktop

서버 없이 내 컴퓨터에서 돌아가는 개인 학습 도우미입니다. 자세 교정, 공부 타이머, 플래너, 기록을 한 프로그램에 담았고, 모든 데이터는 이 컴퓨터의 SQLite 파일에만 저장됩니다.

## 지금 들어 있는 기능 (v0.4)

| 화면 | 기능 |
| --- | --- |
| 홈 | 시험 D-day, 오늘·이번 주 공부 시간, 자세 점수, 오늘 할 일, 과목별 주간 목표 |
| 공부하기 | 뽀모도로(25/5, 50/10)·자유 측정 타이머, 웹캠 자세 교정(MediaPipe), 기준 자세 잡기, 나쁜 자세 알림, 플래너 할 일과 연결 |
| 플래너 | 월·주·하루(시간표) 보기, 할 일 상세(시각·예상 시간·우선순위·메모), 반복 일정, 범위 나누기(전공서·기출 분량을 날짜별로), 지난 미완료 옮기기, 할 일에서 바로 공부 시작, 계획 대비 실제 시간 |
| 복습 | 플래시카드 간격 반복(다시·어려움·알맞음·쉬움, 키보드 1~4), 카드 관리, 오답 노트(내 답·정답·해설·틀린 이유), 오답→카드, 오답→튜터에게 묻기 |
| 기록 | 날짜별 공부 시간 차트, 과목별 비율, 자주 나온 자세 문제, 기록 목록 |
| 튜터 | 로컬 LLM(llama.cpp + Qwen3) 채팅, 내 PDF·노트를 근거로 답하고 출처 쪽 표시, 문제 만들기·요약·비교표·답안 첨삭 바로가기, 대화 저장, 답에서 카드 뽑기·오답 노트 저장 |
| 설정 | 과목 추가·수정·보관, 자세 인식 모델 선택, 자동 업데이트, 백업(주 1회 자동, 최근 8개 보관)·복원, 파일로 내보내기·가져오기 |

### 튜터가 동작하는 방식

1. 튜터 화면에서 모델을 처음 한 번 내려받습니다 (기본 Qwen3 4B, 약 2.5GB). 컴퓨터 메모리를 보고 맞는 모델을 추천합니다.
2. "켜기"를 누르면 앱 안에 들어 있는 `llama-server` 가 이 컴퓨터(127.0.0.1)에서만 열립니다.
3. 자료(PDF, TXT, MD)를 넣으면 쪽 단위로 잘라 SQLite 에 저장합니다. 질문하면 BM25 검색(한글 2글자 단위)으로 관련 조각 5개를 찾아 함께 보내고, 답에는 `[1]` 처럼 출처 번호가 붙습니다.
4. 대화와 자료는 모두 이 컴퓨터에만 저장됩니다. 인터넷은 모델을 처음 받을 때만 씁니다.

## 처음 실행하기 (macOS)

1. 개발 도구를 설치합니다. 이미 있으면 건너뛰세요.
   ```bash
   xcode-select --install
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```
2. 의존성을 설치합니다. 자세 인식 WASM 복사와 모델 파일(약 15MB) 다운로드도 함께 됩니다.
   ```bash
   npm install
   ```
3. 튜터용 LLM 실행 파일을 빌드합니다 (처음 한 번, 5~10분). 튜터를 안 쓸 거면 건너뛰어도 됩니다.
   ```bash
   brew install cmake
   npm run llama
   ```
   대신 `brew install llama.cpp` 로 설치해 두면 앱이 그것을 찾아 씁니다.
4. 앱을 실행합니다. 첫 실행은 Rust 빌드 때문에 몇 분 걸립니다.
   ```bash
   npm run app
   ```

카메라 권한 창이 뜨면 허용하세요. 거절했다면 시스템 설정 › 개인정보 보호 및 보안 › 카메라에서 바꿀 수 있습니다.

## 처음 실행하기 (Windows)

1. [Node.js](https://nodejs.org) LTS, [Rust](https://rustup.rs), [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)의 "C++를 사용한 데스크톱 개발"을 설치합니다.
2. PowerShell 에서 실행합니다.
   ```powershell
   npm install
   npm run app
   ```

카메라가 안 되면 설정 › 개인 정보 및 보안 › 카메라에서 "데스크톱 앱이 카메라에 액세스하도록 허용"을 켜세요.

## 설치 파일 만들기

### GitHub Actions 로 맥·윈도우 한 번에 (추천)

```bash
# package.json, src-tauri/tauri.conf.json, src-tauri/Cargo.toml 의 version 을 올린 뒤
git tag v0.1.0
git push origin v0.1.0
```

Actions 가 맥(Apple Silicon, Intel)과 윈도우 설치 파일을 만들어 Releases 에 **초안**으로 올립니다. 확인 후 "Publish release" 를 누르면 공개됩니다. 윈도우 PC 가 없어도 됩니다.

### 내 컴퓨터에서 직접

```bash
npm run llama     # 처음 한 번 (LLM 실행 파일)
npm run release
```

지금 쓰는 운영체제용 설치 파일만 만들어집니다 (맥: `src-tauri/target/release/bundle/dmg/`, 윈도우: `src-tauri/target/release/bundle/nsis/`).

### 자동 업데이트 (v0.4.0 부터)

앱은 켤 때마다 GitHub Releases 의 최신 버전을 확인하고, 새 버전이 있으면 오른쪽 아래에 알려 줍니다. "지금 업데이트"를 누르면 데이터를 백업한 뒤 받아서 설치하고 다시 엽니다.
초안(Draft) 상태의 릴리스는 전달되지 않아요. 확인한 뒤 **Publish release** 를 눌러야 사용자에게 업데이트가 갑니다.

업데이트 파일은 서명해야 하고, 서명 키는 처음 한 번만 만듭니다.

```bash
# 1) 키 만들기: 비밀번호를 정하라고 나오면 정하고 꼭 기억해 두세요
npx tauri signer generate -w ~/.tauri/studyon.key

# 2) 공개 키를 설정 파일에 넣기 (저장소에 커밋해도 되는 키)
npm run updater:key

# 3) 비밀 키와 비밀번호를 GitHub Secrets 에 등록 (저장소에는 절대 넣지 않기)
#    GitHub 저장소 › Settings › Secrets and variables › Actions › New repository secret
#    TAURI_SIGNING_PRIVATE_KEY          = ~/.tauri/studyon.key 파일 내용 전체
#    TAURI_SIGNING_PRIVATE_KEY_PASSWORD = 1) 에서 정한 비밀번호
```

비밀 키나 비밀번호를 잃어버리면 기존 사용자에게 업데이트를 보낼 수 없어요. `~/.tauri/studyon.key` 를 안전한 곳에 따로 백업해 두세요.
내 컴퓨터에서 `npm run release` 할 때도 같은 두 값을 환경 변수로 넣어야 합니다.

### 서명하지 않은 앱 열기

- **macOS**: 앱은 애드혹 서명만 되어 있어요. 처음 열 때 "확인할 수 없음" 경고가 뜨면 시스템 설정 › 개인정보 보호 및 보안 맨 아래의 "그래도 열기"를 누르세요.
  "손상되었기 때문에 열 수 없습니다"가 뜨면(v0.1.0) 응용 프로그램 폴더로 옮긴 뒤 터미널에서 `xattr -cr /Applications/StudyOn.app` 을 실행하고 다시 여세요.
- **Windows**: SmartScreen 경고가 뜨면 "추가 정보" › "실행".

## 그 밖의 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 브라우저에서 화면만 미리보기 (메모리 DB, 새로고침하면 데이터가 지워짐) |
| `npm test` | 단위 테스트 (자세 판정, 타이머, 날짜, 통계) |
| `npm run setup` | 자세 인식·PDF 글꼴 파일을 다시 준비 (다운로드가 실패했을 때) |
| `npm run llama` | 튜터용 llama-server 빌드 (`src-tauri/binaries/`) |
| `npm run updater:key` | 업데이트 서명 공개 키를 설정 파일에 넣기 |

## 구조

```
src/                  React 화면
  pages/              홈, 공부하기, 플래너, 기록, 튜터, 설정
  features/posture/   자세 인식 (기존 StudyOn 웹 버전에서 이식)
  features/timer/     타이머 상태 (순수 함수)
  features/planner/   월·주·하루 보기, 할 일 편집, 범위 나누기
  features/tutor/     모델 관리, 자료 목록, 답변 표시
  features/review/    복습 진행, 카드·오답 노트 편집, 답에서 카드 뽑기
  lib/                DB, 날짜·통계·계획 계산, 자료 조각내기·검색(BM25), 프롬프트
src-tauri/src/llm.rs  모델 내려받기, llama-server 실행·종료, 스트리밍 채팅
src-tauri/src/backup.rs  백업 파일 저장·목록·읽기, 내보내기·가져오기
src-tauri/            Rust 앱 껍데기
  migrations/         SQLite 스키마
  Info.plist          macOS 카메라 권한 문구
scripts/setup-assets.mjs   자세 인식 WASM·모델, PDF 글꼴 정보를 public/ 에 준비
scripts/build-llama.sh     llama-server 정적 빌드
```

데이터 파일 위치

- macOS: `~/Library/Application Support/com.seyeon.studyon/studyon.db`
- Windows: `%APPDATA%\com.seyeon.studyon\studyon.db`

## 다음 단계

- 모바일 앱 검토

백업 위치: macOS `~/Library/Application Support/com.seyeon.studyon/backups/`, Windows `%APPDATA%\com.seyeon.studyon\backups\`

LLM 모델 파일 위치: macOS `~/Library/Application Support/com.seyeon.studyon/models/`, Windows `%APPDATA%\com.seyeon.studyon\models\`
