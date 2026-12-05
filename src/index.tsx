import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { page } from './page'

const app = new Hono()
app.use('/api/*', cors())

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

/* ---------- 공통: 엣지 캐시 래퍼 ---------- */
// Cloudflare에서는 엣지 캐시, 데스크톱(Node)에서는 메모리 캐시 사용
const memCache = new Map<string, { exp: number; body: string }>()
async function cached(c: any, ttl: number, producer: () => Promise<any>) {
  const cache = (globalThis as any).caches?.default as Cache | undefined
  const key = new Request(c.req.url, { method: 'GET' })
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${ttl}` }
  const u = new URL(c.req.url)
  const memKey = u.pathname + u.search
  if (cache) {
    const hit = await cache.match(key)
    if (hit) return hit
  } else {
    const m = memCache.get(memKey)
    if (m && m.exp > Date.now()) return new Response(m.body, { headers })
  }
  try {
    const data = await producer()
    const body = JSON.stringify({ ok: true, updated: new Date().toISOString(), data })
    const res = new Response(body, { headers })
    if (cache) c.executionCtx?.waitUntil?.(cache.put(key, res.clone()))
    else {
      memCache.set(memKey, { exp: Date.now() + ttl * 1000, body })
      if (memCache.size > 200) memCache.delete(memCache.keys().next().value!)
    }
    return res
  } catch (e: any) {
    return c.json({ ok: false, error: String(e?.message || e) }, 502)
  }
}

// 외부 사이트가 응답하지 않아도 멈추지 않도록 10초 제한
function timedFetch(url: string, init: RequestInit, ms = 10000) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), ms)
  return fetch(url, { ...init, signal: ctl.signal }).finally(() => clearTimeout(t))
}
async function getText(url: string, headers: Record<string, string> = {}) {
  const r = await timedFetch(url, { headers: { 'user-agent': UA, ...headers } })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.text()
}
async function getJson(url: string, headers: Record<string, string> = {}) {
  const r = await timedFetch(url, { headers: { 'user-agent': UA, accept: 'application/json', ...headers } })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json() as Promise<any>
}

function decode(s: string) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

const num = (v: string | undefined, d: number) => {
  const n = parseFloat(v ?? '')
  return Number.isFinite(n) ? n : d
}

/* ---------- 네이버 뉴스 (섹션 헤드라인) ---------- */
const SECTIONS: Record<string, string> = {
  '100': '정치', '101': '경제', '102': '사회', '103': '생활/문화', '104': '세계', '105': 'IT/과학'
}
app.get('/api/news', (c) => {
  const sid = SECTIONS[c.req.query('sid') || ''] ? c.req.query('sid')! : '100'
  return cached(c, 300, async () => {
    const html = await getText(`https://news.naver.com/section/${sid}`)
    const items: any[] = []
    const seen = new Set<string>()
    const blocks = html.split('class="sa_item ').slice(1)
    for (const b of blocks) {
      const link = b.match(/<a href="([^"]+)" class="sa_text_title/)?.[1]
      const title = b.match(/sa_text_strong">([\s\S]*?)<\/strong>/)?.[1]
      if (!link || !title || seen.has(link)) continue
      seen.add(link)
      items.push({
        title: decode(title),
        link: decode(link),
        lede: decode(b.match(/sa_text_lede">([\s\S]*?)<\/div>/)?.[1] || ''),
        press: decode(b.match(/sa_text_press">([\s\S]*?)<\/div>/)?.[1] || ''),
        thumb: decode(b.match(/data-src="([^"]+)"/)?.[1] || '')
      })
      if (items.length >= 20) break
    }
    if (!items.length) throw new Error('뉴스 파싱 실패')
    return { sid, section: SECTIONS[sid], items }
  })
})

