// contracts.js — Stage 4 서드파티 독점 계약, M&A 실시간 입찰전 & 시스템 셀러 판매량 부스트 공식
import { getEraForMonth, getActiveCompetitors } from '../data/consoles.js';
import { clamp, fmtMoney } from './state.js';

export const EXCLUSIVE_MULTS = {
  first_party: 1.20,
  full: 1.00,
  timed: 0.65,
  comarketing: 0.30,
  multi: 0.12,
};

export const DEAL_LABELS = {
  first_party: '퍼스트파티 (IP 소유)',
  full: '완전 독점',
  timed: '기간 독점',
  comarketing: '공동 마케팅',
  multi: '멀티플랫폼',
};

export function getEffectiveDealType(game, monthIndex) {
  if (game.dealType === 'timed' && game.dealExpireMonth != null && monthIndex > game.dealExpireMonth) {
    return 'multi';
  }
  return game.dealType || 'multi';
}

/**
 * 단일 게임의 월간 하드웨어 판매량 부스트(대) 계산 + 단계별 투명 분해 객체 반환
 */
export function computeGameBoostBreakdown(game, monthIndex, hwPower, osUxScore) {
  const era = getEraForMonth(monthIndex);
  const age = monthIndex - game.releaseMonth;
  if (age < 0 || age > 36) {
    return { active: false, units: 0, age, reason: age < 0 ? '미출시' : '판매 수명 종료(36M 초과)' };
  }

  const effectiveDeal = getEffectiveDealType(game, monthIndex);
  const baseDemandScale = era.marketBaseMonthly * 0.042;
  const qualityFactor = Math.pow(clamp((game.score - 55) / 45, 0.05, 1.35), 1.35);
  const exclusiveMult = EXCLUSIVE_MULTS[effectiveDeal] ?? 0.12;
  const hardwareFit = clamp(hwPower / Math.max(10, era.requiredPower), 0.55, 1.15);
  const osSynergy = 0.85 + (clamp(osUxScore, 0, 100) / 100) * 0.30;
  const trendFit = era.trendGenres.includes(game.genre) ? 1.18 : 0.96;
  const halfLife = game.isSystemSeller || game.score >= 90 ? 11.0 : 6.5;
  const hypeDecay = Math.exp(-age / halfLife);
  const sellerBonus = game.isSystemSeller ? 1.55 : 1.0;

  const units = Math.round(
    baseDemandScale *
    qualityFactor *
    exclusiveMult *
    hardwareFit *
    osSynergy *
    trendFit *
    hypeDecay *
    sellerBonus *
    (effectiveDeal === 'multi' ? game.weight ?? 1 : 1)
  );

  return {
    active: true,
    age,
    effectiveDeal,
    baseDemandScale: Math.round(baseDemandScale),
    qualityFactor: +qualityFactor.toFixed(3),
    exclusiveMult,
    hardwareFit: +hardwareFit.toFixed(3),
    osSynergy: +osSynergy.toFixed(3),
    trendFit,
    halfLife,
    hypeDecay: +hypeDecay.toFixed(3),
    sellerBonus,
    units,
  };
}

export function computeSystemSellerBoost(state, hwMetrics, osMetrics) {
  let totalUnits = 0;
  const contributors = [];

  for (const game of state.games) {
    const bd = computeGameBoostBreakdown(game, state.monthIndex, hwMetrics.powerScore, osMetrics.uxScore);
    if (!bd.active || bd.units <= 0) continue;
    totalUnits += bd.units;
    contributors.push({ game, ...bd });
  }

  contributors.sort((a, b) => b.units - a.units);
  return { totalUnits, topContributors: contributors.slice(0, 8), allContributors: contributors, allCount: contributors.length };
}

