// analyticsView.js — Stage 5 시장 분석 멀티 차트 (시대별 스택 바, 장르별 도넛/바, 최대 564개월 멀티 라인 차트)
import { formatMonth, TOTAL_MONTHS } from '../data/consoles.js';
import { computeEraAnalytics, computeGenreAnalytics } from '../engine/analytics.js';
import { fmtMoney, fmtUnits, escapeHtml } from '../engine/state.js';

let chartWindow = 'all'; // '60' | '120' | 'all'
let enabledSeries = {
  share: true,
  revenueM: true,
  profitM: false,
  cashM: false,
  hype: false,
};

const SERIES_META = [
  { key: 'share', label: '점유율 (%)', color: '#0a84ff', fmt: (v) => `${Number(v).toFixed(1)}%` },
  { key: 'revenueM', label: '월 매출 ($M)', color: '#30d158', fmt: (v) => `$${Number(v).toFixed(1)}M` },
  { key: 'profitM', label: '순이익 ($M)', color: '#ff9f0a', fmt: (v) => `$${Number(v).toFixed(1)}M` },
  { key: 'cashM', label: '보유 현금 ($M)', color: '#64d2ff', fmt: (v) => `$${Number(v).toFixed(1)}M` },
  { key: 'hype', label: 'Hype 지수', color: '#bf5af2', fmt: (v) => `${Math.round(v)}` },
];

function buildEraStackedBarSvg(eras) {
  const w = 640;
  const h = 228;
  const padL = 46;
  const padR = 20;
  const padT = 26;
  const padB = 42;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const maxVal = Math.max(10, ...eras.map((e) => e.totalRevenueM)) * 1.15;
  const barW = Math.min(72, (chartW / eras.length) * 0.56);

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = padT + chartH * (1 - ratio);
    const val = maxVal * ratio;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,${ratio === 0 ? '0.16' : '0.06'})" ${ratio > 0 ? 'stroke-dasharray="3 4"' : ''}/>
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#7e879c" font-size="10">${val >= 1000 ? `${(val / 1000).toFixed(1)}B` : `${Math.round(val)}M`}</text>
    `;
  }).join('');

  const bars = eras.map((e, i) => {
    const cx = padL + (i + 0.5) * (chartW / eras.length);
    const bx = cx - barW / 2;
    const baseY = padT + chartH;
    const hwH = (e.hwRevenueM / maxVal) * chartH;
    const royH = (e.royaltyRevenueM / maxVal) * chartH;
    const fpH = (e.firstPartyRevenueM / maxVal) * chartH;
    const totalH = hwH + royH + fpH;

    return `
      <g>
        <rect x="${bx.toFixed(1)}" y="${padT}" width="${barW.toFixed(1)}" height="${chartH}" rx="6" fill="rgba(255,255,255,0.025)"/>
        <rect x="${bx.toFixed(1)}" y="${(baseY - hwH).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, hwH).toFixed(1)}" fill="#0a84ff"/>
        <rect x="${bx.toFixed(1)}" y="${(baseY - hwH - royH).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, royH).toFixed(1)}" fill="#30d158"/>
        <rect x="${bx.toFixed(1)}" y="${(baseY - totalH).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, fpH).toFixed(1)}" rx="3" fill="#bf5af2"/>
        <text x="${cx.toFixed(1)}" y="${(baseY - totalH - 7).toFixed(1)}" text-anchor="middle" fill="${e.totalRevenueM > 0 ? '#f5f7fb' : '#555d73'}" font-size="10.5" font-weight="700">
          ${e.totalRevenueM > 0 ? escapeHtml(fmtMoney(e.totalRevenueM)) : '미도달'}
        </text>
        <text x="${cx.toFixed(1)}" y="${h - 20}" text-anchor="middle" fill="${e.active ? '#64d2ff' : '#b9c0d0'}" font-size="11.5" font-weight="${e.active ? 700 : 500}">
          ${escapeHtml(e.shortName)}
        </text>
        <text x="${cx.toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="#7e879c" font-size="9.5">
          ${e.monthsElapsed}M · 평균 ${e.avgShare.toFixed(1)}%
        </text>
      </g>
    `;
  }).join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="시대별 누적 매출 스택 차트">
        ${gridLines}
        ${bars}
      </svg>
    </div>
    <div class="chart-legend">
      <span><i class="legend-dot" style="background:#0a84ff;"></i>하드웨어 매출</span>
      <span><i class="legend-dot" style="background:#30d158;"></i>소프트웨어 로열티</span>
      <span><i class="legend-dot" style="background:#bf5af2;"></i>퍼스트파티 수익</span>
    </div>
  `;
}