/* ---------- 날씨 (Open-Meteo) ---------- */
app.get('/api/weather', (c) => {
  const lat = num(c.req.query('lat'), 37.5665).toFixed(2)
  const lon = num(c.req.query('lon'), 126.978).toFixed(2)
  return cached(c, 600, async () => {
    const u =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,is_day,precipitation,pressure_msl' +
      '&hourly=temperature_2m,weather_code,precipitation_probability,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max' +
      '&timezone=Asia%2FSeoul&forecast_days=7&forecast_hours=24&wind_speed_unit=ms'
    return getJson(u)
  })
})

/* ---------- 미세먼지 (Open-Meteo Air Quality / CAMS) ---------- */
app.get('/api/air', (c) => {
  const lat = num(c.req.query('lat'), 37.5665).toFixed(2)
  const lon = num(c.req.query('lon'), 126.978).toFixed(2)
  return cached(c, 900, async () => {
    const u =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
      '&current=pm10,pm2_5,ozone,nitrogen_dioxide,carbon_monoxide,sulphur_dioxide,uv_index,dust' +
      '&hourly=pm10,pm2_5&timezone=Asia%2FSeoul&forecast_hours=24'
    return getJson(u)
  })
})

/* ---------- 재난/이상현상: 지진(USGS) + GDACS + 우주기상(NOAA) ---------- */
app.get('/api/disaster', (c) =>
  cached(c, 600, async () => {
    const [usgs, gdacs, kp] = await Promise.allSettled([
      getJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson'),
      getJson(
        'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC;EQ;VO;FL;DR;WF&alertlevel=green;orange;red'
      ),
      getJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json')
    ])

    let quakes: any[] = []
    if (usgs.status === 'fulfilled') {
      quakes = (usgs.value.features || []).map((f: any) => ({
        mag: f.properties.mag,
        place: f.properties.place,
        time: f.properties.time,
        tsunami: f.properties.tsunami,
        alert: f.properties.alert,
        url: f.properties.url,
        lon: f.geometry.coordinates[0],
        lat: f.geometry.coordinates[1],
        depth: f.geometry.coordinates[2]
      }))
    }

    let events: any[] = []
    if (gdacs.status === 'fulfilled') {
      events = (gdacs.value.features || [])
        .map((f: any) => {
          const p = f.properties
          return {
            type: p.eventtype,
            level: p.alertlevel,
            name: p.name,
            eventname: p.eventname,
            country: p.country,
            from: p.fromdate,
            to: p.todate,
            current: p.iscurrent,
            severity: p.severitydata?.severitytext || '',
            url: p.url?.report,
            lon: f.geometry?.coordinates?.[0],
            lat: f.geometry?.coordinates?.[1]
          }
        })
        .filter((e: any) => e.type !== 'EQ') // 지진은 USGS 데이터 사용
    }

    let space: any = null
    if (kp.status === 'fulfilled' && Array.isArray(kp.value)) {
      const rows = kp.value.filter((r: any) => !Array.isArray(r) || r[0] !== 'time_tag')
      const last = rows.slice(-8).map((r: any) =>
        Array.isArray(r) ? { time: r[0], kp: parseFloat(r[1]) } : { time: r.time_tag, kp: parseFloat(r.Kp ?? r.kp_index) }
      )
      space = { recent: last, kp: last.length ? last[last.length - 1].kp : null }
    }
    return { quakes, events, space }
  })
)

