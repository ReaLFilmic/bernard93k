// marketing.js — Stage 4 시대별 마케팅 & PR 채널 + 과대광고 리스크(Overhype) 엔진
import { PR_CHANNELS } from '../data/prChannels.js';
import { clamp, fmtMoney } from './state.js';

export function getAvailableChannels(monthIndex) {
  return PR_CHANNELS.map((ch) => ({
    ...ch,
    unlocked: monthIndex >= ch.unlockMonth,
  }));
}

export function launchCampaign(state, channelId, targetGameId = null) {
  const ch = PR_CHANNELS.find((c) => c.id === channelId);
  if (!ch) return { ok: false, message: '마케팅 채널을 찾을 수 없습니다.' };
  if (state.monthIndex < ch.unlockMonth) {
    return { ok: false, message: `${ch.name} 채널은 아직 시대에 해금되지 않았습니다.` };
  }
  if (state.cashM < ch.costM) {
    return { ok: false, message: `자금 부족 — 필요 예산: ${fmtMoney(ch.costM)}` };
  }

  const targetGame = targetGameId ? state.games.find((g) => g.id === targetGameId) : null;
  state.cashM = +(state.cashM - ch.costM).toFixed(2);
  state.stats.totalCampaignsRun += 1;

  const campaign = {
    id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    channelId: ch.id,
    name: ch.name,
    audience: ch.audience,
    targetGameId: targetGame ? targetGame.id : null,
    targetGameTitle: targetGame ? targetGame.title : '플랫폼 전반',
    startMonth: state.monthIndex,
    endMonth: state.monthIndex + ch.duration - 1,
    duration: ch.duration,
    reach: ch.reach,
    hypePerMonth: +(ch.hypeGain / ch.duration).toFixed(1),
    costM: ch.costM,
    overhypeRisk: ch.overhypeRisk,
  };

  state.activeCampaigns.push(campaign);
  state.hype = clamp(state.hype + ch.hypeGain * 0.45, 0, 125);
  state.overhypeRisk = clamp(state.overhypeRisk + ch.overhypeRisk * 0.7, 0, 100);
  state.brand = clamp(state.brand + ch.reach * 10, 0, 100);

  if (targetGame) {
    targetGame.hype = clamp(targetGame.hype + Math.round(ch.hypeGain * 0.4), 0, 100);
  }

  return {
    ok: true,
    campaign,
    message: `[PR 개시] ${ch.name} (${campaign.targetGameTitle}, ${ch.duration}개월, ${fmtMoney(ch.costM)})`,
  };
}

export function computeMarketingEffects(state, hwMetrics, osMetrics) {
  const active = state.activeCampaigns.filter((c) => state.monthIndex >= c.startMonth && state.monthIndex <= c.endMonth);
  const totalReach = active.reduce((s, c) => s + c.reach, 0);
  const marketingMult = +(1 + Math.min(0.95, totalReach * 0.92)).toFixed(3);

  // 품질 기대치 대비 Hype 과열도(Overhype Gap)
  const expectedQuality = clamp((hwMetrics.fitRatio * 55) + (osMetrics.uxScore * 0.45), 25, 100);
  const hypeGap = Math.max(0, state.hype - expectedQuality);
  const backlashPenalty = state.backlashMonths > 0 ? 0.78 : 1.0;

  return {
    active,
    totalReach: +Math.min(1.0, totalReach).toFixed(2),
    marketingMult,
    expectedQuality: Math.round(expectedQuality),
    hypeGap: Math.round(hypeGap),
    backlashPenalty,
  };
}

export function tickCampaigns(state, hwMetrics, osMetrics) {
  const active = [];
  for (const c of state.activeCampaigns) {
    if (state.monthIndex <= c.endMonth) {
      state.hype = clamp(state.hype + c.hypePerMonth * 0.35, 0, 125);
      active.push(c);
    }
  }
  state.activeCampaigns = active;

  // Natural hype decay
  state.hype = clamp(state.hype * 0.945, 8, 125);

  const fx = computeMarketingEffects(state, hwMetrics, osMetrics);
  if (fx.hypeGap > 24) {
    state.overhypeRisk = clamp(state.overhypeRisk + 4.5, 0, 100);
  } else {
    state.overhypeRisk = clamp(state.overhypeRisk - 3.2, 0, 100);
  }

  let triggeredBacklash = false;
  if (state.backlashMonths > 0) {
    state.backlashMonths -= 1;
  } else if (state.overhypeRisk >= 78 && state.hype >= 70) {
    state.backlashMonths = 3;
    state.overhypeRisk = 42;
    state.brand = clamp(state.brand - 9, 5, 100);
    state.hype = clamp(state.hype - 22, 10, 120);
    triggeredBacklash = true;
  }

  return { triggeredBacklash, fx };
}
