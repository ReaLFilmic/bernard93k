// 직원 · 엔진 · 게임 개발 · 출시 리뷰
import { SIZES, gameCost, yearAt } from './devgames.js';
import { getEraForMonth, formatMonth } from '../data/consoles.js';

export const ROLES = { plan: '기획', code: '프로그램', art: '그래픽', sound: '사운드' };
export const NEED = { small: 0, mid: 2, aaa: 5 };
const sc = (s) => getEraForMonth(s.monthIndex).marketBaseMonthly / 320000;
const NAMES = ['김하준', '이서연', '박도윤', '최지우', '정민재', '강수아', '조현우', '윤지민', '장태오', '임나은', '한시우', '오유나'];
const pay = (s, n) => +(s.cashM - n).toFixed(2);

export function candidates(s) {
  const y = yearAt(s.monthIndex);
  return Object.keys(ROLES).flatMap((role, r) => [0, 1].map((k) => {
    const skill = 1 + ((y + r * 2 + k * 3) % 5);
    return { id: `${y}-${r}-${k}`, name: NAMES[(y * 5 + r * 3 + k * 7) % 12], role, skill, pay: +(skill * 0.02 * sc(s)).toFixed(2) };
  })).filter((c) => !s.staff.some((x) => x.id === c.id));
}
export const hireFee = (c) => +(c.pay * 3).toFixed(2);
export function hire(s, id) {
  const c = candidates(s).find((x) => x.id === id);
  if (!c) return;
  if (s.cashM < hireFee(c)) return '계약금이 부족해.';
  s.cashM = pay(s, hireFee(c));
  s.staff.push(c);
}

export const engineCap = (y) => [1980, 1988, 1996, 2005, 2015].filter((v) => v <= y).length;
export const ownedLv = (s) => Math.max(0, ...s.engines.map((e) => e.level));
export const nextLv = (s) => Math.min(engineCap(yearAt(s.monthIndex)), ownedLv(s) + 1);
export const engineCost = (s) => +(nextLv(s) * sc(s)).toFixed(1);
export function startEngine(s, name) {
  const level = nextLv(s);
  if (level > 1 && !s.staff.some((x) => x.role === 'code')) return '2단계부터는 프로그램 직원이 필요해.';
  if (s.cashM < engineCost(s)) return '개발비가 부족해.';
  s.cashM = pay(s, engineCost(s));
  s.engines.push({ id: `en${Date.now()}`, name, level, months: 4 + level * 2, left: 4 + level * 2 });
}

const KEY = { 슈팅: 'code', 레이싱: 'code', 스포츠: 'code', FPS: 'code', 플랫포머: 'art', 격투: 'art', 아케이드: 'art', 리듬: 'sound' };
export const keyRole = (genre) => KEY[genre] || 'plan';

export function startGame(s, o) {
  if (s.staff.length < NEED[o.size]) return `직원 ${NEED[o.size]}명이 필요해.`;
  const cost = gameCost(s, o.size, o.polish);
  if (s.cashM < cost) return `개발비 $${cost}M가 필요해.`;
  const months = SIZES[o.size][2] + o.polish;
  s.devGames.push({ ...o, id: `own_${Date.now()}`, months, left: months, monthly: cost / months, status: 'dev', sales: 0, revenueM: 0 });
}

const GOOD = { plan: '손에서 놓기 힘든 재미가 있다', code: '끊김 없이 탄탄하게 돌아간다', art: '화면 보는 맛이 있다', sound: '음악이 계속 귀에 맴돈다' };
const BAD = { plan: '금방 질리는 구성이 아쉽다', code: '버그와 끊김이 거슬린다', art: '화면이 한 세대 뒤처졌다', sound: '음악이 밋밋하다' };
const clip = (n) => Math.round(Math.min(98, Math.max(30, n)));

export function releaseGame(s, id, fit) {
  const g = s.devGames.find((x) => x.id === id && x.status === 'ready');
  if (!g || !s.launched) return null;
  const y = yearAt(s.monthIndex), en = s.engines.find((e) => e.id === g.engine);
  const cats = {};
  for (const r in ROLES) {
    const team = s.staff.filter((x) => x.role === r);
    cats[r] = 58 + 7 * Math.max(1, ...team.map((x) => x.skill)) + Math.min(6, team.length * 2) + (g.focus === r ? 6 : 0);
  }
  cats.code += en ? 6 - (engineCap(y) - en.level) * 5 : -6;
  for (const r in cats) cats[r] = clip(cats[r]);
  const key = keyRole(g.genre);
  const base = (Object.values(cats).reduce((a, b) => a + b) + cats[key]) / 5 + { small: 0, mid: 3, aaa: 6 }[g.size]
    + (getEraForMonth(s.monthIndex).trendGenres.includes(g.genre) ? 3 : 0) + g.polish * 0.7 + (fit - 1) * 10 + (g.focus === key ? 3 : 0);
  const [a, b, c, d] = Object.keys(cats).sort((x, z) => cats[z] - cats[x]);
  const reviews = [['월간 게임라인', GOOD[a]], ['픽셀 매거진', BAD[d]], ['조이스틱 위클리', GOOD[b]], ['플레이어 저널', BAD[c]]]
    .map(([who, text]) => ({ who, text, score: clip(base + Math.random() * 10 - 5) }));
  const score = Math.round(reviews.reduce((n, r) => n + r.score, 0) / 4);
  Object.assign(g, { status: 'released', releaseMonth: s.monthIndex, score, cats, reviews });
  s.brand = Math.min(99, Math.max(10, s.brand + (score - 72) / 5));
  s.events.unshift({ monthIndex: s.monthIndex, date: formatMonth(s.monthIndex), kind: 'good', text: `[자사 게임 출시] ${g.title} · 메타 ${score}` });
  return g;
}

export function tickCompany(s) {
  for (const e of s.engines) if (e.left) e.left -= 1;
  s.cashM = pay(s, s.staff.reduce((a, c) => a + c.pay, 0));
}