/* ---------- 로또 6/45 ---------- */
app.get('/api/lotto', (c) =>
  cached(c, 1800, async () => {
    try {
      const j = await getJson('https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do', {
        referer: 'https://www.dhlottery.co.kr/'
      })
      const d = j?.data?.list?.[0]
      if (!d) throw new Error('empty')
      return {
        round: d.ltEpsd,
        date: `${d.ltRflYmd.slice(0, 4)}-${d.ltRflYmd.slice(4, 6)}-${d.ltRflYmd.slice(6, 8)}`,
        numbers: [d.tm1WnNo, d.tm2WnNo, d.tm3WnNo, d.tm4WnNo, d.tm5WnNo, d.tm6WnNo],
        bonus: d.bnsWnNo,
        firstWinners: d.rnk1WnNope,
        firstPrize: d.rnk1WnAmt,
        secondWinners: d.rnk2WnNope,
        secondPrize: d.rnk2WnAmt,
        thirdWinners: d.rnk3WnNope,
        thirdPrize: d.rnk3WnAmt,
        source: '동행복권'
      }
    } catch {
      const d = await getJson('https://smok95.github.io/lotto/results/latest.json')
      return {
        round: d.draw_no,
        date: String(d.date).slice(0, 10),
        numbers: d.numbers,
        bonus: d.bonus_no,
        firstWinners: d.divisions?.[0]?.winners,
        firstPrize: d.divisions?.[0]?.prize,
        secondWinners: d.divisions?.[1]?.winners,
        secondPrize: d.divisions?.[1]?.prize,
        source: 'smok95/lotto'
      }
    }
  })
)

/* ---------- 연금복권 720+ ---------- */
app.get('/api/pension', (c) =>
  cached(c, 1800, async () => {
    const j = await getJson('https://www.dhlottery.co.kr/pt720/selectPstPt720Info.do', {
      referer: 'https://www.dhlottery.co.kr/'
    })
    const list = j?.data?.result || []
    const first = list.find((r: any) => r.wnSqNo === 1) || list[0]
    if (!first) throw new Error('empty')
    const bonus = list.find((r: any) => r.wnSqNo === 21 || /보너스/.test(r.wnRnkNm || ''))
    const ymd = first.psltRflYmd
    // 등위별 당첨 매수 (1등 · 2등 · 보너스=wnRnk 8)
    let ranks: any[] = []
    try {
      const w = await getJson(`https://www.dhlottery.co.kr/pt720/selectPstPt720WnInfo.do?srchPsltEpsd=${first.psltEpsd}`, {
        referer: 'https://www.dhlottery.co.kr/pt720/result'
      })
      ranks = w?.data?.result || []
    } catch {}
    const rk = (n: number) => ranks.find((r: any) => r.wnRnk === n)
    return {
      round: first.psltEpsd,
      date: `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`,
      group: first.wnBndNo,
      number: first.wnRnkVl,
      bonus: bonus?.wnRnkVl || null,
      firstWinners: rk(1)?.wnTotalCnt ?? null,
      secondWinners: rk(2)?.wnTotalCnt ?? null,
      bonusWinners: rk(8)?.wnTotalCnt ?? null
    }
  })
)

/* ---------- OTT TOP 10 (키노라이츠 랭킹) ---------- */
const OTT: Record<string, string> = {
  kino: '통합', netflix: '넷플릭스', tving: '티빙', coupangplay: '쿠팡플레이',
  wavve: '웨이브', disneyplus: '디즈니+', watcha: '왓챠'
}
app.get('/api/ott', (c) => {
  const p = OTT[c.req.query('p') || ''] ? c.req.query('p')! : 'netflix'
  return cached(c, 1800, async () => {
    const html = await getText(`https://kinolights.com/ranking/${p}`)
    const cards = html.split(/<a id="\d+" class="block select-none/).slice(1)
    const items: any[] = []
    for (const raw of cards) {
      const end = raw.indexOf('</article>')
      const card = end > 0 ? raw.slice(0, end) : raw.slice(0, 20000)
      const title = card.match(/aria-label="(.*?), 랭킹 카드"/)?.[1]
      if (!title) continue
      const href = card.match(/href="([^"]+)"/)?.[1] || ''
      const img = card.match(/ src="(https:\/\/file-dit\.kinolights\.com[^"]+)"/)?.[1] || ''
      // 순위 변동
      let change: { dir: 'up' | 'down' | 'same' | 'new'; n: number } = { dir: 'same', n: 0 }
      const m = card.match(/h-5 px-1 (text-[a-z0-9-]+)">([\s\S]{0,600}?)<\/div>/)
      if (m) {
        const txt = m[2].match(/<p[^>]*>([^<]*)<\/p>/)?.[1]?.trim() || ''
        const d = m[2].match(/<path[^>]*d="([^"]*)"/)?.[1] || ''
        if (/^new$/i.test(txt)) change = { dir: 'new', n: 0 }
        else if (txt && /^\d+$/.test(txt)) {
          const down = d.startsWith('M6.63 9') || (!d.startsWith('M5.37 3') && m[1].includes('red'))
          change = { dir: down ? 'down' : 'up', n: +txt }
        }
      }
      const ps = [...card.matchAll(/<p[^>]*>([^<]*)<\/p>/g)].map((x) => x[1].trim())
      const pi = ps.indexOf('%')
      const platforms = [...new Set([...card.matchAll(/graphic-logo-([a-z]+)-active/g)].map((x) => x[1]))]
      items.push({
        rank: items.length + 1,
        title: decode(title),
        link: href ? `https://kinolights.com${decode(href)}` : '',
        img: img ? img.replace(/fit-in\/0x\d+\//, 'fit-in/0x180/') : '',
        season: ps.find((x) => /^시즌\s?\d+/.test(x)) || '',
        score: pi > 0 ? ps[pi - 1] : '',
        change,
        platforms
      })
      if (items.length >= 10) break
    }
    if (!items.length) throw new Error('OTT 랭킹 파싱 실패')
    return { p, name: OTT[p], items }
  })
})

