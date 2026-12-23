// hybridGames.js — Stage 4 하이브리드 게임 엔진 (시드 DB + CSV 커스텀 병합 & 검증)
import { toMonthIndex, START_YEAR, END_YEAR, TOTAL_MONTHS } from '../data/consoles.js';
import { clamp } from './state.js';

export const VALID_GENRES = [
  '아케이드', '플랫포머', '슈팅', '퍼즐', '어드벤처', 'RPG',
  '액션RPG', '대전격투', 'FPS', '오픈월드', '스포츠', '레이싱',
  '인디', '배틀로얄', '시뮬레이션',
];

export function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function normalizeStudioMatch(publisherName, studios) {
  if (!publisherName) return null;
  const low = publisherName.toLowerCase();
  const exact = studios.find((s) => s.id.toLowerCase() === low || s.name.toLowerCase() === low);
  if (exact) return exact.id;
  const fuzzy = studios.find((s) => low.includes(s.name.split(' ')[0].toLowerCase()));
  return fuzzy ? fuzzy.id : null;
}

export function parseGamesCsv(csvText, studios = []) {
  const cleaned = String(csvText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleaned.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { games: [], errors: ['헤더와 최소 1개 이상의 데이터 행이 필요합니다.'] };
  }

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
  const col = (aliases) => header.findIndex((h) => aliases.includes(h));

  const idxTitle = col(['title', 'name', '제목', '게임명']);
  const idxYear = col(['year', 'releaseyear', '연도', '출시연도']);
  const idxMonth = col(['month', 'releasemonth', '월', '출시월']);
  const idxGenre = col(['genre', '장르']);
  const idxPub = col(['publisher', 'studio', '개발사', '퍼블리셔']);
  const idxScore = col(['score', 'metascore', '평점', '점수']);
  const idxHype = col(['hype', '기대감']);
  const idxBudget = col(['budget', 'budgetm', '예산']);
  const idxSeller = col(['issystemseller', 'systemseller', '시스템셀러']);

  if (idxTitle === -1 || idxYear === -1) {
    return { games: [], errors: ['필수 컬럼(title, year)을 찾지 못했습니다. 샘플 CSV 헤더를 확인하세요.'] };
  }

  const games = [];
  const errors = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const title = (cells[idxTitle] || '').trim();
    const year = parseInt(cells[idxYear], 10);
    const month = idxMonth >= 0 ? parseInt(cells[idxMonth], 10) || 1 : 1;

    if (!title) {
      errors.push(`${i + 1}행: 제목이 비어 있어 건너뛰었습니다.`);
      continue;
    }
    if (!Number.isFinite(year) || year < START_YEAR || year > END_YEAR) {
      errors.push(`${i + 1}행(${title}): 연도 ${cells[idxYear]}가 1980~2026 범위를 벗어났습니다.`);
      continue;
    }

    const safeMonth = clamp(month, 1, 12);
    const releaseMonth = toMonthIndex(year, safeMonth);
    if (releaseMonth < 0 || releaseMonth >= TOTAL_MONTHS) {
      errors.push(`${i + 1}행(${title}): 564개월 범위 검증 실패`);
      continue;
    }

    const rawGenre = idxGenre >= 0 && cells[idxGenre] ? cells[idxGenre].trim() : '어드벤처';
    const genre = VALID_GENRES.includes(rawGenre) ? rawGenre : rawGenre;
    const publisher = idxPub >= 0 && cells[idxPub] ? cells[idxPub].trim() : 'Independent';
    const score = clamp(Number(idxScore >= 0 ? cells[idxScore] : 82) || 82, 30, 100);
    const hype = clamp(Number(idxHype >= 0 ? cells[idxHype] : score - 4) || 70, 10, 100);
    const budgetM = clamp(Number(idxBudget >= 0 ? cells[idxBudget] : 10) || 10, 0.5, 500);
    const sellerRaw = idxSeller >= 0 ? String(cells[idxSeller] || '').toLowerCase() : '';
    const isSystemSeller = ['true', '1', 'yes', 'y', 'o'].includes(sellerRaw) || (sellerRaw === '' && score >= 91);

    const matchedStudioId = normalizeStudioMatch(publisher, studios);

    games.push({
      id: `csv_${year}_${safeMonth}_${i}_${title.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '_').slice(0, 18)}`,
      title: title.slice(0, 80),
      releaseYear: year,
      releaseMonthOfYear: safeMonth,
      releaseMonth,
      genre,
      studioId: matchedStudioId || 'st_teamcherry',
      publisher,
      score,
      hype,
      budgetM,
      source: 'csv',
      isSystemSeller,
      dealType: 'multi',
      dealExpireMonth: null,
      dealCostM: 0,
      contractedAtMonth: null,
    });
  }

  return { games, errors };
}

export function mergeGamesHybrid(existingGames, incomingGames) {
  const keyOf = (g) => `${g.title.trim().toLowerCase()}|${g.releaseYear}`;
  const map = new Map();
  for (const g of existingGames) {
    map.set(keyOf(g), g);
  }
  let added = 0;
  let updated = 0;
  for (const inc of incomingGames) {
    const k = keyOf(inc);
    if (map.has(k)) {
      const prev = map.get(k);
      map.set(k, {
        ...prev,
        score: inc.score,
        hype: inc.hype,
        budgetM: inc.budgetM,
        genre: inc.genre,
        publisher: inc.publisher,
        isSystemSeller: inc.isSystemSeller,
        source: 'csv',
      });
      updated++;
    } else {
      map.set(k, inc);
      added++;
    }
  }
  const merged = Array.from(map.values()).sort((a, b) => a.releaseMonth - b.releaseMonth || b.score - a.score);
  return { merged, added, updated };
}

export function getLibraryStats(state) {
  const released = state.games.filter((g) => g.releaseMonth <= state.monthIndex);
  const exclusives = released.filter((g) => ['first_party', 'full', 'timed'].includes(g.dealType) && (g.dealExpireMonth == null || g.dealExpireMonth >= state.monthIndex));
  const systemSellers = released.filter((g) => g.isSystemSeller);
  const avgScore = released.length ? released.reduce((s, g) => s + g.score, 0) / released.length : 0;
  const csvCount = state.games.filter((g) => g.source === 'csv').length;
  return {
    total: state.games.length,
    releasedCount: released.length,
    upcomingCount: state.games.length - released.length,
    exclusivesCount: exclusives.length,
    systemSellerCount: systemSellers.length,
    avgScore,
    csvCount,
    libraryPower: Math.round(released.length * 1.4 + exclusives.length * 9 + systemSellers.filter((g) => g.dealType !== 'multi').length * 14),
  };
}

export function exportGamesCsv(games) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const rows = ['title,year,month,genre,publisher,score,hype,budget,isSystemSeller'];
  for (const g of games) {
    rows.push([
      esc(g.title),
      g.releaseYear,
      g.releaseMonthOfYear,
      esc(g.genre),
      esc(g.publisher),
      g.score,
      g.hype,
      g.budgetM,
      g.isSystemSeller,
    ].join(','));
  }
  return rows.join('\n');
}
