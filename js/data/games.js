// games.js — 1980~2026 실제 게임 역사 기반 큐레이션 흥행작 시드 DB (564개월 정합성 검증 대상)
import { toMonthIndex } from './consoles.js';
import { EXTRA_GAMES } from './gamesExtra.js';

const rawSeed = [
  // 1980s (15)
  ['g001', 'Pac-Man', 1980, 5, '아케이드', 'st_namco', 92, 86, 2, 'arcade', true],
  ['g002', 'Donkey Kong', 1981, 7, '플랫포머', 'st_namco', 90, 82, 2, 'multi', true],
  ['g003', 'Galaga', 1981, 9, '슈팅', 'st_namco', 88, 76, 1.5, 'multi', false],
  ['g004', 'Pitfall!', 1982, 4, '플랫포머', 'st_konami', 86, 74, 1.5, 'multi', false],
  ['g005', 'Xevious', 1983, 1, '슈팅', 'st_namco', 85, 72, 2, 'multi', false],
  ['g006', 'Tetris', 1984, 6, '퍼즐', 'st_konami', 95, 84, 1.2, 'multi', true],
  ['g007', 'Super Mario Bros.', 1985, 9, '플랫포머', 'st_rare', 97, 96, 4, 'multi', true],
  ['g008', 'Gradius', 1985, 5, '슈팅', 'st_konami', 87, 74, 2.5, 'multi', false],
  ['g009', 'The Legend of Zelda', 1986, 2, '어드벤처', 'st_squaresoft', 94, 90, 5, 'multi', true],
  ['g010', 'Dragon Quest', 1986, 5, 'RPG', 'st_squaresoft', 89, 88, 4, 'multi', true],
  ['g011', 'Castlevania', 1986, 9, '플랫포머', 'st_konami', 88, 80, 3, 'multi', false],
  ['g012', 'Mega Man 2', 1988, 12, '플랫포머', 'st_capcom', 91, 84, 4, 'multi', false],
  ['g013', 'Final Fantasy', 1987, 12, 'RPG', 'st_squaresoft', 89, 83, 5, 'multi', true],
  ['g014', 'Contra', 1988, 2, '슈팅', 'st_konami', 87, 79, 3, 'multi', false],
  ['g015', 'Super Mario Bros. 3', 1988, 10, '플랫포머', 'st_rare', 96, 95, 6, 'multi', true],

  // 1990s (18)
  ['g016', 'Super Mario World', 1990, 11, '플랫포머', 'st_rare', 95, 93, 7, 'multi', true],
  ['g017', 'Street Fighter II', 1991, 2, '대전격투', 'st_capcom', 96, 97, 9, 'multi', true],
  ['g018', 'Sonic the Hedgehog', 1991, 6, '플랫포머', 'st_namco', 89, 92, 8, 'multi', true],
  ['g019', 'A Link to the Past', 1991, 11, '어드벤처', 'st_squaresoft', 95, 90, 9, 'multi', true],
  ['g020', 'DOOM', 1993, 12, 'FPS', 'st_idsoft', 96, 94, 6, 'multi', true],
  ['g021', 'Super Metroid', 1994, 3, '어드벤처', 'st_konami', 95, 86, 8, 'multi', true],
  ['g022', 'Donkey Kong Country', 1994, 11, '플랫포머', 'st_rare', 90, 89, 10, 'multi', true],
  ['g023', 'Chrono Trigger', 1995, 3, 'RPG', 'st_squaresoft', 97, 91, 12, 'multi', true],
  ['g024', 'Resident Evil', 1996, 3, '어드벤처', 'st_capcom', 91, 88, 14, 'multi', true],
  ['g025', 'Super Mario 64', 1996, 6, '플랫포머', 'st_rare', 96, 96, 18, 'multi', true],
  ['g026', 'Quake', 1996, 6, 'FPS', 'st_idsoft', 92, 88, 11, 'multi', false],
  ['g027', 'Final Fantasy VII', 1997, 1, 'RPG', 'st_squaresoft', 97, 98, 45, 'multi', true],
  ['g028', 'GoldenEye 007', 1997, 8, 'FPS', 'st_rare', 94, 90, 15, 'multi', true],
  ['g029', 'Symphony of the Night', 1997, 3, '어드벤처', 'st_konami', 93, 84, 12, 'multi', false],
  ['g030', 'Metal Gear Solid', 1998, 9, '어드벤처', 'st_konami', 95, 95, 22, 'multi', true],
  ['g031', 'Half-Life', 1998, 11, 'FPS', 'st_valve', 96, 92, 16, 'multi', true],
  ['g032', 'Ocarina of Time', 1998, 11, '어드벤처', 'st_squaresoft', 99, 98, 28, 'multi', true],
  ['g033', 'Silent Hill', 1999, 1, '어드벤처', 'st_konami', 89, 85, 16, 'multi', false],

  // 2000s (16)
  ['g034', 'Deus Ex', 2000, 6, '액션RPG', 'st_idsoft', 91, 80, 14, 'multi', false],
  ['g035', 'Halo: Combat Evolved', 2001, 11, 'FPS', 'st_idsoft', 95, 96, 32, 'multi', true],
  ['g036', 'Grand Theft Auto III', 2001, 10, '오픈월드', 'st_rockstar', 95, 97, 28, 'multi', true],
  ['g037', 'Final Fantasy X', 2001, 7, 'RPG', 'st_squaresoft', 92, 92, 42, 'multi', true],
  ['g038', 'Morrowind', 2002, 5, '액션RPG', 'st_bethesda', 89, 83, 20, 'multi', false],
  ['g039', 'GTA: San Andreas', 2004, 10, '오픈월드', 'st_rockstar', 95, 98, 40, 'multi', true],
  ['g040', 'Half-Life 2', 2004, 11, 'FPS', 'st_valve', 96, 95, 42, 'multi', true],
  ['g041', 'Resident Evil 4', 2005, 1, '어드벤처', 'st_capcom', 96, 94, 38, 'multi', true],
  ['g042', 'Shadow of the Colossus', 2005, 10, '어드벤처', 'st_naughty', 91, 86, 26, 'multi', true],
  ['g043', 'Oblivion', 2006, 3, '액션RPG', 'st_bethesda', 93, 91, 35, 'multi', true],
  ['g044', 'BioShock', 2007, 8, 'FPS', 'st_idsoft', 94, 92, 42, 'multi', true],
  ['g045', 'Portal', 2007, 10, '퍼즐', 'st_valve', 93, 88, 12, 'multi', false],
  ['g046', 'GTA IV', 2008, 4, '오픈월드', 'st_rockstar', 96, 98, 95, 'multi', true],
  ['g047', 'Fallout 3', 2008, 10, '액션RPG', 'st_bethesda', 91, 90, 48, 'multi', true],
  ['g048', "Demon's Souls", 2009, 2, '액션RPG', 'st_fromsoft', 89, 80, 22, 'multi', false],
  ['g049', 'Uncharted 2', 2009, 10, '어드벤처', 'st_naughty', 96, 95, 55, 'multi', true],

  // 2010s (12)
  ['g050', 'Fallout: New Vegas', 2010, 10, '액션RPG', 'st_bethesda', 90, 86, 32, 'multi', false],
  ['g051', 'Dark Souls', 2011, 9, '액션RPG', 'st_fromsoft', 92, 89, 34, 'multi', true],
  ['g052', 'Skyrim', 2011, 11, '오픈월드', 'st_bethesda', 95, 97, 85, 'multi', true],
  ['g053', 'The Last of Us', 2013, 6, '어드벤처', 'st_naughty', 95, 96, 72, 'multi', true],
  ['g054', 'Grand Theft Auto V', 2013, 9, '오픈월드', 'st_rockstar', 97, 99, 160, 'multi', true],
  ['g055', 'Bloodborne', 2015, 3, '액션RPG', 'st_fromsoft', 93, 93, 54, 'multi', true],
  ['g056', 'The Witcher 3', 2015, 5, '액션RPG', 'st_cdpr', 94, 95, 82, 'multi', true],
  ['g057', 'Hollow Knight', 2017, 2, '인디', 'st_teamcherry', 91, 86, 4, 'multi', false],
  ['g058', 'Fortnite Battle Royale', 2017, 9, '배틀로얄', 'st_epic', 88, 99, 95, 'multi', true],
  ['g059', 'Breath of the Wild', 2017, 3, '오픈월드', 'st_naughty', 97, 98, 105, 'multi', true],
  ['g060', 'Red Dead Redemption 2', 2018, 10, '오픈월드', 'st_rockstar', 97, 98, 220, 'multi', true],
  ['g061', 'Disco Elysium', 2019, 10, '인디', 'st_larian', 94, 85, 8, 'multi', false],

  // 2020s (9)
  ['g062', 'Hades', 2020, 9, '인디', 'st_supergiant', 93, 90, 12, 'multi', false],
  ['g063', 'Elden Ring', 2022, 2, '액션RPG', 'st_fromsoft', 96, 98, 145, 'multi', true],
  ['g064', "Baldur's Gate 3", 2023, 8, 'RPG', 'st_larian', 96, 97, 115, 'multi', true],
  ['g065', 'Street Fighter 6', 2023, 6, '대전격투', 'st_capcom', 92, 91, 78, 'multi', false],
  ['g066', 'Hades II EA', 2024, 5, '인디', 'st_supergiant', 91, 91, 22, 'multi', false],
  ['g067', 'Metaphor Chronicles', 2024, 10, 'RPG', 'st_squaresoft', 92, 88, 65, 'multi', false],
  ['g068', 'Monster Wilds Horizon', 2025, 3, '액션RPG', 'st_capcom', 90, 94, 130, 'multi', true],
  ['g069', 'Silksong Voyage', 2025, 9, '인디', 'st_teamcherry', 92, 97, 16, 'multi', true],
  ['g070', 'Vice City Next', 2026, 11, '오픈월드', 'st_rockstar', 96, 100, 290, 'multi', true],
];

