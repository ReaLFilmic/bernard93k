// 콘솔·자사 게임 개발, 출시, 경쟁, 판매량, GOTY
import { getEraForMonth, formatMonth } from '../data/consoles.js';

export const SIZES = { small: ['소형', 0.8, 6, 66, 0.6], mid: ['중형', 3, 12, 73, 1.2], aaa: ['대작', 9, 20, 80, 2.4] };
const scale = (m) => getEraForMonth(m).marketBaseMonthly / 320000;
const quality = (s) => Math.min(1.2, Math.max(0.05, (s - 50) / 40)) ** 2;
export const yearAt = (m) => 1980 + Math.floor(m / 12);
export const consoleDevCost = (s) => +(2 * scale(s.monthIndex)).toFixed(1);
export const gameCost = (s, size, polish) => +(SIZES[size][1] * scale(s.monthIndex) * (1 + polish / SIZES[size][2])).toFixed(1);
const log = (s, text, kind = 'good') => s.events.unshift({ monthIndex: s.monthIndex, date: formatMonth(s.monthIndex), kind, text });

/** 다른 회사 게임의 누적 판매량 추정 */
export function estSales(g, m) {
  if (g.releaseMonth > m) return 0;
  return Math.round(getEraForMonth(g.releaseMonth).marketBaseMonthly * 1.2 * quality(g.score) * (g.isSystemSeller ? 1.8 : 1) * (1 - Math.exp(-(m - g.releaseMonth + 1) / 8)));
}
/** 같은 장르 ±3개월 경쟁작 */
export const rivalsFor = (s, genre, m) => s.games.filter((g) => g.genre === genre && g.releaseMonth <= s.monthIndex && Math.abs(g.releaseMonth - m) <= 3);

export function startGame(s, { title, genre, size, polish }) {
  const cost = gameCost(s, size, polish);
  if (s.cashM < cost) return `개발비 $${cost}M가 필요해.`;
  if (s.devGames.filter((g) => g.status === 'dev').length >= 3) return '동시에 3개까지만 개발할 수 있어.';
  const months = SIZES[size][2] + polish;
  s.devGames.push({ id: `own_${Date.now()}`, title, genre, size, polish, months, left: months, monthly: cost / months, status: 'dev', sales: 0, revenueM: 0 });
  return null;
}

export function releaseGame(s, id, fitRatio, devFriendliness) {
  const g = s.devGames.find((x) => x.id === id && x.status === 'ready');
  if (!g || !s.launched) return;
  const hit = s.devGames.filter((x) => x.status === 'released').length;
  const trend = getEraForMonth(s.monthIndex).trendGenres.includes(g.genre) ? 4 : 0;
  const raw = SIZES[g.size][3] + (fitRatio - 1) * 15 + (devFriendliness - 60) * 0.12 + g.polish + trend + Math.min(6, hit * 1.5) + Math.random() * 14 - 7;
  Object.assign(g, { status: 'released', releaseMonth: s.monthIndex, score: Math.round(Math.min(98, Math.max(40, raw))) });
  s.brand = Math.min(99, Math.max(10, s.brand + (g.score - 72) / 5));
  log(s, `[자사 게임 출시] ${g.title} · 메타 ${g.score}`);
}

/** 매달 1회. 반환값 = 자사 신작이 끌어오는 본체 추가 판매량 */
export function tickDev(s) {
  if (s.consoleDev > 0) {
    s.consoleDev -= 1;
    s.cashM = +(s.cashM - consoleDevCost(s) / 6).toFixed(2);
    if (!s.consoleDev) log(s, '본체 개발 완료! 게임 개발 화면에서 출시해.');
  }
  let boost = 0;
  for (const g of s.devGames) {
    if (g.status === 'dev') {
      g.left -= 1;
      s.cashM = +(s.cashM - g.monthly).toFixed(2);
      if (!g.left) { g.status = 'ready'; log(s, `${g.title} 개발 완료 — 출시 대기`); }
    } else if (g.status === 'released') {
      const age = s.monthIndex - g.releaseMonth;
      if (age > 36) continue;
      const comp = 1 / (1 + rivalsFor(s, g.genre, g.releaseMonth).reduce((a, r) => a + quality(r.score) * 0.5, 0));
      const units = Math.round((getEraForMonth(s.monthIndex).marketBaseMonthly * 0.06 + s.installBase * 0.02) * quality(g.score) * SIZES[g.size][4] * Math.exp(-age / 7) * comp);
      const rev = units * 35 / 1e6;
      g.sales += units;
      g.revenueM = +(g.revenueM + rev).toFixed(2);
      s.cashM = +(s.cashM + rev).toFixed(2);
      s.stats.cumulativeFirstPartyM = +((s.stats.cumulativeFirstPartyM || 0) + rev).toFixed(2);
      boost += Math.round(units * 0.3);
    }
  }
  if (s.monthIndex % 12 === 11) {
    const top = yearRanking(s, yearAt(s.monthIndex))[0];
    if (top) {
      log(s, `🏆 ${yearAt(s.monthIndex)} GOTY: ${top.title} (${top.score}점)`, top.mine ? 'good' : 'info');
      if (top.mine) { s.cashM += +(3 * scale(s.monthIndex)).toFixed(2); s.brand = Math.min(99, s.brand + 6); }
    }
  }
  return boost;
}

export function yearRanking(s, year) {
  const mine = s.devGames.filter((g) => g.status === 'released').map((g) => ({ ...g, mine: true }));
  return [...s.games.filter((g) => g.releaseMonth <= s.monthIndex), ...mine]
    .filter((g) => yearAt(g.releaseMonth) === year)
    .sort((a, b) => b.score - a.score);
}
