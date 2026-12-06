/* InfoDesk – 커스텀 정보 바탕화면 */
;(() => {
  'use strict'
  const $ = (s) => document.querySelector(s)
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]))
  const pad = (n) => String(n).padStart(2, '0')
  const fmt = (n) => Number(n || 0).toLocaleString('ko-KR')

  /* ======================= 설정 ======================= */
  const CITIES = [
    ['서울', 37.5665, 126.978], ['부산', 35.1796, 129.0756], ['인천', 37.4563, 126.7052], ['대구', 35.8714, 128.6014],
    ['대전', 36.3504, 127.3845], ['광주', 35.1595, 126.8526], ['울산', 35.5384, 129.3114], ['세종', 36.48, 127.289],
    ['수원', 37.2636, 127.0286], ['성남', 37.42, 127.1265], ['고양', 37.6584, 126.832], ['춘천', 37.8813, 127.7298],
    ['강릉', 37.7519, 128.8761], ['청주', 36.6424, 127.489], ['천안', 36.8151, 127.1139], ['전주', 35.8242, 127.148],
    ['목포', 34.8118, 126.3922], ['여수', 34.7604, 127.6622], ['포항', 36.019, 129.3435], ['안동', 36.5684, 128.7294],
    ['창원', 35.2281, 128.6811], ['제주', 33.4996, 126.5312], ['서귀포', 33.2541, 126.56]
  ]
  const SECTIONS = { '100': '정치', '101': '경제', '102': '사회', '103': '생활/문화', '104': '세계', '105': 'IT/과학' }
  const PANELS = { weather: '날씨', news: '뉴스', ott: 'OTT 순위', disaster: '재난/이상현상', fortune: '행운', air: '미세먼지', lotto: '로또/복권', events: '특별한 날', market: '비트코인·주식' }
  const OTTS = {
    netflix: ['넷플릭스', '#e50914'], tving: ['티빙', '#ff153c'], coupangplay: ['쿠팡플레이', '#2a66f6'], wavve: ['웨이브', '#1351f9'],
    disneyplus: ['디즈니+', '#0e47a1'], watcha: ['왓챠', '#ff0558'], kino: ['통합', '#7c3aed']
  }
  const THEMES = [
    ['dark', '검은 화면', '#000000', '#fafafa'], ['light', '흰 화면', '#ffffff', '#000000'],
    ['cyan', '시안', '#cffafe', '#0e7490'], ['pink', '분홍', '#fce7f3', '#db2777'],
    ['lightred', '연빨강', '#fee2e2', '#dc2626'], ['sky', '연하늘', '#e0f2fe', '#0284c7']
  ]
  const DEFAULTS = {
    city: { name: '서울', lat: 37.5665, lon: 126.978 }, birth: '', theme: 'dark', rotate: 30, ottRotate: 20,
    sections: Object.keys(SECTIONS), panels: Object.keys(PANELS), market: null, otts: Object.keys(OTTS), events: [], seconds: true, ticker: true
  }
  let cfg
  try { cfg = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('infodesk') || '{}') } } catch { cfg = { ...DEFAULTS } }
  // URL 파라미터로 덮어쓰기 (예: ?theme=light&city=부산) – 월페이퍼 프로그램용
  const qp = new URLSearchParams(location.search)
  // 데스크톱 프로그램: wallpaper(바탕화면) / fallback(일반 화면) / popup(설정·특별한 날 작은 창)
  const DESKTOP = !!window.InfoDeskDesktop
  const POPUP = DESKTOP && qp.get('mode') === 'popup'
  // 바탕화면 창은 키보드 입력을 받지 않으므로 글자 입력이 필요한 창은 팝업으로
  const wantSettings = () => (DESKTOP && !POPUP ? window.InfoDeskDesktop.popup('settings') : openSettings())
  const wantEvents = () => (DESKTOP && !POPUP ? window.InfoDeskDesktop.popup('events') : openEvents())
  if (qp.get('theme')) cfg.theme = qp.get('theme')
  if (qp.get('city')) { const c = CITIES.find((x) => x[0] === qp.get('city')); if (c) cfg.city = { name: c[0], lat: c[1], lon: c[2] } }
  if (qp.get('birth')) cfg.birth = qp.get('birth')
  // 새 버전에서 추가된 패널은 기존 사용자에게도 자동으로 켜기
  const known = cfg.knownPanels || ['weather', 'news', 'disaster', 'fortune', 'air', 'lotto']
  for (const k of Object.keys(PANELS)) if (!known.includes(k) && !cfg.panels.includes(k)) cfg.panels.push(k)
  cfg.knownPanels = Object.keys(PANELS)
  if (!Array.isArray(cfg.events)) cfg.events = []
  // 아이콘 공간 기본값: 데스크톱 프로그램은 양쪽 1줄, 웹은 없음
  if (typeof cfg.iconLeft !== 'number') cfg.iconLeft = window.InfoDeskDesktop ? 100 : 0
  if (typeof cfg.iconRight !== 'number') cfg.iconRight = window.InfoDeskDesktop ? 100 : 0
  if (qp.get('il')) cfg.iconLeft = Math.max(0, Math.min(800, +qp.get('il') || 0))
  if (qp.get('ir')) cfg.iconRight = Math.max(0, Math.min(800, +qp.get('ir') || 0))
  if (!Array.isArray(cfg.otts) || !cfg.otts.length) cfg.otts = Object.keys(OTTS)
  // 패널 배치 (2줄 × 5칸). 같은 이름이 여러 칸이면 그만큼 넓게 차지
  const DEF_LAYOUT = [['weather', 'news', 'news', 'ott', 'disaster'], ['fortune', 'air', 'lotto', 'events', 'market']]
  function rectOK(rows) {
    const names = new Set(rows.flat().filter((x) => x && x !== '.'))
    for (const n of names) {
      const cells = []; rows.forEach((r, y) => r.forEach((v, x) => v === n && cells.push([x, y])))
      const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1])
      if ((Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1) !== cells.length) return false
    }
    return true
  }
  function validLayout(L) {
    if (!Array.isArray(L) || L.length !== 2 || L.some((r) => !Array.isArray(r) || r.length !== 5)) return false
    const flat = L.flat()
    return flat.every((v) => PANELS[v]) && Object.keys(PANELS).every((k) => flat.includes(k)) && rectOK(L)
  }
  if (!validLayout(cfg.layout)) cfg.layout = null
  const baseLayout = () => (validLayout(cfg.layout) ? cfg.layout : DEF_LAYOUT).map((r) => r.slice())
  const DEFAULT_MARKET = [
    { id: 'kr:005930', name: '삼성전자' }, { id: 'kr:000660', name: 'SK하이닉스' }, { id: 'ws:SPCX.O', name: '스페이스X' }, { id: 'ws:ANT.O', name: '앤트로픽' },
    { id: 'coin:KRW-BTC', name: '비트코인' }, { id: 'coin:KRW-ETH', name: '이더리움' }, { id: 'coin:KRW-SOL', name: '솔라나' }, { id: 'coin:KRW-USDT', name: '테더' }
  ]
  if (!Array.isArray(cfg.market) || !cfg.market.length) cfg.market = DEFAULT_MARKET.map((x) => ({ ...x }))
  const save = () => localStorage.setItem('infodesk', JSON.stringify(cfg))

  const state = { weather: null, air: null, lotto: null, pension: null, disaster: null, news: {}, sid: null, dsTab: 'summary', ott: {}, op: null, apiHol: {}, calOffset: 0 }

  // 서버가 잠깐 멈춰도 화면이 굳지 않도록: 15초 제한 + 1회 재시도 + 연결 상태 표시
  const net = { fails: 0, lastOk: Date.now() }
  async function api(path, retry = 1) {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 15000)
    try {
      const r = await fetch(path, { signal: ctl.signal, cache: 'no-store' })
      const j = await r.json()
      net.fails = 0; net.lastOk = Date.now(); setNetState(true)
      if (!j.ok) throw new Error(j.error || 'API 오류')
      return j.data
    } catch (e) {
      if (e.name === 'AbortError' || e instanceof TypeError) {
        if (retry > 0) { await new Promise((ok) => setTimeout(ok, 2000)); return api(path, retry - 1) }
        if (++net.fails >= 2) setNetState(false)
        throw new Error('서버 연결이 끊겼어요. 자동으로 다시 시도합니다.')
      }
      throw e
    } finally { clearTimeout(t) }
  }
  let netDown = false
  function setNetState(ok) {
    if (ok === !netDown) return
    netDown = !ok
    let el = document.getElementById('net-badge')
    if (!el) {
      el = document.createElement('span'); el.id = 'net-badge'
      el.innerHTML = '<i class="fas fa-plug-circle-xmark"></i> 연결 끊김 · 재시도 중'
      document.getElementById('clock-meta')?.appendChild(el)
    }
    el.style.display = netDown ? '' : 'none'
    // 연결이 돌아오면 전체 새로고침
    if (!netDown && typeof refreshAll === 'function') setTimeout(() => refreshAll(), 500)
  }
  // 예기치 못한 오류가 나도 나머지 화면은 계속 동작
  window.addEventListener('error', (e) => console.warn('[InfoDesk]', e.message))
  window.addEventListener('unhandledrejection', (e) => { console.warn('[InfoDesk]', e.reason); e.preventDefault() })

  /* ======================= 아이콘 공간 ======================= */
  let zoneRz
  function applyIconZone(l = cfg.iconLeft, r = cfg.iconRight) {
    const root = document.documentElement.style
    root.setProperty('--il', l + 'px'); root.setProperty('--ir', r + 'px')
    // 폭이 바뀌었으니 줄 수 다시 계산
    clearTimeout(zoneRz); zoneRz = setTimeout(() => window.dispatchEvent(new Event('resize')), 300)
  }

  /* ======================= 테마 ======================= */
  function applyTheme() {
    let t = cfg.theme
    if (t === 'auto') {
      const d = state.weather?.daily
      const now = new Date()
      if (d) {
        const rise = new Date(d.sunrise[0]), set = new Date(d.sunset[0])
        t = now >= rise && now < set ? 'light' : 'dark'
      } else t = now.getHours() >= 7 && now.getHours() < 19 ? 'light' : 'dark'
    }
    if (!THEMES.some((x) => x[0] === t)) t = 'dark'
    document.documentElement.dataset.theme = t
    document.querySelector('meta[name=theme-color]').content = THEMES.find((x) => x[0] === t)[2]
  }

  /* ======================= 시계 ======================= */
  const WD = ['일', '월', '화', '수', '목', '금', '토']
  function tick() {
    const n = new Date()
    $('#clock-time').firstChild.nodeValue = `${pad(n.getHours())}:${pad(n.getMinutes())}`
    $('#clock-sec').textContent = ':' + pad(n.getSeconds())
    $('#clock-sec').classList.toggle('off', !cfg.seconds)
    $('#clock-date').textContent = `${n.getFullYear()}년 ${n.getMonth() + 1}월 ${n.getDate()}일 (${WD[n.getDay()]})`
    const h = n.getHours()
    const g = h < 5 ? '고요한 새벽이에요 🌙' : h < 11 ? '좋은 아침이에요 ☀️' : h < 14 ? '맛있는 점심 드세요 🍚' : h < 18 ? '활기찬 오후 보내세요 💪' : h < 22 ? '편안한 저녁 되세요 🌆' : '오늘도 수고하셨어요 🌙'
    $('#clock-greet').textContent = `${ganjiDay(n).name}일 · ${g}`
    updateCountdowns(n)
    if (n.getSeconds() === 0) {
      applyTheme()
      if (n.getHours() === 0 && n.getMinutes() === 0) { renderFortune(); renderEvents(); renderChips() }
    }
  }

  /* ======================= 날씨 ======================= */
  const WMO = {
    0: ['맑음', '☀️', '🌙'], 1: ['대체로 맑음', '🌤️', '🌙'], 2: ['구름 조금', '⛅', '☁️'], 3: ['흐림', '☁️', '☁️'],
    45: ['안개', '🌫️'], 48: ['짙은 안개', '🌫️'], 51: ['약한 이슬비', '🌦️'], 53: ['이슬비', '🌦️'], 55: ['강한 이슬비', '🌧️'],
    56: ['어는 이슬비', '🌧️'], 57: ['어는 이슬비', '🌧️'], 61: ['약한 비', '🌦️'], 63: ['비', '🌧️'], 65: ['강한 비', '🌧️'],
    66: ['어는 비', '🌧️'], 67: ['강한 어는 비', '🌧️'], 71: ['약한 눈', '🌨️'], 73: ['눈', '🌨️'], 75: ['폭설', '❄️'],
    77: ['싸락눈', '🌨️'], 80: ['소나기', '🌦️'], 81: ['강한 소나기', '🌧️'], 82: ['폭우', '⛈️'], 85: ['눈 소나기', '🌨️'],
    86: ['강한 눈 소나기', '❄️'], 95: ['뇌우', '⛈️'], 96: ['우박 뇌우', '⛈️'], 99: ['강한 우박 뇌우', '⛈️']
  }
  const wx = (code, day = 1) => { const w = WMO[code] || ['-', '🌡️']; return { t: w[0], i: (!day && w[2]) || w[1] } }
  const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서']

  async function loadWeather() {
    try {
      state.weather = await api(`/api/weather?lat=${cfg.city.lat}&lon=${cfg.city.lon}`)
      renderWeather(); applyTheme(); renderChips()
    } catch (e) { $('#weather-body').innerHTML = `<div class="error">날씨 정보를 불러오지 못했습니다.<br><span class="tiny">${esc(e.message)}</span></div>` }
  }
  function renderWeather() {
    const w = state.weather; if (!w) return
    const c = w.current, d = w.daily, h = w.hourly
    const now = wx(c.weather_code, c.is_day)
    $('#weather-loc').textContent = `${cfg.city.name} · ${c.time.slice(11, 16)} 기준`
    const sr = d.sunrise[0].slice(11, 16), ss = d.sunset[0].slice(11, 16)
    const allMin = Math.min(...d.temperature_2m_min), allMax = Math.max(...d.temperature_2m_max)
    const span = Math.max(1, allMax - allMin)
    const hours = h.time.map((t, i) => ({ t, i })).filter((_, k) => k % 3 === 0).slice(0, 8)
    $('#weather-body').innerHTML = `
      <div class="wx-now">
        <div class="wx-icon">${now.i}</div>
        <div class="wx-temp">${Math.round(c.temperature_2m)}<sup>°C</sup></div>
        <div>
          <div class="wx-desc">${now.t}</div>
          <div class="wx-range">최고 ${Math.round(d.temperature_2m_max[0])}° · 최저 ${Math.round(d.temperature_2m_min[0])}°</div>
          <div class="wx-range">체감 ${Math.round(c.apparent_temperature)}°</div>
        </div>
      </div>
      <div class="wx-grid">
        <div class="wx-cell"><div class="k">습도</div><div class="v">${c.relative_humidity_2m}%</div></div>
        <div class="wx-cell"><div class="k">바람</div><div class="v">${DIRS[Math.round(c.wind_direction_10m / 45) % 8]} ${c.wind_speed_10m.toFixed(1)}m/s</div></div>
        <div class="wx-cell"><div class="k">강수확률</div><div class="v">${d.precipitation_probability_max[0] ?? 0}%</div></div>
        <div class="wx-cell"><div class="k">자외선</div><div class="v">${uvText(d.uv_index_max[0])}</div></div>
        <div class="wx-cell"><div class="k">일출</div><div class="v">${sr}</div></div>
        <div class="wx-cell"><div class="k">일몰</div><div class="v">${ss}</div></div>
      </div>
      <div class="wx-hourly">${hours.map(({ t, i }) => {
        const x = wx(h.weather_code[i], h.is_day[i])
        return `<div><div class="h">${+t.slice(11, 13)}시</div><div class="i">${x.i}</div><div class="t">${Math.round(h.temperature_2m[i])}°</div><div class="p">${h.precipitation_probability[i] ?? 0}%</div></div>`
      }).join('')}</div>
      <div class="wx-daily">${d.time.map((t, i) => {
        const dt = new Date(t + 'T00:00:00')
        const lo = d.temperature_2m_min[i], hi = d.temperature_2m_max[i]
        return `<div class="wx-day"><span class="d">${i === 0 ? '오늘' : WD[dt.getDay()] + ' ' + dt.getDate()}</span>
          <span>${wx(d.weather_code[i]).i}</span><span class="lo">${Math.round(lo)}°</span>
          <div class="wx-bar"><span style="left:${((lo - allMin) / span) * 100}%;right:${100 - ((hi - allMin) / span) * 100}%"></span></div>
          <span class="hi">${Math.round(hi)}°</span></div>`
      }).join('')}</div>`
    if (matchMedia('(min-width:1281px) and (min-aspect-ratio:4/3)').matches) trimOverflow($('#weather-body'), '.wx-day')
  }
  const uvText = (u) => { u = u ?? 0; const g = u < 3 ? '낮음' : u < 6 ? '보통' : u < 8 ? '높음' : u < 11 ? '매우높음' : '위험'; return `${g} ${Math.round(u)}` }

  /* ======================= 미세먼지 ======================= */
  // 환경부 통합 기준
  const PM10 = [[30, '좋음', '#3b82f6', '😊'], [80, '보통', '#22c55e', '🙂'], [150, '나쁨', '#f97316', '😷'], [1e9, '매우나쁨', '#ef4444', '🤢']]
  const PM25 = [[15, '좋음', '#3b82f6', '😊'], [35, '보통', '#22c55e', '🙂'], [75, '나쁨', '#f97316', '😷'], [1e9, '매우나쁨', '#ef4444', '🤢']]
  const grade = (v, t) => t.find((x) => v <= x[0])
  async function loadAir() {
    try { state.air = await api(`/api/air?lat=${cfg.city.lat}&lon=${cfg.city.lon}`); renderAir(); renderChips() }
    catch (e) { $('#air-body').innerHTML = `<div class="error">미세먼지 정보를 불러오지 못했습니다.<br><span class="tiny">${esc(e.message)}</span></div>` }
  }
  function ring(v, max, color, face) {
    const r = 42, C = 2 * Math.PI * r, p = Math.min(1, v / max)
    return `<div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--line)" stroke-width="9"/>
      <circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C * p} ${C}"/></svg>
      <div class="face">${face}</div></div>`
  }
  function renderAir() {
    const a = state.air; if (!a) return
    const c = a.current
    const g10 = grade(c.pm10, PM10), g25 = grade(c.pm2_5, PM25)
    const worst = PM10.indexOf(g10) > PM25.indexOf(g25) ? g10 : g25
    $('#air-sub').textContent = `${cfg.city.name} · 종합 ${worst[1]}`
    const tips = { '좋음': '야외 활동하기 좋은 날이에요!', '보통': '일반적인 야외 활동에 지장 없어요.', '나쁨': '장시간 실외 활동은 줄이고 마스크를 챙기세요.', '매우나쁨': '외출을 자제하고 KF94 마스크를 착용하세요.' }
    const hrs = a.hourly.pm2_5.slice(0, 24)
    const mx = Math.max(40, ...hrs)
    $('#air-body').innerHTML = `
      <div class="air-main">
        <div class="air-gauge"><div class="label">미세먼지 PM10</div>${ring(c.pm10, 150, g10[2], g10[3])}
          <div class="grade" style="color:${g10[2]}">${g10[1]}</div><div class="val"><b>${Math.round(c.pm10)}</b> ㎍/㎥</div></div>
        <div class="air-gauge"><div class="label">초미세먼지 PM2.5</div>${ring(c.pm2_5, 75, g25[2], g25[3])}
          <div class="grade" style="color:${g25[2]}">${g25[1]}</div><div class="val"><b>${Math.round(c.pm2_5)}</b> ㎍/㎥</div></div>
      </div>
      <div class="air-mini">
        <div><div class="k">오존</div><div class="v">${(c.ozone / 1960).toFixed(3)}</div></div>
        <div><div class="k">이산화질소</div><div class="v">${(c.nitrogen_dioxide / 1880).toFixed(3)}</div></div>
        <div><div class="k">일산화탄소</div><div class="v">${(c.carbon_monoxide / 1145).toFixed(1)}</div></div>
        <div><div class="k">황사</div><div class="v">${Math.round(c.dust ?? 0)}</div></div>
      </div>
      <div class="air-chart" title="향후 24시간 PM2.5 예보">${hrs.map((v) => `<span style="height:${(v / mx) * 100}%;background:${grade(v, PM25)[2]}"></span>`).join('')}</div>
      <div class="air-chart-label"><span>지금</span><span>PM2.5 24시간 예보</span><span>+24h</span></div>
      <p class="tiny" style="margin-top:.5em">💡 ${tips[worst[1]]} <span>(가스 단위 ppm · CAMS 모델 기반)</span></p>`
  }

  /* ======================= 뉴스 ======================= */
  let newsTimer = null, newsStart = 0
  const activeSections = () => (cfg.sections.length ? cfg.sections : ['100'])
  function renderNewsTabs() {
    $('#news-tabs').innerHTML = activeSections().map((s) => `<button class="tab ${s === state.sid ? 'active' : ''}" data-sid="${s}">${SECTIONS[s]}</button>`).join('')
  }
  async function showSection(sid, force) {
    state.sid = sid; renderNewsTabs()
    const cached = state.news[sid]
    if (cached && !force && Date.now() - cached.at < 5 * 60e3) renderNews(cached.data)
    else {
      if (!cached) $('#news-body').innerHTML = '<div class="loading">불러오는 중…</div>'
      try {
        const data = await api(`/api/news?sid=${sid}`)
        state.news[sid] = { at: Date.now(), data }
        if (state.sid === sid) renderNews(data)
        renderTicker()
      } catch (e) { if (!cached) $('#news-body').innerHTML = `<div class="error">뉴스를 불러오지 못했습니다.<br><span class="tiny">${esc(e.message)}</span></div>` }
    }
    newsStart = Date.now()
  }
  function renderNews(data) {
    const body = $('#news-body')
    const fixed = getComputedStyle(body).overflowY !== 'visible' && matchMedia('(min-width:1281px) and (min-aspect-ratio:4/3)').matches
    const items = data.items.slice(0, fixed ? 20 : 12)
    body.innerHTML = items.map((n, i) => `
      <a class="news-item ${n.thumb ? '' : 'no-thumb'}" href="${esc(n.link)}" target="_blank" rel="noopener" style="animation-delay:${i * 30}ms">
        ${n.thumb ? `<img class="news-thumb" src="${esc(n.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : ''}
        <div><div class="news-title">${esc(n.title)}</div><div class="news-lede">${esc(n.lede)}</div><div class="news-press">${esc(n.press)}</div></div>
      </a>`).join('')
    if (fixed) trimOverflow(body, '.news-item', 2)
  }
  // 패널 높이를 넘는 항목 제거 (잘린 줄이 보이지 않게)
  function trimOverflow(body, sel, step = 1) {
    const limit = body.getBoundingClientRect().bottom - parseFloat(getComputedStyle(body).paddingBottom) + 1
    const els = [...body.querySelectorAll(sel)]
    let keep = els.length
    while (keep > step && els[keep - 1].getBoundingClientRect().bottom > limit) keep -= step
    els.slice(keep).forEach((e) => e.remove())
  }
  function nextSection(dir = 1) {
    const list = activeSections()
    const i = list.indexOf(state.sid)
    showSection(list[(i + dir + list.length) % list.length])
  }
  function newsLoop() {
    clearInterval(newsTimer)
    newsTimer = setInterval(() => {
      const sec = +cfg.rotate
      const bar = $('#news-progress-bar')
      if (!sec) { bar.style.width = '0'; return }
      const p = (Date.now() - newsStart) / (sec * 1000)
      bar.style.width = Math.min(100, p * 100) + '%'
      if (p >= 1 && !$('#news-panel').matches(':hover')) nextSection(1)
    }, 250)
  }
  function renderTicker() {
    if (!cfg.ticker) return
    const all = []
    for (const s of activeSections()) for (const n of state.news[s]?.data.items.slice(0, 6) || []) all.push(`[${SECTIONS[s]}] ${n.title}`)
    if (!all.length) return
    const el = $('#ticker-inner')
    el.innerHTML = all.map((t) => `<span>${esc(t)}</span>`).join('')
    el.style.animationDuration = Math.max(60, all.length * 9) + 's'
  }
  async function preloadNews() {
    for (const s of activeSections()) {
      if (s === state.sid) continue
      try { state.news[s] = { at: Date.now(), data: await api(`/api/news?sid=${s}`) } } catch {}
    }
    renderTicker()
  }

  /* ======================= 행운 (띠·일진) ======================= */
  const GAN = '갑을병정무기경신임계', JI = '자축인묘진사오미신유술해'
  const ZODIAC = [['쥐', '🐭'], ['소', '🐮'], ['호랑이', '🐯'], ['토끼', '🐰'], ['용', '🐲'], ['뱀', '🐍'], ['말', '🐴'], ['양', '🐑'], ['원숭이', '🐵'], ['닭', '🐔'], ['개', '🐶'], ['돼지', '🐷']]
  function ganjiDay(d) {
    // 1900-01-01 = 갑술일(甲戌, 60갑자 인덱스 10)
    const days = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1900, 0, 1)) / 864e5)
    const i = (((days + 10) % 60) + 60) % 60
    return { i, name: GAN[i % 10] + JI[i % 12], ji: i % 12 }
  }
  function rng(seed) { // mulberry32
    let a = seed >>> 0
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  }
  const COLORS = [['빨강', '#ef4444'], ['주황', '#f97316'], ['노랑', '#facc15'], ['초록', '#22c55e'], ['하늘', '#38bdf8'], ['파랑', '#2563eb'], ['남색', '#3730a3'], ['보라', '#a855f7'], ['분홍', '#f472b6'], ['흰색', '#ffffff'], ['검정', '#111111'], ['금색', '#d4a017'], ['은색', '#c0c0c0'], ['민트', '#5eead4'], ['베이지', '#e7d3b0'], ['갈색', '#92400e'], ['시안', '#06b6d4'], ['연분홍', '#f9a8d4'], ['연빨강', '#fca5a5'], ['연하늘', '#7dd3fc']]
  const DIRECTIONS = ['동쪽', '서쪽', '남쪽', '북쪽', '동남쪽', '동북쪽', '서남쪽', '서북쪽']
  const ITEMS = ['손수건', '볼펜', '향수', '시계', '반지', '머그컵', '노트', '이어폰', '우산', '열쇠고리', '책', '선글라스', '모자', '초콜릿', '꽃', '동전지갑']
  const MSGS = [
    '뜻밖의 기회가 찾아오는 날입니다. 망설이지 말고 잡으세요.', '주변 사람의 조언이 큰 도움이 됩니다. 귀를 열어두세요.',
    '작은 지출이 쌓일 수 있으니 계획적인 소비가 필요합니다.', '오래 미뤄둔 일을 마무리하기 좋은 날입니다.',
    '새로운 인연이 다가옵니다. 먼저 인사를 건네보세요.', '무리하지 말고 컨디션 관리에 신경 쓰세요.',
    '노력한 만큼 인정받는 하루입니다. 자신감을 가지세요.', '말 한마디가 천 냥 빚을 갚습니다. 부드러운 말투를 유지하세요.',
    '금전운이 상승합니다. 다만 충동구매는 피하세요.', '가까운 사람과의 대화에서 좋은 아이디어를 얻습니다.',
    '서두르면 실수가 생깁니다. 한 번 더 확인하세요.', '기다리던 소식이 들려올 수 있는 날입니다.',
    '창의력이 빛나는 날! 새로운 시도를 해보세요.', '휴식이 곧 생산성입니다. 잠깐의 산책을 추천합니다.',
    '정리정돈을 하면 운이 트입니다. 책상부터 치워보세요.', '예상치 못한 곳에서 행운이 찾아옵니다.'
  ]
  // 삼합/육합 기반 간단 궁합 (일진의 지지와 본인 띠)
  const SAMHAP = [[8, 0, 4], [2, 6, 10], [5, 9, 1], [11, 3, 7]]
  const YUKHAP = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 }
  function renderFortune() {
    const now = new Date()
    const gd = ganjiDay(now)
    const ymd = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
    const by = parseInt(cfg.birth)
    const zi = by ? (((by - 4) % 12) + 12) % 12 : null
    const r = rng(ymd * 31 + (zi ?? 99) * 7919 + (by || 0))
    const pick = (arr) => arr[Math.floor(r() * arr.length)]
    const nums = []
    while (nums.length < 6) { const n = 1 + Math.floor(r() * 45); if (!nums.includes(n)) nums.push(n) }
    nums.sort((a, b) => a - b)
    const color = pick(COLORS)
    const luckyAnimal = ZODIAC[YUKHAP[gd.ji]] // 오늘 일진과 육합인 띠
    let bonus = 0
    if (zi !== null) {
      if (YUKHAP[zi] === gd.ji) bonus = 2
      else if (SAMHAP.some((g) => g.includes(zi) && g.includes(gd.ji))) bonus = 1
      else if ((zi + 6) % 12 === gd.ji) bonus = -1 // 충
    }
    const star = () => Math.max(1, Math.min(5, 2 + Math.floor(r() * 3) + (bonus > 0 ? 1 : bonus < 0 ? -1 : 0)))
    const st = { 총운: star(), 금전: star(), 애정: star(), 건강: star() }
    const stars = (n) => '★'.repeat(n) + '<span style="color:var(--line)">' + '★'.repeat(5 - n) + '</span>'
    const z = zi !== null ? ZODIAC[zi] : null
    const rel = bonus === 2 ? '오늘 일진과 육합! 최고의 궁합' : bonus === 1 ? '오늘 일진과 삼합으로 순조로운 날' : bonus === -1 ? '오늘 일진과 충, 신중하게 행동하세요' : '평온한 흐름의 하루'
    $('#fortune-sub').textContent = `${now.getMonth() + 1}/${now.getDate()} ${gd.name}일 (${ZODIAC[gd.ji][0]}의 날)`
    $('#fortune-body').innerHTML = `
      <div class="ft-zodiac">
        <div class="ft-emoji">${z ? z[1] : ZODIAC[gd.ji][1]}</div>
        <div><div class="ft-zname">${z ? `${by}년생 ${z[0]}띠` : `오늘은 ${ZODIAC[gd.ji][0]}의 날`}</div>
          <div class="ft-msg">${z ? rel + ' · ' : ''}${pick(MSGS)}</div>
          ${z ? '' : '<div class="tiny">⚙️ 설정에서 출생년도를 입력하면 띠 운세를 볼 수 있어요</div>'}</div>
      </div>
      <div class="stars">${Object.entries(st).map(([k, v]) => `<div>${k}<b>${stars(v)}</b></div>`).join('')}</div>
      <div class="ft-row">
        <div class="ft-box"><div class="k">행운의 색상</div><div class="v"><span class="swatch" style="background:${color[1]}"></span>${color[0]}</div></div>
        <div class="ft-box"><div class="k">행운의 띠</div><div class="v">${luckyAnimal[1]} ${luckyAnimal[0]}띠</div></div>
        <div class="ft-box"><div class="k">행운의 방향</div><div class="v">🧭 ${pick(DIRECTIONS)}</div></div>
        <div class="ft-box"><div class="k">행운의 아이템</div><div class="v">🎁 ${pick(ITEMS)}</div></div>
      </div>
      <div class="ft-box" style="margin-top:.45em"><div class="k">오늘의 행운 숫자</div>
        <div class="ft-nums">${nums.map((n) => `<span>${n}</span>`).join('')}</div></div>
      <p class="tiny" style="margin-top:.5em">※ 재미로 보는 운세입니다. 매일 자정에 바뀝니다.</p>`
  }

  /* ======================= 로또 / 연금복권 ======================= */
  const ballClass = (n) => (n <= 10 ? 'b1' : n <= 20 ? 'b2' : n <= 30 ? 'b3' : n <= 40 ? 'b4' : 'b5')
  const balls = (arr, sm = '') => arr.map((n) => `<span class="ball ${sm} ${ballClass(n)}">${n}</span>`).join('')
  async function loadLotto() {
    const [l, p] = await Promise.allSettled([api('/api/lotto'), api('/api/pension')])
    if (l.status === 'fulfilled') state.lotto = l.value
    if (p.status === 'fulfilled') state.pension = p.value
    renderLotto(); renderChips()
  }
  // KST 기준 다음 추첨 시각
  function nextDraw(weekday, hh, mm) {
    const now = new Date()
    const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60e3)
    const t = new Date(kst); t.setHours(hh, mm, 0, 0)
    let add = (weekday - kst.getDay() + 7) % 7
    if (add === 0 && kst >= t) add = 7
    t.setDate(t.getDate() + add)
    return t.getTime() - kst.getTime()
  }
  const dhms = (ms) => { const s = Math.floor(ms / 1000); const d = Math.floor(s / 86400); return `${d ? d + '일 ' : ''}${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` }
  function updateCountdowns() {
    const a = $('#cd-lotto'), b = $('#cd-pension'), c = $('#chip-lotto')
    const lm = nextDraw(6, 20, 35), pm = nextDraw(4, 19, 5)
    if (a) a.textContent = dhms(lm)
    if (b) b.textContent = dhms(pm)
    if (c) c.textContent = dhms(lm)
  }
  // 당첨자 수 표 (로또 1·2·3등 / 연금 1·2등·보너스)
  const won = (n, unit = '명') => (n == null ? '-' : `<b>${fmt(n)}</b>${unit}`)
  const eok = (v) => {
    if (v == null) return '-'
    if (v >= 1e8) { const e = v / 1e8; return (e >= 10 ? Math.round(e) : e.toFixed(1).replace(/\.0$/, '')) + '억원' }
    if (v >= 1e4) return fmt(Math.round(v / 1e4)) + '만원'
    return fmt(v) + '원'
  }
  function renderLotto() {
    const l = state.lotto, p = state.pension
    $('#lotto-sub').textContent = l ? `${l.date} 추첨` : '-'
    const body = $('#lotto-body')
    body.innerHTML = `
      <div class="lt-sec">
        <div class="lt-title"><span>🎱 로또 6/45 <b>${l ? l.round + '회' : ''}</b></span><span class="lt-info">다음 추첨 <span class="countdown" id="cd-lotto"></span></span></div>
        ${l ? `<div class="balls">${balls(l.numbers)}<span class="plus">+</span>${balls([l.bonus])}</div>` : '<div class="error">불러오기 실패</div>'}
      </div>
      <div class="lt-sec">
        <div class="lt-title"><span>💰 연금복권720+ <b>${p ? p.round + '회' : ''}</b></span><span class="lt-info">다음 추첨 <span class="countdown" id="cd-pension"></span></span></div>
        ${p ? `<div class="balls"><span class="ball pen grp">${esc(p.group)}</span><span class="plus">조</span>${String(p.number).split('').map((d) => `<span class="ball pen">${d}</span>`).join('')}</div>
        <div class="lt-info">${p.date} 추첨${p.bonus ? ` · 보너스 각조 ${esc(p.bonus)}` : ''}</div>` : '<div class="error">불러오기 실패</div>'}
      </div>
      <div class="lt-sec win-sec">
        <div class="lt-title"><span>🏆 당첨자 수</span><span class="lt-info">지난 회차</span></div>
        <div class="win-grid">
          <div class="win-col">
            <div class="win-h">로또 ${l ? l.round + '회' : ''}</div>
            <div class="win-row r1"><span class="win-rk">1등</span><span class="win-n">${won(l?.firstWinners)}</span><span class="win-amt">${eok(l?.firstPrize)}</span></div>
            <div class="win-row r2"><span class="win-rk">2등</span><span class="win-n">${won(l?.secondWinners)}</span><span class="win-amt">${eok(l?.secondPrize)}</span></div>
            ${l?.thirdWinners != null ? `<div class="win-row"><span class="win-rk">3등</span><span class="win-n">${won(l.thirdWinners)}</span><span class="win-amt">${eok(l.thirdPrize)}</span></div>` : ''}
          </div>
          <div class="win-col">
            <div class="win-h">연금 ${p ? p.round + '회' : ''}</div>
            <div class="win-row r1"><span class="win-rk">1등</span><span class="win-n">${won(p?.firstWinners, '매')}</span><span class="win-amt">월 700만</span></div>
            <div class="win-row r2"><span class="win-rk">2등</span><span class="win-n">${won(p?.secondWinners, '매')}</span><span class="win-amt">월 100만</span></div>
            ${p?.bonusWinners != null ? `<div class="win-row"><span class="win-rk">보너스</span><span class="win-n">${won(p.bonusWinners, '매')}</span><span class="win-amt">월 100만</span></div>` : ''}
          </div>
        </div>
      </div>`
    updateCountdowns()
  }

  /* ======================= 비트코인 · 주식 (월간 그래프) ======================= */
  const MK_ICON = {
    '005930': ['S', '#1428a0'], '000660': ['SK', '#ea002c'], SPCX: ['X', '#111827'], ANT: ['A', '#d97757'],
    BTC: ['₿', '#f7931a'], ETH: ['Ξ', '#627eea'], SOL: ['◎', '#9945ff'], USDT: ['₮', '#26a17b']
  }
  async function loadMarket() {
    try { state.market = await api('/api/market?items=' + encodeURIComponent(cfg.market.map((x) => x.id).join(','))); renderMarket() }
    catch (e) { if (!state.market) $('#market-body').innerHTML = `<div class="error">시세를 불러오지 못했습니다.<br><span class="tiny">${esc(e.message)}</span></div>` }
  }
  // 월간 종가 → SVG 스파크라인 (상승 빨강 / 하락 파랑, 한국식)
  function sparkline(points, up) {
    if (!points || points.length < 2) return '<svg class="mk-spark"></svg>'
    const W = 100, H = 30, vals = points.map((p) => p.c)
    const mn = Math.min(...vals), mx = Math.max(...vals), span = mx - mn || 1
    const xy = vals.map((v, i) => [(i / (vals.length - 1)) * W, H - 2 - ((v - mn) / span) * (H - 4)])
    const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    const color = up ? '#ef4444' : '#3b82f6'
    const id = 'g' + Math.random().toString(36).slice(2, 8)
    const [lx, ly] = xy[xy.length - 1]
    return `<svg class="mk-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      <polygon points="0,${H} ${line} ${W},${H}" fill="url(#${id})"/>
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      <circle cx="${lx}" cy="${ly}" r="2.2" fill="${color}" vector-effect="non-scaling-stroke"/></svg>`
  }
  function renderMarket() {
    const box = $('#market-body'); if (!box || !state.market) return
    const c = (r) => (r > 0 ? 'c-up' : r < 0 ? 'c-down' : 'c-flat')
    const pct = (r, arrow = true) => (r == null ? '-' : `${arrow ? (r > 0 ? '▲' : r < 0 ? '▼' : '') : r > 0 ? '+' : ''}${arrow ? Math.abs(r).toFixed(2) : r.toFixed(1)}%`)
    const money = (it) => {
      if (it.price == null) return '-'
      if (it.cur === 'USD') return '$' + it.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      return fmt(Math.round(it.price)) + '원'
    }
    const period = (it) => {
      if (!it.points?.length) return ''
      const n = it.points.length
      return it.unit === 'week' ? `상장 후 ${n}주` : n >= 12 ? '1년' : `${n}개월`
    }
    box.classList.toggle('dense', state.market.items.length > 8)
    box.innerHTML = state.market.items.map((it, i) => {
      const [ic, bg] = MK_ICON[it.key] || [it.name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, /^[A-Za-z0-9]{2}/.test(it.name) ? 2 : 1) || '?', it.kind === 'coin' ? '#0f766e' : it.kind === 'us' ? '#334155' : '#475569']
      const tip = `${it.name} · ${period(it)} ${it.unit === 'week' ? '주간' : '월간'} 종가\n` +
        (it.points || []).map((p) => `${p.t}  ${it.cur === 'USD' ? '$' + p.c.toFixed(2) : fmt(Math.round(p.c)) + '원'}`).join('\n')
      return `<div class="mk-row" title="${esc(tip)}" style="animation-delay:${i * 30}ms">
        <div class="mk-id"><span class="mk-ic" style="background:${bg}">${ic}</span>
          <div style="min-width:0"><div class="mk-nm">${esc(it.name)}${it.open === false ? '<i class="mk-shut" title="장 마감"></i>' : ''}</div>
          <span class="mk-pr ${c(it.periodRate)}">${period(it)} ${pct(it.periodRate, false)}</span></div></div>
        ${sparkline(it.points, (it.periodRate ?? 0) >= 0)}
        <div class="mk-val"><b>${money(it)}</b><span class="${c(it.rate)}">${pct(it.rate)}</span></div>
      </div>`
    }).join('')
    const t = new Date(); $('#market-sub').textContent = `월간 그래프 · ${pad(t.getHours())}:${pad(t.getMinutes())} 갱신`
  }

  /* ======================= 재난 / 이상현상 ======================= */
  const TYPE = { TC: ['태풍', '🌀'], FL: ['홍수', '🌊'], VO: ['화산', '🌋'], DR: ['가뭄', '🏜️'], WF: ['산불', '🔥'], EQ: ['지진', '🫨'] }
  const LEVEL = { Green: '#16a34a', Orange: '#f97316', Red: '#dc2626' }
  const magColor = (m) => (m >= 7 ? '#7f1d1d' : m >= 6 ? '#dc2626' : m >= 5 ? '#f97316' : m >= 4 ? '#eab308' : '#64748b')
  function distKm(a, b, c, d) {
    const R = 6371, toR = Math.PI / 180
    const x = Math.sin(((c - a) * toR) / 2) ** 2 + Math.cos(a * toR) * Math.cos(c * toR) * Math.sin(((d - b) * toR) / 2) ** 2
    return 2 * R * Math.asin(Math.sqrt(x))
  }
  const ago = (t) => { const m = Math.floor((Date.now() - new Date(t).getTime()) / 60e3); return m < 60 ? `${Math.max(0, m)}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전` }
  const PLACE_KO = [[/South Korea/i, '대한민국'], [/North Korea/i, '북한'], [/Japan/i, '일본'], [/China/i, '중국'], [/Taiwan/i, '대만'], [/Philippines/i, '필리핀'], [/Indonesia/i, '인도네시아'], [/Russia/i, '러시아'], [/Alaska/i, '알래스카'], [/California/i, '캘리포니아'], [/Hawaii/i, '하와이'], [/Chile/i, '칠레'], [/Peru/i, '페루'], [/Mexico/i, '멕시코'], [/Tonga/i, '통가'], [/Fiji/i, '피지'], [/Papua New Guinea/i, '파푸아뉴기니'], [/New Zealand/i, '뉴질랜드'], [/Turkey|Türkiye/i, '튀르키예'], [/Iran/i, '이란'], [/Greece/i, '그리스'], [/Italy/i, '이탈리아'], [/Puerto Rico/i, '푸에르토리코'], [/Nevada/i, '네바다'], [/Vanuatu/i, '바누아투'], [/Solomon Islands/i, '솔로몬제도'], [/Australia/i, '호주'], [/United States/i, '미국'], [/India/i, '인도']]
  const placeKo = (p) => { for (const [re, k] of PLACE_KO) if (re.test(p || '')) return `${k} · ${p}`; return p || '-' }

  async function loadDisaster() {
    try { state.disaster = await api('/api/disaster'); renderDisaster(); renderChips() }
    catch (e) { $('#disaster-body').innerHTML = `<div class="error">재난 정보를 불러오지 못했습니다.<br><span class="tiny">${esc(e.message)}</span></div>` }
  }
  function renderDisasterTabs() {
    const tabs = { summary: '요약', quake: '지진', events: '태풍', space: '우주' }
    $('#disaster-tabs').innerHTML = Object.entries(tabs).map(([k, v]) => `<button class="tab ${k === state.dsTab ? 'active' : ''}" data-ds="${k}">${v}</button>`).join('')
  }
  function quakeItem(q) {
    const d = distKm(cfg.city.lat, cfg.city.lon, q.lat, q.lon)
    return `<a class="ds-item ${d < 1000 ? 'ds-near' : ''}" href="${esc(q.url)}" target="_blank" rel="noopener">
      <div class="ds-badge" style="background:${magColor(q.mag)}">${q.mag?.toFixed(1)}</div>
      <div style="min-width:0"><div class="ds-title">${esc(placeKo(q.place))}</div>
      <div class="ds-meta">${ago(q.time)} · 깊이 ${Math.round(q.depth)}km · ${cfg.city.name}에서 ${fmt(Math.round(d))}km${q.tsunami ? ' · <b style="color:#ef4444">쓰나미 정보</b>' : ''}</div></div></a>`
  }
  function eventItem(e) {
    const t = TYPE[e.type] || [e.type, '⚠️']
    return `<a class="ds-item" href="${esc(e.url || '#')}" target="_blank" rel="noopener">
      <div class="ds-badge" style="background:${LEVEL[e.level] || '#64748b'}">${t[1]}</div>
      <div style="min-width:0"><div class="ds-title">${t[0]} · ${esc(e.eventname || e.country || e.name)}</div>
      <div class="ds-meta">${esc(e.country || '')} ${e.level ? `· 경보 ${e.level === 'Red' ? '적색' : e.level === 'Orange' ? '주황' : '녹색'}` : ''} · ${ago(e.from)}${e.severity ? ' · ' + esc(e.severity) : ''}</div></div></a>`
  }
  function renderDisaster() {
    renderDisasterTabs()
    const D = state.disaster; if (!D) return
    const body = $('#disaster-body')
    const qs = [...D.quakes].sort((a, b) => b.time - a.time)
    const big = qs.filter((q) => q.mag >= 4.5)
    const near = qs.filter((q) => distKm(cfg.city.lat, cfg.city.lon, q.lat, q.lon) < 1000)
    const tc = D.events.filter((e) => e.type === 'TC')
    const kp = D.space?.kp
    const kpTxt = kp == null ? '-' : kp >= 7 ? '강한 지자기 폭풍' : kp >= 5 ? '지자기 폭풍' : kp >= 4 ? '활발' : '안정'
    if (state.dsTab === 'summary') {
      const maxQ = qs.reduce((m, q) => (q.mag > (m?.mag ?? 0) ? q : m), null)
      body.innerHTML = `
        <canvas class="world" id="world-map"></canvas>
        <div class="ds-summary">
          <div class="ds-card"><div class="k">🫨 7일간 지진 (M4.5+)</div><div class="v">${big.length}건</div><div class="s">최대 M${maxQ?.mag?.toFixed(1) ?? '-'} ${esc(maxQ?.place || '')}</div></div>
          <div class="ds-card"><div class="k">📍 ${cfg.city.name} 반경 1000km</div><div class="v" style="color:${near.length ? '#ef4444' : 'inherit'}">${near.length}건</div><div class="s">${near[0] ? `최근 M${near[0].mag.toFixed(1)} ${ago(near[0].time)}` : '최근 7일 감지 없음'}</div></div>
          <div class="ds-card"><div class="k">🌀 활동 중인 태풍</div><div class="v">${tc.length}개</div><div class="s">${esc(tc.map((t) => t.eventname).join(', ') || '없음')}</div></div>
          <div class="ds-card"><div class="k">🌞 지자기 지수 (Kp)</div><div class="v">${kp ?? '-'}</div><div class="s">${kpTxt}${kp >= 5 ? ' · 오로라/통신 장애 가능' : ''}</div></div>
        </div>
        ${[...D.events.filter((e) => e.level !== 'Green'), ...big.slice(0, 3).map((q) => ({ q }))].slice(0, 8).map((x) => (x.q ? quakeItem(x.q) : eventItem(x))).join('')}
        ${tc.slice(0, 3).map(eventItem).join('')}
        ${qs.slice(0, 10).map(quakeItem).join('')}`
      drawMap(D)
    } else if (state.dsTab === 'quake') {
      body.innerHTML = `<p class="tiny" style="margin-bottom:.3em">최근 7일 · 규모 2.5 이상 · 붉은 테두리 = ${cfg.city.name} 1000km 이내 (USGS)</p>` +
        [...near, ...qs.filter((q) => q.mag >= 4 && !near.includes(q))].slice(0, 60).map(quakeItem).join('')
    } else if (state.dsTab === 'events') {
      const ev = [...D.events].sort((a, b) => (b.level === 'Red') - (a.level === 'Red') || (b.level === 'Orange') - (a.level === 'Orange') || new Date(b.from) - new Date(a.from))
      body.innerHTML = `<p class="tiny" style="margin-bottom:.3em">GDACS 전지구 재난경보시스템 · 태풍/홍수/화산/가뭄/산불</p>` + (ev.map(eventItem).join('') || '<div class="loading">진행 중인 재해가 없습니다</div>')
    } else {
      const rec = D.space?.recent || []
      body.innerHTML = `
        <div class="ds-card"><div class="k">현재 Kp 지수 (NOAA SWPC)</div><div class="v">${kp ?? '-'} <span style="font-size:.6em">${kpTxt}</span></div></div>
        <div class="kp-bars">${rec.map((r) => `<div><span style="height:${(r.kp / 9) * 100}%;background:${r.kp >= 5 ? '#ef4444' : r.kp >= 4 ? '#eab308' : '#22c55e'}"></span><small>${new Date(r.time.replace(' ', 'T') + 'Z').getHours()}시</small></div>`).join('')}</div>
        <p class="tiny">Kp 0~3 안정 · 4 활발 · 5 이상 지자기 폭풍(G1~G5). 폭풍 시 GPS·무선통신 장애, 고위도 오로라가 나타날 수 있습니다.</p>`
    }
  }
  /* 세계 지도 (world-atlas + topojson, 실패 시 격자만 표시) */
  let land = null
  async function getLand() {
    if (land) return land
    if (!window.topojson) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s) })
    const topo = await (await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json')).json()
    return (land = window.topojson.feature(topo, topo.objects.land))
  }
  async function drawMap(D) {
    const cv = $('#world-map'); if (!cv) return
    const W = (cv.width = cv.clientWidth * devicePixelRatio), H = (cv.height = cv.clientHeight * devicePixelRatio)
    const ctx = cv.getContext('2d')
    const cs = getComputedStyle(document.documentElement)
    const center = 150 // 태평양 중심 투영
    const px = (lon, lat) => { let x = lon - center + 180; x = ((x % 360) + 360) % 360; return [(x / 360) * W, ((90 - lat) / 180) * H] }
    const paint = () => {
      ctx.clearRect(0, 0, W, H)
      ctx.strokeStyle = cs.getPropertyValue('--line'); ctx.lineWidth = 1
      for (let lo = -180; lo < 180; lo += 30) { const [x] = px(lo, 0); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
      for (let la = -60; la <= 60; la += 30) { const [, y] = px(0, la); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
      if (land) {
        ctx.fillStyle = cs.getPropertyValue('--mute'); ctx.globalAlpha = 0.45
        for (const f of land.features) {
          const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
          for (const poly of polys) for (const ring of poly) {
            ctx.beginPath(); let prev = null
            for (const [lo, la] of ring) { const [x, y] = px(lo, la); if (prev !== null && Math.abs(x - prev) > W / 2) { ctx.fill(); ctx.beginPath(); ctx.moveTo(x, y) } else ctx.lineTo(x, y); prev = x }
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1
      }
      for (const q of D.quakes) {
        const [x, y] = px(q.lon, q.lat); const r = Math.max(1.5, (q.mag - 2) * 1.8) * devicePixelRatio
        ctx.fillStyle = magColor(q.mag); ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill()
      }
      ctx.globalAlpha = 1
      for (const e of D.events) {
        if (e.lon == null) continue
        const [x, y] = px(e.lon, e.lat); ctx.font = `${12 * devicePixelRatio}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText((TYPE[e.type] || ['', '⚠️'])[1], x, y)
      }
      const [mx, my] = px(cfg.city.lon, cfg.city.lat)
      ctx.strokeStyle = cs.getPropertyValue('--accent'); ctx.lineWidth = 2 * devicePixelRatio
      ctx.beginPath(); ctx.arc(mx, my, 5 * devicePixelRatio, 0, 7); ctx.stroke()
    }
    paint()
    try { await getLand(); if (document.body.contains(cv)) paint() } catch {}
  }


  /* ======================= 토스트 ======================= */
  let toastT
  function toast(msg) {
    let el = $('#toast')
    if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el) }
    el.textContent = msg; el.classList.add('show')
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1600)
  }

  /* ======================= OTT TOP 10 ======================= */
  let ottTimer = null, ottStart = Date.now()
  function renderOttTabs() {
    $('#ott-tabs').innerHTML = cfg.otts.map((k) => `<button class="ott-tab ${k === state.op ? 'active' : ''}" data-op="${k}" style="${k === state.op ? `background:${OTTS[k][1]}` : ''}">${OTTS[k][0]}</button>`).join('')
  }
  async function showOtt(op, force) {
    if (!op || !OTTS[op]) op = cfg.otts[0]
    state.op = op; renderOttTabs(); ottStart = Date.now()
    const c = state.ott[op]
    if (c && !force && Date.now() - c.at < 30 * 60e3) return renderOtt(c.data)
    if (!c) $('#ott-body').innerHTML = '<div class="loading">불러오는 중…</div>'
    try {
      const data = await api(`/api/ott?p=${op}`)
      state.ott[op] = { at: Date.now(), data }
      if (state.op === op) renderOtt(data)
    } catch (e) { if (!c) $('#ott-body').innerHTML = `<div class="error">OTT 순위를 불러오지 못했습니다.<br><span class="tiny">${esc(e.message)}</span></div>` }
  }
  function renderOtt(d) {
    $('#ott-sub').textContent = `${d.name} · 키노라이츠`
    const chg = (c) => c.dir === 'new' ? '<span class="ott-chg new">NEW</span>'
      : c.dir === 'up' ? `<span class="ott-chg up">▲${c.n}</span>` : c.dir === 'down' ? `<span class="ott-chg down">▼${c.n}</span>` : '<span class="ott-chg same">–</span>'
    $('#ott-body').innerHTML = d.items.map((it, i) => `
      <a class="ott-item ${i < 3 ? 'top' : ''}" href="${esc(it.link)}" target="_blank" rel="noopener" style="animation-delay:${i * 35}ms">
        <span class="ott-rank">${it.rank}</span>
        ${it.img ? `<img class="ott-thumb" src="${esc(it.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '<span class="ott-thumb"></span>'}
        <div style="min-width:0"><div class="ott-title">${esc(it.title)}</div>
          <div class="ott-meta">${[it.season, it.score ? `👍 ${it.score}%` : ''].filter(Boolean).join(' · ') || '&nbsp;'}</div></div>
        ${chg(it.change)}
      </a>`).join('')
  }
  function nextOtt(dir = 1) {
    const i = cfg.otts.indexOf(state.op)
    showOtt(cfg.otts[(i + dir + cfg.otts.length) % cfg.otts.length])
  }
  function ottLoop() {
    clearInterval(ottTimer)
    ottTimer = setInterval(() => {
      const sec = +cfg.ottRotate, bar = $('#ott-progress-bar')
      if (!sec || cfg.otts.length < 2) { bar.style.width = '0'; return }
      const p = (Date.now() - ottStart) / (sec * 1000)
      bar.style.width = Math.min(100, p * 100) + '%'
      if (p >= 1 && !$('#ott-panel').matches(':hover')) nextOtt(1)
    }, 250)
  }
  async function preloadOtt() {
    for (const op of cfg.otts) {
      if (op === state.op || state.ott[op]) continue
      try { state.ott[op] = { at: Date.now(), data: await api(`/api/ott?p=${op}`) } } catch {}
    }
  }
  $('#ott-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-op]'); if (b) showOtt(b.dataset.op) })

  /* ======================= 특별한 날 (공휴일·기념일·절기·내 일정) ======================= */
  const DAY = 864e5
  const keyOf = (t) => new Date(t).toISOString().slice(0, 10) // t = UTC 자정 타임스탬프
  const utc = (y, m, d) => Date.UTC(y, m - 1, d)
  const todayUTC = () => { const n = new Date(); return utc(n.getFullYear(), n.getMonth() + 1, n.getDate()) }
  // 음력 변환 (브라우저 내장 중국력 = 한국 음력과 거의 동일)
  const LFMT = new Intl.DateTimeFormat('en-u-ca-chinese', { timeZone: 'UTC', month: 'numeric', day: 'numeric' })
  function lunarOf(t) {
    let m, d, leap = false
    for (const x of LFMT.formatToParts(new Date(t))) {
      if (x.type === 'month') { leap = /bis/i.test(x.value); m = parseInt(x.value) } else if (x.type === 'day') d = +x.value
    }
    return { m, d, leap }
  }
  const lscan = {}
  function scanYear(Y) {
    if (lscan[Y]) return lscan[Y]
    const out = []
    for (let t = utc(Y, 1, 1); t < utc(Y + 1, 1, 1); t += DAY) {
      const l = lunarOf(t), sm = new Date(t).getUTCMonth() + 1
      out.push({ t, ly: l.m >= 11 && sm <= 2 ? Y - 1 : Y, ...l })
    }
    return (lscan[Y] = out)
  }
  // 음력(년,월,일) → 양력 UTC 타임스탬프
  function l2s(ly, m, d) {
    for (const Y of [ly, ly + 1]) for (const e of scanYear(Y)) if (!e.leap && e.ly === ly && e.m === m && e.d === d) return e.t
    return d >= 30 ? l2s(ly, m, 29) : null
  }
  // 24절기 (2000~2099 근사식, 오차 ±1일)
  const TERMS = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지']
  const TC = [5.4055, 20.12, 3.87, 18.73, 5.63, 20.646, 4.81, 20.1, 5.52, 21.04, 5.678, 21.37, 7.108, 22.83, 7.5, 23.13, 7.646, 23.042, 8.318, 23.438, 7.438, 22.36, 7.18, 21.94]
  const termDate = (Y, i) => { const y = Y % 100; return utc(Y, Math.floor(i / 2) + 1, Math.floor(y * 0.2422 + TC[i]) - Math.floor((i < 4 ? y - 1 : y) / 4)) }
  // n번째 요일 (예: 5월 셋째 월요일)
  const nthWeekday = (Y, M, wd, n) => { const f = new Date(utc(Y, M, 1)).getUTCDay(); return utc(Y, M, 1 + ((wd - f + 7) % 7) + (n - 1) * 7) }

  const FIXED_HOL = [[1, 1, '신정', '🎍'], [3, 1, '삼일절', '🇰🇷', 1], [5, 5, '어린이날', '🧒', 2], [6, 6, '현충일', '🕊️'], [8, 15, '광복절', '🇰🇷', 1], [10, 3, '개천절', '🇰🇷', 1], [10, 9, '한글날', '🔤', 1], [12, 25, '크리스마스', '🎄', 1]]
  const ANNIV = [[2, 14, '발렌타인데이', '🍫'], [3, 3, '삼겹살데이', '🥓'], [3, 14, '화이트데이', '🍬'], [4, 5, '식목일', '🌳'], [4, 14, '블랙데이', '🍜'], [4, 19, '4·19 혁명 기념일', '🕯️'],
    [5, 1, '노동절', '🛠️'], [5, 8, '어버이날', '💐'], [5, 14, '로즈데이', '🌹'], [5, 15, '스승의 날', '🍎'], [5, 18, '5·18 민주화운동 기념일', '🕯️'], [6, 25, '6·25 전쟁일', '🎗️'],
    [7, 17, '제헌절', '📜'], [10, 1, '국군의 날', '🎖️'], [10, 31, '할로윈', '🎃'], [11, 11, '빼빼로데이', '🥢'], [12, 24, '크리스마스 이브', '🎅'], [12, 31, '올해의 마지막 날', '🎆']]
  const LUNAR_ANNIV = [[1, 15, '정월대보름', '🌕'], [3, 3, '삼짇날', '🐦'], [5, 5, '단오', '🌿'], [7, 7, '칠석', '🌌'], [7, 15, '백중', '🌕'], [9, 9, '중양절', '🌼']]

  const yearCache = {}
  function yearEvents(Y) {
    if (yearCache[Y]) return yearCache[Y]
    const map = new Map() // key -> { holiday, items:[{name,icon,type}] }
    const add = (t, name, icon, type) => {
      if (t == null) return
      const k = keyOf(t)
      if (!map.has(k)) map.set(k, { t, holiday: false, items: [] })
      const e = map.get(k)
      if (type === 'holiday') e.holiday = true
      if (!e.items.some((x) => x.name === name)) e.items.push({ name, icon, type })
    }
    const isHol = (t) => map.get(keyOf(t))?.holiday || new Date(t).getUTCDay() === 0
    const groups = [] // 대체공휴일 판정 대상
    for (const [m, d, n, i, rule] of FIXED_HOL) { const t = utc(Y, m, d); add(t, n, i, 'holiday'); if (rule) groups.push({ days: [t], rule, name: n }) }
    const seol = l2s(Y, 1, 1), chu = l2s(Y, 8, 15), budda = l2s(Y, 4, 8)
    if (seol) { [-1, 0, 1].forEach((o) => add(seol + o * DAY, o ? '설날 연휴' : '설날', '🧧', 'holiday')); groups.push({ days: [seol - DAY, seol, seol + DAY], rule: 3, name: '설날' }) }
    if (chu) { [-1, 0, 1].forEach((o) => add(chu + o * DAY, o ? '추석 연휴' : '추석', '🌕', 'holiday')); groups.push({ days: [chu - DAY, chu, chu + DAY], rule: 3, name: '추석' }) }
    if (budda) { add(budda, '부처님 오신 날', '🪷', 'holiday'); groups.push({ days: [budda], rule: 1, name: '부처님 오신 날' }) }
    // 대체공휴일: rule 1 = 토·일·겹침, 2 = 어린이날(토·일·겹침), 3 = 설·추석(일요일·겹침)
    const count = (t) => map.get(keyOf(t))?.items.filter((x) => x.type === 'holiday').length || 0
    const overlapDone = new Set() // 두 공휴일이 겹친 날은 대체공휴일 하루만
    for (const g of groups) {
      const weekend = g.days.some((t) => { const wd = new Date(t).getUTCDay(); return g.rule === 3 ? wd === 0 : wd === 0 || wd === 6 })
      const overlaps = g.days.filter((t) => count(t) > 1).map(keyOf)
      const newOverlap = overlaps.filter((k) => !overlapDone.has(k))
      overlaps.forEach((k) => overlapDone.add(k))
      if (!weekend && !newOverlap.length) continue
      let t = g.days[g.days.length - 1] + DAY
      while (isHol(t) || new Date(t).getUTCDay() === 6) t += DAY
      add(t, `대체공휴일 (${g.name})`, '🛌', 'holiday')
    }
    for (const [m, d, n, i] of ANNIV) add(utc(Y, m, d), n, i, 'anniv')
    for (const [m, d, n, i] of LUNAR_ANNIV) add(l2s(Y, m, d), n, i, 'anniv')
    add(nthWeekday(Y, 5, 1, 3), '성년의 날', '🎓', 'anniv')
    TERMS.forEach((n, i) => add(termDate(Y, i), n, n === '동지' ? '🥣' : '🌱', 'term'))
    // 공공 API(선거일·임시공휴일 등) 병합
    for (const h of state.apiHol[Y] || []) {
      const [y, m, d] = h.date.split('-').map(Number), t = utc(y, m, d), k = keyOf(t)
      if (!map.get(k)?.holiday) add(t, /선거/.test(h.name) ? h.name : h.name, /선거/.test(h.name) ? '🗳️' : '📅', 'holiday')
      else { const e = map.get(k); if (/선거|임시/.test(h.name)) add(t, h.name, '🗳️', 'holiday'); else e.holiday = true }
    }
    return (yearCache[Y] = map)
  }
  async function loadHolidays() {
    const Y = new Date().getFullYear()
    for (const y of [Y, Y + 1]) {
      try { state.apiHol[y] = await api(`/api/holidays?year=${y}`); delete yearCache[y] } catch {}
    }
    renderEvents(); renderChips()
  }
  // 내 기념일의 다음 날짜
  function nextOfMine(ev, from) {
    const [y, m, d] = ev.date.split('-').map(Number)
    const Y = new Date(from).getUTCFullYear(), M = new Date(from).getUTCMonth() + 1
    const clamp = (yy, mm, dd) => utc(yy, mm, Math.min(dd, new Date(Date.UTC(yy, mm, 0)).getUTCDate()))
    if (ev.repeat === 'once') return ev.lunar ? l2s(y, m, d) ?? utc(y, m, d) : utc(y, m, d)
    if (ev.repeat === 'monthly') { let t = clamp(Y, M, d); if (t < from) t = clamp(M === 12 ? Y + 1 : Y, M === 12 ? 1 : M + 1, d); return t }
    for (const yy of [Y - 1, Y, Y + 1]) {
      const t = ev.lunar ? l2s(yy, m, d) : clamp(yy, m, d)
      if (t != null && t >= from) return t
    }
    return null
  }
  // 오늘부터 약 1년치 이벤트 목록
  function upcomingEvents(days = 400) {
    const from = todayUTC(), to = from + days * DAY
    const Y = new Date(from).getUTCFullYear()
    const list = []
    for (const y of [Y, Y + 1]) for (const [, e] of yearEvents(y)) {
      if (e.t < from || e.t > to) continue
      for (const it of e.items) list.push({ ...it, t: e.t, dd: Math.round((e.t - from) / DAY), dayHoliday: e.holiday })
    }
    for (const ev of cfg.events) {
      const t = nextOfMine(ev, from)
      if (t == null) continue
      const dd = Math.round((t - from) / DAY)
      if (ev.repeat === 'once' && dd < 0) list.push({ name: ev.name, icon: ev.icon, type: 'mine', t, dd, since: -dd + 1, id: ev.id })
      else if (dd <= days) {
        let name = ev.name
        if (ev.repeat === 'yearly' && !ev.lunar && /🎂|💍|❤️/.test(ev.icon)) {
          const n = new Date(t).getUTCFullYear() - +ev.date.slice(0, 4)
          if (n > 0 && n < 150) name += ev.icon === '🎂' ? ` (만 ${n}세)` : ` (${n}주년)`
        }
        list.push({ name, icon: ev.icon, type: 'mine', t, dd, id: ev.id, lunar: ev.lunar })
      }
    }
    return list.sort((a, b) => a.dd - b.dd || (a.type === 'holiday' ? -1 : b.type === 'holiday' ? 1 : 0))
  }
  const ddText = (dd) => (dd === 0 ? 'D-DAY' : dd > 0 ? `D-${dd}` : `D+${-dd}`)
  const mdText = (t) => { const d = new Date(t); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} (${WD[d.getUTCDay()]})` }

  function renderEvents() {
    const body = $('#events-body'); if (!body) return
    const from = todayUTC()
    const all = upcomingEvents()
    const today = all.filter((e) => e.dd === 0)
    const isHolToday = today.some((e) => e.type === 'holiday') || new Date(from).getUTCDay() === 0
    const lun = lunarOf(from)
    // 오늘 카드
    const todayHtml = today.length
      ? `<div class="ev-today ${isHolToday ? 'holiday' : ''}"><div class="k">오늘 · 음력 ${lun.leap ? '윤' : ''}${lun.m}월 ${lun.d}일</div>
          <div class="v">${today.map((e) => `${e.icon} ${esc(e.name)}`).join('<br>')}</div></div>`
      : (() => { const n = all.find((e) => e.dd > 0 && e.type !== 'term')
          return `<div class="ev-today"><div class="k">오늘 · 음력 ${lun.leap ? '윤' : ''}${lun.m}월 ${lun.d}일</div>
            <div class="v">${n ? `${n.icon} ${esc(n.name)}<small>${ddText(n.dd)} · ${mdText(n.t)}</small>` : '평범하고 소중한 하루'}</div></div>` })()
    // 달력 (이번 달)
    const now = new Date(from), Y = now.getUTCFullYear(), M = now.getUTCMonth() + 1
    const first = utc(Y, M, 1), start = first - new Date(first).getUTCDay() * DAY
    const mine = new Set(cfg.events.map((ev) => { const t = nextOfMine(ev, first); return t != null ? keyOf(t) : '' }))
    const ym = yearEvents(Y)
    let cal = '<div class="cal">' + WD.map((w) => `<span class="wd">${w}</span>`).join('')
    const weeks = Math.ceil((new Date(first).getUTCDay() + new Date(Date.UTC(Y, M, 0)).getUTCDate()) / 7)
    for (let i = 0; i < weeks * 7; i++) {
      const t = start + i * DAY, d = new Date(t), k = keyOf(t), e = ym.get(k) || yearEvents(d.getUTCFullYear()).get(k)
      const cls = ['d', d.getUTCMonth() + 1 !== M ? 'other' : '', t === from ? 'today' : '', d.getUTCDay() === 0 ? 'sun' : d.getUTCDay() === 6 ? 'sat' : '',
        e?.holiday ? 'hol' : '', (e && e.items.some((x) => x.type !== 'term')) || mine.has(k) ? 'has' : ''].filter(Boolean).join(' ')
      const tip = [...(e?.items.map((x) => x.name) || [])].join(', ')
      cal += `<span class="${cls}" title="${esc(tip)}">${d.getUTCDate()}</span>`
    }
    cal += '</div>'
    // 다가오는 날 (절기는 가까운 2개만)
    let terms = 0
    const rows = all.filter((e) => e.dd !== 0 && (e.type !== 'term' || terms++ < 2))
    const pastMine = rows.filter((e) => e.since)
    const future = rows.filter((e) => !e.since)
    const item = (e) => `<div class="ev-item ${e.type}${e.dayHoliday && e.type !== 'holiday' ? '' : ''}">
        <span class="ic">${e.icon}</span>
        <div style="min-width:0"><div class="nm">${esc(e.name)}</div><div class="dt">${e.since ? `${mdText(e.t).split(' ')[0]} 부터 · ${fmt(e.since)}일째` : mdText(e.t) + (e.lunar ? ' · 음력' : '')}</div></div>
        <span class="dd">${e.since ? `D+${fmt(e.since)}` : ddText(e.dd)}</span></div>`
    body.innerHTML = `
      ${todayHtml}
      <div class="cal-title"><span>${Y}년 ${M}월</span><span class="tiny">빨강=공휴일 · 점=행사</span></div>
      ${cal}
      ${pastMine.map(item).join('')}
      ${future.slice(0, 40).map(item).join('')}
      ${cfg.events.length ? '' : '<div class="empty-hint">➕ <b>추가</b> 버튼(또는 E 키)으로<br>생일·기념일·여행 등을 적으면 여기에 나와요</div>'}`
    if (matchMedia('(min-width:1281px) and (min-aspect-ratio:4/3)').matches) trimOverflow(body, '.ev-item')
  }

  // 기념일 추가/삭제 다이얼로그
  function renderMyEvents() {
    $('#my-events-count').textContent = cfg.events.length
    $('#my-events-list').innerHTML = cfg.events.length
      ? cfg.events.map((ev) => `<div class="ev-item mine-row"><span class="ic">${ev.icon}</span>
          <div style="min-width:0"><div class="nm">${esc(ev.name)}</div><div class="dt">${ev.date}${ev.lunar ? ' (음력)' : ''} · ${{ yearly: '매년', monthly: '매월', once: '한 번' }[ev.repeat]}</div></div>
          <button type="button" class="del" data-del="${ev.id}" title="삭제"><i class="fas fa-trash"></i></button></div>`).join('')
      : '<div class="empty-hint">아직 등록한 날이 없어요</div>'
  }
  function openEvents() {
    $('#ev-name').value = ''; $('#ev-lunar').checked = false
    const n = new Date(); $('#ev-date').value = `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`
    renderMyEvents(); $('#events-dialog').showModal(); setTimeout(() => $('#ev-name').focus(), 50)
  }
  $('#btn-add-event').onclick = () => wantEvents()
  $('#ev-icon').addEventListener('change', () => { if ($('#ev-icon').value === '❤️') $('#ev-repeat').value = 'once' })
  $('#events-form').addEventListener('submit', (e) => {
    if (e.submitter?.value !== 'add') return
    e.preventDefault()
    const name = $('#ev-name').value.trim(), date = $('#ev-date').value
    if (!name || !date) return
    cfg.events.push({ id: Date.now().toString(36), name, date, icon: $('#ev-icon').value, repeat: $('#ev-repeat').value, lunar: $('#ev-lunar').checked })
    save(); renderMyEvents(); renderEvents(); renderChips()
    $('#ev-name').value = ''; $('#ev-name').focus()
    toast(`✅ "${name}" 추가됨`)
  })
  $('#my-events-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]'); if (!b) return
    cfg.events = cfg.events.filter((x) => x.id !== b.dataset.del)
    save(); renderMyEvents(); renderEvents(); renderChips()
  })

  /* ======================= 상단 상태 칩 ======================= */
  function renderChips() {
    const chips = []
    const w = state.weather, a = state.air, D = state.disaster
    if (w) { const x = wx(w.current.weather_code, w.current.is_day); chips.push(`<span class="chip">${x.i} <b>${cfg.city.name} ${Math.round(w.current.temperature_2m)}°</b> ${x.t}</span>`) }
    if (a) {
      const g10 = grade(a.current.pm10, PM10), g25 = grade(a.current.pm2_5, PM25)
      chips.push(`<span class="chip"><span class="dot" style="background:${g10[2]}"></span>미세 <b>${g10[1]}</b></span>`)
      chips.push(`<span class="chip"><span class="dot" style="background:${g25[2]}"></span>초미세 <b>${g25[1]}</b></span>`)
    }
    if (w) chips.push(`<span class="chip"><i class="fas fa-sun"></i>${w.daily.sunrise[0].slice(11, 16)} <i class="fas fa-moon"></i>${w.daily.sunset[0].slice(11, 16)}</span>`)
    if (D) {
      const near = D.quakes.filter((q) => distKm(cfg.city.lat, cfg.city.lon, q.lat, q.lon) < 1000 && Date.now() - q.time < 864e5)
      const tc = D.events.filter((e) => e.type === 'TC')
      if (near.length) chips.push(`<span class="chip" style="border-color:#ef4444"><i class="fas fa-house-crack" style="color:#ef4444"></i>주변 지진 <b>${near.length}건</b> (24h)</span>`)
      if (tc.length) chips.push(`<span class="chip"><i class="fas fa-hurricane"></i>태풍 <b>${tc.length}</b></span>`)
      const red = D.events.filter((e) => e.level === 'Red').length
      if (red) chips.push(`<span class="chip" style="border-color:#dc2626"><i class="fas fa-triangle-exclamation" style="color:#dc2626"></i>적색경보 <b>${red}</b></span>`)
    }
    const ev = upcomingEvents()
    const todays = ev.filter((e) => e.dd === 0 && e.type !== 'term')
    if (todays.length) chips.push(`<span class="chip" style="border-color:var(--accent)">${todays[0].icon} 오늘 <b>${esc(todays.map((e) => e.name).slice(0, 2).join(' · '))}</b></span>`)
    const nh = ev.find((e) => e.type === 'holiday' && e.dd > 0)
    if (nh) chips.push(`<span class="chip"><i class="fas fa-calendar-check" style="color:#ef4444"></i>${esc(nh.name)} <b>D-${nh.dd}</b></span>`)
    chips.push(`<span class="chip"><i class="fas fa-ticket"></i>로또 추첨까지 <b id="chip-lotto" class="countdown"></b></span>`)
    $('#status-chips').innerHTML = chips.join('')
    updateCountdowns()
  }

  /* ======================= 패널 표시 / 설정 ======================= */
  function applyPanels() {
    document.querySelectorAll('[data-panel]').forEach((el) => el.classList.toggle('hidden', !cfg.panels.includes(el.dataset.panel)))
    $('#ticker').classList.toggle('hidden', !cfg.ticker)
    document.documentElement.classList.toggle('layout-locked', !!cfg.lockLayout)
    const on = (p) => cfg.panels.includes(p)
    // 사용자 배치에서 숨긴 패널 칸은 비우고, 직사각형이 유지되면 이웃 패널이 넓혀서 차지
    const rows = baseLayout().map((r) => r.map((v) => (on(v) ? v : '.')))
    for (let pass = 0, changed = true; changed && pass < 6; pass++) {
      changed = false
      for (let y = 0; y < 2; y++) for (let x = 0; x < 5; x++) {
        if (rows[y][x] !== '.') continue
        for (const c of [rows[y][x - 1], rows[y][x + 1], rows[y + 1]?.[x], rows[y - 1]?.[x]]) {
          if (!c || c === '.') continue
          rows[y][x] = c
          if (rectOK(rows)) { changed = true; break }
          rows[y][x] = '.'
        }
      }
    }
    const areas = [`'top top top top top'`, `'${rows[0].join(' ')}'`, `'${rows[1].join(' ')}'`]
    if (cfg.ticker) areas.push(`'ticker ticker ticker ticker ticker'`)
    const desk = $('#desk')
    desk.style.gridTemplateAreas = areas.join(' ')
    desk.style.gridTemplateRows = cfg.ticker ? 'auto minmax(0,1.15fr) minmax(0,1fr) auto' : 'auto minmax(0,1.15fr) minmax(0,1fr)'
    // 작은 화면(세로 나열)에서도 같은 순서로
    const order = [...new Set(baseLayout().flat())]
    document.querySelectorAll('#desk > .panel[data-panel]').forEach((el) => {
      const i = order.indexOf(el.dataset.panel)
      el.style.order = cfg.layout && i >= 0 ? String(i + 1) : ''
    })
  }

  /* ======================= 패널 드래그 앤 드롭 (위치 바꾸기) ======================= */
  // 패널 제목 줄을 끌어서 다른 패널 위에 놓으면 두 패널의 자리가 바뀜.
  // HTML5 드래그 대신 포인터 이벤트 사용 → 바탕화면(전달된 마우스)·터치에서도 동작
  const drag = { src: null, sx: 0, sy: 0, on: false, ghost: null, over: null }
  const sameLayout = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  function relayout(fn) {
    const before = [...document.querySelectorAll('#desk > .panel')].map((el) => [el, el.getBoundingClientRect()])
    fn(); save(); applyPanels()
    // 자리 이동 애니메이션 (FLIP)
    for (const [el, r0] of before) {
      const r1 = el.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top
      if ((dx || dy) && el.animate) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
    window.dispatchEvent(new Event('resize')) // 크기가 바뀐 패널 다시 그리기
  }
  function swapPanels(a, b) {
    if (!a || !b || a === b) return
    relayout(() => {
      const L = baseLayout().map((r) => r.map((v) => (v === a ? b : v === b ? a : v)))
      cfg.layout = sameLayout(L, DEF_LAYOUT) ? null : L
    })
    toast(`🧩 ${PANELS[a]} ↔ ${PANELS[b]} 자리 바꿈`)
  }
  function resetLayout() { relayout(() => { cfg.layout = null }); toast('🧩 기본 배치로 되돌렸어요') }

  function startDrag() {
    drag.on = true
    document.documentElement.classList.add('panel-dragging')
    drag.src.classList.add('drag-src')
    const g = document.createElement('div'); g.id = 'drag-ghost'
    g.innerHTML = drag.src.querySelector('.panel-head h2')?.innerHTML || ''
    document.body.append(g); drag.ghost = g
  }
  function endDrag(cancel) {
    if (!drag.src) return
    const { src, over, on } = drag
    src.classList.remove('drag-src'); over?.classList.remove('drop-target'); drag.ghost?.remove()
    document.documentElement.classList.remove('panel-dragging')
    Object.assign(drag, { src: null, on: false, ghost: null, over: null })
    if (!on) return
    // 드래그 끝의 클릭이 버튼·링크를 누르지 않도록 한 번 막기
    const eat = (e) => { e.stopPropagation(); e.preventDefault() }
    window.addEventListener('click', eat, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 50)
    if (!cancel && over) swapPanels(src.dataset.panel, over.dataset.panel)
    window.getSelection()?.removeAllRanges()
  }
  // 대시보드 위에서 끌어도 글자 선택·이미지/링크 끌기가 생기지 않게
  const inDesk = (t) => t instanceof Element && !t.closest('dialog, input, textarea, select, [contenteditable]')
  document.addEventListener('selectstart', (e) => { if (inDesk(e.target)) e.preventDefault() })
  document.addEventListener('dragstart', (e) => { if (inDesk(e.target)) e.preventDefault() })
  document.addEventListener('pointerdown', (e) => {
    if (POPUP || cfg.lockLayout || e.button !== 0 || drag.src) return
    const head = e.target.closest('#desk > .panel[data-panel] > .panel-head')
    if (!head || e.target.closest('button, a, input, select, textarea, .tab')) return
    Object.assign(drag, { src: head.parentElement, sx: e.clientX, sy: e.clientY, on: false })
    e.preventDefault()
  })
  window.addEventListener('pointermove', (e) => {
    if (!drag.src) return
    if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return; startDrag() }
    drag.ghost.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('#desk > .panel[data-panel]')
    const over = t && t !== drag.src && !t.classList.contains('hidden') ? t : null
    if (over !== drag.over) { drag.over?.classList.remove('drop-target'); over?.classList.add('drop-target'); drag.over = over }
  })
  window.addEventListener('pointerup', () => endDrag(false))
  window.addEventListener('pointercancel', () => endDrag(true))
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag.src) endDrag(true) })

  function openSettings() {
    $('#set-city').innerHTML = CITIES.map((c) => `<option ${c[0] === cfg.city.name ? 'selected' : ''}>${c[0]}</option>`).join('') +
      (CITIES.some((c) => c[0] === cfg.city.name) ? '' : `<option selected value="__custom">${esc(cfg.city.name)}</option>`)
    $('#set-birth').value = cfg.birth || ''
    $('#set-theme').innerHTML = [...THEMES, ['auto', '자동', 'linear-gradient(135deg,#fff 50%,#000 50%)', '#888']].map(([k, n, bg, fg]) =>
      `<label class="theme-opt"><input type="radio" name="theme" value="${k}" ${cfg.theme === k ? 'checked' : ''}><span class="sw" style="background:${bg};color:${fg}">${k === 'auto' ? '' : 'Aa'}</span>${n}</label>`).join('')
    $('#set-ott-rotate').value = cfg.ottRotate
    $('#set-il').value = cfg.iconLeft; $('#set-ir').value = cfg.iconRight; zoneLabel()
    document.documentElement.classList.add('show-zones')
    $('#set-otts').innerHTML = Object.entries(OTTS).map(([k, v]) => `<label><input type="checkbox" value="${k}" ${cfg.otts.includes(k) ? 'checked' : ''}>${v[0]}</label>`).join('')
    $('#set-rotate').value = cfg.rotate
    $('#set-seconds').checked = cfg.seconds
    $('#set-lock').checked = !!cfg.lockLayout
    $('#set-ticker').checked = cfg.ticker
    $('#set-sections').innerHTML = Object.entries(SECTIONS).map(([k, v]) => `<label><input type="checkbox" value="${k}" ${cfg.sections.includes(k) ? 'checked' : ''}>${v}</label>`).join('')
    mkDraft = cfg.market.map((x) => ({ ...x })); renderMkMy(); $('#mk-q').value = ''; $('#mk-results').innerHTML = ''
    $('#set-panels').innerHTML = Object.entries(PANELS).map(([k, v]) => `<label><input type="checkbox" value="${k}" ${cfg.panels.includes(k) ? 'checked' : ''}>${v}</label>`).join('')
    $('#settings-dialog').showModal()
  }
  function zoneLabel() { $('#set-il-v').textContent = $('#set-il').value + 'px'; $('#set-ir-v').textContent = $('#set-ir').value + 'px' }
  const zonePreview = () => {
    zoneLabel()
    if (POPUP) window.InfoDeskDesktop.previewZone(+$('#set-il').value, +$('#set-ir').value)
    else applyIconZone(+$('#set-il').value, +$('#set-ir').value)
  }
  $('#set-il').addEventListener('input', zonePreview)
  $('#set-ir').addEventListener('input', zonePreview)
  $('#zone-presets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-z]'); if (!b) return
    const [l, r] = b.dataset.z.split(',').map(Number); $('#set-il').value = l; $('#set-ir').value = r; zonePreview()
  })
  // 설정 창이 닫히면 저장된 값으로 (취소 시 미리보기 원복)
  $('#settings-dialog').addEventListener('close', () => {
    document.documentElement.classList.remove('show-zones'); applyIconZone()
    if (POPUP) window.InfoDeskDesktop.popupClose()
  })
  $('#events-dialog').addEventListener('close', () => { if (POPUP) window.InfoDeskDesktop.popupClose() })
  /* ---- 비트코인·주식 목록 편집 ---- */
  let mkDraft = []
  const MK_MAX = 12
  const kindLabel = (id) => (id.startsWith('coin:') ? '코인' : id.startsWith('ws:') ? '해외' : '국내')
  function renderMkMy() {
    $('#mk-my').innerHTML = mkDraft.map((x, i) => `<li><span class="mk-kind k-${x.id.split(':')[0]}">${kindLabel(x.id)}</span><span class="mk-my-nm">${esc(x.name)}</span><span class="tiny">${esc(x.id.split(':')[1])}</span>
      <button type="button" data-mv="${i},-1" ${i === 0 ? 'disabled' : ''} title="위로">↑</button><button type="button" data-mv="${i},1" ${i === mkDraft.length - 1 ? 'disabled' : ''} title="아래로">↓</button><button type="button" data-rm="${i}" title="삭제">✕</button></li>`).join('') ||
      '<li class="tiny" style="justify-content:center">목록이 비어 있으면 기본값이 사용됩니다</li>'
  }
  $('#mk-my').addEventListener('click', (e) => {
    const mv = e.target.closest('[data-mv]'), rm = e.target.closest('[data-rm]')
    if (mv) { const [i, d] = mv.dataset.mv.split(',').map(Number); const j = i + d; if (j < 0 || j >= mkDraft.length) return; [mkDraft[i], mkDraft[j]] = [mkDraft[j], mkDraft[i]]; renderMkMy() }
    else if (rm) { mkDraft.splice(+rm.dataset.rm, 1); renderMkMy() }
  })
  $('#mk-reset').onclick = () => { mkDraft = DEFAULT_MARKET.map((x) => ({ ...x })); renderMkMy() }
  let mkTimer, mkSeq = 0
  $('#mk-q').addEventListener('input', () => {
    clearTimeout(mkTimer)
    const q = $('#mk-q').value.trim()
    if (!q) { $('#mk-results').innerHTML = ''; return }
    mkTimer = setTimeout(async () => {
      const seq = ++mkSeq
      $('#mk-results').innerHTML = '<div class="tiny" style="padding:.4em">검색 중…</div>'
      try {
        const list = await api('/api/market/search?q=' + encodeURIComponent(q))
        if (seq !== mkSeq) return
        $('#mk-results').innerHTML = list.length ? list.map((r) => {
          const has = mkDraft.some((x) => x.id === r.id)
          return `<button type="button" class="mk-res" data-id="${esc(r.id)}" data-name="${esc(r.name)}" ${has ? 'disabled' : ''}>
            <span class="mk-kind k-${r.id.split(':')[0]}">${kindLabel(r.id)}</span><b>${esc(r.name)}</b><span class="tiny">${esc(r.sub || '')}</span><span class="mk-add">${has ? '추가됨' : '+ 추가'}</span></button>`
        }).join('') : '<div class="tiny" style="padding:.4em">검색 결과가 없습니다</div>'
      } catch (e) { if (seq === mkSeq) $('#mk-results').innerHTML = `<div class="tiny" style="padding:.4em">검색 실패: ${esc(e.message)}</div>` }
    }, 300)
  })
  $('#mk-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#mk-results .mk-res:not([disabled])')?.click() } })
  $('#mk-results').addEventListener('click', (e) => {
    const b = e.target.closest('.mk-res'); if (!b || b.disabled) return
    if (mkDraft.length >= MK_MAX) return toast(`최대 ${MK_MAX}개까지 추가할 수 있어요`)
    mkDraft.push({ id: b.dataset.id, name: b.dataset.name }); renderMkMy()
    b.disabled = true; b.querySelector('.mk-add').textContent = '추가됨'
  })

  let geoCity = null
  $('#btn-geo').onclick = () => {
    if (!navigator.geolocation) return alert('위치 정보를 지원하지 않는 브라우저입니다.')
    navigator.geolocation.getCurrentPosition((p) => {
      geoCity = { name: '현재 위치', lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }
      const sel = $('#set-city'); sel.insertAdjacentHTML('beforeend', '<option value="__geo" selected>현재 위치</option>')
    }, () => alert('위치 권한을 허용해주세요.'))
  }
  $('#settings-form').addEventListener('submit', (e) => {
    if (e.submitter?.value !== 'save') return
    const v = $('#set-city').value
    const oldCity = JSON.stringify(cfg.city)
    if (v === '__geo' && geoCity) cfg.city = geoCity
    else if (v !== '__custom') { const c = CITIES.find((x) => x[0] === v); if (c) cfg.city = { name: c[0], lat: c[1], lon: c[2] } }
    cfg.birth = $('#set-birth').value
    cfg.theme = document.querySelector('#set-theme input:checked')?.value || cfg.theme
    cfg.ottRotate = Math.max(0, +$('#set-ott-rotate').value || 0)
    cfg.iconLeft = +$('#set-il').value || 0; cfg.iconRight = +$('#set-ir').value || 0
    const otts = [...document.querySelectorAll('#set-otts input:checked')].map((i) => i.value)
    cfg.otts = otts.length ? otts : ['netflix']
    cfg.rotate = Math.max(0, +$('#set-rotate').value || 0)
    cfg.seconds = $('#set-seconds').checked
    cfg.lockLayout = $('#set-lock').checked
    cfg.ticker = $('#set-ticker').checked
    cfg.sections = [...document.querySelectorAll('#set-sections input:checked')].map((i) => i.value)
    cfg.panels = [...document.querySelectorAll('#set-panels input:checked')].map((i) => i.value)
    const oldMk = JSON.stringify(cfg.market)
    if (mkDraft.length) cfg.market = mkDraft.map((x) => ({ ...x }))
    save(); applyAll(oldCity, oldMk)
  })
  function applyAll(oldCity, oldMk) {
    applyIconZone(); applyTheme(); applyPanels(); renderFortune()
    if (POPUP) return
    if (oldMk !== undefined && oldMk !== JSON.stringify(cfg.market)) loadMarket()
    if (!activeSections().includes(state.sid)) showSection(activeSections()[0])
    else renderNewsTabs()
    if (JSON.stringify(cfg.city) !== oldCity) { loadWeather(); loadAir() }
    if (!cfg.otts.includes(state.op)) showOtt(cfg.otts[0]); else renderOttTabs()
    renderDisaster(); renderChips(); renderTicker(); renderEvents()
  }
  // 팝업(설정 / 특별한 날)에서 저장하면 바탕화면 창에 바로 반영
  window.addEventListener('storage', (e) => {
    if (e.key !== 'infodesk' || !e.newValue) return
    const oldCity = JSON.stringify(cfg.city), oldMk = JSON.stringify(cfg.market)
    try { cfg = { ...cfg, ...JSON.parse(e.newValue) } } catch { return }
    applyAll(oldCity, oldMk)
  })

  /* ======================= 이벤트 ======================= */
  $('#news-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-sid]'); if (b) showSection(b.dataset.sid) })
  $('#disaster-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-ds]'); if (b) { state.dsTab = b.dataset.ds; renderDisaster() } })
  $('#btn-theme').onclick = () => {
    const cur = document.documentElement.dataset.theme
    const i = THEMES.findIndex((x) => x[0] === cur)
    cfg.theme = THEMES[(i + 1) % THEMES.length][0]; save(); applyTheme()
    toast(`🎨 ${THEMES.find((x) => x[0] === cfg.theme)[1]}`)
    if (state.dsTab === 'summary' && state.disaster) drawMap(state.disaster)
  }
  $('#btn-settings').onclick = () => wantSettings()
  $('#btn-mk-edit').onclick = () => wantSettings()
  $('#btn-layout-reset').onclick = () => resetLayout()
  // 데스크톱 바탕화면에서는 전체화면 전환이 화면을 밀어내므로 항상 해제
  document.addEventListener('fullscreenchange', () => { if (DESKTOP && document.fullscreenElement) document.exitFullscreen().catch(() => {}) })
  $('#btn-refresh').onclick = refreshAll
  document.addEventListener('keydown', (e) => {
    if ($('#settings-dialog').open || $('#events-dialog').open || e.target.matches('input,select,textarea')) return
    const k = e.key.toLowerCase()
    if (k === 't') $('#btn-theme').click()
    else if (k === 'r' && !e.ctrlKey && !e.metaKey) refreshAll()
    else if (k === 's') wantSettings()
    else if (k === 'e') wantEvents()
    else if (k === 'o') nextOtt(1)
    else if (e.key === 'ArrowRight') nextSection(1)
    else if (e.key === 'ArrowLeft') nextSection(-1)
  })
  let rz
  addEventListener('resize', () => {
    clearTimeout(rz)
    rz = setTimeout(() => { renderWeather(); if (state.news[state.sid]) renderNews(state.news[state.sid].data); renderLotto(); renderEvents(); if (state.dsTab === 'summary' && state.disaster) drawMap(state.disaster) }, 200)
  })

  async function refreshAll() {
    const b = $('#btn-refresh'); b.classList.add('spin')
    await Promise.allSettled([loadWeather(), loadAir(), loadLotto(), loadDisaster(), loadMarket(), showSection(state.sid, true), showOtt(state.op, true), loadHolidays()])
    b.classList.remove('spin')
  }

  /* ======================= 데스크톱 프로그램 연동 ======================= */
  // 트레이 메뉴에서 호출하는 API
  window.InfoDesk = {
    getTheme: () => cfg.theme,
    setTheme: (t) => { cfg.theme = t; save(); applyTheme(); if (state.dsTab === 'summary' && state.disaster) drawMap(state.disaster) },
    refresh: () => refreshAll(),
    openSettings: () => openSettings(),
    openEvents: () => openEvents(),
    getIconZone: () => [cfg.iconLeft, cfg.iconRight],
    setIconZone: (l, r) => { cfg.iconLeft = l; cfg.iconRight = r; save(); applyIconZone() },
    resetLayout: () => resetLayout(),
    getLock: () => !!cfg.lockLayout,
    setLock: (v) => { cfg.lockLayout = !!v; save(); applyPanels(); toast(v ? '🔒 패널 위치를 잠갔어요' : '🔓 패널을 끌어서 옮길 수 있어요') }
  }
  window.InfoDesk.previewZone = (l, r) => {
    if (l == null) { document.documentElement.classList.remove('show-zones'); applyIconZone(); return }
    document.documentElement.classList.add('show-zones'); applyIconZone(l, r)
  }
  if (DESKTOP) {
    document.documentElement.classList.add('desktop-app', POPUP ? 'popup-mode' : 'wallpaper-mode')
    if (!POPUP) {
      $('#toolbar').insertAdjacentHTML('beforeend',
        '<button class="tool-btn quit-btn" id="btn-quit" title="InfoDesk 종료 (Ctrl+Alt+Q)"><i class="fas fa-power-off"></i></button>')
      $('#btn-quit').onclick = () => window.InfoDeskDesktop.quit()
    }
  }

  // 팝업 창: 대시보드 데이터는 불러오지 않고 해당 화면만 연다
  if (POPUP) {
    applyIconZone(); applyTheme()
    if (qp.get('open') === 'events') openEvents(); else openSettings()
    return
  }

  /* ======================= 시작 ======================= */
  applyIconZone(); applyTheme(); applyPanels(); renderFortune(); renderLotto(); renderEvents()
  tick(); setInterval(tick, 1000)
  state.sid = activeSections()[0]
  showSection(state.sid).then(preloadNews)
  newsLoop()
  state.op = cfg.otts[0]; showOtt(state.op).then(preloadOtt); ottLoop()
  loadHolidays()
  loadWeather(); loadAir(); loadLotto(); loadDisaster(); loadMarket()
  setInterval(loadWeather, 10 * 60e3)
  setInterval(loadAir, 15 * 60e3)
  setInterval(loadDisaster, 10 * 60e3)
  setInterval(loadLotto, 30 * 60e3)
  setInterval(loadMarket, 60e3)
  setInterval(() => { state.ott = {}; showOtt(state.op, true) }, 30 * 60e3)
  // 연결 끊김 상태면 30초마다 가벼운 요청으로 확인
  setInterval(() => { if (netDown) api('/api/holidays?year=' + new Date().getFullYear(), 0).catch(() => {}) }, 30e3)
  // 네트워크 복구 / 절전 해제 / 탭 복귀 시 새로고침
  addEventListener('online', () => refreshAll())
  let hiddenAt = 0
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now()
    else if (hiddenAt && Date.now() - hiddenAt > 5 * 60e3) refreshAll()
  })
  // 절전 등으로 타이머가 멈췄다가 깨어난 경우 감지 → 새로고침
  let lastBeat = Date.now()
  setInterval(() => { const now = Date.now(); if (now - lastBeat > 2 * 60e3) refreshAll(); lastBeat = now }, 10e3)
  // 하루 종일 켜두는 화면이므로 새벽 4시에 한 번 페이지를 새로 불러 메모리 정리
  setInterval(() => { const n = new Date(); if (n.getHours() === 4 && n.getMinutes() === 0 && !netDown) location.reload() }, 60e3)
  setInterval(() => { state.news = {}; showSection(state.sid, true).then(preloadNews) }, 10 * 60e3)
})()
