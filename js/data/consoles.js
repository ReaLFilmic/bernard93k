// consoles.js — 1980~2026 시대 정의 및 경쟁 콘솔 DB (564개월 정합성: M000=1980.01 ~ M563=2026.12)

export const START_YEAR = 1980;
export const END_YEAR = 2026;
export const TOTAL_MONTHS = (END_YEAR - START_YEAR + 1) * 12; // 564

export function toMonthIndex(year, month1to12 = 1) {
  return (year - START_YEAR) * 12 + (month1to12 - 1);
}

export function fromMonthIndex(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_MONTHS - 1, Math.floor(idx)));
  const year = START_YEAR + Math.floor(clamped / 12);
  const month = (clamped % 12) + 1;
  return { year, month };
}

export function formatMonth(idx) {
  const { year, month } = fromMonthIndex(idx);
  return `${year}년 ${month}월`;
}

export const ERAS = [
  {
    id: 'era_80s',
    name: '1980s 태동기',
    startMonth: toMonthIndex(1980, 1),
    endMonth: toMonthIndex(1989, 12),
    marketBaseMonthly: 320_000, // 글로벌 콘솔 월간 기본 수요(대)
    requiredPower: 18,
    trendGenres: ['아케이드', '플랫포머', '슈팅'],
    description: '북미 쇼크 이후 8비트 카트리지 생태계와 백화점 시연 문화가 시장을 재건하던 시기.',
  },
  {
    id: 'era_90s',
    name: '1990s 비트·3D 전환기',
    startMonth: toMonthIndex(1990, 1),
    endMonth: toMonthIndex(1999, 12),
    marketBaseMonthly: 760_000,
    requiredPower: 42,
    trendGenres: ['RPG', '대전격투', '플랫포머', '어드벤처'],
    description: '16비트 전쟁에서 CD-ROM 기반 3D 폴리곤 혁명과 대규모 서드파티 독점전이 벌어지는 시기.',
  },
  {
    id: 'era_00s',
    name: '2000s DVD·HD 거실 전쟁',
    startMonth: toMonthIndex(2000, 1),
    endMonth: toMonthIndex(2009, 12),
    marketBaseMonthly: 1_280_000,
    requiredPower: 68,
    trendGenres: ['오픈월드', 'FPS', '액션RPG', '스포츠'],
    description: 'DVD/Blu-ray 멀티미디어 기능, 온라인 멀티플레이, 체감형 확장으로 시장이 폭발적으로 성장.',
  },
  {
    id: 'era_10s',
    name: '2010s 디지털·라이브서비스',
    startMonth: toMonthIndex(2010, 1),
    endMonth: toMonthIndex(2019, 12),
    marketBaseMonthly: 1_650_000,
    requiredPower: 86,
    trendGenres: ['액션RPG', '오픈월드', '인디', '배틀로얄'],
    description: '다운로드 스토어, 디지털 쇼케이스, 크리에이터 스트리밍이 흥행 공식을 재편하는 시기.',
  },
  {
    id: 'era_20s',
    name: '2020s 하이브리드·구독 생태계',
    startMonth: toMonthIndex(2020, 1),
    endMonth: toMonthIndex(2026, 12),
    marketBaseMonthly: 1_920_000,
    requiredPower: 100,
    trendGenres: ['액션RPG', '오픈월드', '시뮬레이션', '인디'],
    description: 'SSD·레이트레이싱·휴대 하이브리드·구독형 패스 데이원 전략이 공존하는 성숙 시장.',
  },
];

export function getEraForMonth(monthIndex) {
  return ERAS.find((e) => monthIndex >= e.startMonth && monthIndex <= e.endMonth) || ERAS[ERAS.length - 1];
}

