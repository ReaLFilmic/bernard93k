// contractsView.js — Stage 4 서드파티 독점 계약 & M&A 실시간 입찰전 + 시스템 셀러 효과
import {
  DEAL_LABELS,
  EXCLUSIVE_MULTS,
  calculateDealTerms,
  executeGameDeal,
  computeSystemSellerBoost,
  createAcquisitionBid,
  advanceAcquisitionBid,
  getEffectiveDealType,
} from '../engine/contracts.js';
import { computeHardwareMetrics, computeOsMetrics } from '../engine/market.js';
import { formatMonth } from '../data/consoles.js';
import { escapeHtml, fmtMoney, fmtUnits } from '../engine/state.js';

export function renderContractsView(container, state, actions) {
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const boost = computeSystemSellerBoost(state, hw, os);

  // Candidate deals: un-owned games within [-12 .. +36] months of current date or high-profile upcoming
  const dealCandidates = state.games
    .filter((g) => g.dealType !== 'first_party' && g.releaseMonth >= state.monthIndex - 6 && g.releaseMonth <= state.monthIndex + 48)
    .sort((a, b) => b.score - a.score || a.releaseMonth - b.releaseMonth)
    .slice(0, 14);

  const availableStudios = state.studios
    .slice()
    .sort((a, b) => (a.acquired ? -1 : 1) - (b.acquired ? -1 : 1) || a.valuationM - b.valuationM);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">독점 계약 · 게임 회사 인수</h1>
        <p class="page-subtitle">서드파티와 기간·완전 독점 계약을 체결하거나 경쟁사와 M&amp;A 입찰전을 벌여 핵심 IP를 퍼스트파티로 영구 확보하세요.</p>
      </div>
      <div class="row-gap">
        <span class="badge ${state.cashM < 0 ? 'badge-red' : 'badge-accent'} tabular">현금 ${fmtMoney(state.cashM)}</span>
        <span class="badge badge-green tabular">인기 게임 효과 +${fmtUnits(boost.totalUnits)}/월</span>
      </div>
    </div>

    <div class="grid-2-1" style="margin-bottom:14px;">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">여기서 뭘 해?</h2>
          <span class="card-note">내 성능 ${hw.powerScore} · OS 편의 ${os.uxScore}</span>
        </div>
        <p style="margin:0 0 8px;"><strong>왼쪽</strong>: 게임 하나에 돈을 주고 내 게임기로 데려오기. 평점 높은 '시스템 셀러'일수록 게임기가 더 팔려.<br/>
        <strong>오른쪽</strong>: 게임 회사를 통째로 사기. 비싸지만 그 회사 게임이 전부 영구 독점이 돼.</p>
        <p style="margin:0 0 8px;">효과 크기: 내 회사 게임 &gt; 완전 독점(계속) &gt; 기간 독점(18개월) &gt; 공동 마케팅(약하게)</p>
        <details><summary>계산 공식 보기</summary>
        <div class="formula-box">
monthlyBoost = Σ baseDemand × ((score-55)/45)^1.35 × exclusiveMult × hwFit × osSynergy × trendFit × exp(-age/halfLife) × sellerBonus
계수: 퍼스트파티 <strong>${EXCLUSIVE_MULTS.first_party}×</strong> | 완전독점 <strong>${EXCLUSIVE_MULTS.full}×</strong> | 기간독점 <strong>${EXCLUSIVE_MULTS.timed}×</strong> | 공동마케팅 <strong>${EXCLUSIVE_MULTS.comarketing}×</strong> | 멀티 <strong>${EXCLUSIVE_MULTS.multi}×</strong>
        </div>
        </details>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">현재 기여 TOP 타이틀</h2>
          <span class="card-note">총 +${fmtUnits(boost.totalUnits)}대</span>
        </div>
        <div class="stack-sm">
          ${boost.topContributors.length ? boost.topContributors.slice(0, 4).map((c) => `
            <div class="row-between" style="font-size:13.5px;">
              <span><strong>${escapeHtml(c.game.title)}</strong> <span class="badge badge-subtle">${DEAL_LABELS[c.effectiveDeal].split(' ')[0]}</span></span>
              <span class="tabular text-green">+${fmtUnits(c.units)}</span>
            </div>
          `).join('') : '<div class="card-note">현재 활성 출시 구간(0~36M)의 기여 타이틀이 없습니다.</div>'}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <!-- Left: 3rd-party Game Contracts -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">서드파티 독점 계약 제안 (향후 4년 · 최근 6개월)</h2>
          <span class="card-note">${dealCandidates.length}건</span>
        </div>
        <div class="stack-sm" style="max-height:54vh;overflow-y:auto;padding-right:4px;">
          ${dealCandidates.map((g) => {
            const eff = getEffectiveDealType(g, state.monthIndex);
            const tCo = calculateDealTerms(state, g, 'comarketing');
            const tTimed = calculateDealTerms(state, g, 'timed');
            const tFull = calculateDealTerms(state, g, 'full');
            const studio = state.studios.find((s) => s.id === g.studioId);
            const rivalOwned = studio?.acquiredByRival;
            return `
              <div class="card" style="padding:11px 12px;background:var(--fill);">
                <div class="row-between" style="margin-bottom:5px;">
                  <div>
                    <strong>${escapeHtml(g.title)}</strong>
                    ${g.isSystemSeller ? '<span class="badge badge-purple">시스템 셀러</span>' : ''}
                    <div class="card-note">${formatMonth(g.releaseMonth)} · ${escapeHtml(g.genre)} · 메타 ${g.score} · 현재: ${DEAL_LABELS[eff]}</div>
                  </div>
                  <span class="badge badge-subtle">${escapeHtml(studio ? studio.name : g.publisher)}</span>
                </div>
                ${rivalOwned ? `<div class="card-note text-red">경쟁사(${escapeHtml(rivalOwned)}) 산하 스튜디오 — 계약 불가</div>` : `
                  <div class="row-gap" style="margin-top:6px;">
                    <button class="btn btn-xs" data-deal="${escapeHtml(g.id)}" data-dtype="comarketing" ${eff === 'comarketing' || eff === 'timed' || eff === 'full' || state.cashM < tCo.costM ? 'disabled' : ''}>
                      공동 ${fmtMoney(tCo.costM)}
                    </button>
                    <button class="btn btn-xs btn-amber" data-deal="${escapeHtml(g.id)}" data-dtype="timed" ${eff === 'timed' || eff === 'full' || state.cashM < tTimed.costM ? 'disabled' : ''}>
                      기간 18개월 ${fmtMoney(tTimed.costM)}
                    </button>
                    <button class="btn btn-xs btn-success" data-deal="${escapeHtml(g.id)}" data-dtype="full" ${eff === 'full' || state.cashM < tFull.costM ? 'disabled' : ''}>
                      완전독점 ${fmtMoney(tFull.costM)}
                    </button>
                  </div>
                `}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Right: Studio M&A -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">스튜디오 M&amp;A · 실시간 입찰전</h2>
          <span class="card-note">인수 시 전체 IP 영구 1.2× 독점</span>
        </div>
        <div class="stack-sm" style="max-height:54vh;overflow-y:auto;padding-right:4px;">
          ${availableStudios.map((s) => {
            const eraScale = 0.55 + (state.monthIndex / 564) * 1.15;
            const estM = (s.valuationM * eraScale).toFixed(1);
            const ipCount = state.games.filter((g) => g.studioId === s.id).length;
            return `
              <div class="card" style="padding:11px 12px;background:var(--fill);">
                <div class="row-between">
                  <div>
                    <strong>${escapeHtml(s.name)}</strong>
                    <span class="badge ${s.tier === 'AAA' ? 'badge-purple' : s.tier === 'AA' ? 'badge-accent' : 'badge-subtle'}">${s.tier}</span>
                    ${s.acquired ? '<span class="badge badge-green">퍼스트파티 소유</span>' : ''}
                    <div class="card-note">${escapeHtml(s.flagship)} · 보유 IP ${ipCount}종 · 친밀도 ${s.relationship}</div>
                  </div>
                  ${s.acquired
                    ? '<span class="badge badge-green">인수됨</span>'
                    : `<button class="btn btn-xs btn-primary" data-bid="${escapeHtml(s.id)}" ${state.cashM < Number(estM) * 1.06 ? 'disabled' : ''}>${state.cashM < Number(estM) * 1.06 ? '돈 부족 · ' : '인수 입찰 '}$${estM}M~</button>`
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-deal]').forEach((btn) => btn.addEventListener('click', () => {
    const res = executeGameDeal(state, btn.dataset.deal, btn.dataset.dtype);
    if (res.ok) {
      actions.logEvent(res.message, 'deal');
      actions.toast(res.message, 'good');
    } else {
      actions.toast(res.message, 'warn');
    }
    actions.onStateChanged('deal');
  }));

  container.querySelectorAll('[data-bid]').forEach((btn) => btn.addEventListener('click', () => {
    const res = createAcquisitionBid(state, btn.dataset.bid);
    if (!res.ok) {
      actions.toast(res.message, 'warn');
      return;
    }
    openBiddingModal(state, actions);
  }));

  // Auto-open if a bid is already active and modal is currently closed
  const modalRoot = document.getElementById('modal-root');
  if (state.activeBid && state.activeBid.status === 'open' && modalRoot?.classList.contains('hidden')) {
    openBiddingModal(state, actions);
  }
}