/* ---------- 비트코인 · 주식 (현재가 + 월간 그래프) ---------- */
const toNum = (v: any) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}
// 종목 ID 형식: kr:005930 (국내주식) · ws:AAPL.O (해외주식, 네이버 reutersCode) · coin:KRW-BTC (업비트)
type Asset = { key: string; id: string; name: string; kind: 'kr' | 'us' | 'coin'; code: string }
const DEFAULT_ASSETS = ['kr:005930', 'kr:000660', 'ws:SPCX.O', 'ws:ANT.O', 'coin:KRW-BTC', 'coin:KRW-ETH', 'coin:KRW-SOL', 'coin:KRW-USDT']
const KNOWN_NAMES: Record<string, string> = {
  'kr:005930': '삼성전자', 'kr:000660': 'SK하이닉스', 'ws:SPCX.O': '스페이스X', 'ws:ANT.O': '앤트로픽',
  'coin:KRW-BTC': '비트코인', 'coin:KRW-ETH': '이더리움', 'coin:KRW-SOL': '솔라나', 'coin:KRW-USDT': '테더'
}
function parseAsset(id: string): Asset | null {
  const m = /^(kr|ws|coin):([A-Za-z0-9.\-]{1,20})$/.exec(id.trim())
  if (!m) return null
  const [, t, code] = m
  const kind = t === 'kr' ? 'kr' : t === 'ws' ? 'us' : 'coin'
  if (kind === 'kr' && !/^[0-9A-Z]{6}$/.test(code)) return null
  if (kind === 'coin' && !/^KRW-[A-Z0-9]+$/.test(code)) return null
  const key = kind === 'coin' ? code.slice(4) : kind === 'us' ? code.split('.')[0] : code
  return { key, id: `${t}:${code}`, name: KNOWN_NAMES[`${t}:${code}`] || key, kind, code }
}

// 업비트 원화마켓 목록 (이름 · 검색용, 12시간 캐시)
let upbitMarkets: { exp: number; list: any[] } | null = null
async function getUpbitMarkets() {
  if (upbitMarkets && upbitMarkets.exp > Date.now()) return upbitMarkets.list
  const all = await getJson('https://api.upbit.com/v1/market/all?is_details=false')
  const list = (all || []).filter((m: any) => String(m.market).startsWith('KRW-'))
  upbitMarkets = { exp: Date.now() + 12 * 3600e3, list }
  return list
}