// 역사 기반 경쟁 콘솔 DB (수치 및 출시는 시뮬레이션 밸런싱 기준)
export const COMPETITOR_CONSOLES = [
  { id: 'atari2600', name: 'Atari 2600', maker: 'Atari', launchMonth: toMonthIndex(1980, 1), retireMonth: toMonthIndex(1986, 12), peakPower: 12, price: 199, color: '#d97706', baseShare: 0.62, brand: 72 },
  { id: 'intellivision', name: 'Intellivision', maker: 'Mattel', launchMonth: toMonthIndex(1980, 1), retireMonth: toMonthIndex(1985, 6), peakPower: 14, price: 249, color: '#8b5cf6', baseShare: 0.22, brand: 48 },
  { id: 'nes', name: 'Famicom / NES', maker: 'Nintendo', launchMonth: toMonthIndex(1983, 7), retireMonth: toMonthIndex(1993, 6), peakPower: 22, price: 179, color: '#ef4444', baseShare: 0.72, brand: 92 },
  { id: 'sms', name: 'Master System', maker: 'Sega', launchMonth: toMonthIndex(1985, 10), retireMonth: toMonthIndex(1992, 6), peakPower: 24, price: 189, color: '#2563eb', baseShare: 0.24, brand: 60 },
  { id: 'megadrive', name: 'Mega Drive / Genesis', maker: 'Sega', launchMonth: toMonthIndex(1988, 10), retireMonth: toMonthIndex(1996, 12), peakPower: 34, price: 189, color: '#3b82f6', baseShare: 0.44, brand: 78 },
  { id: 'snes', name: 'Super Famicom / SNES', maker: 'Nintendo', launchMonth: toMonthIndex(1990, 11), retireMonth: toMonthIndex(1998, 6), peakPower: 38, price: 199, color: '#ec4899', baseShare: 0.54, brand: 94 },
  { id: 'ps1', name: 'PlayStation', maker: 'Sony', launchMonth: toMonthIndex(1994, 12), retireMonth: toMonthIndex(2002, 12), peakPower: 50, price: 299, color: '#64748b', baseShare: 0.58, brand: 92 },
  { id: 'saturn', name: 'Sega Saturn', maker: 'Sega', launchMonth: toMonthIndex(1994, 11), retireMonth: toMonthIndex(1999, 6), peakPower: 48, price: 399, color: '#0ea5e9', baseShare: 0.19, brand: 68 },
  { id: 'n64', name: 'Nintendo 64', maker: 'Nintendo', launchMonth: toMonthIndex(1996, 6), retireMonth: toMonthIndex(2001, 12), peakPower: 54, price: 199, color: '#f59e0b', baseShare: 0.30, brand: 86 },
  { id: 'dreamcast', name: 'Dreamcast', maker: 'Sega', launchMonth: toMonthIndex(1998, 11), retireMonth: toMonthIndex(2001, 6), peakPower: 60, price: 199, color: '#fb923c', baseShare: 0.17, brand: 70 },
  { id: 'ps2', name: 'PlayStation 2', maker: 'Sony', launchMonth: toMonthIndex(2000, 3), retireMonth: toMonthIndex(2010, 6), peakPower: 66, price: 299, color: '#6366f1', baseShare: 0.64, brand: 98 },
  { id: 'gamecube', name: 'GameCube', maker: 'Nintendo', launchMonth: toMonthIndex(2001, 9), retireMonth: toMonthIndex(2007, 6), peakPower: 68, price: 199, color: '#a855f7', baseShare: 0.21, brand: 82 },
  { id: 'xbox', name: 'Xbox', maker: 'Microsoft', launchMonth: toMonthIndex(2001, 11), retireMonth: toMonthIndex(2006, 6), peakPower: 72, price: 299, color: '#22c55e', baseShare: 0.24, brand: 78 },
  { id: 'xbox360', name: 'Xbox 360', maker: 'Microsoft', launchMonth: toMonthIndex(2005, 11), retireMonth: toMonthIndex(2014, 6), peakPower: 79, price: 399, color: '#4ade80', baseShare: 0.36, brand: 86 },
  { id: 'ps3', name: 'PlayStation 3', maker: 'Sony', launchMonth: toMonthIndex(2006, 11), retireMonth: toMonthIndex(2014, 12), peakPower: 81, price: 499, color: '#94a3b8', baseShare: 0.35, brand: 89 },
  { id: 'wii', name: 'Wii', maker: 'Nintendo', launchMonth: toMonthIndex(2006, 11), retireMonth: toMonthIndex(2013, 6), peakPower: 62, price: 249, color: '#38bdf8', baseShare: 0.44, brand: 95 },
  { id: 'ps4', name: 'PlayStation 4', maker: 'Sony', launchMonth: toMonthIndex(2013, 11), retireMonth: toMonthIndex(2022, 6), peakPower: 90, price: 399, color: '#2563eb', baseShare: 0.56, brand: 95 },
  { id: 'xboxone', name: 'Xbox One', maker: 'Microsoft', launchMonth: toMonthIndex(2013, 11), retireMonth: toMonthIndex(2021, 6), peakPower: 87, price: 499, color: '#16a34a', baseShare: 0.27, brand: 78 },
  { id: 'switch', name: 'Nintendo Switch', maker: 'Nintendo', launchMonth: toMonthIndex(2017, 3), retireMonth: toMonthIndex(2025, 12), peakPower: 76, price: 299, color: '#f43f5e', baseShare: 0.48, brand: 96 },
  { id: 'ps5', name: 'PlayStation 5', maker: 'Sony', launchMonth: toMonthIndex(2020, 11), retireMonth: toMonthIndex(2026, 12), peakPower: 102, price: 499, color: '#60a5fa', baseShare: 0.49, brand: 95 },
  { id: 'xsx', name: 'Xbox Series X|S', maker: 'Microsoft', launchMonth: toMonthIndex(2020, 11), retireMonth: toMonthIndex(2026, 12), peakPower: 101, price: 499, color: '#34d399', baseShare: 0.25, brand: 80 },
  { id: 'switch2', name: 'Nintendo Switch 2', maker: 'Nintendo', launchMonth: toMonthIndex(2025, 6), retireMonth: toMonthIndex(2026, 12), peakPower: 92, price: 449, color: '#fb7185', baseShare: 0.42, brand: 97 },
];

export function getActiveCompetitors(monthIndex) {
  return COMPETITOR_CONSOLES.filter((c) => monthIndex >= c.launchMonth && monthIndex <= c.retireMonth);
}
