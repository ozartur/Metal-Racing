import { PlanetBiomeTheme } from './types';

export interface PlanetThemeDescriptor {
  biome: PlanetBiomeTheme;
  badgeEn: string;
  badgeUk: string;
  airUnitEn: string;
  airUnitUk: string;
  cargoUnitEn: string;
  cargoUnitUk: string;
  roadworkUnitEn: string;
  roadworkUnitUk: string;
  gravityTag: string;
  hasCraters: boolean;
  isVacuumSky: boolean;
}

const PLANET_THEMES: Record<PlanetBiomeTheme, PlanetThemeDescriptor> = {
  terra: {
    biome: 'terra',
    badgeEn: 'TERRA INDUSTRIAL',
    badgeUk: 'TERRA · ІНДУСТРІЯ',
    airUnitEn: 'Attack Gunship',
    airUnitUk: 'Бойовий гелікоптер',
    cargoUnitEn: 'Semi-Truck',
    cargoUnitUk: 'Фура-тягач',
    roadworkUnitEn: 'Heavy Excavator',
    roadworkUnitUk: 'Важкий екскаватор',
    gravityTag: '1.00 G',
    hasCraters: false,
    isVacuumSky: false,
  },
  luna: {
    biome: 'luna',
    badgeEn: 'LUNA CRATER BASE',
    badgeUk: 'БАЗА КРАТЕРА МІСЯЦЯ',
    airUnitEn: 'Orbital Dropship',
    airUnitUk: 'Орбітальний шатл',
    cargoUnitEn: '8x8 Lunar Cargo Rover',
    cargoUnitUk: '8-колісний місячний ровер',
    roadworkUnitEn: 'Lunar Mining Harvester',
    roadworkUnitUk: 'Місячний буровий комбайн',
    gravityTag: '0.60 G · LOW-G',
    hasCraters: true,
    isVacuumSky: true,
  },
  mars: {
    biome: 'mars',
    badgeEn: 'MARS FORGE',
    badgeUk: 'КУЗНЯ МАРСА',
    airUnitEn: 'Tilt-Jet Gunship',
    airUnitUk: 'Реактивний конвертоплан',
    cargoUnitEn: 'Armored Ore Hauler',
    cargoUnitUk: 'Броньований рудовоз',
    roadworkUnitEn: 'Trench Rock-Cutter',
    roadworkUnitUk: 'Гірничий фрезер-комбайн',
    gravityTag: '0.82 G',
    hasCraters: false,
    isVacuumSky: false,
  },
  kronos: {
    biome: 'kronos',
    badgeEn: 'KRONOS-V CITADEL',
    badgeUk: 'КРОНОС-V · ЦИТАДЕЛЬ',
    airUnitEn: 'Storm Interceptor',
    airUnitUk: 'Штормовий перехоплювач',
    cargoUnitEn: 'Orbital Freighter',
    cargoUnitUk: 'Орбітальний фрахтер',
    roadworkUnitEn: 'Ring Maintenance Rig',
    roadworkUnitUk: 'Кільцевий комбайн',
    gravityTag: '1.42 G · HEAVY',
    hasCraters: false,
    isVacuumSky: false,
  },
};

export function getPlanetTheme(biome: PlanetBiomeTheme): PlanetThemeDescriptor {
  return PLANET_THEMES[biome] ?? PLANET_THEMES.terra;
}
