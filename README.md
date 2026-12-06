# InfoDesk · 정보 바탕화면

> 뉴스 · 날씨 · 미세먼지 · 재난 · 로또 · OTT 순위 · 주식/코인 시세를 **한 화면**에 모아 보여주는 대시보드입니다.
> 브라우저에서 띄우거나, Windows **바탕화면(아이콘 뒤)** 에 깔아 두고 쓸 수 있습니다. — *feat. 구냥 길드*

![검은 화면 테마](docs/screenshots/dark.jpg)

<table>
  <tr>
    <td><img src="docs/screenshots/light.jpg" alt="흰 화면 테마"></td>
    <td><img src="docs/screenshots/sky.jpg" alt="연하늘 테마"></td>
  </tr>
  <tr>
    <td align="center">흰 화면</td>
    <td align="center">연하늘</td>
  </tr>
</table>

<sub>※ 스크린샷의 뉴스 사진과 OTT 포스터는 저작권 보호를 위해 흐리게 처리했습니다.</sub>

---

## ✨ 기능

| 패널 | 내용 |
|---|---|
| 상단 바 | 대형 시계, 날짜·일진, 상태 칩 (날씨 / 미세먼지 / 일출·일몰 / 태풍 / 다음 기념일 / 로또 카운트다운) |
| 네이버 뉴스 | 정치·경제·사회·생활/문화·세계·IT/과학 헤드라인과 썸네일, 섹션 자동 넘김 |
| 날씨 | 현재 날씨, 체감온도·습도·바람·자외선, 3시간 간격 예보, 주간 예보 |
| 미세먼지 | PM10·PM2.5 게이지(환경부 4단계), 오존·NO₂·CO·황사, 24시간 예보 그래프 |
| 태풍·지진·이상현상 | 세계 지도, 7일간 지진, 내 주변 1000km 지진 강조, 태풍·홍수·화산 경보, 지자기(Kp) |
| 오늘의 행운 | 띠 운세, 행운의 숫자·색상·방향·아이템 *(재미용)* |
| 로또 · 연금복권 | 최신 당첨 번호, **등위별 당첨자 수와 당첨금**, 다음 추첨 카운트다운 |
| 비트코인 · 주식 | 국내/해외 주식과 업비트 원화 코인 **검색·추가(최대 12개)**, 현재가·등락률, 월간 그래프 |
| OTT TOP 10 | 넷플릭스·티빙·쿠팡플레이·웨이브·디즈니+·왓챠·통합 순위, 순위 변동 표시 |
| 특별한 날 | 달력, 공휴일(음력·대체공휴일 자동 계산), 기념일·절기, **내가 등록한 생일·기념일** (음력, 매년/매월 반복, D-day) |
| 하단 티커 | 뉴스 헤드라인 흐름 |

