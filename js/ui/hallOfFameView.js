// hallOfFameView.js — Stage 5 역대 퍼스트파티 / 독점작 명예의 전당 & M&A 성과 타임라인
import { computeHallOfFame } from '../engine/analytics.js';
import { computeGameBoostBreakdown } from '../engine/contracts.js';
import { computeHardwareMetrics, computeOsMetrics } from '../engine/market.js';
import { formatMonth } from '../data/consoles.js';
import { fmtMoney, fmtUnits, escapeHtml } from '../engine/state.js';

let currentFilter = 'all';
let currentSort = 'impact';

const FILTERS = [
  ['all', '전체 출시작'],
  ['exclusives', '독점 · 1P 전체'],
  ['first_party', '퍼스트파티'],
  ['full', '완전 독점'],
  ['timed', '기간 독점'],
  ['sellers', '시스템 셀러 ★'],
  ['csv', 'CSV 커스텀'],
];

const TIER_COLORS = {
  LEGEND: '#ffd60a',
  MASTERPIECE: '#bf5af2',
  ICONIC: '#0a84ff',
  NOTABLE: '#64748b',
};

export function renderHallOfFameView(container, state, actions) {
  const entries = computeHallOfFame(state, currentFilter, currentSort);
  const podium = entries.slice(0, 3);
  const acquiredStudios = (state.studios || []).filter((s) => s.acquired);
  const allExCount = (state.games || []).filter((g) => g.releaseMonth <= state.monthIndex && ['first_party', 'full', 'timed'].includes(g.dealType)).length;
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">명예의 전당 (Hall of Fame)</h1>
        <p class="page-subtitle">역대 퍼스트파티 · 독점 계약작 · 시스템 셀러의 하드웨어 기여 판매량과 ROI를 기립니다.</p>
      </div>
      <div class="row-gap">
        <span class="badge badge-purple">출시 독점작 ${allExCount}종</span>
        <span class="badge badge-accent">인수 1P ${acquiredStudios.length}개</span>
      </div>
    </div>

    ${podium.length ? `
      <div class="grid-3 podium-grid" style="margin-bottom:16px;">
        ${podium.map((item, idx) => {
          const rankColor = idx === 0 ? '#ffd60a' : idx === 1 ? '#d1d5db' : '#d98a4e';
          const medal = idx === 0 ? 'GOLD · #1' : idx === 1 ? 'SILVER · #2' : 'BRONZE · #3';
          return `
            <div class="podium-card" style="border-color:${rankColor}55;box-shadow:0 12px 30px ${rankColor}14;">
              <div class="row-between" style="margin-bottom:8px;">
                <span class="badge" style="background:${rankColor}22;color:${rankColor};border:1px solid ${rankColor}55;">${medal}</span>
                <span class="badge" style="background:${TIER_COLORS[item.tierBadge]}22;color:${TIER_COLORS[item.tierBadge]};">${item.tierBadge}</span>
              </div>
              <div class="podium-title">${escapeHtml(item.title)}</div>
              <div class="card-note" style="margin-bottom:10px;">${escapeHtml(item.studioName)} · ${item.releaseYear}.${String(item.releaseMonthOfYear).padStart(2, '0')} · ${escapeHtml(item.genre)}</div>
              <div class="podium-stats tabular">
                <div><span>메타크리틱</span><strong class="text-green">${item.score}</strong></div>
                <div><span>기여 판매</span><strong class="text-cyan">+${fmtUnits(item.units)}</strong></div>
                <div><span>추정 매출</span><strong>${fmtMoney(item.estRevenueM)}</strong></div>
              </div>
              <div class="row-between" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border-subtle);">
                <span class="badge badge-subtle">${escapeHtml(item.dealLabel)}</span>
                <button class="btn btn-xs" data-hof-detail="${escapeHtml(item.id)}">상세 분석</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="card" style="text-align:center;padding:34px 20px;margin-bottom:16px;">
        <h3 style="margin:0 0 6px;">아직 필터 조건에 맞는 출시작이 없습니다</h3>
        <p class="card-note" style="margin:0 0 12px;">시뮬레이션을 진행하거나 시장 분석 탭에서 +1년 / +5년 고속 진행을 실행해 보세요.</p>
        <button class="btn btn-primary btn-sm" id="hof-go-analytics">시장 분석으로 이동</button>
      </div>
    `}

    <div class="card" style="margin-bottom:14px;">
      <div class="card-header">
        <div class="row-gap">
          ${FILTERS.map(([k, lbl]) => `
            <button class="chip-btn ${currentFilter === k ? 'active' : ''}" data-hof-filter="${k}">${lbl}</button>
          `).join('')}
        </div>
        <select class="select" id="hof-sort" style="max-width:170px;">
          <option value="impact" ${currentSort === 'impact' ? 'selected' : ''}>정렬: 기여 임팩트</option>
          <option value="score" ${currentSort === 'score' ? 'selected' : ''}>정렬: 메타 평점</option>
          <option value="units" ${currentSort === 'units' ? 'selected' : ''}>정렬: 기여 판매량</option>
          <option value="roi" ${currentSort === 'roi' ? 'selected' : ''}>정렬: 계약 ROI</option>
          <option value="year" ${currentSort === 'year' ? 'selected' : ''}>정렬: 최신 출시순</option>
        </select>
      </div>

      <div class="table-wrap" style="max-height:420px;">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th><th>타이틀</th><th>시대 · 출시</th><th>계약 유형</th><th>메타</th><th>기여 판매</th><th>추정 매출</th><th>ROI</th><th>등급</th>
            </tr>
          </thead>
          <tbody>
            ${entries.map((e, i) => `
              <tr>
                <td class="tabular text-muted">${i + 1}</td>
                <td>
                  <button class="btn-link" data-hof-detail="${escapeHtml(e.id)}" style="background:none;border:none;padding:0;color:var(--text-0);font-weight:600;cursor:pointer;text-align:left;">
                    ${escapeHtml(e.title)} ${e.isSystemSeller ? '<span class="text-amber">★</span>' : ''}
                  </button>
                  <div class="card-note">${escapeHtml(e.studioName)} · ${escapeHtml(e.genre)} ${e.source === 'csv' ? '· CSV' : ''}</div>
                </td>
                <td class="tabular">${escapeHtml(e.eraName)} · ${e.releaseYear}.${String(e.releaseMonthOfYear).padStart(2, '0')}</td>
                <td><span class="badge ${e.dealType === 'first_party' ? 'badge-purple' : e.dealType === 'full' ? 'badge-green' : e.dealType === 'timed' ? 'badge-amber' : 'badge-subtle'}">${escapeHtml(e.dealLabel)}</span></td>
                <td class="tabular"><strong class="${e.score >= 92 ? 'text-green' : ''}">${e.score}</strong></td>
                <td class="tabular text-cyan">+${fmtUnits(e.units)}</td>
                <td class="tabular">${fmtMoney(e.estRevenueM)}</td>
                <td class="tabular">${e.roiRatio != null ? `${e.roiRatio}×` : '-'}</td>
                <td><span class="badge" style="background:${TIER_COLORS[e.tierBadge]}22;color:${TIER_COLORS[e.tierBadge]};">${e.tierBadge}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">인수 완료 퍼스트파티 스튜디오 아카이브</h2>
        <span class="card-note">${acquiredStudios.length}개 인수 완료</span>
      </div>
      ${acquiredStudios.length ? `
        <div class="grid-3">
          ${acquiredStudios.map((s) => {
            const ownCount = state.games.filter((g) => g.studioId === s.id).length;
            return `
              <div class="metric-card" style="border-color:rgba(191,90,242,0.38);">
                <div class="row-between">
                  <strong>${escapeHtml(s.name)}</strong>
                  <span class="badge badge-purple">${escapeHtml(s.tier)}</span>
                </div>
                <div class="card-note" style="margin:4px 0 8px;">${escapeHtml(s.flagship)} · ${escapeHtml(s.country)}</div>
                <div class="row-between" style="font-size:13px;">
                  <span>인수: ${escapeHtml(formatMonth(s.acquiredMonth || 0))}</span>
                  <strong class="text-purple">소유 IP ${ownCount}종</strong>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `<div class="card-note">계약 · M&amp;A 탭에서 서드파티 스튜디오를 인수하면 이곳에 퍼스트파티 아카이브가 기록됩니다.</div>`}
    </div>
  `;

  container.querySelector('#hof-go-analytics')?.addEventListener('click', () => actions.switchTab('analytics'));
  container.querySelectorAll('[data-hof-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      currentFilter = b.dataset.hofFilter;
      renderHallOfFameView(container, state, actions);
    });
  });
  container.querySelector('#hof-sort')?.addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderHallOfFameView(container, state, actions);
  });
  container.querySelectorAll('[data-hof-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entry = entries.find((x) => x.id === btn.dataset.hofDetail);
      if (!entry) return;
      const bd = computeGameBoostBreakdown(entry.game, state.monthIndex, hw.powerScore, os.uxScore);
      actions.openModal(`
        <div class="row-between" style="margin-bottom:12px;">
          <div>
            <span class="badge badge-purple">${escapeHtml(entry.tierBadge)}</span>
            <h2 style="margin:6px 0 2px;">${escapeHtml(entry.title)}</h2>
            <div class="card-note">${escapeHtml(entry.studioName)} · ${entry.releaseYear}.${String(entry.releaseMonthOfYear).padStart(2, '0')} · ${escapeHtml(entry.genre)}</div>
          </div>
          <button class="btn btn-sm" data-close-modal>닫기</button>
        </div>
        <div class="grid-3" style="margin-bottom:14px;">
          <div class="metric-card"><div class="label">메타크리틱</div><div class="value tabular text-green">${entry.score}</div></div>
          <div class="metric-card"><div class="label">누적 기여 판매</div><div class="value tabular text-cyan">+${fmtUnits(entry.units)}</div></div>
          <div class="metric-card"><div class="label">추정 매출 기여</div><div class="value tabular">${fmtMoney(entry.estRevenueM)}</div></div>
        </div>
        <div class="formula-box" style="margin-bottom:14px;">
          계약 유형: ${escapeHtml(entry.dealLabel)} (비용 ${entry.dealCostM > 0 ? fmtMoney(entry.dealCostM) : '없음/기본'})<br/>
          ROI 배수: ${entry.roiRatio != null ? `${entry.roiRatio}×` : 'N/A (무계약/퍼스트파티 전환)'}<br/>
          집계 방식: ${entry.sourceMode === 'tracked' ? '실측 시뮬레이션 로그(gameBoostLog)' : '현재 HW/OS 기준 결정론적 소급 추정'}<br/>
          현재 월 부스트: ${bd.active ? `+${bd.units.toLocaleString()}대/월 (quality ${bd.qualityFactor} × ex ${bd.exclusiveMult} × hw ${bd.hardwareFit} × os ${bd.osSynergy} × decay ${bd.hypeDecay})` : escapeHtml(bd.reason)}
        </div>
        <div style="text-align:right;"><button class="btn btn-primary btn-sm" data-close-modal>확인</button></div>
      `);
    });
  });
}