export function calculateDealTerms(state, game, dealType) {
  const studio = state.studios.find((s) => s.id === game.studioId);
  const rel = studio ? studio.relationship : 50;
  const relDiscount = clamp(1 - (rel - 50) * 0.004, 0.78, 1.15);
  const qualityMult = Math.pow(clamp(game.score / 82, 0.7, 1.5), 1.6);
  const sellerMult = game.isSystemSeller ? 1.45 : 1.0;
  const baseBudget = Math.max(1.5, game.budgetM);

  const typeCostRatio = {
    comarketing: 0.14,
    timed: 0.34,
    full: 0.72,
  }[dealType] ?? 0.34;

  const costM = +(baseBudget * typeCostRatio * qualityMult * sellerMult * relDiscount).toFixed(2);
  const durationMonths = dealType === 'timed' ? 18 : dealType === 'full' ? null : 24;
  const minAffinity = dealType === 'full' ? 40 : 0;

  return {
    costM,
    durationMonths,
    rel,
    minAffinity,
    roiScore: Math.round((EXCLUSIVE_MULTS[dealType] * game.score * (game.isSystemSeller ? 1.4 : 1)) / Math.max(0.5, costM) * 10),
  };
}

export function executeGameDeal(state, gameId, dealType) {
  const game = state.games.find((g) => g.id === gameId);
  if (!game) return { ok: false, message: '게임을 찾을 수 없습니다.' };
  if (game.dealType === 'first_party') return { ok: false, message: '이미 퍼스트파티 소유 타이틀입니다.' };

  const studio = state.studios.find((s) => s.id === game.studioId);
  if (studio && studio.acquiredByRival) {
    return { ok: false, message: `${studio.acquiredByRival}가 인수한 스튜디오의 타이틀은 독점 계약이 불가합니다.` };
  }

  const terms = calculateDealTerms(state, game, dealType);
  if (state.cashM < terms.costM) {
    return { ok: false, message: `자금이 부족합니다. 필요: ${fmtMoney(terms.costM)}` };
  }

  state.cashM = +(state.cashM - terms.costM).toFixed(2);
  game.dealType = dealType;
  game.dealCostM = terms.costM;
  game.contractedAtMonth = state.monthIndex;
  game.dealExpireMonth = terms.durationMonths ? game.releaseMonth + terms.durationMonths : null;
  if (game.dealExpireMonth != null && game.dealExpireMonth < state.monthIndex + 6) {
    game.dealExpireMonth = state.monthIndex + 12;
  }

  state.hype = clamp(state.hype + (dealType === 'full' ? 9 : dealType === 'timed' ? 6 : 3), 0, 120);
  state.brand = clamp(state.brand + (dealType === 'full' ? 3 : 1.5), 0, 100);
  state.stats.totalDealsSigned += 1;

  if (studio) {
    studio.relationship = clamp(studio.relationship + 6, 0, 100);
    studio.activeContracts += 1;
  }

  return {
    ok: true,
    message: `[${DEAL_LABELS[dealType]}] ${game.title} 계약 체결 (${fmtMoney(terms.costM)})`,
    terms,
  };
}

// ── M&A 실시간 입찰전 (Live Bidding War) ──
export function createAcquisitionBid(state, studioId) {
  const studio = state.studios.find((s) => s.id === studioId);
  if (!studio) return { ok: false, message: '스튜디오를 찾을 수 없습니다.' };
  if (studio.acquired) return { ok: false, message: '이미 인수 완료한 퍼스트파티입니다.' };
  if (studio.acquiredByRival) return { ok: false, message: `이미 ${studio.acquiredByRival} 산하입니다.` };

  const activeRivals = getActiveCompetitors(state.monthIndex);
  const rival = activeRivals.length
    ? activeRivals.sort((a, b) => b.brand - a.brand)[0]
    : { name: 'Global Holdings', maker: 'Global Corp', brand: 80 };

  // 시대 스케일 보정 밸류에이션
  const eraScale = 0.55 + (state.monthIndex / 564) * 1.15;
  const openingPriceM = +(studio.valuationM * eraScale).toFixed(2);
  const maxRivalBudgetM = +(openingPriceM * (1.16 + studio.rivalInterest * 0.28)).toFixed(2);

  const bid = {
    studioId: studio.id,
    studioName: studio.name,
    tier: studio.tier,
    flagship: studio.flagship,
    rivalName: rival.maker,
    round: 1,
    maxRounds: 4,
    currentBidM: openingPriceM,
    highestBidder: 'rival', // 'player' | 'rival'
    rivalBidM: openingPriceM,
    maxRivalBudgetM,
    playerBidM: 0,
    autonomyBonus: false, // 경영 자율성 보장 (+12% 매력도)
    status: 'open', // open | won | lost | cancelled
    log: [
      `입찰 개시! 경쟁사 ${rival.maker}가 ${fmtMoney(openingPriceM)} 초기 인수가를 제시했습니다.`,
    ],
  };

  state.activeBid = bid;
  return { ok: true, bid };
}

