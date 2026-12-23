import { cover, ICONS } from './art.js';
import * as C from '../engine/company.js';
import { SIZES, gameCost, consoleDevCost, rivalsFor, yearAt } from '../engine/devgames.js';
import { computeHardwareMetrics } from '../engine/market.js';
import { getEraForMonth } from '../data/consoles.js';
import { fmtUnits, fmtMoney, escapeHtml as esc } from '../engine/state.js';

const ui = { tab: 'make', title: '', en: '', genre: '', size: 'small', focus: 'plan', engine: '', polish: 0 };
let last = '';
let timer = null;
const COLOR = { boss: '#64748b', plan: '#f59e0b', code: '#0a84ff', art: '#ec4899', sound: '#30d158' };
const MARK = { boss: '✨', plan: '💡', code: '⌨️', art: '🎨', sound: '🎵' };
const office = (s, working, bug) => `<div class="studio">${[{ name: '사장', role: 'boss' }, ...s.staff].map((c, i) => `<div class="desk">${working ? `<span class="pop" style="animation-delay:${i * 0.17}s">${bug && i % 2 === 0 ? '🐞' : MARK[c.role]}</span>` : ''}
  <svg viewBox="0 0 90 70"><g class="${working ? 'type' : ''}"><circle cx="30" cy="20" r="10" fill="#f1c7a5"/><path d="M19 19q11-20 22 0z" fill="#3b2a20"/><rect x="19" y="31" width="22" height="24" rx="7" fill="${COLOR[c.role]}"/></g><rect x="48" y="24" width="32" height="22" rx="2" fill="#222"/><rect class="${working ? 'glow' : ''}" x="51" y="27" width="26" height="16" fill="${COLOR[c.role]}"/><rect x="61" y="46" width="6" height="5" fill="#222"/><rect x="4" y="50" width="82" height="7" fill="#9a6b43"/><path d="M10 57v13M80 57v13" stroke="#9a6b43" stroke-width="4"/></svg><small>${c.name}</small></div>`).join('')}</div>`;
