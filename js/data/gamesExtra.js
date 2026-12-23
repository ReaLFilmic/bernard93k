// 확장 라인업: 실제 출시작 (월·점수·예산은 게임 밸런스용 근사치). "*"=대표 흥행작
const Y = `
80:Missile Command~S*;Berzerk~S;Defender~A;Rally-X~C;Zork~V*;Battlezone~S;Crazy Climber~A
81:Frogger~A*;Ms. Pac-Man~A*;Centipede~S;Tempest~S;Qix~Z;Ultima~R;Scramble~S
82:Dig Dug~A;Q*bert~A;Joust~A;Pole Position~C*;Zaxxon~S;Robotron 2084~S;Moon Patrol~A
83:Mario Bros.~A*;Dragon's Lair~V;Elevator Action~A;Lode Runner~Z;Spy Hunter~C;Bomberman~A;Star Wars Arcade~S
84:Elite~M*;Punch-Out!!~T;Duck Hunt~S;Excitebike~C;King's Quest~V;Marble Madness~A;Karate Champ~F
85:Ghosts 'n Goblins~P;Space Harrier~S;Hang-On~C;Ultima IV~R*;Commando~S;Yie Ar Kung-Fu~F;Ice Climber~P
86:Metroid~P*;Out Run~C*;Arkanoid~A;Bubble Bobble~P;Kid Icarus~P;Adventure Island~P;Alex Kidd in Miracle World~P
87:Final Fantasy~R*;Contra~S*;Mega Man~P;Metal Gear~V;R-Type~S;Double Dragon~F;Phantasy Star~R;Street Fighter~F
88:Super Mario Bros. 3~P*;Ninja Gaiden~P;Altered Beast~A;Assault Suit Leynos~S;Wasteland~R;Dragon Quest III~R*;Splatterhouse~A
89:SimCity~M*;Prince of Persia~P*;Golden Axe~F;Super Mario Land~P;Strider~P;Phantasy Star II~R;Populous~M
90:Super Mario World~P*;F-Zero~C;Fire Emblem~R;Secret of Monkey Island~V*;Wing Commander~S;Smash TV~S;Castle of Illusion~P
91:Sonic the Hedgehog~P*;Street Fighter II~F*;Civilization~M*;Lemmings~Z;Final Fantasy IV~R;Streets of Rage~F;Another World~V
92:Mortal Kombat~F*;Super Mario Kart~C*;Wolfenstein 3D~W*;Dune II~M;Kirby's Dream Land~P;Flashback~P;Sonic 2~P
93:Doom~W*;Star Fox~S;Myst~V*;Virtua Fighter~F;Secret of Mana~X;Ridge Racer~C;Gunstar Heroes~S
94:Donkey Kong Country~P*;Super Metroid~P*;Final Fantasy VI~R*;Warcraft~M;Tekken~F;FIFA Soccer 95~T;Earthworm Jim~P
95:Chrono Trigger~R*;Rayman~P;Command & Conquer~M*;Yoshi's Island~P;Suikoden~R;Panzer Dragoon~S;Twisted Metal~C
96:Super Mario 64~P*;Resident Evil~V*;Pokemon Red and Blue~R*;Tomb Raider~V*;Quake~W;Diablo~X*;Crash Bandicoot~P
97:Final Fantasy VII~R*;GoldenEye 007~W*;Castlevania Symphony of the Night~X;Gran Turismo~C*;Fallout~R;Age of Empires~M;Tekken 3~F
98:Ocarina of Time~V*;Metal Gear Solid~V*;Half-Life~W*;StarCraft~M*;Baldur's Gate~R;Resident Evil 2~V;Grim Fandango~V
99:Silent Hill~V;Shenmue~V;Soulcalibur~F*;System Shock 2~X;Tony Hawk's Pro Skater~T;Unreal Tournament~W;EverQuest~R
00:The Sims~M*;Diablo II~X*;Deus Ex~X*;Majora's Mask~V;Perfect Dark~W;Counter-Strike~W*;Final Fantasy IX~R
01:Halo~W*;Grand Theft Auto III~O*;Ico~V;Devil May Cry~X;Gran Turismo 3~C;Max Payne~S;Super Smash Bros. Melee~F
02:Metroid Prime~V*;Morrowind~O*;Kingdom Hearts~X;Vice City~O*;Warcraft III~M;Ratchet & Clank~P;Splinter Cell~V
03:Knights of the Old Republic~R*;Call of Duty~W*;Prince of Persia Sands of Time~V;Wind Waker~V;Mario Kart Double Dash~C;Beyond Good & Evil~V;Viewtiful Joe~F
04:Half-Life 2~W*;World of Warcraft~R*;San Andreas~O*;Halo 2~W;Metal Gear Solid 3~V;Katamari Damacy~Z;Burnout 3~C
05:Resident Evil 4~S*;Shadow of the Colossus~V*;God of War~X*;Civilization IV~M;Guitar Hero~A;Psychonauts~P;F.E.A.R.~W
06:Gears of War~S*;Oblivion~O*;Wii Sports~T*;Okami~V;Twilight Princess~V;Company of Heroes~M;Hitman Blood Money~V
07:BioShock~W*;Portal~Z*;Super Mario Galaxy~P*;Mass Effect~X;Modern Warfare~W*;Uncharted~V;Assassin's Creed~O
08:GTA IV~O*;Fallout 3~X;Metal Gear Solid 4~V;LittleBigPlanet~P;Dead Space~S;Braid~N;Left 4 Dead~W
09:Uncharted 2~V*;Demon's Souls~X;Batman Arkham Asylum~X;Minecraft~N*;Assassin's Creed II~O;League of Legends~M;Dragon Age Origins~R
10:Red Dead Redemption~O*;Mass Effect 2~X*;Super Mario Galaxy 2~P;StarCraft II~M;Limbo~N;God of War III~X;Heavy Rain~V
11:Skyrim~O*;Portal 2~Z*;Dark Souls~X*;Arkham City~X;Terraria~N;Skyward Sword~V;Battlefield 3~W
12:Journey~N;Far Cry 3~O;Mass Effect 3~X;Borderlands 2~W;Dishonored~V;XCOM Enemy Unknown~M;Diablo III~X
13:Grand Theft Auto V~O*;The Last of Us~V*;BioShock Infinite~W;Tomb Raider Reboot~V;Dota 2~M;Ni no Kuni~R;Super Mario 3D World~P
14:Destiny~W;Dark Souls II~X;Mario Kart 8~C*;Shovel Knight~N;Dragon Age Inquisition~X;Shadow of Mordor~O;Alien Isolation~V
15:The Witcher 3~O*;Bloodborne~X*;Metal Gear Solid V~O;Undertale~N*;Rocket League~T;Fallout 4~O;Super Mario Maker~P
16:Overwatch~W*;Uncharted 4~V;Dark Souls III~X;Stardew Valley~N*;Doom Reboot~W;Inside~N;Final Fantasy XV~X
17:Breath of the Wild~O*;Super Mario Odyssey~P*;PUBG~B*;Hollow Knight~N;NieR Automata~X;Horizon Zero Dawn~O;Cuphead~P
18:Red Dead Redemption 2~O*;God of War 2018~X*;Celeste~P;Monster Hunter World~X;Spider-Man~O;Smash Bros. Ultimate~F;Dead Cells~N
19:Sekiro~X*;Resident Evil 2 Remake~S;Apex Legends~B;Disco Elysium~R;Death Stranding~O;Control~S;Pokemon Sword and Shield~R
20:Animal Crossing New Horizons~M*;Hades~N*;Cyberpunk 2077~O;Ghost of Tsushima~O;Doom Eternal~W;The Last of Us Part II~V;Fall Guys~B
21:It Takes Two~P*;Resident Evil Village~S;Metroid Dread~P;Forza Horizon 5~C*;Deathloop~W;Ratchet Rift Apart~P;Returnal~S
22:Elden Ring~O*;God of War Ragnarok~X*;Stray~V;Horizon Forbidden West~O;Vampire Survivors~N;Pokemon Scarlet and Violet~R;Xenoblade Chronicles 3~R
23:Baldur's Gate 3~R*;Tears of the Kingdom~O*;Super Mario Wonder~P*;Alan Wake 2~V;Starfield~O;Street Fighter 6~F;Hogwarts Legacy~O
24:Astro Bot~P*;Black Myth Wukong~X*;Balatro~N*;Helldivers 2~S;Final Fantasy VII Rebirth~X;Tekken 8~F;Palworld~M
25:Clair Obscur Expedition 33~R*;Kingdom Come Deliverance II~O;Death Stranding 2~O;Donkey Kong Bananza~P;Hades II~N;Ghost of Yotei~O;Split Fiction~P
26:Resident Evil Requiem~S*;Monster Hunter Stories 3~R;Pokemon Pokopia~M;Marathon~W;Crimson Desert~O;Pragmata~S;Saros~S;007 First Light~V;Forza Horizon 6~C*`;
const G = { A: '아케이드', P: '플랫포머', S: '슈팅', Z: '퍼즐', V: '어드벤처', R: 'RPG', X: '액션RPG', F: '대전격투', W: 'FPS', O: '오픈월드', T: '스포츠', C: '레이싱', N: '인디', B: '배틀로얄', M: '시뮬레이션' };
const ST = [
  ['namco', /Pac|Tekken|Ridge|Rally-X|Dig Dug|Soulcal|Katamari/], ['capcom', /Street Fighter|Mega Man|Resident|Monster Hunter|Devil May|Ghosts|Commando|Viewtiful|Okami|Pragmata/],
  ['konami', /Contra|Metal Gear|Castlevania|Silent Hill|Frogger|Scramble|Yie Ar|Suikoden/], ['squaresoft', /Final Fantasy|Dragon Quest|Chrono|Kingdom Hearts|Secret of Mana/],
  ['idsoft', /Doom|Quake|Wolfenstein/], ['rockstar', /Grand Theft|GTA|Red Dead|Vice City|San Andreas/], ['bethesda', /Morrowind|Oblivion|Skyrim|Fallout [34]|Starfield/],
  ['fromsoft', /Souls|Elden|Bloodborne|Sekiro/], ['naughty', /Uncharted|Last of Us|Crash/], ['valve', /Half-Life|Portal|Left 4|Counter|Dota/],
  ['cdpr', /Witcher|Cyberpunk/], ['supergiant', /Hades/], ['epic', /Gears|Unreal/], ['larian', /Baldur's Gate 3/], ['rare', /Donkey Kong Country|GoldenEye|Perfect Dark/], ['teamcherry', /Hollow Knight/],
];
let n = 100;
export const EXTRA_GAMES = Y.trim().split('\n').flatMap((line) => {
  const [yy, list] = [line.slice(0, 2), line.slice(3)];
  const year = Number(yy) + (Number(yy) >= 80 ? 1900 : 2000);
  return list.split(';').map((e, i) => {
    const [title, c] = e.split('~');
    const hit = c.endsWith('*');
    const month = year === 2026 ? 2 + (i % 4) : ((i * 5 + year) % 12) + 1;
    const score = hit ? 92 + (++n % 5) : 76 + (++n % 13);
    const st = ST.find(([, re]) => re.test(title));
    const studioId = st ? `st_${st[0]}` : null;
    return {
      id: `x${n}`, title, releaseYear: year, releaseMonthOfYear: month, releaseMonth: (year - 1980) * 12 + month - 1,
      genre: G[c[0]], studioId, publisher: studioId || '서드파티', score, hype: score - 4, budgetM: Math.round(1 + (year - 1980) ** 2 * 0.05),
      source: 'seed', isSystemSeller: hit, weight: hit ? 0.35 : 0.12, dealType: 'multi', dealExpireMonth: null, dealCostM: 0, contractedAtMonth: null,
    };
  });
});
