import { SIZES, estSales, yearRanking, yearAt } from '../engine/devgames.js';
import { COMPETITOR_CONSOLES, getActiveCompetitors, getEraForMonth } from '../data/consoles.js';
import { fmtUnits, escapeHtml as e } from '../engine/state.js';

const draft = { title: '', genre: '', size: 'small', polish: 0 };
let pickedYear = null;
const meta = (n) => `<b style="display:inline-block;min-width:34px;text-align:center;border-radius:6px;padding:2px 4px;color:#111;background:${n >= 90 ? '#ffd60a' : n >= 75 ? '#4cd964' : n >= 50 ? '#ffb340' : '#ff6b60'}">${n}</b>`;
const table = (head, rows) => `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:left"><tr>${head.map((h) => `<th style="padding:6px">${h}</th>`).join('')}</tr>${rows.map((r) => `<tr style="border-top:1px solid var(--line);${r.mine ? 'background:rgba(10,132,255,.18);font-weight:700' : ''}">${r.c.map((c) => `<td style="padding:6px">${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const card = (title, body) => `<div class="card" style="margin-bottom:14px"><h2 class="card-title" style="margin-bottom:8px">${title}</h2>${body}</div>`;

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
