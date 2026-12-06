export const page = /* html */ `<!DOCTYPE html>
<html lang="ko" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>InfoDesk · 커스텀 정보 바탕화면 (feat. 구냥 길드)</title>
<meta name="theme-color" content="#000000">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/static/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://cdn.jsdelivr.net">
<link href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css" rel="stylesheet">
<link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
<link href="/static/style.css" rel="stylesheet">
</head>
<body>
<div id="desk">
  <header id="top-bar" class="panel">
    <section id="clock-block">
      <div id="clock-time">--:--<span id="clock-sec">:--</span></div>
      <div id="clock-meta">
        <div id="clock-date">-</div>
        <div id="clock-greet">-</div>
      </div>
    </section>
    <section id="status-chips"></section>
    <nav id="toolbar">
      <button class="tool-btn" id="btn-refresh" title="새로고침 (R)"><i class="fas fa-rotate"></i></button>
      <button class="tool-btn" id="btn-theme" title="검은/흰 화면 전환 (T)"><i class="fas fa-circle-half-stroke"></i></button>
      <button class="tool-btn" id="btn-settings" title="설정 (S)"><i class="fas fa-gear"></i></button>
    </nav>
  </header>

  <section id="weather-panel" class="panel" data-panel="weather">
    <div class="panel-head"><h2><i class="fas fa-cloud-sun"></i> 날씨</h2><span class="panel-sub" id="weather-loc">-</span></div>
    <div class="panel-body" id="weather-body"><div class="loading">불러오는 중…</div></div>
  </section>

  <section id="fortune-panel" class="panel" data-panel="fortune">
    <div class="panel-head"><h2><i class="fas fa-clover"></i> 오늘의 행운</h2><span class="panel-sub" id="fortune-sub">-</span></div>
    <div class="panel-body" id="fortune-body"></div>
  </section>

  <section id="news-panel" class="panel" data-panel="news">
    <div class="panel-head">
      <h2><i class="fas fa-newspaper"></i> 네이버 뉴스</h2>
      <div id="news-tabs" class="tabs"></div>
    </div>
    <div class="panel-body" id="news-body"><div class="loading">불러오는 중…</div></div>
    <div class="news-progress"><div id="news-progress-bar"></div></div>
  </section>

  <section id="air-panel" class="panel" data-panel="air">
    <div class="panel-head"><h2><i class="fas fa-smog"></i> 미세먼지</h2><span class="panel-sub" id="air-sub">-</span></div>
    <div class="panel-body" id="air-body"><div class="loading">불러오는 중…</div></div>
  </section>

  <section id="lotto-panel" class="panel" data-panel="lotto">
    <div class="panel-head"><h2><i class="fas fa-ticket"></i> 로또 · 연금복권</h2><span class="panel-sub" id="lotto-sub">-</span></div>
    <div class="panel-body" id="lotto-body"><div class="loading">불러오는 중…</div></div>
  </section>

  <section id="ott-panel" class="panel" data-panel="ott">
    <div class="panel-head"><h2><i class="fas fa-film"></i> OTT TOP 10</h2><span class="panel-sub" id="ott-sub">-</span></div>
    <div id="ott-tabs" class="ott-tabs"></div>
    <div class="panel-body"><div class="ott-list" id="ott-body"><div class="loading">불러오는 중…</div></div></div>
    <div class="ott-progress"><div id="ott-progress-bar"></div></div>
  </section>

  <section id="events-panel" class="panel" data-panel="events">
    <div class="panel-head">
      <h2><i class="fas fa-calendar-day"></i> 특별한 날</h2>
      <button class="head-btn" id="btn-add-event" title="기념일/이벤트 추가 (E)"><i class="fas fa-plus"></i> 추가</button>
    </div>
    <div class="panel-body" id="events-body"><div class="loading">불러오는 중…</div></div>
  </section>

  <section id="disaster-panel" class="panel" data-panel="disaster">
    <div class="panel-head">
      <h2><i class="fas fa-triangle-exclamation"></i> 태풍 · 지진 · 이상현상</h2>
      <div id="disaster-tabs" class="tabs"></div>
    </div>
    <div class="panel-body" id="disaster-body"><div class="loading">불러오는 중…</div></div>
  </section>

  <section id="market-panel" class="panel" data-panel="market">
    <div class="panel-head"><h2><i class="fas fa-chart-line"></i> 비트코인 · 주식</h2><span class="panel-sub"><span id="market-sub">-</span> <button class="head-btn" id="btn-mk-edit" title="종목 추가/편집"><i class="fas fa-plus"></i></button></span></div>
    <div class="panel-body"><div class="mk-list" id="market-body"><div class="loading">불러오는 중…</div></div></div>
  </section>

  <footer id="ticker" class="panel">
    <span id="ticker-label"><i class="fas fa-bolt"></i> 속보</span>
    <div id="ticker-track"><div id="ticker-inner">뉴스를 불러오는 중…</div></div>
    <span id="credit-badge" title="InfoDesk feat. 구냥 길드">feat. <b>구냥 길드</b></span>
  </footer>
</div>

<dialog id="settings-dialog">
  <form method="dialog" id="settings-form">
    <h3><i class="fas fa-gear"></i> 바탕화면 설정</h3>
    <label>지역
      <div class="row">
        <select id="set-city"></select>
        <button type="button" id="btn-geo" class="sm-btn"><i class="fas fa-location-crosshairs"></i> 현재 위치</button>
      </div>
    </label>
    <label>출생년도 (띠 운세)
      <input type="number" id="set-birth" min="1920" max="2030" placeholder="예: 1990">
    </label>
    <div class="theme-field"><span style="font-size:.85em;color:var(--sub)">화면 테마</span>
      <div class="theme-grid" id="set-theme"></div>
    </div>
    <div class="row" style="gap:.8em">
      <label style="flex:1">뉴스 자동 넘김 (초)
        <input type="number" id="set-rotate" min="0" max="600" placeholder="0 = 끔">
      </label>
      <label style="flex:1">OTT 자동 넘김 (초)
        <input type="number" id="set-ott-rotate" min="0" max="600" placeholder="0 = 끔">
      </label>
    </div>
    <fieldset>
      <legend>📁 바탕화면 아이콘 공간 (파일·아이콘 놓는 곳)</legend>
      <div class="zone-row"><span>왼쪽</span><input type="range" id="set-il" min="0" max="480" step="10"><b id="set-il-v">0px</b></div>
      <div class="zone-row"><span>오른쪽</span><input type="range" id="set-ir" min="0" max="480" step="10"><b id="set-ir-v">0px</b></div>
      <div class="zone-presets" id="zone-presets">
        <button type="button" data-z="0,0">없음</button>
        <button type="button" data-z="100,0">왼쪽 1줄</button>
        <button type="button" data-z="200,0">왼쪽 2줄</button>
        <button type="button" data-z="100,100">양쪽 1줄</button>
        <button type="button" data-z="200,200">양쪽 2줄</button>
        <button type="button" data-z="0,100">오른쪽 1줄</button>
      </div>
      <p class="hint" style="margin-top:.4em">파란 줄무늬 부분이 비워집니다. 아이콘이 가려지면 넓혀주세요. (아이콘 한 줄 ≈ 100px)</p>
    </fieldset>
    <fieldset id="market-field">
      <legend>📈 비트코인 · 주식 목록 (최대 12개)</legend>
      <div class="mk-search">
        <input type="search" id="mk-q" placeholder="종목·코인 검색 (예: 카카오, 테슬라, 리플, AAPL)" autocomplete="off">
        <div id="mk-results" class="mk-results"></div>
      </div>
      <ul id="mk-my" class="mk-my"></ul>
      <div class="row" style="justify-content:space-between;margin-top:.4em">
        <p class="hint" style="margin:0">↑↓ 순서 변경 · ✕ 삭제 · 국내/해외 주식과 업비트 원화 코인 지원</p>
        <button type="button" class="sm-btn" id="mk-reset">기본값</button>
      </div>
    </fieldset>
    <fieldset>
      <legend>표시할 OTT</legend>
      <div id="set-otts" class="check-grid"></div>
    </fieldset>
    <fieldset>
      <legend>표시할 뉴스 섹션</legend>
      <div id="set-sections" class="check-grid"></div>
    </fieldset>
    <fieldset>
      <legend>표시할 패널</legend>
      <div id="set-panels" class="check-grid"></div>
    </fieldset>
    <fieldset>
      <legend>🧩 패널 배치</legend>
      <p class="hint" style="margin:0 0 .5em">패널 <b>제목 줄</b>을 끌어서 다른 패널 위에 놓으면 두 패널의 자리가 바뀝니다. (Esc: 취소)</p>
      <div class="row" style="justify-content:space-between;align-items:center;gap:.6em">
        <label class="inline" style="margin:0"><input type="checkbox" id="set-lock"> 위치 잠금 (끌어서 옮기지 않기)</label>
        <button type="button" class="sm-btn" id="btn-layout-reset"><i class="fas fa-rotate-left"></i> 기본 배치로</button>
      </div>
    </fieldset>
    <label class="inline"><input type="checkbox" id="set-seconds"> 시계 초 표시</label>
    <label class="inline"><input type="checkbox" id="set-ticker"> 하단 속보 티커 표시</label>
    <p class="hint"><i class="fas fa-circle-info"></i> 단축키: <b>T</b> 테마 · <b>R</b> 새로고침 · <b>S</b> 설정 · <b>E</b> 기념일 추가 · <b>O</b> OTT 전환 · <b>←/→</b> 뉴스 섹션</p>
    <menu>
      <button value="cancel" class="sm-btn ghost">닫기</button>
      <button value="save" id="btn-save" class="sm-btn primary">저장</button>
    </menu>
  </form>
</dialog>

<dialog id="events-dialog">
  <form method="dialog" id="events-form">
    <h3><i class="fas fa-calendar-plus"></i> 특별한 날 추가</h3>
    <div id="events-form-grid">
      <label class="full">이름
        <input type="text" id="ev-name" maxlength="40" placeholder="예: 엄마 생신, 결혼기념일, 여행 출발" required>
      </label>
      <label>날짜
        <input type="date" id="ev-date" required>
      </label>
      <label>종류
        <select id="ev-icon">
          <option value="🎂">🎂 생일</option>
          <option value="💍">💍 기념일</option>
          <option value="❤️">❤️ 연애</option>
          <option value="✈️">✈️ 여행</option>
          <option value="📌">📌 일정</option>
          <option value="📝">📝 시험</option>
          <option value="💰">💰 월급/결제</option>
          <option value="🎉">🎉 이벤트</option>
          <option value="🕯️">🕯️ 제사</option>
          <option value="⭐">⭐ 기타</option>
        </select>
      </label>
      <label>반복
        <select id="ev-repeat">
          <option value="yearly">매년</option>
          <option value="monthly">매월</option>
          <option value="once">한 번만</option>
        </select>
      </label>
      <label class="inline" style="align-self:end;padding-bottom:.6em"><input type="checkbox" id="ev-lunar"> 음력 날짜</label>
    </div>
    <p class="hint"><i class="fas fa-circle-info"></i> 음력 생일·제사는 "음력 날짜"를 체크하면 매년 양력으로 바꿔서 보여줍니다. 연애 기념일은 "한 번만"을 고르면 D+일수로 표시됩니다.</p>
    <menu>
      <button value="cancel" class="sm-btn ghost" formnovalidate>닫기</button>
      <button value="add" class="sm-btn primary"><i class="fas fa-plus"></i> 추가</button>
    </menu>
    <div>
      <div style="font-size:.85em;color:var(--sub);margin-bottom:.3em">내가 등록한 날 (<span id="my-events-count">0</span>)</div>
      <div id="my-events-list"></div>
    </div>
  </form>
</dialog>

<script src="/static/app.js"></script>
</body>
</html>`
