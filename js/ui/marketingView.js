// marketingView.js — Stage 4 시대별 마케팅 & PR 채널 + 과대광고 리스크 게이지
import { getAvailableChannels, launchCampaign, computeMarketingEffects } from '../engine/marketing.js';
import { computeHardwareMetrics, computeOsMetrics } from '../engine/market.js';
import { formatMonth } from '../data/consoles.js';
import { escapeHtml, fmtMoney } from '../engine/state.js';

export function renderMarketingView(container, state, actions) {
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const fx = computeMarketingEffects(state, hw, os);
  const channels = getAvailableChannels(state.monthIndex);

  const targetOptions = state.games
    .filter((g) => g.releaseMonth >= state.monthIndex - 6 && g.releaseMonth <= state.monthIndex + 18)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">시대별 마케팅 · PR 채널</h1>
        <p class="page-subtitle">1980년대 잡지 전면 광고·백화점 시연대부터 2020년대 숏폼·구독 패스 데이원 캠페인까지 시대에 맞춰 자동 해금됩니다.</p>
      </div>
      <div class="row-gap">
        <span class="badge badge-accent tabular">현금 ${fmtMoney(state.cashM)}</span>
        <span class="badge badge-green tabular">현재 도달 배수 ×${fx.marketingMult.toFixed(2)}</span>
      </div>
    </div>

    <div class="grid-3" style="margin-bottom:14px;">
      <div class="metric-card">
        <div class="label">현재 Hype / 기대 품질</div>
        <div class="value tabular">${Math.round(state.hype)} <span style="font-size:13px;color:var(--text-2);">/ ${fx.expectedQuality}</span></div>
        <div class="delta">품질 대비 괴리(Overhype Gap) ${fx.hypeGap}</div>
      </div>
      <div class="metric-card">
        <div class="label">과대광고 백래시 리스크</div>
        <div class="value tabular ${state.overhypeRisk >= 65 ? 'text-red' : state.overhypeRisk >= 35 ? 'text-amber' : 'text-green'}">${Math.round(state.overhypeRisk)}%</div>
        <div class="bar" style="margin-top:6px;"><div class="bar-fill" style="width:${Math.min(100, state.overhypeRisk)}%;background:${state.overhypeRisk >= 65 ? 'var(--red)' : state.overhypeRisk >= 35 ? 'var(--amber)' : 'var(--green)'};"></div></div>
      </div>
      <div class="metric-card">
        <div class="label">진행 중 캠페인</div>
        <div class="value tabular text-cyan">${fx.active.length}건</div>
        <div class="delta tabular">총 도달률 ${(fx.totalReach * 100).toFixed(0)}% · 누적 집행 ${state.stats.totalCampaignsRun}회</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div class="row-between">
        <div>
          <strong>캠페인 타깃 타이틀 선택</strong>
          <div class="card-note">특정 신작을 지정하면 해당 타이틀 Hype도 함께 상승합니다.</div>
        </div>
        <select id="pr-target-game" class="select" style="max-width:290px;">
          <option value="">플랫폼 전반 브랜드 캠페인</option>
          ${targetOptions.map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.title)} (${formatMonth(g.releaseMonth)} · ★${g.score})</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="grid-3" style="margin-bottom:16px;">
      ${channels.filter((ch) => ch.unlocked).map((ch) => `
        <div class="card" style="opacity:${ch.unlocked ? 1 : 0.48};display:flex;flex-direction:column;gap:8px;">
          <div class="row-between">
            <span class="badge ${ch.unlocked ? 'badge-accent' : 'badge-subtle'}">${ch.unlocked ? escapeHtml(ch.audience) : `${formatMonth(ch.unlockMonth)} 해금`}</span>
            <span class="tabular" style="font-weight:700;">${fmtMoney(ch.costM)}</span>
          </div>
          <div style="font-weight:700;font-size:13.5px;">${escapeHtml(ch.name)}</div>
          <div class="card-note" style="flex:1;">${escapeHtml(ch.desc)}</div>
          <div class="row-between" style="font-size:12.5px;color:var(--text-1);padding-top:6px;border-top:1px solid var(--border-subtle);">
            <span class="tabular">Hype +${ch.hypeGain}</span>
            <span class="tabular">도달 +${Math.round(ch.reach * 100)}%</span>
            <span class="tabular">${ch.duration}개월</span>
            <span class="tabular ${ch.overhypeRisk >= 15 ? 'text-amber' : 'text-green'}">리스크 +${ch.overhypeRisk}</span>
          </div>
          <button class="btn btn-sm ${ch.unlocked ? 'btn-primary' : ''}" data-launch="${escapeHtml(ch.id)}" ${ch.unlocked && state.cashM >= ch.costM ? '' : 'disabled'}>
            ${!ch.unlocked ? '시대 미도달' : state.cashM >= ch.costM ? '광고 시작' : '돈 부족'}
          </button>
        </div>
      `).join('')}
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">활성 캠페인 타임라인</h2>
        <span class="card-note">${fx.active.length}개 진행 중</span>
      </div>
      ${fx.active.length ? `
        <div class="stack-sm">
          ${fx.active.map((c) => {
            const rem = c.endMonth - state.monthIndex + 1;
            const prog = Math.round(((c.duration - rem + 1) / c.duration) * 100);
            return `
              <div class="card" style="padding:10px 12px;background:var(--fill);">
                <div class="row-between" style="margin-bottom:5px;">
                  <span><strong>${escapeHtml(c.name)}</strong> <span class="badge badge-subtle">${escapeHtml(c.targetGameTitle)}</span></span>
                  <span class="tabular card-note">남은 ${rem}개월 · 도달 +${Math.round(c.reach * 100)}%</span>
                </div>
                <div class="bar"><div class="bar-fill" style="width:${prog}%;"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `<div class="card-note">진행 중인 마케팅 캠페인이 없습니다. 위 채널에서 캠페인을 집행해보세요.</div>`}
    </div>
  `;

  container.querySelectorAll('[data-launch]').forEach((btn) => btn.addEventListener('click', () => {
    const targetId = container.querySelector('#pr-target-game')?.value || null;
    const res = launchCampaign(state, btn.dataset.launch, targetId);
    if (res.ok) {
      actions.logEvent(res.message, 'good');
      actions.toast(res.message, 'good');
    } else {
      actions.toast(res.message, 'warn');
    }
    actions.onStateChanged('campaign');
  }));
}