function openBiddingModal(state, actions) {
  const bid = state.activeBid;
  if (!bid) return;
  const minNext = +(bid.currentBidM * 1.06).toFixed(2);

  actions.openModal(`
    <div class="row-between" style="margin-bottom:10px;">
      <div>
        <span class="badge badge-purple">M&amp;A LIVE BIDDING WAR · R${bid.round} / ${bid.maxRounds}</span>
        <h3 style="margin:4px 0 0;">${escapeHtml(bid.studioName)} 인수 입찰전</h3>
      </div>
      <span class="badge badge-accent tabular">보유 현금 ${fmtMoney(state.cashM)}</span>
    </div>

    <div class="grid-3" style="margin-bottom:12px;">
      <div class="metric-card">
        <div class="label">현재 최고 입찰가</div>
        <div class="value tabular text-amber">${fmtMoney(bid.currentBidM)}</div>
        <div class="delta">${bid.highestBidder === 'player' ? '플레이어' : escapeHtml(bid.rivalName)}</div>
      </div>
      <div class="metric-card">
        <div class="label">경쟁사 입찰 참여</div>
        <div class="value tabular" style="font-size:17px;">${escapeHtml(bid.rivalName)}</div>
        <div class="delta">공격적 카운터오퍼 대기</div>
      </div>
      <div class="metric-card">
        <div class="label">대표 IP</div>
        <div class="value" style="font-size:14px;">${escapeHtml(bid.flagship)}</div>
        <div class="delta">${bid.tier} 티어 스튜디오</div>
      </div>
    </div>

    <div class="field" style="margin-bottom:10px;">
      <label>플레이어 입찰 제시액 ($M) <strong class="tabular">최소 ${fmtMoney(minNext)}</strong></label>
      <input type="number" step="0.5" min="${minNext}" value="${minNext}" id="bid-amount" class="input tabular" />
    </div>

    <label class="toggle-row" style="margin-bottom:12px;">
      <span><strong>경영·창작 자율성 보장 협약</strong> <span class="card-note">· 추가 비용 없이 실효 인수가 +12% 인정</span></span>
      <input type="checkbox" id="bid-autonomy" checked />
    </label>

    <div class="feed-list" style="max-height:130px;margin-bottom:12px;">
      ${bid.log.map((l) => `<div class="feed-item deal"><span>${escapeHtml(l)}</span></div>`).join('')}
    </div>

    <div class="row-between">
      <button class="btn btn-sm btn-danger" id="bid-withdraw">입찰 철수</button>
      <button class="btn btn-sm btn-primary" id="bid-submit">상향 입찰 제출</button>
    </div>
  `);

  document.getElementById('bid-withdraw')?.addEventListener('click', () => {
    const r = advanceAcquisitionBid(state, 'withdraw');
    actions.logEvent(r.message, 'warn');
    actions.closeModal();
    actions.onStateChanged('bid_withdraw');
  });

  document.getElementById('bid-submit')?.addEventListener('click', () => {
    const amount = Number(document.getElementById('bid-amount')?.value);
    const autonomy = document.getElementById('bid-autonomy')?.checked;
    const r = advanceAcquisitionBid(state, 'offer', amount, autonomy);
    if (!r.ok) {
      actions.toast(r.message, 'warn');
      return;
    }
    if (r.result === 'won') {
      actions.logEvent(r.message, 'good');
      actions.toast(r.message, 'good');
      actions.closeModal();
    } else {
      actions.toast(r.message, 'warn');
      openBiddingModal(state, actions);
    }
    actions.onStateChanged('bid_step');
  });
}