- **패널 위치 바꾸기**: 패널 **제목 줄을 끌어서** 다른 패널 위에 놓으면 두 패널의 자리가 바뀝니다. 배치는 자동 저장되고, 설정에서 **위치 잠금**과 **기본 배치로** 되돌리기를 할 수 있습니다. (Esc: 취소)
- **테마 6종**: 검은 화면 · 흰 화면 · 시안 · 분홍 · 연빨강 · 연하늘 (+ 일출·일몰에 맞춘 자동 전환)
- **API 키가 필요 없습니다.** 공개된 데이터만 사용합니다. ([데이터 출처](#-데이터-출처와-면책) 참고)
- 설정과 기념일은 브라우저(또는 데스크톱 앱)의 localStorage에만 저장되며, 서버로 보내지 않습니다.

<details>
<summary>설정 화면 보기</summary>

<img src="docs/screenshots/settings.jpg" alt="설정 화면" width="420">
</details>

---

## 📥 다운로드 (Windows)

[**Releases**](../../releases) 페이지에서 최신 버전을 받으세요.

| 파일 | 설명 |
|---|---|
| `InfoDesk-Portable-x.y.z.exe` | 설치 없이 바로 실행 |
| `InfoDesk-x.y.z-win-x64.zip` | 압축을 풀고 `InfoDesk.exe` 실행 |
| `SHA256SUMS.txt` | 파일 무결성 확인용 체크섬 |

> ⚠️ **코드 서명이 없어서** 처음 실행할 때 "Windows의 PC 보호" 창이 뜰 수 있습니다.
> **추가 정보 → 실행**을 누르세요. 불안하시면 아래 방법으로 소스에서 직접 빌드할 수 있습니다.
> v1.6.0부터는 GitHub Actions가 이 저장소의 소스로 Release 파일을 빌드합니다 ([release.yml](docs/github-workflows/release.yml)). v1.5.0은 수동으로 빌드했습니다.

### 데스크톱 앱 사용법

- 실행하면 대시보드가 **바탕화면 아이콘 뒤**에 깔립니다. (Windows 10 / 11 / 11 24H2+)
- **바탕화면에서 바로 클릭**할 수 있습니다. 탭·링크·버튼·스크롤이 동작하고, 바탕화면 아이콘 위를 누르면 평소처럼 아이콘이 반응합니다.
- 글자 입력이 필요한 화면(설정, 특별한 날 추가)은 작은 팝업 창으로 열립니다.
- **트레이 아이콘**(작업표시줄 시계 옆) 메뉴: 설정 · 특별한 날 추가 · 새로고침 · 테마 · 아이콘 공간 · 모니터 선택 · 바탕화면 클릭 켜기/끄기 · 시작 시 자동 실행 · **종료**
- 바탕화면에서도 패널 제목 줄을 끌어서 위치를 바꿀 수 있습니다. 트레이 메뉴에 **패널 배치 초기화**와 **패널 위치 잠금**이 있습니다.
- 단축키: `Ctrl+Alt+Q` 종료 · `Ctrl+Alt+S` 설정
- 바탕화면에 붙일 수 없는 환경에서는 일반 전체화면 창으로 열립니다.

> 바탕화면 클릭 기능은 마우스 입력을 감지하는 방식(저수준 마우스 훅)을 사용합니다.
> 그래서 일부 백신이 경고할 수 있습니다. 감지한 좌표는 대시보드 창으로만 전달하며, 저장하거나 외부로 보내지 않습니다.
> 소스는 [`desktop/native/WallpaperHelper.cs`](desktop/native/WallpaperHelper.cs)에서 확인할 수 있습니다.
> 원하지 않으면 트레이 메뉴에서 **바탕화면에서 클릭 사용**을 끄세요.

---

## 🛠️ 직접 실행 · 빌드

### 준비물
- [Node.js](https://nodejs.org/) 20 이상 (22 권장)
- (데스크톱 빌드 시) C# 컴파일러
  - **Windows**: 별도 설치 불필요 (.NET Framework 4.x 내장 `csc.exe` 사용)
  - **Linux / macOS**: Mono (`sudo apt install mono-mcs` / `brew install mono`)

### 1) 웹 대시보드

[Hono](https://hono.dev/) 기반이며 Cloudflare Pages(Workers)에서 동작합니다.

```bash
git clone https://github.com/heeja6752/infodesk.git
cd infodesk
npm install

npm run dev        # 개발 서버 (Vite) → http://localhost:5173
# 또는
npm run build      # dist/ 생성
npm run preview    # Cloudflare 런타임으로 실행 → http://localhost:3000
```

URL 파라미터로 초기값을 정할 수 있습니다: `/?theme=light&city=부산&birth=1990`

**Cloudflare Pages 배포** (본인 계정):
```bash
npx wrangler login            # 또는 CLOUDFLARE_API_TOKEN 환경 변수
npx wrangler pages project create infodesk
npm run deploy
```

### 2) Windows 데스크톱 앱 (Electron)

데이터 서버(Hono)가 앱 안에 들어 있어 따로 배포할 필요가 없습니다.

```bash
npm install                    # 저장소 루트 (서버 번들에 필요)
cd desktop
npm install

npm start                      # 개발 실행 (도우미 빌드 → 서버 번들 → Electron)
npm run dist:win               # 배포 파일 → desktop/dist/
```

- `npm run build-helper`: `native/WallpaperHelper.cs`를 `resources/wallpaper-helper.exe`로 컴파일합니다. `prepare-app`이 파일이 없을 때 자동으로 실행합니다.
- Linux에서 Windows용으로 빌드하려면 `wine`이 필요합니다. Windows에서 빌드하는 것을 권장합니다.
- 바탕화면 부착과 클릭 전달은 Windows에서만 동작합니다. 다른 OS에서는 일반 창으로 열립니다.

### 3) 새 버전 릴리스 (관리자)

```bash
git tag v1.6.0
git push origin v1.6.0
```

태그를 push하면 [GitHub Actions](docs/github-workflows/release.yml)가 Windows에서 다음을 실행합니다.

1. 도우미 컴파일
2. Electron 빌드
3. 체크섬 생성
4. **Releases에 자동 업로드**

앱 버전은 태그 번호를 따라갑니다.

---

## 📁 구조

```
.
├── src/
│   ├── index.tsx          # Hono 백엔드: 외부 데이터 수집·파싱·캐시 (/api/*)
│   └── page.ts            # HTML 셸
├── public/static/
│   ├── app.js             # 프런트엔드 로직 (패널 렌더링, 설정, 달력 계산 등)
│   └── style.css          # 그리드 레이아웃, 테마
├── desktop/               # Windows 데스크톱 앱 (Electron)
│   ├── app/main.js        # 바탕화면 부착, 트레이, 클릭 전달, 팝업
│   ├── app/preload.js
│   ├── native/WallpaperHelper.cs   # 바탕화면(WorkerW/Progman) 부착 + 마우스 훅 도우미
│   └── scripts/           # build-helper.mjs (도우미 컴파일), prepare.mjs (서버 번들)
├── docs/screenshots/
└── docs/github-workflows/ # ci.yml (빌드 검사), release.yml (태그 → Releases) · .github/workflows/ 로 옮겨야 동작
```

### API

모든 응답은 `{ ok, updated, data }` 형식이며 캐시됩니다 (1~30분).

| 엔드포인트 | 설명 |
|---|---|
| `GET /api/news?sid=100~105` | 네이버 뉴스 섹션 헤드라인 |
| `GET /api/weather?lat=&lon=` | 날씨 |
| `GET /api/air?lat=&lon=` | 대기질 |
| `GET /api/disaster` | 지진 · 태풍 · 재난 경보 · 우주기상 |
| `GET /api/lotto` · `/api/pension` | 로또 6/45 · 연금복권720+ 최신 회차 |
| `GET /api/ott?p=netflix\|tving\|coupangplay\|wavve\|disneyplus\|watcha\|kino` | OTT TOP 10 |
| `GET /api/market?items=kr:005930,ws:TSLA.O,coin:KRW-BTC` | 시세 + 월간 그래프 (최대 20개) |
| `GET /api/market/search?q=` | 종목 · 코인 검색 |
| `GET /api/holidays?year=` | 공휴일 보충 데이터 |

---

## ⚖️ 데이터 출처와 면책

InfoDesk는 아래 서비스의 **공개 데이터**를 가져와 보여줍니다. 각 데이터의 저작권과 권리는 해당 제공자에게 있습니다.

| 데이터 | 출처 | 방식 |
|---|---|---|
| 뉴스 | 네이버 뉴스 | 공개 웹페이지 파싱 *(비공식)* |
| 주식 시세·검색 | 네이버 증권 | 웹에서 쓰는 내부 JSON *(비공식)* |
| 코인 시세 | 업비트 | 공개 Open API |
| 로또 · 연금복권 | 동행복권 | 웹에서 쓰는 내부 JSON *(비공식)* |
| OTT 순위 | 키노라이츠 | 공개 웹페이지 파싱 *(비공식)* |
| 날씨 · 대기질 | [Open-Meteo](https://open-meteo.com/) | 공개 API (CC BY 4.0) |
| 지진 | USGS | 공개 피드 |
| 재난 경보 | GDACS | 공개 피드 |
| 우주기상 | NOAA SWPC | 공개 피드 |
| 공휴일 | [Nager.Date](https://date.nager.at/) | 공개 API |

- 이 프로젝트는 위 서비스들과 **관련이 없는 비공식 개인 프로젝트**입니다.
- *(비공식)* 표시가 있는 출처는 공식 API가 아닙니다.
  - 사이트 구조가 바뀌면 해당 패널이 동작하지 않을 수 있습니다.
  - **개인적·비상업적 용도로만** 사용하고, 각 사이트의 이용약관과 robots 정책을 지켜 주세요.
  - 상업적으로 쓰거나 많은 사용자에게 서비스하려면 해당 제공자의 공식 API와 라이선스를 이용해야 합니다.
- 과도한 요청을 막기 위해 서버 쪽에서 응답을 캐시합니다. 갱신 주기를 지나치게 줄이지 마세요.
- 시세, 복권 결과, 재난 정보는 **지연되거나 부정확할 수 있습니다.**
  - 투자 판단이나 당첨 확인, 안전 관련 결정에는 반드시 공식 출처를 확인하세요.
  - 이 소프트웨어로 생긴 손실에 대해 제작자는 책임지지 않습니다. (MIT 라이선스의 무보증 조항 참고)
- "오늘의 행운"은 날짜로 계산한 **재미용 콘텐츠**이며 근거가 없습니다.
- 미세먼지는 모델 예측값(CAMS)이라 에어코리아 측정소 실측값과 다를 수 있습니다. 24절기는 근사식이라 ±1일 오차가 있을 수 있습니다.

---

## 🤝 기여

버그 제보, 기능 제안, PR 모두 환영합니다.

- 특히 **데이터 출처가 구조를 바꿔 패널이 깨졌을 때** 파서를 고쳐 주시면 큰 도움이 됩니다. 해당 코드는 `src/index.tsx`에 있습니다.
- PR을 보내기 전에 `npm run build`가 통과하는지 확인해 주세요. CI가 웹 빌드와 데스크톱 준비 단계를 자동으로 검사합니다.

## 📄 라이선스

[MIT](LICENSE) © 2026 구냥 길드