export const SEED_GAMES = rawSeed.map(([id, title, year, month, genre, studioId, score, hype, budgetM, defaultType, isSystemSeller]) => ({
  id,
  title,
  releaseYear: year,
  releaseMonthOfYear: month,
  releaseMonth: toMonthIndex(year, month),
  genre,
  studioId,
  publisher: studioId,
  score,
  hype,
  budgetM,
  source: 'seed', // 'seed' | 'csv'
  isSystemSeller,
  dealType: 'multi', // 'multi' | 'comarketing' | 'timed' | 'full' | 'first_party'
  dealExpireMonth: null,
  dealCostM: 0,
  contractedAtMonth: null,
}));

const titleKey = (t) => String(t).toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
const have = new Set(SEED_GAMES.map((g) => titleKey(g.title)));
SEED_GAMES.push(...EXTRA_GAMES.filter((g) => !have.has(titleKey(g.title))));
/** 옛 세이브에 확장 라인업 채워 넣기 */
export function mergeSeed(games) {
  const keys = new Set(games.map((g) => titleKey(g.title)));
  const ids = new Set(games.map((g) => g.id));
  return games.concat(SEED_GAMES.filter((g) => !ids.has(g.id) && !keys.has(titleKey(g.title))).map((g) => ({ ...g })));
}