// 그래프 데이터는 자주 바뀌지 않으므로 3시간 메모리 캐시
const histCache = new Map<string, { exp: number; data: any }>()
const ymd = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}0000`
async function history(a: Asset): Promise<{ unit: 'month' | 'week'; points: { t: string; c: number }[] }> {
  const hit = histCache.get(a.id)
  if (hit && hit.exp > Date.now()) return hit.data
  let data: any = { unit: 'month', points: [] }
  try {
    if (a.kind === 'coin') {
      const rows = await getJson(`https://api.upbit.com/v1/candles/months?market=${a.code}&count=12`)
      data.points = (rows || []).reverse().map((r: any) => ({ t: String(r.candle_date_time_kst).slice(0, 7), c: r.trade_price }))
    } else {
      // 네이버 증권 차트 (월봉 12개, 상장 초기 종목은 주봉)
      const base = a.kind === 'kr' ? `https://api.stock.naver.com/chart/domestic/item/${a.code}` : `https://api.stock.naver.com/chart/foreign/item/${a.code}`
      const now = new Date(Date.now() + 9 * 3600e3)
      const from = new Date(now); from.setMonth(from.getMonth() - 11); from.setDate(1)
      const rows = await getJson(`${base}/month?startDateTime=${ymd(from)}&endDateTime=${ymd(now)}`, { referer: 'https://m.stock.naver.com/' })
      data.points = (rows || []).map((r: any) => ({ t: `${r.localDate.slice(0, 4)}-${r.localDate.slice(4, 6)}`, c: +r.closePrice })).slice(-12)
      if (data.points.length < 3) {
        const wf = new Date(now); wf.setMonth(wf.getMonth() - 6)
        const w = await getJson(`${base}/week?startDateTime=${ymd(wf)}&endDateTime=${ymd(now)}`, { referer: 'https://m.stock.naver.com/' })
        const pts = (w || []).map((r: any) => ({ t: `${r.localDate.slice(0, 4)}-${r.localDate.slice(4, 6)}-${r.localDate.slice(6, 8)}`, c: +r.closePrice }))
        if (pts.length >= data.points.length) data = { unit: 'week', points: pts }
      }
    }
    histCache.set(a.id, { exp: Date.now() + 3 * 3600e3, data })
    if (histCache.size > 300) histCache.delete(histCache.keys().next().value!)
  } catch {
    histCache.set(a.id, { exp: Date.now() + 10 * 60e3, data })
  }
  return data
}

