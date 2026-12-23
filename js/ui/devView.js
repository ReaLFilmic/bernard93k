import { SIZES, gameCost, consoleDevCost, startGame, releaseGame, rivalsFor, estSales, yearRanking, yearAt } from '../engine/devgames.js';
import { computeHardwareMetrics, computeOsMetrics } from '../engine/market.js';
import { COMPETITOR_CONSOLES, getActiveCompetitors, getEraForMonth } from '../data/consoles.js';
import { fmtUnits, escapeHtml as e } from '../engine/state.js';

const draft = { title: '', genre: '', size: 'small', polish: 0 };
let pickedYear = null;
const meta = (n) => `<b style="display:inline-block;min-width:34px;text-align:center;border-radius:6px;padding:2px 4px;color:#111;background:${n >= 90 ? '#ffd60a' : n >= 75 ? '#4cd964' : n >= 50 ? '#ffb340' : '#ff6b60'}">${n}</b>`;
const table = (head, rows) => `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:left"><tr>${head.map((h) => `<th style="padding:6px">${h}</th>`).join('')}</tr>${rows.map((r) => `<tr style="border-top:1px solid var(--line);${r.mine ? 'background:rgba(10,132,255,.18);font-weight:700' : ''}">${r.c.map((c) => `<td style="padding:6px">${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const card = (title, body) => `<div class="card" style="margin-bottom:14px"><h2 class="card-title" style="margin-bottom:8px">${title}</h2>${body}</div>`;

export function renderDevView(el, s, actions) {
  if (el.querySelector('#dv-title, #dv-genre') && ['INPUT', 'SELECT'].includes(document.activeElement?.tagName) && el.contains(document.activeElement)) return;
  const genres = [...new Set([...getEraForMonth(s.monthIndex).trendGenres, ...s.games.map((g) => g.genre)])];
  if (!genres.includes(draft.genre)) draft.genre = genres[0];
  const opt = (v, label, cur) => `<option value="${e(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${e(label)}</option>`;
  const consoleBox = s.launched ? `✅ ${e(s.hardware.name)} 판매 중`
    : s.consoleDev == null ? `<p>설계(본체·OS)를 마친 뒤 개발을 시작해. 6개월, $${consoleDevCost(s)}M. 출시 전에는 본체가 안 팔려.</p><button class="btn btn-primary" data-act="cdev">본체 개발 시작</button>`
    : s.consoleDev > 0 ? `개발 중… ${s.consoleDev}개월 남음 (▶ 를 눌러 시간을 진행해)`
    : '<p>개발 완료!</p><button class="btn btn-primary" data-act="clanch">본체 출시하기</button>';
  const list = [...s.devGames].reverse().map((g) => {
    if (g.status === 'dev') return `<p><b>${e(g.title)}</b> · ${e(g.genre)} · 개발 ${g.months - g.left}/${g.months}개월<div class="bar"><div class="bar-fill" style="width:${100 * (1 - g.left / g.months)}%"></div></div></p>`;
    const rivals = rivalsFor(s, g.genre, g.status === 'ready' ? s.monthIndex : g.releaseMonth);
    const vs = `<div class="card-note">경쟁작: ${rivals.map((r) => `${e(r.title)}(${r.score}) ${fmtUnits(estSales(r, s.monthIndex))}장`).join(' · ') || '없음'}</div>`;
    return g.status === 'ready'
      ? `<p><b>${e(g.title)}</b> · 출시 대기 <button class="btn btn-primary" data-rel="${g.id}" ${s.launched ? '' : 'disabled'}>출시하기</button>${s.launched ? '' : ' (본체 먼저 출시)'}${vs}</p>`
      : `<p>${meta(g.score)} <b>${e(g.title)}</b> · 판매 ${fmtUnits(g.sales)}장 · 수익 $${g.revenueM.toFixed(2)}M${vs}</p>`;
  }).join('');
  el.innerHTML = `<div class="page-header"><h1 class="page-title">게임 개발 · 출시</h1></div>
    ${card('🎮 본체', consoleBox)}
    ${card('🛠 새 자사 게임', `<div class="stack-sm">
      <input class="input" id="dv-title" placeholder="게임 제목" maxlength="30" value="${e(draft.title)}">
      <select class="input" id="dv-genre">${genres.map((g) => opt(g, g, draft.genre)).join('')}</select>
      <select class="input" id="dv-size">${Object.entries(SIZES).map(([k, v]) => opt(k, `${v[0]} · ${v[2]}개월`, draft.size)).join('')}</select>
      <select class="input" id="dv-polish">${[0, 3, 6].map((n) => opt(n, n ? `다듬기 +${n}개월 (점수 +${n})` : '다듬기 없음', draft.polish)).join('')}</select>
      <button class="btn btn-primary" data-act="start">개발 시작 (총 $${gameCost(s, draft.size, draft.polish)}M, 매달 나눠 지출)</button></div>`)}
    ${card('내 게임', list || '<span class="card-note">아직 없어.</span>')}`;
  const redraw = () => { document.activeElement?.blur(); actions.onStateChanged(); };
  for (const k of ['title', 'genre', 'size', 'polish']) {
    el.querySelector(`#dv-${k}`).oninput = (ev) => { draft[k] = k === 'polish' ? +ev.target.value : ev.target.value; if (k === 'size' || k === 'polish') redraw(); };
  }
  el.querySelectorAll('button').forEach((b) => { b.onclick = () => {
    if (b.dataset.act === 'cdev') {
      if (s.cashM < consoleDevCost(s)) return actions.toast('개발비가 부족해.', 'bad');
      s.consoleDev = 6;
    } else if (b.dataset.act === 'clanch') { s.launched = true; actions.logEvent(`${s.hardware.name} 출시!`, 'good'); }
    else if (b.dataset.act === 'start') {
      const err = startGame(s, { ...draft, title: draft.title.trim() || '무제 프로젝트' });
      if (err) return actions.toast(err, 'bad');
      draft.title = '';
    } else releaseGame(s, b.dataset.rel, computeHardwareMetrics(s).fitRatio, computeOsMetrics(s).devFriendliness);
    redraw();
  }; });
}

export function renderRankView(el, s) {
  if (document.activeElement?.id === 'rk-year') return;
  const m = s.monthIndex, now = yearAt(m), year = Math.min(pickedYear ?? now, now);
  const active = getActiveCompetitors(m);
  const sold = (c) => { let n = 0; for (let i = c.launchMonth; i <= Math.min(m, c.retireMonth); i++) {
    const all = getActiveCompetitors(i).reduce((a, x) => a + x.baseShare * (0.65 + x.brand / 150), 0);
    n += getEraForMonth(i).marketBaseMonthly * 0.7 * c.baseShare * (0.65 + c.brand / 150) / all; } return Math.round(n); };
  const consoles = [{ name: `${s.hardware.name} (내 콘솔, 전 세대 합)`, n: s.installBase, mine: true, on: s.launched },
    ...COMPETITOR_CONSOLES.filter((c) => c.launchMonth <= m).map((c) => ({ name: c.name, n: sold(c), on: active.includes(c) }))].sort((a, b) => b.n - a.n);
  const games = [...s.games.filter((g) => g.releaseMonth <= m).map((g) => ({ ...g, sales: estSales(g, m) })),
    ...s.devGames.filter((g) => g.status === 'released').map((g) => ({ ...g, mine: true }))].sort((a, b) => b.sales - a.sales);
  const rows = (list) => list.map((g, i) => ({ mine: g.mine, c: [i + 1, e(g.title), meta(g.score), fmtUnits(g.mine ? g.sales : estSales(g, m))] }));
  const head = ['순위', '게임', '메타', '판매량'];
  const years = Array.from({ length: now - 1980 + 1 }, (_, i) => now - i);
  el.innerHTML = `<div class="page-header"><h1 class="page-title">판매량 · 메타크리틱 · GOTY</h1></div>
    ${card('🕹 게임기 누적 판매량', table(['순위', '게임기', '판매량', '상태'], consoles.map((c, i) => ({ mine: c.mine, c: [i + 1, e(c.name), fmtUnits(c.n), c.on ? '판매 중' : '미판매'] }))))}
    ${card('💿 게임 누적 판매량 TOP 10', table(head, rows(games.slice(0, 10))))}
    ${card(`⭐ 연도별 메타크리틱 TOP 5 <select class="input" id="rk-year" style="width:auto">${years.map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>`, table(head, rows(yearRanking(s, year).slice(0, 5))))}
    ${card('🏆 역대 GOTY', table(['연도', '게임', '메타'], years.filter((y) => y < now || m % 12 === 11).map((y) => [y, yearRanking(s, y)[0]]).filter(([, g]) => g).map(([y, g]) => ({ mine: g.mine, c: [y, e(g.title), meta(g.score)] }))))}
    <p class="card-note">다른 회사의 판매량은 게임 속 추정치야.</p>`;
  el.querySelector('#rk-year').onchange = (ev) => { pickedYear = +ev.target.value; ev.target.blur(); renderRankView(el, s); };
}