function buildGenreDonutSvg(genres) {
  const top = genres.filter((g) => g.estRevenueM > 0).slice(0, 7);
  const total = top.reduce((s, g) => s + g.estRevenueM, 0);
  if (!top.length || total <= 0) {
    return `<div class="card-note" style="text-align:center;padding:38px 0;">출시된 게임의 장르 매출이 누적되면 도넛 차트가 표시됩니다.</div>`;
  }
  const size = 186;
  const cx = size / 2;
  const cy = size / 2;
  const r = 68;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const slices = top.map((g) => {
    const frac = g.estRevenueM / total;
    const dash = frac * circ;
    const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g.color}" stroke-width="22" stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
    offset += dash;
    return el;
  }).join('');

  return `
    <div class="donut-layout">
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="장르별 매출 비중">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="22"/>
          ${slices}
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="#98a3b8" font-size="10">장르 기여 합계</text>
          <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="#fff" font-size="14" font-weight="800">${escapeHtml(fmtMoney(total))}</text>
        </svg>
      </div>
      <div class="stack-sm" style="flex:1;min-width:160px;">
        ${top.map((g) => `
          <div>
            <div class="row-between" style="font-size:11.5px;margin-bottom:2px;">
              <span style="display:flex;align-items:center;gap:6px;">
                <i class="legend-dot" style="background:${g.color};"></i>
                <strong>${escapeHtml(g.genre)}</strong>
              </span>
              <span class="tabular text-muted">${fmtMoney(g.estRevenueM)} · ${g.sharePct.toFixed(1)}%</span>
            </div>
            <div class="bar" style="height:5px;"><div class="bar-fill" style="width:${Math.min(100, g.sharePct)}%;background:${g.color};"></div></div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function buildMultiLineSvg(history, activeKeys) {
  const winCount = chartWindow === '60' ? 60 : chartWindow === '120' ? 120 : history.length;
  const pts = history.slice(-winCount);
  if (pts.length < 2) {
    return `<div class="card-note" style="padding:46px 0;text-align:center;">+1M 또는 고속 시뮬레이션을 실행하면 최대 564개월 멀티 라인 추이가 그려집니다.</div>`;
  }
  const w = 960;
  const h = 230;
  const padL = 42;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const cw = w - padL - padR;
  const ch = h - padT - padB;

  const lines = activeKeys.map((key) => {
    const meta = SERIES_META.find((m) => m.key === key);
    if (!meta) return '';
    const vals = pts.map((p) => Number(p[key]) || 0);
    const minV = Math.min(0, ...vals);
    const maxV = Math.max(minV + 1, ...vals);
    const span = maxV - minV;
    const coords = pts.map((p, i) => {
      const x = padL + (i / (pts.length - 1)) * cw;
      const y = padT + ch - (((Number(p[key]) || 0) - minV) / span) * ch;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `<polyline points="${coords}" fill="none" stroke="${meta.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" opacity="0.92"/>`;
  }).join('');

  // Generation transition markers
  const genMarkers = [];
  for (let i = 1; i < pts.length; i++) {
    if ((pts[i].generation || 1) > (pts[i - 1].generation || 1)) {
      const x = padL + (i / (pts.length - 1)) * cw;
      genMarkers.push(`
        <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + ch}" stroke="rgba(255,214,10,0.45)" stroke-dasharray="4 3" stroke-width="1.2"/>
        <text x="${(x + 4).toFixed(1)}" y="${padT + 12}" fill="#ffd60a" font-size="9.5" font-weight="700">G${pts[i].generation}</text>
      `);
    }
  }

  // Year tick labels
  const tickCount = Math.min(6, pts.length);
  const ticks = [];
  for (let t = 0; t < tickCount; t++) {
    const idx = Math.round((t / (tickCount - 1)) * (pts.length - 1));
    const x = padL + (idx / (pts.length - 1)) * cw;
    ticks.push(`<text x="${x.toFixed(1)}" y="${h - 10}" text-anchor="${t === 0 ? 'start' : t === tickCount - 1 ? 'end' : 'middle'}" fill="#7e879c" font-size="10">${escapeHtml(formatMonth(pts[idx].monthIndex))}</text>`);
  }

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="최대 564개월 멀티 메트릭 추이 차트">
        <line x1="${padL}" y1="${padT + ch}" x2="${w - padR}" y2="${padT + ch}" stroke="rgba(255,255,255,0.14)"/>
        <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3 4"/>
        <line x1="${padL}" y1="${padT + ch / 2}" x2="${w - padR}" y2="${padT + ch / 2}" stroke="rgba(255,255,255,0.05)" stroke-dasharray="3 4"/>
        ${genMarkers.join('')}
        ${lines}
        ${ticks.join('')}
        <text x="${padL}" y="14" fill="#98a3b8" font-size="10.5">각 지표는 독립 스케일(최솟값~최댓값)로 정규화 표시됩니다 · 점선(G2+): 세대교체 시점</text>
      </svg>
    </div>
  `;
}

export function renderAnalyticsView(container, state, actions) {
  const eraData = computeEraAnalytics(state);
  const genreData = computeGenreAnalytics(state);
  const mix = eraData.revenueMix;
  const totalMix = Math.max(0.01, mix.grandTotal);
  const hwPct = mix.grandTotal > 0 ? ((mix.hwTotal / totalMix) * 100).toFixed(1) : '0.0';
  const royPct = mix.grandTotal > 0 ? ((mix.royaltyTotal / totalMix) * 100).toFixed(1) : '0.0';
  const fpPct = mix.grandTotal > 0 ? ((mix.firstPartyTotal / totalMix) * 100).toFixed(1) : '0.0';
  const activeSeriesKeys = SERIES_META.filter((m) => enabledSeries[m.key]).map((m) => m.key);
  const remainingMonths = TOTAL_MONTHS - 1 - state.monthIndex;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">시장 분석 멀티 차트 · Stage 5</h1>
        <p class="page-subtitle">1980~2026(${state.history.length} / ${TOTAL_MONTHS}M) 시대별·장르별 누적 매출, 수익 믹스 및 세대교체 마커 통합 분석</p>
      </div>
      <div class="row-gap">
        <button class="btn btn-sm" data-ff="12" ${remainingMonths <= 0 ? 'disabled' : ''}>+1년 (12M)</button>
        <button class="btn btn-sm" data-ff="60" ${remainingMonths <= 0 ? 'disabled' : ''}>+5년 (60M)</button>
        <button class="btn btn-sm btn-primary" data-ff="120" ${remainingMonths <= 0 ? 'disabled' : ''}>+10년 (120M)</button>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:14px;">
      <div class="metric-card">
        <div class="label">누적 총 매출 (1980~현재)</div>
        <div class="value tabular text-green">${fmtMoney(mix.grandTotal)}</div>
        <div class="delta tabular">누적 순이익 ${fmtMoney(mix.profitTotal)}</div>
      </div>
      <div class="metric-card">
        <div class="label">하드웨어 매출 비중</div>
        <div class="value tabular">${hwPct}%</div>
        <div class="delta tabular">${fmtMoney(mix.hwTotal)} · 총 ${fmtUnits(mix.unitsTotal)}대</div>
      </div>
      <div class="metric-card">
        <div class="label">소프트웨어 로열티 비중</div>
        <div class="value tabular text-cyan">${royPct}%</div>
        <div class="delta tabular">${fmtMoney(mix.royaltyTotal)}</div>
      </div>
      <div class="metric-card">
        <div class="label">퍼스트파티 수익 비중</div>
        <div class="value tabular text-purple">${fpPct}%</div>
        <div class="delta tabular">${fmtMoney(mix.firstPartyTotal)} · ${state.studios.filter((s) => s.acquired).length}개 1P</div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:14px;">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">시대별 누적 매출 스택 차트 (1980s~2020s)</h2>
          <span class="badge badge-accent tabular">${state.history.length}M 기록</span>
        </div>
        ${buildEraStackedBarSvg(eraData.eras)}
      </div>
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">장르별 시스템 셀러 기여 매출</h2>
          <span class="card-note">상위 7개 장르 비중</span>
        </div>
        ${buildGenreDonutSvg(genreData.genres)}
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">멀티 메트릭 타임라인 (최대 564개월)</h2>
          <div class="card-note">지표 칩을 클릭해 여러 시계열을 동시에 비교하세요.</div>
        </div>
        <div class="row-gap">
          <button class="chip-btn ${chartWindow === '60' ? 'active' : ''}" data-win="60">최근 5년</button>
          <button class="chip-btn ${chartWindow === '120' ? 'active' : ''}" data-win="120">최근 10년</button>
          <button class="chip-btn ${chartWindow === 'all' ? 'active' : ''}" data-win="all">전체 564M</button>
        </div>
      </div>
      <div class="row-gap" style="margin-bottom:10px;">
        ${SERIES_META.map((m) => `
          <button class="chip-btn ${enabledSeries[m.key] ? 'active' : ''}" data-series="${m.key}">
            <i class="legend-dot" style="background:${m.color};margin-right:4px;"></i>${m.label}
          </button>
        `).join('')}
      </div>
      ${buildMultiLineSvg(state.history, activeSeriesKeys)}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">시대별 상세 손익 리포트</h2>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>시대</th><th>경과</th><th>총 매출</th><th>순이익</th><th>피크 점유</th><th>출시(독점)</th></tr>
            </thead>
            <tbody>
              ${eraData.eras.map((e) => `
                <tr>
                  <td><strong>${escapeHtml(e.name)}</strong> ${e.active ? '<span class="badge badge-accent">진행중</span>' : ''}</td>
                  <td class="tabular">${e.monthsElapsed}M</td>
                  <td class="tabular">${fmtMoney(e.totalRevenueM)}</td>
                  <td class="tabular ${e.totalProfitM >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(e.totalProfitM)}</td>
                  <td class="tabular">${e.peakShare.toFixed(1)}%</td>
                  <td class="tabular">${e.releasedGames} (${e.exclusiveGames})</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">장르별 전체 기여 순위</h2>
          <span class="card-note">${genreData.genres.length}개 장르</span>
        </div>
        <div class="table-wrap" style="max-height:290px;">
          <table class="data-table">
            <thead>
              <tr><th>장르</th><th>출시/예정</th><th>평균 메타</th><th>기여 판매</th><th>추정 매출</th></tr>
            </thead>
            <tbody>
              ${genreData.genres.map((g) => `
                <tr>
                  <td><i class="legend-dot" style="background:${g.color};margin-right:6px;"></i><strong>${escapeHtml(g.genre)}</strong></td>
                  <td class="tabular">${g.releasedCount} / ${g.upcomingCount}</td>
                  <td class="tabular">${g.releasedCount ? g.avgScore.toFixed(1) : '-'}</td>
                  <td class="tabular">+${fmtUnits(g.cumulativeUnits)}</td>
                  <td class="tabular">${fmtMoney(g.estRevenueM)} (${g.sharePct.toFixed(1)}%)</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-ff]').forEach((b) => {
    b.addEventListener('click', () => actions.simulateMonths(Number(b.dataset.ff)));
  });
  container.querySelectorAll('[data-win]').forEach((b) => {
    b.addEventListener('click', () => {
      chartWindow = b.dataset.win;
      renderAnalyticsView(container, state, actions);
    });
  });
  container.querySelectorAll('[data-series]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.series;
      enabledSeries[k] = !enabledSeries[k];
      if (!Object.values(enabledSeries).some(Boolean)) enabledSeries[k] = true;
      renderAnalyticsView(container, state, actions);
    });
  });
}