const art = (s, g) => cover(g.title, g.genre, s.companyName, s.hardware.name);
const btn = (act, label, id = '', cls = '', off = false) => `<button class="${cls}" data-act="${act}" data-id="${esc(id)}" ${off ? 'disabled' : ''}>${label}</button>`;
const chips = (key, list) => list.map(([v, l]) => btn(`set:${key}`, l, v, String(ui[key]) === String(v) ? 'on' : '')).join('');
const bar = (label, pct) => `<div class="co-row"><span>${label}</span><div class="bar" style="flex:1"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

function reviewHtml(g, s) {
  return `<div class="co"><h2>『${esc(g.title)}』 리뷰</h2><div style="text-align:center"><img class="co-cover" src="${art(s, g)}"></div><div class="co-score">${g.score}<small> 메타스코어</small></div>
    ${g.reviews.map((r) => `<div class="co-row"><b>${r.who}</b><span style="flex:1">“${r.text}”</span><b>${r.score}</b></div>`).join('')}
    ${Object.entries(g.cats).map(([k, v]) => bar(`${C.ROLES[k]} ${v}`, v)).join('')}
    <p>시간을 진행하면 판매가 시작돼.</p><button class="go" data-close-modal>확인</button></div>`;
}

export function renderCompanyView(el, s, actions) {
  const dev = s.devGames.find((g) => g.status === 'dev'), ready = s.devGames.find((g) => g.status === 'ready');
  const eng = s.engines.find((e) => e.left), y = yearAt(s.monthIndex);
  let next;
  if (!s.launched && s.consoleDev == null) next = ['① 본체를 개발하자', `6개월 · $${consoleDevCost(s)}M. 모양은 '본체 설계'에서 바꿔.`, 'cdev', '본체 개발 시작'];
  else if (!s.launched && s.consoleDev > 0) next = ['본체 만드는 중', `${s.consoleDev}개월 남음`, 'skip', '완성까지 시간 보내기'];
  else if (!s.launched) next = ['② 본체를 출시하자', '출시해야 팔리기 시작해.', 'clanch', '본체 출시'];
  else if (ready) next = [`『${esc(ready.title)}』 완성!`, '출시하면 리뷰가 나와.', 'rel', '출시하고 리뷰 보기'];
  else if (dev || eng) next = ['개발 중', `${(dev || eng).left}개월 남음`, 'skip', '완성까지 시간 보내기'];
  else next = ['③ 새 게임을 만들자', '아래에서 고르고 [개발 시작]. 직원이 많을수록 점수가 올라.', 'step', '한 달 보내기'];

  let body = '';
  if (ui.tab === 'make') {
    if (dev) {
      const p = 100 * (1 - dev.left / dev.months);
      body = office(s, true, p >= 80) + `<div class="co-pts">${Object.keys(C.ROLES).map((r) => `<span>${MARK[r]} ${Math.round(p * (0.6 + 0.1 * Math.max(1, ...s.staff.filter((c) => c.role === r).map((c) => c.skill))))}</span>`).join('')}</div><h3>『${esc(dev.title)}』 · ${p < 30 ? '기획' : p < 80 ? '제작' : '버그 잡기'} 단계</h3>${bar(`${Math.round(p)}%`, p)}`;
    } else {
      const trend = getEraForMonth(s.monthIndex).trendGenres;
      const genres = [...new Set([...trend, ...s.games.filter((g) => g.releaseMonth <= s.monthIndex).map((g) => g.genre), '아케이드', '퍼즐'])].slice(0, 8);
      if (!genres.includes(ui.genre)) ui.genre = genres[0];
      const engines = s.engines.filter((e) => !e.left);
      if (!engines.some((e) => e.id === ui.engine)) ui.engine = engines.at(-1)?.id || '';
      const sizes = Object.entries(SIZES).filter(([k]) => k === 'small' || (k === 'mid' && y >= 1985) || y >= 1996);
      const short = s.staff.length < C.NEED[ui.size];
      body = office(s, false) + `<div class="co-make"><div><h3>제목</h3><input class="input" data-in="title" maxlength="30" placeholder="게임 제목" value="${esc(ui.title)}">
        <h3>장르 (🔥 유행)</h3>${chips('genre', genres.map((g) => [g, `<span class="ico">${ICONS[g] || '🎮'}</span>${g}${trend.includes(g) ? ' 🔥' : ''}`]))}
        <h3>힘줄 곳 (이 장르의 핵심: ${C.ROLES[C.keyRole(ui.genre)]})</h3>${chips('focus', Object.entries(C.ROLES).map(([k, v]) => [k, `<span class="ico">${MARK[k]}</span>${v}`]))}
        <h3>규모</h3>${chips('size', sizes.map(([k, v]) => [k, `${v[0]} · ${v[2]}개월`]))}
        ${engines.length ? `<h3>엔진</h3>${chips('engine', engines.map((e) => [e.id, `${esc(e.name)} ${e.level}단계`]))}` : ''}
        <h3>다듬기</h3>${chips('polish', [[0, '바로'], [3, '+3개월'], [6, '+6개월']])}
        <p>${btn('start', short ? `직원 ${C.NEED[ui.size]}명 필요` : `개발 시작 ($${gameCost(s, ui.size, +ui.polish)}M)`, '', 'go', short)}</p></div><img class="co-cover" id="co-preview" alt="패키지 표지" src="${art(s, { title: ui.title, genre: ui.genre })}"></div>`;
    }
  } else if (ui.tab === 'staff') {
    const row = (c, b) => `<div class="co-row"><span><b>${c.name}</b> · ${C.ROLES[c.role]} ${stars(c.skill)}</span><span>월 $${c.pay}M ${b}</span></div>`;
    body = `<h3>우리 직원 ${s.staff.length}명</h3>${s.staff.map((c) => row(c, btn('fire', '내보내기', c.id))).join('') || '<p>아직 사장 혼자야.</p>'}
      <h3>지원자</h3>${C.candidates(s).map((c) => row(c, btn('hire', `영입 $${C.hireFee(c)}M`, c.id, 'go'))).join('')}`;
  } else if (ui.tab === 'engine') {
    body = s.engines.map((e) => bar(`${esc(e.name)} ${e.level}단계 ${e.left ? `(${e.left}개월)` : '완성'}`, 100 * (1 - e.left / e.months))).join('')
      + (!eng && C.nextLv(s) > C.ownedLv(s) ? `<h3>${C.nextLv(s)}단계 엔진 만들기 — 기술 점수가 올라</h3><input class="input" data-in="en" placeholder="엔진 이름" value="${esc(ui.en)}"><p>${btn('engine', `엔진 개발 ($${C.engineCost(s)}M)`, '', 'go')}</p>` : eng ? '' : '<p>지금 시대의 최신 엔진을 갖고 있어.</p>');
  } else {
    const mine = [...s.devGames].reverse().filter((g) => g.status === 'released');
    body = mine.length ? `<div class="co-shelf">${mine.map((g) => `<div><img src="${art(s, g)}"><p><b>메타 ${g.score}</b><br>${fmtUnits(g.sales)}장 · ${fmtMoney(g.revenueM)}<br><small>경쟁작 ${rivalsFor(s, g.genre, g.releaseMonth).length}개</small></p>${g.reviews ? btn('review', '리뷰 보기', g.id) : ''}</div>`).join('')}</div>` : '<p>출시한 게임이 없어.</p>';
  }

  const html = `<div class="co"><div class="co-next"><small>지금 할 일 · 현금 ${fmtMoney(s.cashM)}</small><h2>${next[0]}</h2><p>${next[1]}</p>${timer ? btn('skip', '⏸ 멈추기', '', 'go') : btn(next[2], next[3], ready?.id, 'go')}</div>
    <div>${chips('tab', [['make', '🛠 게임 만들기'], ['staff', `👥 직원 ${s.staff.length}`], ['engine', '⚙ 엔진'], ['games', '💿 내 게임']])}</div><div class="co-box">${body}</div></div>`;
  if (html === last && el.querySelector('.co')) return;
  if (el.querySelector('.co input') === document.activeElement && document.activeElement) return;
  last = html;
  el.innerHTML = html;
  el.querySelectorAll('[data-in]').forEach((i) => { i.oninput = () => { ui[i.dataset.in] = i.value; const img = el.querySelector('#co-preview'); if (img) img.src = art(s, { title: ui.title, genre: ui.genre }); }; });
  el.querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => {
    const act = b.dataset.act, id = b.dataset.id;
    let err, released;
    if (act.startsWith('set:')) ui[act.slice(4)] = id;
    else if (act === 'cdev') { if (s.cashM < consoleDevCost(s)) err = '개발비가 부족해.'; else s.consoleDev = 6; }
    else if (act === 'clanch') { s.launched = true; actions.logEvent(`${s.hardware.name} 출시!`, 'good'); }
    else if (act === 'step') actions.stepOnce();
    else if (act === 'skip') {
      if (timer) { clearInterval(timer); timer = null; }
      else {
        const busy = () => [s.consoleDev > 0, s.devGames.some((g) => g.status === 'dev'), s.engines.some((e) => e.left)].join();
        const was = busy();
        timer = setInterval(() => {
          actions.stepOnce();
          if (busy() !== was || s.monthIndex >= 563) { clearInterval(timer); timer = null; actions.onStateChanged(); }
        }, 600);
      }
    } else if (act === 'start') { err = C.startGame(s, { title: ui.title.trim() || `${ui.genre} 프로젝트`, genre: ui.genre, size: ui.size, focus: ui.focus, engine: ui.engine, polish: +ui.polish }); if (!err) ui.title = ''; }
    else if (act === 'engine') { err = C.startEngine(s, ui.en.trim() || '자체 엔진'); if (!err) ui.en = ''; }
    else if (act === 'hire') err = C.hire(s, id);
    else if (act === 'fire') s.staff = s.staff.filter((c) => c.id !== id);
    else if (act === 'rel') released = C.releaseGame(s, id, computeHardwareMetrics(s).fitRatio);
    else if (act === 'review') released = s.devGames.find((g) => g.id === id);
    if (err) return actions.toast(err, 'bad');
    document.activeElement?.blur();
    actions.onStateChanged();
    if (released) actions.openModal(reviewHtml(released, s));
  }; });
}
