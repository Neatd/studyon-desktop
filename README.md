# StudyOn Desktop

서버 없이 내 컴퓨터에서 돌아가는 개인 학습 도우미입니다. 자세 교정, 공부 타이머, 플래너, 기록을 한 프로그램에 담았고, 모든 데이터는 이 컴퓨터의 SQLite 파일에만 저장됩니다.

## 지금 들어 있는 기능 (v0.1)

| 화면 | 기능 |
| --- | --- |
| 홈 | 시험 D-day, 오늘·이번 주 공부 시간, 자세 점수, 오늘 할 일, 과목별 주간 목표 |
| 공부하기 | 뽀모도로(25/5, 50/10)·자유 측정 타이머, 웹캠 자세 교정(MediaPipe), 기준 자세 잡기, 나쁜 자세 알림 |
| 플래너 | 주간 달력, 날짜별 할 일, 시험 D-day, 과목별 목표 대비 진행 |
| 기록 | 날짜별 공부 시간 차트, 과목별 비율, 자주 나온 자세 문제, 기록 목록 |
| 설정 | 과목 추가·수정·보관, 자세 인식 모델 선택 |
| 튜터 | 로컬 LLM 튜터 자리 (다음 단계) |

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
3. 앱을 실행합니다. 첫 실행은 Rust 빌드 때문에 몇 분 걸립니다.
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
npm run release
```

지금 쓰는 운영체제용 설치 파일만 만들어집니다 (맥: `src-tauri/target/release/bundle/dmg/`, 윈도우: `src-tauri/target/release/bundle/nsis/`).

### 서명하지 않은 앱 열기

- **macOS**: 앱은 애드혹 서명만 되어 있어요. 처음 열 때 "확인할 수 없음" 경고가 뜨면 시스템 설정 › 개인정보 보호 및 보안 맨 아래의 "그래도 열기"를 누르세요.
  "손상되었기 때문에 열 수 없습니다"가 뜨면(v0.1.0) 응용 프로그램 폴더로 옮긴 뒤 터미널에서 `xattr -cr /Applications/StudyOn.app` 을 실행하고 다시 여세요.
- **Windows**: SmartScreen 경고가 뜨면 "추가 정보" › "실행".

## 그 밖의 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 브라우저에서 화면만 미리보기 (메모리 DB, 새로고침하면 데이터가 지워짐) |
| `npm test` | 단위 테스트 (자세 판정, 타이머, 날짜, 통계) |
| `npm run setup` | 자세 인식 파일을 다시 준비 (모델 다운로드가 실패했을 때) |

## 구조

```
src/                  React 화면
  pages/              홈, 공부하기, 플래너, 기록, 튜터, 설정
  features/posture/   자세 인식 (기존 StudyOn 웹 버전에서 이식)
  features/timer/     타이머 상태 (순수 함수)
  lib/                DB 연결, 데이터 접근, 날짜·통계 유틸
src-tauri/            Rust 앱 껍데기
  migrations/         SQLite 스키마
  Info.plist          macOS 카메라 권한 문구
scripts/setup-assets.mjs   자세 인식 WASM·모델을 public/ 에 준비
```

데이터 파일 위치

- macOS: `~/Library/Application Support/com.seyeon.studyon/studyon.db`
- Windows: `%APPDATA%\com.seyeon.studyon\studyon.db`

## 다음 단계

로드맵은 설계 문서를 따릅니다. 다음은 v1.0의 남은 기능인 PDF 기반 로컬 LLM 튜터(llama.cpp)입니다.
