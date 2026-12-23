// libraryView.js — Stage 4 게임 라이브러리, 하이브리드 시드+CSV 임포터 & 시스템 셀러 진단
import { getEraForMonth, formatMonth } from '../data/consoles.js';
import { getLibraryStats, parseGamesCsv, mergeGamesHybrid, exportGamesCsv, VALID_GENRES } from '../engine/hybridGames.js';
import { DEAL_LABELS, computeGameBoostBreakdown, getEffectiveDealType } from '../engine/contracts.js';
import { computeHardwareMetrics, computeOsMetrics } from '../engine/market.js';
import { escapeHtml, fmtUnits } from '../engine/state.js';

const uiFilter = { q: '', decade: 'all', genre: 'all', deal: 'all', sort: 'month_asc' };

export function renderLibraryView(container, state, actions) {
  const stats = getLibraryStats(state);
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);

  let rows = state.games.filter((g) => g.releaseMonth <= state.monthIndex);
  if (uiFilter.q.trim()) {
    const q = uiFilter.q.trim().toLowerCase();
    rows = rows.filter((g) => g.title.toLowerCase().includes(q) || g.publisher.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q));
  }
  if (uiFilter.decade !== 'all') {
    const startY = Number(uiFilter.decade);
    rows = rows.filter((g) => g.releaseYear >= startY && g.releaseYear <= startY + 9);
  }
  if (uiFilter.genre !== 'all') {
    rows = rows.filter((g) => g.genre === uiFilter.genre);
  }
  if (uiFilter.deal !== 'all') {
    if (uiFilter.deal === 'seller') rows = rows.filter((g) => g.isSystemSeller);
    else if (uiFilter.deal === 'csv') rows = rows.filter((g) => g.source === 'csv');
    else rows = rows.filter((g) => getEffectiveDealType(g, state.monthIndex) === uiFilter.deal);
  }

  rows.sort((a, b) => {
    if (uiFilter.sort === 'score_desc') return b.score - a.score;
    if (uiFilter.sort === 'hype_desc') return b.hype - a.hype;
    if (uiFilter.sort === 'month_desc') return b.releaseMonth - a.releaseMonth;
    return a.releaseMonth - b.releaseMonth;
  });

  const badgeClass = (dt) => ({
    first_party: 'badge-purple',
    full: 'badge-green',
    timed: 'badge-amber',
    comarketing: 'badge-accent',
    multi: 'badge-subtle',
  }[dt] || 'badge-subtle');

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">게임 라이브러리 · 하이브리드 엔진</h1>
        <p class="page-subtitle">1980~2026 실제 흥행작 큐레이션 시드 DB와 사용자 CSV 임포트 데이터를 564개월 타임라인으로 통합 관리합니다.</p>
      </div>
      <div class="row-gap">
        <button class="btn btn-primary" id="lib-open-csv">CSV 임포트</button>
        <button class="btn" id="lib-export-csv">CSV 내보내기</button>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:14px;">
      <div class="metric-card">
        <div class="label">전체 / 출시 완료</div>
        <div class="value tabular">${stats.releasedCount} / ${stats.total}</div>
        <div class="delta">미출시 대기 ${stats.upcomingCount}종 · CSV 병합 ${stats.csvCount}종</div>
      </div>
      <div class="metric-card">
        <div class="label">활성 독점 타이틀</div>
        <div class="value tabular text-green">${stats.exclusivesCount}</div>
        <div class="delta">퍼스트파티 + 완전/기간 독점</div>
      </div>
      <div class="metric-card">
        <div class="label">시스템 셀러 (출시)</div>
        <div class="value tabular text-purple">${stats.systemSellerCount}</div>
        <div class="delta">하드웨어 판매량 ×1.55 부스트</div>
      </div>
      <div class="metric-card">
        <div class="label">라이브러리 파워</div>
        <div class="value tabular text-cyan">${stats.libraryPower}</div>
        <div class="delta tabular">출시작 평균 메타 ${stats.avgScore.toFixed(1)}</div>
      </div>
    </div>

    <div class="card">
      <div class="filter-bar">
        <input class="input" id="lib-q" placeholder="게임명 · 개발사 · 장르 검색..." value="${escapeHtml(uiFilter.q)}" />
        <select class="select" id="lib-decade">
          <option value="all" ${uiFilter.decade === 'all' ? 'selected' : ''}>전체 시대 (1980~2026)</option>
          <option value="1980" ${uiFilter.decade === '1980' ? 'selected' : ''}>1980s</option>
          <option value="1990" ${uiFilter.decade === '1990' ? 'selected' : ''}>1990s</option>
          <option value="2000" ${uiFilter.decade === '2000' ? 'selected' : ''}>2000s</option>
          <option value="2010" ${uiFilter.decade === '2010' ? 'selected' : ''}>2010s</option>
          <option value="2020" ${uiFilter.decade === '2020' ? 'selected' : ''}>2020s</option>
        </select>
        <select class="select" id="lib-genre">
          <option value="all">전체 장르</option>
          ${VALID_GENRES.map((g) => `<option value="${g}" ${uiFilter.genre === g ? 'selected' : ''}>${g}</option>`).join('')}
        </select>
        <select class="select" id="lib-deal">
          <option value="all" ${uiFilter.deal === 'all' ? 'selected' : ''}>전체 상태</option>
          <option value="seller" ${uiFilter.deal === 'seller' ? 'selected' : ''}>시스템 셀러만</option>
          <option value="first_party" ${uiFilter.deal === 'first_party' ? 'selected' : ''}>퍼스트파티</option>
          <option value="full" ${uiFilter.deal === 'full' ? 'selected' : ''}>완전 독점</option>
          <option value="timed" ${uiFilter.deal === 'timed' ? 'selected' : ''}>기간 독점</option>
          <option value="csv" ${uiFilter.deal === 'csv' ? 'selected' : ''}>CSV 임포트</option>
        </select>
        <select class="select" id="lib-sort">
          <option value="month_asc" ${uiFilter.sort === 'month_asc' ? 'selected' : ''}>출시일 오래된순</option>
          <option value="month_desc" ${uiFilter.sort === 'month_desc' ? 'selected' : ''}>출시일 최신순</option>
          <option value="score_desc" ${uiFilter.sort === 'score_desc' ? 'selected' : ''}>메타스코어 높은순</option>
          <option value="hype_desc" ${uiFilter.sort === 'hype_desc' ? 'selected' : ''}>Hype 높은순</option>
        </select>
        <span class="card-note" style="margin-left:auto;">${rows.length}개 표시</span>
      </div>

      <div class="table-wrap" style="max-height:54vh;">
        <table class="data-table">
          <thead>
            <tr>
              <th>출시일 (M)</th>
              <th>타이틀</th>
              <th>장르</th>
              <th>메타</th>
              <th>Hype</th>
              <th>계약 상태</th>
              <th>월간 부스트</th>
              <th>액션</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((g) => {
              const eff = getEffectiveDealType(g, state.monthIndex);
              const bd = computeGameBoostBreakdown(g, state.monthIndex, hw.powerScore, os.uxScore);
              const released = g.releaseMonth <= state.monthIndex;
              return `
                <tr>
                  <td class="tabular" style="white-space:nowrap;">
                    ${g.releaseYear}.${String(g.releaseMonthOfYear).padStart(2, '0')}
                    <span class="text-muted" style="font-size:10.5px;">M${String(g.releaseMonth + 1).padStart(3, '0')}</span>
                  </td>
                  <td>
                    <div style="font-weight:600;">
                      ${escapeHtml(g.title)}
                      ${g.isSystemSeller ? '<span class="badge badge-purple" style="margin-left:4px;">셀러</span>' : ''}
                      ${g.source === 'csv' ? '<span class="badge badge-accent" style="margin-left:4px;">CSV</span>' : ''}
                    </div>
                    <div class="card-note">${escapeHtml(g.publisher)} · 예산 $${g.budgetM}M</div>
                  </td>
                  <td>${escapeHtml(g.genre)}</td>
                  <td class="tabular"><strong>${g.score}</strong></td>
                  <td class="tabular">${g.hype}</td>
                  <td><span class="badge ${badgeClass(eff)}">${DEAL_LABELS[eff]}</span></td>
                  <td class="tabular">
                    ${bd.active
                      ? `<span class="text-green">+${fmtUnits(bd.units)}</span>`
                      : `<span class="text-muted">${released ? '종료' : '대기'}</span>`}
                  </td>
                  <td style="white-space:nowrap;">
                    <button class="btn btn-xs btn-ghost" data-inspect="${escapeHtml(g.id)}">수식</button>
                    <button class="btn btn-xs" data-godeal="${escapeHtml(g.id)}">계약</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const qInput = container.querySelector('#lib-q');
  qInput?.addEventListener('input', (e) => {
    uiFilter.q = e.target.value;
    const pos = e.target.selectionStart ?? uiFilter.q.length;
    renderLibraryView(container, state, actions);
    const nextQ = container.querySelector('#lib-q');
    if (nextQ) { nextQ.focus(); try { nextQ.setSelectionRange(pos, pos); } catch {} }
  });
  container.querySelector('#lib-decade')?.addEventListener('change', (e) => { uiFilter.decade = e.target.value; renderLibraryView(container, state, actions); });
  container.querySelector('#lib-genre')?.addEventListener('change', (e) => { uiFilter.genre = e.target.value; renderLibraryView(container, state, actions); });
  container.querySelector('#lib-deal')?.addEventListener('change', (e) => { uiFilter.deal = e.target.value; renderLibraryView(container, state, actions); });
  container.querySelector('#lib-sort')?.addEventListener('change', (e) => { uiFilter.sort = e.target.value; renderLibraryView(container, state, actions); });

  container.querySelector('#lib-export-csv')?.addEventListener('click', () => {
    const csv = exportGamesCsv(state.games);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `silicon_era_library_${state.monthIndex + 1}.csv`;
    a.click();
    actions.toast('현재 게임 라이브러리를 CSV로 내보냈습니다.', 'good');
  });

  container.querySelector('#lib-open-csv')?.addEventListener('click', () => openCsvModal(state, actions));

  container.querySelectorAll('[data-inspect]').forEach((btn) => btn.addEventListener('click', () => {
    const g = state.games.find((x) => x.id === btn.dataset.inspect);
    if (!g) return;
    const bd = computeGameBoostBreakdown(g, state.monthIndex, hw.powerScore, os.uxScore);
    const era = getEraForMonth(state.monthIndex);
    actions.openModal(`
      <div class="row-between" style="margin-bottom:12px;">
        <h3 style="margin:0;">${escapeHtml(g.title)} — 부스트 공식 분해</h3>
        <button class="btn btn-xs btn-ghost" data-close-modal>닫기</button>
      </div>
      <div class="card-note" style="margin-bottom:10px;">
        현재 시점 ${formatMonth(state.monthIndex)} (${escapeHtml(era.name)}) · 출시 ${formatMonth(g.releaseMonth)} · HW ${hw.powerScore} · OS UX ${os.uxScore}
      </div>
      ${bd.active ? `
        <div class="formula-box">
baseDemandScale  = ${bd.baseDemandScale.toLocaleString()} (시대 월 수요 × 0.042)
qualityFactor    = ${bd.qualityFactor} (메타 ${g.score}점)
exclusiveMult    = ${bd.exclusiveMult} (${DEAL_LABELS[bd.effectiveDeal]})
hardwareFit      = ${bd.hardwareFit} (HW ${hw.powerScore} / 시대요구 ${era.requiredPower})
osSynergy        = ${bd.osSynergy} (OS UX ${os.uxScore})
trendFit         = ${bd.trendFit} (${g.genre})
hypeDecay        = ${bd.hypeDecay} (exp(-${bd.age} / ${bd.halfLife}))
sellerBonus      = ${bd.sellerBonus} (시스템 셀러: ${g.isSystemSeller ? '예' : '아니오'})
──────────────────────────────────────────
월간 하드웨어 부스트 = +${bd.units.toLocaleString()} 대/월
        </div>
      ` : `<div class="card" style="color:var(--amber);">비활성 사유: ${escapeHtml(bd.reason)} (출시 후 0~36개월 구간에 부스트 적용)</div>`}
    `);
  }));

  container.querySelectorAll('[data-godeal]').forEach((btn) => btn.addEventListener('click', () => {
    actions.switchTab('contracts');
  }));
}

function openCsvModal(state, actions) {
  actions.openModal(`
    <div class="row-between" style="margin-bottom:12px;">
      <h3 style="margin:0;">하이브리드 게임 CSV 임포터</h3>
      <button class="btn btn-xs btn-ghost" data-close-modal>닫기</button>
    </div>
    <p class="card-note" style="margin:0 0 10px;">
      필수 컬럼: <code>title, year</code> / 권장 컬럼: <code>month, genre, publisher, score, hype, budget, isSystemSeller</code>
    </p>
    <div id="csv-drop" class="dropzone" style="margin-bottom:10px;">
      <div><strong>CSV 파일을 여기로 드래그&amp;드롭</strong>하거나 클릭해 선택하세요</div>
      <div class="card-note" style="margin-top:4px;">기존 시드 DB와 중복(제목+연도)은 갱신되고 신규 타이틀은 자동 병합됩니다.</div>
      <input type="file" id="csv-file-input" accept=".csv,text/csv" class="hidden" />
    </div>
    <div class="field" style="margin-bottom:10px;">
      <label>또는 CSV 텍스트 직접 붙여넣기</label>
      <textarea id="csv-text" class="textarea" rows="5" placeholder="title,year,month,genre,publisher,score,hype,budget,isSystemSeller&#10;Busan Noir,1999,5,어드벤처,Harbor Works,92,88,24,true"></textarea>
    </div>
    <div class="row-between">
      <button class="btn btn-sm" id="csv-load-sample">샘플 3건 채우기</button>
      <div class="row-gap">
        <button class="btn btn-sm btn-primary" id="csv-run-import">파싱 및 하이브리드 병합</button>
      </div>
    </div>
    <div id="csv-report" style="margin-top:12px;"></div>
  `);

  const drop = document.getElementById('csv-drop');
  const fileIn = document.getElementById('csv-file-input');
  const textEl = document.getElementById('csv-text');
  const report = document.getElementById('csv-report');

  drop?.addEventListener('click', () => fileIn?.click());
  drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
  drop?.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop?.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('drag');
    const file = e.dataTransfer?.files?.[0];
    if (file) file.text().then((t) => { textEl.value = t; });
  });
  fileIn?.addEventListener('change', () => {
    const file = fileIn.files?.[0];
    if (file) file.text().then((t) => { textEl.value = t; });
  });

  document.getElementById('csv-load-sample')?.addEventListener('click', () => {
    textEl.value = [
      'title,year,month,genre,publisher,score,hype,budget,isSystemSeller',
      'Kowloon Cyber Runner,1997,8,어드벤처,Neon Studio,91,87,28,true',
      'Chrono Detective 1989,2024,9,인디,Harbor Pixel,93,88,9,true',
      'Busan Harbor Rally,2003,4,레이싱,Coastline Games,85,78,16,false',
    ].join('\n');
  });

  document.getElementById('csv-run-import')?.addEventListener('click', () => {
    const res = parseGamesCsv(textEl.value, state.studios);
    if (!res.games.length) {
      report.innerHTML = `<div class="card" style="border-color:var(--red);color:var(--red);">${res.errors.map(escapeHtml).join('<br/>')}</div>`;
      return;
    }
    const merged = mergeGamesHybrid(state.games, res.games);
    state.games = merged.merged;
    state.stats.totalGamesImportedCsv += merged.added;
    actions.logEvent(`CSV 하이브리드 병합 완료: 신규 ${merged.added}종 추가 · 기존 ${merged.updated}종 갱신`, 'good');
    report.innerHTML = `<div class="card" style="border-color:var(--green);color:var(--green);">병합 성공! 신규 ${merged.added}건, 업데이트 ${merged.updated}건 (경고 ${res.errors.length}건)</div>`;
    actions.onStateChanged('csv_import');
    setTimeout(() => actions.closeModal(), 900);
  });
}
