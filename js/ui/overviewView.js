// overviewView.js — Stage 1 시장 개요 & 실시간 SVG 점유율/매출 차트
import { getEraForMonth, formatMonth } from '../data/consoles.js';
import { computeHardwareMetrics, computeOsMetrics, getCompetitorStandings } from '../engine/market.js';
import { computeSystemSellerBoost } from '../engine/contracts.js';
import { computeMarketingEffects } from '../engine/marketing.js';
import { getGoals } from '../engine/guide.js';
import { fmtMoney, fmtUnits, escapeHtml } from '../engine/state.js';

function buildSvgLineChart(history, valueKey, color, label, unitSuffix = '') {
  const pts = history.filter((p) => p.monthIndex > 0).slice(-60);
  if (pts.length < 2) {
    return `<div class="card-note" style="padding:28px 0;text-align:center;">한 달 진행 또는 자동 재생을 시작하면 실시간 추이 그래프가 그려집니다.</div>`;
  }
  const w = 520, h = 160, pad = 26;
  const maxVal = Math.max(1, ...pts.map((p) => Number(p[valueKey]) || 0)) * 1.15;
  const coords = pts.map((p, i) => {
    const x = pad + (i / (pts.length - 1)) * (w - pad * 2);
    const y = h - pad - ((Number(p[valueKey]) || 0) / maxVal) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `${pad},${h - pad} ${coords.join(' ')} ${w - pad},${h - pad}`;
  const last = pts[pts.length - 1][valueKey];

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(label)}">
        <defs>
          <linearGradient id="grad-${valueKey}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--line)"/>
        <line x1="${pad}" y1="${pad}" x2="${w - pad}" y2="${pad}" stroke="var(--line)" stroke-dasharray="4 4"/>
        <polygon points="${area}" fill="url(#grad-${valueKey})" />
        <polyline points="${coords.join(' ')}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
        <text x="${pad}" y="16" fill="var(--text-1)" font-size="11">${escapeHtml(label)}</text>
        <text x="${w - pad}" y="16" text-anchor="end" fill="var(--text-0)" font-size="12" font-weight="700">${escapeHtml(String(last))}${escapeHtml(unitSuffix)}</text>
        <text x="${pad}" y="${h - 8}" fill="var(--text-2)" font-size="10">${escapeHtml(formatMonth(pts[0].monthIndex))}</text>
        <text x="${w - pad}" y="${h - 8}" text-anchor="end" fill="var(--text-2)" font-size="10">${escapeHtml(formatMonth(pts[pts.length - 1].monthIndex))}</text>
      </svg>
    </div>
  `;
}

export function renderOverviewView(container, state, actions) {
  const era = getEraForMonth(state.monthIndex);
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const boost = computeSystemSellerBoost(state, hw, os);
  const mkt = computeMarketingEffects(state, hw, os);
  const standings = getCompetitorStandings(state);
  const firstPartyCount = state.studios.filter((s) => s.acquired).length;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">현황 · ${escapeHtml(era.name)}</h1>
        <p class="page-subtitle">${escapeHtml(era.description)} · 유행 장르: ${era.trendGenres.map((g) => `<span class="badge badge-accent">${escapeHtml(g)}</span>`).join(' ')}</p>
      </div>
      <div class="row-gap">
        <button class="btn btn-primary" id="ov-step-btn">+1개월</button>
        <button class="btn" id="ov-jump-contracts">독점 계약·인수</button>
        <button class="btn" id="ov-jump-analytics">그래프 분석</button>
        <button class="btn" id="ov-jump-archive">차세대 출시·리포트</button>
      </div>
    </div>

    ${state.backlashMonths > 0 ? `
      <div class="card" style="border-color:rgba(255,69,58,0.5);background:rgba(255,69,58,0.12);margin-bottom:14px;">
        <strong>⚠ 과대광고 백래시 진행 중 (${state.backlashMonths}개월 남음)</strong> — 판매량 -22% 패널티가 적용되고 있습니다. 하드웨어·OS 완성도를 높이거나 정직한 체험형 PR로 신뢰를 회복하세요.
      </div>
    ` : ''}

    <div class="grid-4" style="margin-bottom:14px;">
      <div class="metric-card">
        <div class="label">월간 판매량 (하드웨어)</div>
        <div class="value tabular">${fmtUnits(state.lastMonthUnits)}</div>
        <div class="delta tabular">인기 게임 효과 +${fmtUnits(boost.totalUnits)} (${boost.allCount}종 활성)</div>
      </div>
      <div class="metric-card">
        <div class="label">시장 점유율 · 브랜드</div>
        <div class="value tabular text-cyan">${state.lastMarketShare.toFixed(1)}%</div>
        <div class="delta tabular">브랜드 ${state.brand.toFixed(0)} · 최고 ${state.stats.peakShare.toFixed(1)}%</div>
      </div>
      <div class="metric-card">
        <div class="label">월간 순이익 · 매출</div>
        <div class="value tabular ${state.lastMonthProfitM >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(state.lastMonthProfitM)}</div>
        <div class="delta tabular">월 매출 ${fmtMoney(state.lastMonthRevenueM)} · 대당 마진 $${hw.unitMargin}</div>
      </div>
      <div class="metric-card">
        <div class="label">내 게임 회사</div>
        <div class="value tabular text-purple">${firstPartyCount} 스튜디오</div>
        <div class="delta tabular">광고 효과 ×${mkt.marketingMult.toFixed(2)} · 누적매출 ${fmtMoney(state.stats.cumulativeRevenueM)}</div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:14px;">
      <div class="card">
        ${buildSvgLineChart(state.history, 'share', '#0a84ff', '최근 60개월 시장 점유율', '%')}
      </div>
      <div class="card">
        ${buildSvgLineChart(state.history, 'revenueM', '#30d158', '최근 60개월 월간 매출', 'M$')}
      </div>
    </div>

    <div class="grid-2-1">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">경쟁 콘솔 시장 점유율 현황</h2>
          <span class="card-note">${standings.length}개 플랫폼 경쟁 중</span>
        </div>
        <div class="stack-sm">
          ${standings.map((row) => `
            <div style="display:grid;grid-template-columns:180px 1fr 70px 60px;align-items:center;gap:10px;font-size:13.5px;">
              <div style="font-weight:${row.isPlayer ? 700 : 500};color:${row.isPlayer ? 'var(--text-0)' : 'var(--text-1)'};">
                ${escapeHtml(row.name)}
              </div>
              <div class="bar"><div class="bar-fill" style="width:${Math.min(100, row.share)}%;background:${row.color};"></div></div>
              <span class="tabular text-muted" style="text-align:right;">$${row.price}</span>
              <span class="tabular" style="text-align:right;font-weight:700;">${row.share.toFixed(1)}%</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="stack-md">
        <div class="card">
          <div class="card-header"><h2 class="card-title">목표</h2></div>
          <ul class="goal-list">${getGoals(state).map((g) => `<li class="${g.done ? 'done' : ''}">${g.done ? '✔' : '○'} ${g.label}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">할인 · 개발 지원금</h2>
            <span class="badge badge-subtle tabular">할인 후 $${hw.effectivePrice}</span>
          </div>
          <div class="stack-sm">
            <div class="field">
              <label>런칭 번들 할인율 <strong class="tabular">${state.bundleDiscountPct}%</strong></label>
              <input type="range" id="ov-bundle" min="0" max="25" step="1" value="${state.bundleDiscountPct}" />
              <span class="card-note">판매량 ×${(1 + state.bundleDiscountPct * 0.018).toFixed(2)} 상승 (대당 마진 감소)</span>
            </div>
            <div class="field">
              <label>월간 서드파티 개발 지원금 <strong class="tabular">${fmtMoney(state.devGrantM)}</strong></label>
              <input type="range" id="ov-devgrant" min="0" max="3.0" step="0.1" value="${state.devGrantM}" />
              <span class="card-note">6개월마다 미인수 스튜디오 친밀도 자동 상승</span>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">최근 타임라인 이벤트</h2>
            <span class="card-note">${state.events.length}건 기록</span>
          </div>
          <div class="feed-list">
            ${state.events.slice(0, 12).map((ev) => `
              <div class="feed-item ${escapeHtml(ev.kind)}">
                <span class="feed-date tabular">${escapeHtml(ev.date)}</span>
                <span>${escapeHtml(ev.text)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#ov-step-btn')?.addEventListener('click', () => actions.stepOnce());
  container.querySelector('#ov-jump-contracts')?.addEventListener('click', () => actions.switchTab('contracts'));
  container.querySelector('#ov-jump-analytics')?.addEventListener('click', () => actions.switchTab('analytics'));
  container.querySelector('#ov-jump-archive')?.addEventListener('click', () => actions.switchTab('archive'));
  const bundleInput = container.querySelector('#ov-bundle');
  bundleInput?.addEventListener('input', (e) => {
    state.bundleDiscountPct = Number(e.target.value);
    const parent = e.target.closest('.field');
    const lbl = parent?.querySelector('label strong');
    const note = parent?.querySelector('.card-note');
    if (lbl) lbl.textContent = `${state.bundleDiscountPct}%`;
    if (note) note.textContent = `판매량 ×${(1 + state.bundleDiscountPct * 0.018).toFixed(2)} 상승 (대당 마진 감소)`;
    actions.onSoftStateChanged();
  });
  bundleInput?.addEventListener('change', () => actions.onStateChanged('bundle'));

  const devGrantInput = container.querySelector('#ov-devgrant');
  devGrantInput?.addEventListener('input', (e) => {
    state.devGrantM = Number(e.target.value);
    const lbl = e.target.closest('.field')?.querySelector('label strong');
    if (lbl) lbl.textContent = fmtMoney(state.devGrantM);
    actions.onSoftStateChanged();
  });
  devGrantInput?.addEventListener('change', () => actions.onStateChanged('devgrant'));
}