app.get('/api/market', (c) => {
  const raw = (c.req.query('items') || '').split(',').filter(Boolean)
  const seen = new Set<string>()
  const assets = (raw.length ? raw : DEFAULT_ASSETS).map(parseAsset).filter((a): a is Asset => !!a && !seen.has(a.id) && !!seen.add(a.id)).slice(0, 20)
  return cached(c, 60, async () => {
    if (!assets.length) return { items: [] }
    const coins = assets.filter((a) => a.kind === 'coin')
    const [tick, mk, ...rest] = await Promise.allSettled([
      coins.length ? getJson(`https://api.upbit.com/v1/ticker?markets=${coins.map((a) => a.code).join(',')}`) : Promise.resolve([]),
      coins.length ? getUpbitMarkets() : Promise.resolve([]),
      ...assets.map((a) =>
        a.kind === 'kr' ? getJson(`https://m.stock.naver.com/api/stock/${a.code}/basic`, { referer: 'https://m.stock.naver.com/' })
        : a.kind === 'us' ? getJson(`https://api.stock.naver.com/stock/${a.code}/basic`, { referer: 'https://m.stock.naver.com/' })
        : Promise.resolve(null))
    ])
    const hists = await Promise.all(assets.map(history))
    const upbit = new Map<string, any>()
    if (tick.status === 'fulfilled' && Array.isArray(tick.value)) for (const t of tick.value) upbit.set(t.market, t)
    const coinName = new Map<string, string>()
    if (mk.status === 'fulfilled') for (const m of mk.value) coinName.set(m.market, m.korean_name)

    const items = assets.map((a, i) => {
      let price: number | null = null, change: number | null = null, rate: number | null = null, open: boolean | null = null
      let name = a.name, cur = 'KRW'
      if (a.kind === 'coin') {
        const t = upbit.get(a.code)
        if (t) { price = t.trade_price; change = t.signed_change_price; rate = t.signed_change_rate * 100; open = true }
        if (!KNOWN_NAMES[a.id] && coinName.get(a.code)) name = coinName.get(a.code)!
      } else {
        const r = rest[i]
        const d = r.status === 'fulfilled' ? r.value : null
        if (d) {
          price = toNum(d.closePrice); change = toNum(d.compareToPreviousClosePrice); rate = toNum(d.fluctuationsRatio)
          open = d.marketStatus ? d.marketStatus === 'OPEN' : null
          if (!KNOWN_NAMES[a.id] && d.stockName) name = d.stockName
          if (a.kind === 'us') cur = d.currencyType?.code || 'USD'
        } else if (a.kind === 'us') cur = 'USD'
      }
      const h = hists[i]
      const points = h.points.slice()
      if (price == null && points.length) price = points[points.length - 1].c
      if (price != null && points.length) points[points.length - 1] = { ...points[points.length - 1], c: price }
      const first = points[0]?.c
      return {
        key: a.key, id: a.id, name, kind: a.kind, cur, price, change, rate, open,
        unit: h.unit, points,
        periodRate: first && price != null ? ((price - first) / first) * 100 : null
      }
    })
    if (!items.some((x) => x.price != null)) throw new Error('시세 정보를 불러오지 못했습니다')
    return { items }
  })
})

// 종목 검색 (국내·해외 주식: 네이버 증권 자동완성 / 코인: 업비트 원화마켓)
app.get('/api/market/search', (c) => {
  const q = (c.req.query('q') || '').trim().slice(0, 30)
  if (!q) return c.json({ ok: true, data: [] })
  return cached(c, 3600, async () => {
    const [st, mk] = await Promise.allSettled([
      getJson(`https://ac.stock.naver.com/ac?q=${encodeURIComponent(q)}&target=stock`),
      getUpbitMarkets()
    ])
    const out: any[] = []
    const ql = q.toLowerCase()
    if (mk.status === 'fulfilled') {
      for (const m of mk.value) {
        const sym = m.market.slice(4)
        if (m.korean_name.includes(q) || String(m.english_name).toLowerCase().includes(ql) || sym.toLowerCase() === ql)
          out.push({ id: `coin:${m.market}`, name: m.korean_name, sub: `코인 · ${sym}` })
        if (out.length >= 5) break
      }
    }
    if (st.status === 'fulfilled') {
      for (const it of st.value?.items || []) {
        if (it.category && it.category !== 'stock') continue
        const kr = it.nationCode === 'KOR'
        const id = kr ? `kr:${it.code}` : `ws:${it.reutersCode || it.code}`
        if (!parseAsset(id)) continue
        out.push({ id, name: it.name, sub: `${it.typeName || it.nationName || ''} · ${it.code}` })
      }
    }
    return out.slice(0, 12)
  })
})

/* ---------- 공휴일 (Nager.Date: 선거일 등 보충용) ---------- */
app.get('/api/holidays', (c) => {
  const y = Math.min(2100, Math.max(2000, parseInt(c.req.query('year') || '') || new Date().getFullYear()))
  return cached(c, 86400, async () => {
    const list = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${y}/KR`)
    return (list || []).map((h: any) => ({ date: h.date, name: h.localName, en: h.name }))
  })
})

app.get('/manifest.webmanifest', (c) =>
  c.json({
    name: '커스텀 정보 바탕화면',
    short_name: 'InfoDesk',
    start_url: '/',
    display: 'fullscreen',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [{ src: '/static/icon.svg', sizes: 'any', type: 'image/svg+xml' }]
  })
)

app.get('/', (c) => c.html(page))

export default app