export function advanceAcquisitionBid(state, action, offerAmountM = 0, autonomyBonus = false) {
  const bid = state.activeBid;
  if (!bid || bid.status !== 'open') return { ok: false, message: '진행 중인 입찰이 없습니다.' };

  const studio = state.studios.find((s) => s.id === bid.studioId);

  if (action === 'withdraw') {
    bid.status = 'cancelled';
    bid.log.push('플레이어가 입찰에서 철수했습니다.');
    state.activeBid = null;
    return { ok: true, result: 'cancelled', message: `${bid.studioName} 입찰 철수` };
  }

  const offer = +(Number(offerAmountM) || 0).toFixed(2);
  const minOffer = +(bid.currentBidM * 1.06).toFixed(2);
  if (offer < minOffer) {
    return { ok: false, message: `최소 입찰가(${fmtMoney(minOffer)}) 이상 제시해야 합니다.` };
  }
  if (offer > state.cashM) {
    return { ok: false, message: `보유 현금(${fmtMoney(state.cashM)})을 초과할 수 없습니다.` };
  }

  bid.playerBidM = offer;
  bid.autonomyBonus = !!autonomyBonus;
  bid.currentBidM = offer;
  bid.highestBidder = 'player';
  const effectivePlayerScore = offer * (bid.autonomyBonus ? 1.12 : 1.0) * (1 + (studio ? (studio.relationship - 50) * 0.002 : 0));

  bid.log.push(
    `R${bid.round} 플레이어 입찰: ${fmtMoney(offer)}${bid.autonomyBonus ? ' (+자율성 보장 협약)' : ''} [실효 가치 ${fmtMoney(effectivePlayerScore)}]`
  );

  // Rival counter logic
  const rivalCeiling = bid.maxRivalBudgetM;
  if (effectivePlayerScore >= rivalCeiling * 1.02 || bid.round >= bid.maxRounds) {
    // Player wins acquisition!
    bid.status = 'won';
    bid.log.push(`낙찰! ${bid.rivalName}가 입찰을 포기하고 ${bid.studioName}가 퍼스트파티에 합류합니다.`);
    state.cashM = +(state.cashM - offer).toFixed(2);
    state.stats.totalAcquisitions += 1;
    state.brand = clamp(state.brand + (studio?.tier === 'AAA' ? 8 : 4), 0, 100);
    state.hype = clamp(state.hype + 16, 0, 120);

    if (studio) {
      studio.acquired = true;
      studio.acquiredMonth = state.monthIndex;
      studio.relationship = 100;
    }

    // All games from this studio become first-party permanent exclusives!
    let converted = 0;
    for (const g of state.games) {
      if (g.studioId === bid.studioId && g.dealType !== 'first_party') {
        g.dealType = 'first_party';
        g.dealExpireMonth = null;
        g.contractedAtMonth = state.monthIndex;
        converted++;
      }
    }

    state.activeBid = null;
    return {
      ok: true,
      result: 'won',
      message: `${bid.studioName} 인수 성공! (${fmtMoney(offer)}, IP ${converted}종 퍼스트파티 전환)`,
    };
  }

  // Rival counters for next round
  const counter = +(Math.min(rivalCeiling, offer * 1.07 + 0.8)).toFixed(2);
  bid.rivalBidM = counter;
  bid.currentBidM = counter;
  bid.highestBidder = 'rival';
  bid.round += 1;
  bid.log.push(`${bid.rivalName} 카운터오퍼: ${fmtMoney(counter)}! (남은 라운드 ${bid.maxRounds - bid.round + 1})`);

  return { ok: true, result: 'counter', message: `${bid.rivalName}가 ${fmtMoney(counter)}로 맞불 입찰했습니다.` };
}
