export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'raceFinish';

export type CarId =
  | 'dirt_devil'
  | 'marauder'
  | 'battle_trak'
  | 'air_blade'
  | 'havoc_titan'
  | 'spec_chopper'
  | 'spec_police_chopper'
  | 'spec_lunar_dropship'
  | 'spec_mars_tiltjet'
  | 'spec_mlrs'
  | 'spec_drone'
  | 'spec_police_car'
  | 'spec_semi_truck'
  | 'spec_lunar_rover'
  | 'spec_mars_hauler'
  | 'spec_excavator'
  | 'spec_lunar_harvester'
  | 'spec_mars_cutter';
export type PlanetId =
  | 'chem_vi'
  | 'drakonis'
  | 'luna_crater'
  | 'mare_tranquil'
  | 'helios_ring'
  | 'he3_refinery'
  | 'shackleton_ice'
  | 'tycho_basalt'
  | 'deep_relay'
  | 'apollo_dock'
  | 'mare_tranquil_rev'
  | 'cryo_rift'
  | 'kepler_domes'
  | 'helios_ring_rev'
  | 'selene_spire'
  | 'he3_refinery_rev'
  | 'tycho_basalt_rev'
  | 'gantry_orbit'
  | 'kepler_domes_rev'
  | 'deep_relay_rev'
  | 'luna_citadel_boss'
  | 'new_mojave'
  | 'olympus_domes'
  | 'marineris_rift'
  | 'iron_foundry'
  | 'elevator_ring'
  | 'rust_gorge'
  | 'cryo_spire'
  | 'obsidian_core'
  | 'phobos_plains'
  | 'tharsis_frost'
  | 'olympus_domes_rev'
  | 'marineris_rift_rev'
  | 'emerald_corridor'
  | 'caldera_foundry'
  | 'iron_foundry_rev'
  | 'phobos_plains_rev'
  | 'tharsis_frost_rev'
  | 'ares_olympus_boss'
  | 'canyon_monolith'
  | 'pine_hollow'
  | 'mist_timberline'
  | 'neon_metropolis'
  | 'fog_downtown'
  | 'saguaro_dunes'
  | 'red_dust_storm'
  | 'frost_pines'
  | 'midnight_glacier'
  | 'black_ridge_night'
  | 'terra_apex_boss';
export type PlanetBiomeTheme = 'terra' | 'luna' | 'mars';
export type EnvironmentBiome =
  | 'industrial'
  | 'cliffs'
  | 'snow'
  | 'forest'
  | 'city'
  | 'desert'
  | 'crater_colony'
  | 'orbital_ring'
  | 'helium_mines'
  | 'polar_ice'
  | 'lava_tubes'
  | 'radar_array'
  | 'spaceport_dock'
  | 'mare_dunes'
  | 'mars_volcano'
  | 'mars_biodomes'
  | 'mars_rift'
  | 'mars_forge'
  | 'mars_elevator'
  | 'mars_dustsea'
  | 'mars_polar';
export type TimeOfDay = 'day' | 'dusk' | 'night';
export type WeatherMode = 'clear' | 'fog' | 'blizzard' | 'sandstorm';
export type CameraMode = 'third' | 'hood' | 'cockpit';
export type PaintId = 'crimson' | 'cobalt' | 'inferno' | 'toxic' | 'gold';
export type FrontWeaponId = 'plasma' | 'missile' | 'scatter' | 'laser';
export type RearWeaponId = 'mine' | 'oil' | 'repulsor' | 'cluster';

export interface FrontWeaponSpec {
  id: FrontWeaponId;
  name: string;
  description: string;
  price: number;
  damage: number;
  speed: number;
  baseAmmo: number;
  cooldown: number;
  homing: boolean;
  pellets: number;
  delivery: 'projectile' | 'instant_beam';
  soundKind: 'plasma' | 'missile' | 'scatter' | 'laser';
  spreadAngles: number[];
  lateralOffsets: number[];
}

export const FRONT_WEAPONS: FrontWeaponSpec[] = [
  {
    id: 'plasma',
    name: 'BF-109 Plasma Twin',
    description: 'High-velocity twin energy bolts with rapid reload and high ammo count',
    price: 0,
    damage: 24,
    speed: 118,
    baseAmmo: 8,
    cooldown: 0.24,
    homing: false,
    pellets: 2,
    delivery: 'projectile',
    soundKind: 'plasma',
    spreadAngles: [-0.02, 0.02],
    lateralOffsets: [-0.7, 0.7],
  },
  {
    id: 'missile',
    name: 'KO-800 Homing Missile',
    description: 'Lock-on warheads that track rivals around bends for heavy hull damage',
    price: 750,
    damage: 46,
    speed: 96,
    baseAmmo: 5,
    cooldown: 0.45,
    homing: true,
    pellets: 1,
    delivery: 'projectile',
    soundKind: 'missile',
    spreadAngles: [0],
    lateralOffsets: [0],
  },
  {
    id: 'scatter',
    name: 'Hellfire Tri-Barrage',
    description: 'Fires a 3-rocket fan spread capable of shredding packs ahead',
    price: 1450,
    damage: 26,
    speed: 102,
    baseAmmo: 5,
    cooldown: 0.5,
    homing: false,
    pellets: 3,
    delivery: 'projectile',
    soundKind: 'scatter',
    spreadAngles: [-0.14, 0, 0.14],
    lateralOffsets: [0, 0, 0],
  },
  {
    id: 'laser',
    name: 'X-90 Ion Laser',
    description: 'Instantaneous piercing laser beam — zero travel delay & searing armor strike',
    price: 1850,
    damage: 38,
    speed: 220,
    baseAmmo: 7,
    cooldown: 0.36,
    homing: false,
    pellets: 1,
    delivery: 'instant_beam',
    soundKind: 'laser',
    spreadAngles: [0],
    lateralOffsets: [0],
  },
];

export interface RearWeaponSpec {
  id: RearWeaponId;
  name: string;
  description: string;
  price: number;
  damage: number;
  baseAmmo: number;
  effect: 'explode' | 'spin' | 'knockback' | 'cluster';
}

export const REAR_WEAPONS: RearWeaponSpec[] = [
  {
    id: 'mine',
    name: 'Spiked Landmine',
    description: 'Plants onto the asphalt and detonates for massive hull damage and launch',
    price: 0,
    damage: 48,
    baseAmmo: 4,
    effect: 'explode',
  },
  {
    id: 'oil',
    name: 'Cryo-Oil Slick',
    description: 'Wide slippery puddle that sends pursuers into an uncontrollable spinout',
    price: 550,
    damage: 14,
    baseAmmo: 5,
    effect: 'spin',
  },
  {
    id: 'repulsor',
    name: 'Repulsor Shock-Trap',
    description: 'Magnetic blast pad that violently knocks chasing cars several meters backward',
    price: 1100,
    damage: 30,
    baseAmmo: 4,
    effect: 'knockback',
  },
  {
    id: 'cluster',
    name: 'Cluster Time-Bomb',
    description: '5s armed timer with escalating pulse, critical center blast & 7 shrapnel bomblets',
    price: 1350,
    damage: 85,
    baseAmmo: 3,
    effect: 'cluster',
  },
];

export interface CarSpec {
  id: CarId;
  name: string;
  tagline: string;
  category?: 'racer' | 'special';
  showcaseZoom?: number;
  price: number;
  baseSpeed: number;
  baseAccel: number;
  baseHandling: number;
  baseArmor: number;
  maxSpeed: number;
  accelForce: number;
  turnRate: number;
  maxHp: number;
  hoverHeight: number;
  defaultFrontWeapon: FrontWeaponId;
}

export const SPECIAL_CAR_IDS: CarId[] = [
  'spec_chopper',
  'spec_police_chopper',
  'spec_lunar_dropship',
  'spec_mars_tiltjet',
  'spec_mlrs',
  'spec_drone',
  'spec_police_car',
  'spec_semi_truck',
  'spec_lunar_rover',
  'spec_mars_hauler',
  'spec_excavator',
  'spec_lunar_harvester',
  'spec_mars_cutter',
];

export const CAR_CATALOG: CarSpec[] = [
  {
    id: 'dirt_devil',
    name: 'Dune Crusher',
    tagline: 'Tubular roll-cage off-road buggy with high clearance, mud-lug tires & twin blasters',
    category: 'racer',
    price: 0,
    baseSpeed: 6,
    baseAccel: 8,
    baseHandling: 9,
    baseArmor: 5,
    maxSpeed: 56,
    accelForce: 44,
    turnRate: 2.9,
    maxHp: 100,
    hoverHeight: 0,
    defaultFrontWeapon: 'plasma',
  },
  {
    id: 'marauder',
    name: 'V8 Interceptor',
    tagline: 'Drag-stance muscle interceptor with exposed V8 blower, front scoop & homing missiles',
    category: 'racer',
    price: 600,
    baseSpeed: 8,
    baseAccel: 7,
    baseHandling: 7,
    baseArmor: 7,
    maxSpeed: 62,
    accelForce: 47,
    turnRate: 2.65,
    maxHp: 135,
    hoverHeight: 0,
    defaultFrontWeapon: 'missile',
  },
  {
    id: 'battle_trak',
    name: 'Iron Rhino',
    tagline: '6x6 armored tank-pickup with serrated dozer ram, blast plates & tri-rocket barrage',
    category: 'racer',
    price: 1200,
    baseSpeed: 7,
    baseAccel: 6,
    baseHandling: 6,
    baseArmor: 10,
    maxSpeed: 59,
    accelForce: 43,
    turnRate: 2.5,
    maxHp: 195,
    hoverHeight: 0,
    defaultFrontWeapon: 'scatter',
  },
  {
    id: 'air_blade',
    name: 'Hover-Viper',
    tagline: 'Wedge grav-racer with twin front hover-turbines, rear dual tracks & X-90 ion laser',
    category: 'racer',
    price: 1900,
    baseSpeed: 10,
    baseAccel: 9,
    baseHandling: 8,
    baseArmor: 6,
    maxSpeed: 67,
    accelForce: 53,
    turnRate: 2.95,
    maxHp: 125,
    hoverHeight: 0.42,
    defaultFrontWeapon: 'laser',
  },
  {
    id: 'havoc_titan',
    name: 'Havoc Titan',
    tagline: 'Apex twin-turret super-interceptor with active aero splitter & tri-rocket salvo',
    category: 'racer',
    price: 3000,
    baseSpeed: 10,
    baseAccel: 10,
    baseHandling: 9,
    baseArmor: 9,
    maxSpeed: 72,
    accelForce: 58,
    turnRate: 3.1,
    maxHp: 175,
    hoverHeight: 0,
    defaultFrontWeapon: 'scatter',
  },
  {
    id: 'spec_chopper',
    name: 'Apache Gunship',
    tagline: 'Twin-rotor tactical attack helicopter with nose cannon & laser targeting pod',
    category: 'special',
    showcaseZoom: 12.2,
    price: 0,
    baseSpeed: 9,
    baseAccel: 9,
    baseHandling: 9,
    baseArmor: 8,
    maxSpeed: 68,
    accelForce: 54,
    turnRate: 3.0,
    maxHp: 165,
    hoverHeight: 1.35,
    defaultFrontWeapon: 'laser',
  },
  {
    id: 'spec_police_chopper',
    name: 'Police Gunship',
    tagline: 'Law-enforcement pursuit helicopter with red-blue strobe beacons & searchlight',
    category: 'special',
    showcaseZoom: 12.2,
    price: 0,
    baseSpeed: 9,
    baseAccel: 9,
    baseHandling: 9,
    baseArmor: 7,
    maxSpeed: 69,
    accelForce: 55,
    turnRate: 3.05,
    maxHp: 155,
    hoverHeight: 1.35,
    defaultFrontWeapon: 'plasma',
  },
  {
    id: 'spec_lunar_dropship',
    name: 'Orbital Dropship',
    tagline: 'Lunar delta-wing space shuttle with gold canopy & twin cyan ion thrusters',
    category: 'special',
    showcaseZoom: 11.8,
    price: 0,
    baseSpeed: 10,
    baseAccel: 10,
    baseHandling: 8,
    baseArmor: 8,
    maxSpeed: 71,
    accelForce: 57,
    turnRate: 2.95,
    maxHp: 160,
    hoverHeight: 1.35,
    defaultFrontWeapon: 'laser',
  },
  {
    id: 'spec_mars_tiltjet',
    name: 'Mars Tilt-Jet',
    tagline: 'Crimson Martian gunship with armored wingtip tilt-nacelles & heavy ordnance',
    category: 'special',
    showcaseZoom: 12.2,
    price: 0,
    baseSpeed: 10,
    baseAccel: 9,
    baseHandling: 9,
    baseArmor: 8,
    maxSpeed: 70,
    accelForce: 56,
    turnRate: 3.0,
    maxHp: 170,
    hoverHeight: 1.35,
    defaultFrontWeapon: 'scatter',
  },
  {
    id: 'spec_mlrs',
    name: 'MLRS Rocket Launcher',
    tagline: 'Tracked military artillery carrier with 12-tube rotating rocket launcher pod',
    category: 'special',
    showcaseZoom: 10.8,
    price: 0,
    baseSpeed: 7,
    baseAccel: 6,
    baseHandling: 6,
    baseArmor: 10,
    maxSpeed: 58,
    accelForce: 42,
    turnRate: 2.45,
    maxHp: 220,
    hoverHeight: 0,
    defaultFrontWeapon: 'scatter',
  },
  {
    id: 'spec_drone',
    name: 'Strike Drone',
    tagline: 'Stealth quad-rotor tactical drone with underslung warhead & laser designator',
    category: 'special',
    showcaseZoom: 7.4,
    price: 0,
    baseSpeed: 10,
    baseAccel: 10,
    baseHandling: 10,
    baseArmor: 5,
    maxSpeed: 70,
    accelForce: 58,
    turnRate: 3.2,
    maxHp: 110,
    hoverHeight: 1.25,
    defaultFrontWeapon: 'missile',
  },
  {
    id: 'spec_police_car',
    name: 'Police Interceptor',
    tagline: 'High-speed patrol muscle cruiser with steel push-bar & flashing roof lightbar',
    category: 'special',
    showcaseZoom: 7.2,
    price: 0,
    baseSpeed: 9,
    baseAccel: 9,
    baseHandling: 8,
    baseArmor: 8,
    maxSpeed: 66,
    accelForce: 52,
    turnRate: 2.85,
    maxHp: 155,
    hoverHeight: 0,
    defaultFrontWeapon: 'plasma',
  },
  {
    id: 'spec_semi_truck',
    name: 'Heavy Semi-Truck',
    tagline: 'Armored freight tractor-trailer with twin chrome stacks & warning beacons',
    category: 'special',
    showcaseZoom: 14.5,
    price: 0,
    baseSpeed: 7,
    baseAccel: 6,
    baseHandling: 5,
    baseArmor: 10,
    maxSpeed: 57,
    accelForce: 40,
    turnRate: 2.35,
    maxHp: 240,
    hoverHeight: 0,
    defaultFrontWeapon: 'missile',
  },
  {
    id: 'spec_lunar_rover',
    name: '8x8 Lunar Rover',
    tagline: 'Pressurized 8-wheel moon cargo transporter with Helium-3 tanks & solar array',
    category: 'special',
    showcaseZoom: 12.0,
    price: 0,
    baseSpeed: 8,
    baseAccel: 7,
    baseHandling: 7,
    baseArmor: 9,
    maxSpeed: 60,
    accelForce: 45,
    turnRate: 2.6,
    maxHp: 205,
    hoverHeight: 0,
    defaultFrontWeapon: 'plasma',
  },
  {
    id: 'spec_mars_hauler',
    name: 'Mars Ore Hauler',
    tagline: 'Red-armored heavy planetary freighter built for volcanic canyon runs',
    category: 'special',
    showcaseZoom: 14.5,
    price: 0,
    baseSpeed: 7,
    baseAccel: 6,
    baseHandling: 6,
    baseArmor: 10,
    maxSpeed: 58,
    accelForce: 42,
    turnRate: 2.4,
    maxHp: 235,
    hoverHeight: 0,
    defaultFrontWeapon: 'scatter',
  },
  {
    id: 'spec_excavator',
    name: 'Heavy Excavator',
    tagline: 'Industrial tracked excavator with articulated hydraulic boom & bucket rig',
    category: 'special',
    showcaseZoom: 11.2,
    price: 0,
    baseSpeed: 6,
    baseAccel: 6,
    baseHandling: 6,
    baseArmor: 10,
    maxSpeed: 55,
    accelForce: 40,
    turnRate: 2.45,
    maxHp: 230,
    hoverHeight: 0,
    defaultFrontWeapon: 'plasma',
  },
  {
    id: 'spec_lunar_harvester',
    name: 'Lunar Harvester',
    tagline: 'White titanium moon drilling rig with spinning conical plasma auger bit',
    category: 'special',
    showcaseZoom: 11.2,
    price: 0,
    baseSpeed: 7,
    baseAccel: 7,
    baseHandling: 7,
    baseArmor: 10,
    maxSpeed: 57,
    accelForce: 43,
    turnRate: 2.55,
    maxHp: 225,
    hoverHeight: 0,
    defaultFrontWeapon: 'laser',
  },
  {
    id: 'spec_mars_cutter',
    name: 'Mars Trench Cutter',
    tagline: 'Crimson planetary excavator fitted with high-RPM rotary trench saw blade',
    category: 'special',
    showcaseZoom: 11.2,
    price: 0,
    baseSpeed: 7,
    baseAccel: 6,
    baseHandling: 6,
    baseArmor: 10,
    maxSpeed: 57,
    accelForce: 42,
    turnRate: 2.5,
    maxHp: 230,
    hoverHeight: 0,
    defaultFrontWeapon: 'scatter',
  },
];

export interface PlanetConfig {
  id: PlanetId;
  name: string;
  subtitle: string;
  biomeTheme: PlanetBiomeTheme;
  worldId?: CareerWorldId;
  envBiome?: EnvironmentBiome;
  timeOfDay?: TimeOfDay;
  weather?: WeatherMode;
  order?: number;
  isReverse?: boolean;
  baseTrackId?: PlanetId;
  isBossDuel?: boolean;
  bossName?: string;
  bossCarId?: CarId;
  bossPaintId?: PaintId;
  bossRewardCarId?: CarId;
  bossRewardWeaponId?: FrontWeaponId;
  gravityScale: number;
  laps: number;
  skyHex: number;
  fogDensity: number;
  groundHex: number;
  cliffHex: number;
  roadTintHex: number;
  accentHex: number;
  prizeTable: [number, number, number, number];
  unlockPrice: number;
  trackTrackIdx: number;
}

export const PLANETS: PlanetConfig[] = [
  {
    id: 'chem_vi',
    name: 'Chem VI',
    subtitle: 'Terra Industrial · Red Canyon Ridge, High Jumps & Refinery Arches',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'industrial',
    timeOfDay: 'day',
    weather: 'clear',
    order: 1,
    gravityScale: 1.0,
    laps: 3,
    skyHex: 0x261513,
    fogDensity: 0.0018,
    groundHex: 0x6b2f20,
    cliffHex: 0x451c14,
    roadTintHex: 0x352e32,
    accentHex: 0xf59e0b,
    prizeTable: [1100, 650, 380, 180],
    unlockPrice: 0,
    trackTrackIdx: 0,
  },
  {
    id: 'drakonis',
    name: 'Drakonis',
    subtitle: 'Terra Alpine · Frostpeak Pass, Elevated Ice Bridges & Steep Plunges',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'snow',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 2,
    gravityScale: 1.0,
    laps: 3,
    skyHex: 0x0f1d36,
    fogDensity: 0.0018,
    groundHex: 0xcbe0fa,
    cliffHex: 0x4a6382,
    roadTintHex: 0x28364e,
    accentHex: 0x38bdf8,
    prizeTable: [1600, 950, 540, 240],
    unlockPrice: 0,
    trackTrackIdx: 1,
  },
  {
    id: 'rust_gorge',
    name: 'Rust Gorge',
    subtitle: 'Terra Foundry Span · Variable Lanes, Broken Bridges & Shortcuts',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'industrial',
    timeOfDay: 'day',
    weather: 'clear',
    order: 3,
    gravityScale: 1.0,
    laps: 3,
    skyHex: 0x1b1711,
    fogDensity: 0.0018,
    groundHex: 0x573b1d,
    cliffHex: 0x332417,
    roadTintHex: 0x2d2b26,
    accentHex: 0xf97316,
    prizeTable: [2000, 1200, 680, 320],
    unlockPrice: 800,
    trackTrackIdx: 4,
  },
  {
    id: 'cryo_spire',
    name: 'Cryo Spire',
    subtitle: 'Terra Glacier Pass · Collapsing Ice Decks, Abyss Gaps & Bypasses',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'snow',
    timeOfDay: 'day',
    weather: 'blizzard',
    order: 4,
    gravityScale: 0.96,
    laps: 3,
    skyHex: 0x09192b,
    fogDensity: 0.0046,
    groundHex: 0xa5d8ff,
    cliffHex: 0x2c4a6b,
    roadTintHex: 0x1e2e46,
    accentHex: 0x22d3ee,
    prizeTable: [2300, 1400, 820, 380],
    unlockPrice: 1100,
    trackTrackIdx: 5,
  },
  {
    id: 'canyon_monolith',
    name: 'Basalt Cliffs',
    subtitle: 'Hourglass Canyon · Twin Hairpin Climbs, Sheer Monoliths & Elevation Drops',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'cliffs',
    timeOfDay: 'day',
    weather: 'clear',
    order: 5,
    gravityScale: 1.0,
    laps: 3,
    skyHex: 0x2b2421,
    fogDensity: 0.0017,
    groundHex: 0x6e4736,
    cliffHex: 0x3e2c26,
    roadTintHex: 0x2e2a29,
    accentHex: 0xfb923c,
    prizeTable: [2600, 1550, 900, 420],
    unlockPrice: 1300,
    trackTrackIdx: 7,
  },
  {
    id: 'pine_hollow',
    name: 'Pine Hollow',
    subtitle: 'Cloverleaf Rally · Dense Spruce Forests, S-Curves & Logging Ramps',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'forest',
    timeOfDay: 'day',
    weather: 'clear',
    order: 6,
    gravityScale: 1.0,
    laps: 3,
    skyHex: 0x1c2e28,
    fogDensity: 0.0022,
    groundHex: 0x2c4732,
    cliffHex: 0x243327,
    roadTintHex: 0x252b27,
    accentHex: 0x4ade80,
    prizeTable: [2900, 1750, 980, 460],
    unlockPrice: 1500,
    trackTrackIdx: 8,
  },
  {
    id: 'mist_timberline',
    name: 'Pine Hollow · Reverse Fog',
    subtitle: 'Reversed Direction · Thick Forest Mist, Amber Lanterns & Blind Jumps (4 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'forest',
    timeOfDay: 'dusk',
    weather: 'fog',
    order: 7,
    isReverse: true,
    baseTrackId: 'pine_hollow',
    gravityScale: 1.0,
    laps: 4,
    skyHex: 0x1e2829,
    fogDensity: 0.0092,
    groundHex: 0x25382c,
    cliffHex: 0x1a2620,
    roadTintHex: 0x1f2523,
    accentHex: 0xf59e0b,
    prizeTable: [3200, 1950, 1100, 520],
    unlockPrice: 1700,
    trackTrackIdx: 9,
  },
  {
    id: 'saguaro_dunes',
    name: 'Saguaro Dunes',
    subtitle: 'Desert Tri-Oval · Wide Cactus Speedway, Fast Sweepers & Sand Flats (4 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'desert',
    timeOfDay: 'day',
    weather: 'clear',
    order: 8,
    gravityScale: 1.0,
    laps: 4,
    skyHex: 0x3b2816,
    fogDensity: 0.002,
    groundHex: 0xc89a5b,
    cliffHex: 0x8a5832,
    roadTintHex: 0x332d26,
    accentHex: 0xfacc15,
    prizeTable: [3500, 2100, 1200, 580],
    unlockPrice: 1900,
    trackTrackIdx: 10,
  },
  {
    id: 'red_dust_storm',
    name: 'Saguaro Dunes · Reverse Storm',
    subtitle: 'Reversed Direction · Ochre Sandstorm, Beacons & Broken Bridge Leaps (4 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'desert',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 9,
    isReverse: true,
    baseTrackId: 'saguaro_dunes',
    gravityScale: 1.0,
    laps: 4,
    skyHex: 0x452414,
    fogDensity: 0.0078,
    groundHex: 0xb3743d,
    cliffHex: 0x6b3b20,
    roadTintHex: 0x30241d,
    accentHex: 0xf97316,
    prizeTable: [3800, 2300, 1300, 620],
    unlockPrice: 2100,
    trackTrackIdx: 11,
  },
  {
    id: 'frost_pines',
    name: 'Alpine Pines',
    subtitle: 'Serpentine Summit · 50m Vertical Drop, Blizzard Snow & Ice Bridges (4 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'snow',
    timeOfDay: 'day',
    weather: 'blizzard',
    order: 10,
    gravityScale: 0.98,
    laps: 4,
    skyHex: 0x1e334a,
    fogDensity: 0.0052,
    groundHex: 0xdbeafe,
    cliffHex: 0x4d6b8a,
    roadTintHex: 0x26354a,
    accentHex: 0x38bdf8,
    prizeTable: [4100, 2450, 1400, 680],
    unlockPrice: 2300,
    trackTrackIdx: 12,
  },
  {
    id: 'neon_metropolis',
    name: 'Metro Skyline',
    subtitle: 'Night City Grid · 90° Skyscraper Avenues, Streetlamps & High-Beams (4 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'city',
    timeOfDay: 'night',
    weather: 'clear',
    order: 11,
    gravityScale: 1.0,
    laps: 4,
    skyHex: 0x050918,
    fogDensity: 0.0028,
    groundHex: 0x181f2e,
    cliffHex: 0x0e1422,
    roadTintHex: 0x161b26,
    accentHex: 0x00f0ff,
    prizeTable: [4500, 2700, 1520, 740],
    unlockPrice: 2500,
    trackTrackIdx: 13,
  },
  {
    id: 'fog_downtown',
    name: 'Metro Skyline · Reverse Fog',
    subtitle: 'Reversed Direction · Dense Night Smog, Lamp Cones & Overpasses (5 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'city',
    timeOfDay: 'night',
    weather: 'fog',
    order: 12,
    isReverse: true,
    baseTrackId: 'neon_metropolis',
    gravityScale: 1.0,
    laps: 5,
    skyHex: 0x0b1220,
    fogDensity: 0.0108,
    groundHex: 0x151c29,
    cliffHex: 0x0d121d,
    roadTintHex: 0x141821,
    accentHex: 0xa855f7,
    prizeTable: [4900, 2950, 1650, 800],
    unlockPrice: 2700,
    trackTrackIdx: 14,
  },
  {
    id: 'midnight_glacier',
    name: 'Cryo Spire · Reverse Night',
    subtitle: 'Reversed Direction · Arctic Aurora Fog, Ice Lamps & Hairpin Drops (5 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'snow',
    timeOfDay: 'night',
    weather: 'fog',
    order: 13,
    isReverse: true,
    baseTrackId: 'cryo_spire',
    gravityScale: 0.96,
    laps: 5,
    skyHex: 0x061424,
    fogDensity: 0.0086,
    groundHex: 0x7ea6c7,
    cliffHex: 0x263f59,
    roadTintHex: 0x162436,
    accentHex: 0x22d3ee,
    prizeTable: [5400, 3250, 1820, 880],
    unlockPrice: 3000,
    trackTrackIdx: 15,
  },
  {
    id: 'black_ridge_night',
    name: 'Basalt Cliffs · Reverse Night',
    subtitle: 'Reversed Direction · Moonlit Hourglass Ridge, Lamps & Abyss Jumps (5 Laps)',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'cliffs',
    timeOfDay: 'night',
    weather: 'clear',
    order: 14,
    isReverse: true,
    baseTrackId: 'canyon_monolith',
    gravityScale: 1.0,
    laps: 5,
    skyHex: 0x090b16,
    fogDensity: 0.0032,
    groundHex: 0x2a242c,
    cliffHex: 0x17141b,
    roadTintHex: 0x1a1a22,
    accentHex: 0xf59e0b,
    prizeTable: [6000, 3600, 2000, 960],
    unlockPrice: 3300,
    trackTrackIdx: 16,
  },
  {
    id: 'terra_apex_boss',
    name: 'Apex Citadel · BOSS',
    subtitle: '5-Lap 1v1 Finale · Grand 5-Wing Star Arena vs. KRONOS REX!',
    biomeTheme: 'terra',
    worldId: 'terra_prime',
    envBiome: 'city',
    timeOfDay: 'night',
    weather: 'fog',
    order: 15,
    isBossDuel: true,
    bossName: 'KRONOS REX',
    bossCarId: 'havoc_titan',
    bossPaintId: 'gold',
    bossRewardCarId: 'havoc_titan',
    bossRewardWeaponId: 'laser',
    gravityScale: 1.0,
    laps: 5,
    skyHex: 0x0c0716,
    fogDensity: 0.0074,
    groundHex: 0x171124,
    cliffHex: 0x0d0914,
    roadTintHex: 0x14101f,
    accentHex: 0xf43f5e,
    prizeTable: [8000, 3500, 0, 0],
    unlockPrice: 4000,
    trackTrackIdx: 17,
  },
  {
    id: 'luna_crater',
    name: 'Luna Crater Base',
    subtitle: '2× Crater Colony Ring · Golden Geodesic Biodomes, Pipelines & Dropships',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'crater_colony',
    timeOfDay: 'night',
    weather: 'clear',
    order: 1,
    gravityScale: 0.6,
    laps: 2,
    skyHex: 0x050814,
    fogDensity: 0.0007,
    groundHex: 0x687385,
    cliffHex: 0x333c4d,
    roadTintHex: 0x1e2532,
    accentHex: 0xf59e0b,
    prizeTable: [3400, 2000, 1100, 520],
    unlockPrice: 0,
    trackTrackIdx: 2,
  },
  {
    id: 'mare_tranquil',
    name: 'Mare Tranquillitatis',
    subtitle: '2× Dust Sea Sweeper · Silver Regolith Plains & High-Speed Crescent Turns',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'mare_dunes',
    timeOfDay: 'day',
    weather: 'clear',
    order: 2,
    gravityScale: 0.6,
    laps: 2,
    skyHex: 0x0c1220,
    fogDensity: 0.0005,
    groundHex: 0x8b95a5,
    cliffHex: 0x475569,
    roadTintHex: 0x262f3d,
    accentHex: 0x38bdf8,
    prizeTable: [3800, 2250, 1250, 580],
    unlockPrice: 1400,
    trackTrackIdx: 18,
  },
  {
    id: 'helios_ring',
    name: 'Helios Orbital Ring',
    subtitle: '2× Golden Ring Arc · Glowing Orbital Rail Gates & Solar Wing Arrays',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'orbital_ring',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 3,
    gravityScale: 0.58,
    laps: 2,
    skyHex: 0x140e09,
    fogDensity: 0.0008,
    groundHex: 0x6d6965,
    cliffHex: 0x3b3530,
    roadTintHex: 0x222022,
    accentHex: 0xfbbf24,
    prizeTable: [4200, 2500, 1400, 640],
    unlockPrice: 1800,
    trackTrackIdx: 19,
  },
  {
    id: 'he3_refinery',
    name: 'Helium-3 Refinery',
    subtitle: '2× Industrial Hex Yard · Pressurized He-3 Silos, Drill Rigs & Dust Haze',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'helium_mines',
    timeOfDay: 'day',
    weather: 'fog',
    order: 4,
    gravityScale: 0.6,
    laps: 2,
    skyHex: 0x121821,
    fogDensity: 0.0022,
    groundHex: 0x69707d,
    cliffHex: 0x323945,
    roadTintHex: 0x1f252e,
    accentHex: 0xf97316,
    prizeTable: [4600, 2750, 1540, 720],
    unlockPrice: 2200,
    trackTrackIdx: 20,
  },
  {
    id: 'shackleton_ice',
    name: 'Shackleton Polar Ice',
    subtitle: '2× Polar Bowl Serpentine · Frozen Cyan Ice Lakes, Cryo-Spires & Ice Storm',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'polar_ice',
    timeOfDay: 'night',
    weather: 'blizzard',
    order: 5,
    gravityScale: 0.62,
    laps: 2,
    skyHex: 0x050e1c,
    fogDensity: 0.0024,
    groundHex: 0x7a96b3,
    cliffHex: 0x274059,
    roadTintHex: 0x172433,
    accentHex: 0x22d3ee,
    prizeTable: [5000, 3000, 1680, 780],
    unlockPrice: 2600,
    trackTrackIdx: 21,
  },
  {
    id: 'tycho_basalt',
    name: 'Tycho Lava Tubes',
    subtitle: '2× Sub-Surface Canyon · Collapsed Basalt Ribs, Amber Fissures & Mist',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'lava_tubes',
    timeOfDay: 'dusk',
    weather: 'fog',
    order: 6,
    gravityScale: 0.62,
    laps: 2,
    skyHex: 0x170d0c,
    fogDensity: 0.0026,
    groundHex: 0x524646,
    cliffHex: 0x292123,
    roadTintHex: 0x1c191b,
    accentHex: 0xfb923c,
    prizeTable: [5400, 3250, 1800, 840],
    unlockPrice: 3000,
    trackTrackIdx: 22,
  },
  {
    id: 'deep_relay',
    name: 'Deep-Space Relay',
    subtitle: '2× Twin-Dish Dumbbell · Giant Radio Telescopes & Rim Sensor Spires',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'radar_array',
    timeOfDay: 'night',
    weather: 'clear',
    order: 7,
    gravityScale: 0.58,
    laps: 3,
    skyHex: 0x060914,
    fogDensity: 0.0008,
    groundHex: 0x626b7a,
    cliffHex: 0x2d3544,
    roadTintHex: 0x1a202c,
    accentHex: 0x60a5fa,
    prizeTable: [5800, 3500, 1950, 900],
    unlockPrice: 3400,
    trackTrackIdx: 23,
  },
  {
    id: 'apollo_dock',
    name: 'Apollo Spaceport',
    subtitle: '2× Launchpad Chicane · Orbital Shuttle Gantries & Amber Runway Beacons',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'spaceport_dock',
    timeOfDay: 'day',
    weather: 'clear',
    order: 8,
    gravityScale: 0.6,
    laps: 3,
    skyHex: 0x0b101d,
    fogDensity: 0.0006,
    groundHex: 0x767f8e,
    cliffHex: 0x3b4454,
    roadTintHex: 0x222833,
    accentHex: 0xeab308,
    prizeTable: [6200, 3750, 2100, 960],
    unlockPrice: 3800,
    trackTrackIdx: 24,
  },
  {
    id: 'mare_tranquil_rev',
    name: 'Mare Tranquillitatis · Reverse Storm',
    subtitle: 'Reversed 2× Sweeper · Electrostatic Dust Storm & Blind Dune Jumps (3 Laps)',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'mare_dunes',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 9,
    isReverse: true,
    baseTrackId: 'mare_tranquil',
    gravityScale: 0.6,
    laps: 3,
    skyHex: 0x1a140f,
    fogDensity: 0.0029,
    groundHex: 0x7d7163,
    cliffHex: 0x453b31,
    roadTintHex: 0x25211e,
    accentHex: 0xf59e0b,
    prizeTable: [6600, 4000, 2240, 1020],
    unlockPrice: 4200,
    trackTrackIdx: 25,
  },
  {
    id: 'cryo_rift',
    name: 'Shackleton Ice · Reverse Eclipse',
    subtitle: 'Reversed 2× Polar Bowl · Deep Eclipse Mist & Glowing Cyan Lakes (3 Laps)',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'polar_ice',
    timeOfDay: 'night',
    weather: 'fog',
    order: 10,
    isReverse: true,
    baseTrackId: 'shackleton_ice',
    gravityScale: 0.62,
    laps: 3,
    skyHex: 0x040b18,
    fogDensity: 0.0034,
    groundHex: 0x5c7694,
    cliffHex: 0x1f334a,
    roadTintHex: 0x131f2e,
    accentHex: 0x06b6d4,
    prizeTable: [7000, 4200, 2360, 1080],
    unlockPrice: 4600,
    trackTrackIdx: 26,
  },
  {
    id: 'kepler_domes',
    name: 'Kepler Biodomes',
    subtitle: '2× 4-Crater Clover · Interconnected Amber Glass Domes & Habitat Conduits',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'crater_colony',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 11,
    gravityScale: 0.6,
    laps: 3,
    skyHex: 0x12101a,
    fogDensity: 0.0009,
    groundHex: 0x707280,
    cliffHex: 0x393b47,
    roadTintHex: 0x20222b,
    accentHex: 0xfbbf24,
    prizeTable: [7400, 4450, 2500, 1140],
    unlockPrice: 5000,
    trackTrackIdx: 27,
  },
  {
    id: 'helios_ring_rev',
    name: 'Helios Ring · Reverse Night',
    subtitle: 'Reversed 2× Orbital Arc · Eclipse Fog & Glowing Gold Guide Rings (3 Laps)',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'orbital_ring',
    timeOfDay: 'night',
    weather: 'fog',
    order: 12,
    isReverse: true,
    baseTrackId: 'helios_ring',
    gravityScale: 0.58,
    laps: 3,
    skyHex: 0x0a0705,
    fogDensity: 0.0032,
    groundHex: 0x524e4a,
    cliffHex: 0x2b2724,
    roadTintHex: 0x1a1816,
    accentHex: 0xf59e0b,
    prizeTable: [7800, 4700, 2650, 1200],
    unlockPrice: 5400,
    trackTrackIdx: 28,
  },
  {
    id: 'selene_spire',
    name: 'Selene Solar Ridge',
    subtitle: '2× Terminator Ridge · Blinding Horizon Glare, Steep Drops & Dust Storm',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'radar_array',
    timeOfDay: 'day',
    weather: 'sandstorm',
    order: 13,
    gravityScale: 0.58,
    laps: 3,
    skyHex: 0x1c1a17,
    fogDensity: 0.0026,
    groundHex: 0x99958c,
    cliffHex: 0x524f49,
    roadTintHex: 0x2b2a28,
    accentHex: 0xfde047,
    prizeTable: [8200, 4950, 2800, 1260],
    unlockPrice: 5800,
    trackTrackIdx: 29,
  },
  {
    id: 'he3_refinery_rev',
    name: 'Helium-3 · Reverse Eclipse',
    subtitle: 'Reversed 2× Hex Yard · Night Shift Extraction Silos & Amber Floodlights',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'helium_mines',
    timeOfDay: 'night',
    weather: 'clear',
    order: 14,
    isReverse: true,
    baseTrackId: 'he3_refinery',
    gravityScale: 0.6,
    laps: 3,
    skyHex: 0x05080f,
    fogDensity: 0.001,
    groundHex: 0x565d6a,
    cliffHex: 0x272c36,
    roadTintHex: 0x181c24,
    accentHex: 0xf97316,
    prizeTable: [8600, 5200, 2950, 1340],
    unlockPrice: 6200,
    trackTrackIdx: 30,
  },
  {
    id: 'tycho_basalt_rev',
    name: 'Tycho Tubes · Reverse Night',
    subtitle: 'Reversed 2× Canyon · Eclipse Basalt Arches & Glowing Thermal Vents (3 Laps)',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'lava_tubes',
    timeOfDay: 'night',
    weather: 'fog',
    order: 15,
    isReverse: true,
    baseTrackId: 'tycho_basalt',
    gravityScale: 0.62,
    laps: 3,
    skyHex: 0x0d0707,
    fogDensity: 0.0033,
    groundHex: 0x3e3536,
    cliffHex: 0x1f191a,
    roadTintHex: 0x161213,
    accentHex: 0xf97316,
    prizeTable: [9100, 5500, 3100, 1420],
    unlockPrice: 6600,
    trackTrackIdx: 31,
  },
  {
    id: 'gantry_orbit',
    name: 'Orbital Gantry Yard',
    subtitle: '2× Asymmetric Launch Loop · Mega Cargo Barges, Cranes & Spaceport Fog',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'spaceport_dock',
    timeOfDay: 'dusk',
    weather: 'fog',
    order: 16,
    gravityScale: 0.58,
    laps: 3,
    skyHex: 0x12141e,
    fogDensity: 0.0028,
    groundHex: 0x626b7a,
    cliffHex: 0x2f3644,
    roadTintHex: 0x1c2029,
    accentHex: 0x38bdf8,
    prizeTable: [9600, 5800, 3300, 1500],
    unlockPrice: 7000,
    trackTrackIdx: 32,
  },
  {
    id: 'kepler_domes_rev',
    name: 'Kepler Biodomes · Reverse Fog',
    subtitle: 'Reversed 2× 4-Crater Clover · Golden Colony Mist & Blind Jumps (3 Laps)',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'crater_colony',
    timeOfDay: 'night',
    weather: 'fog',
    order: 17,
    isReverse: true,
    baseTrackId: 'kepler_domes',
    gravityScale: 0.6,
    laps: 3,
    skyHex: 0x09080e,
    fogDensity: 0.0034,
    groundHex: 0x565966,
    cliffHex: 0x2b2d36,
    roadTintHex: 0x181a21,
    accentHex: 0xf59e0b,
    prizeTable: [10200, 6150, 3500, 1600],
    unlockPrice: 7500,
    trackTrackIdx: 33,
  },
  {
    id: 'deep_relay_rev',
    name: 'Deep-Space Relay · Reverse Storm',
    subtitle: 'Reversed 2× Twin-Dish · Electrostatic Dust Storm & Rim Antenna Drops (3 Laps)',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'radar_array',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 18,
    isReverse: true,
    baseTrackId: 'deep_relay',
    gravityScale: 0.58,
    laps: 3,
    skyHex: 0x14111a,
    fogDensity: 0.003,
    groundHex: 0x696470,
    cliffHex: 0x35313b,
    roadTintHex: 0x1e1b24,
    accentHex: 0xa78bfa,
    prizeTable: [10800, 6500, 3700, 1700],
    unlockPrice: 8000,
    trackTrackIdx: 34,
  },
  {
    id: 'luna_citadel_boss',
    name: 'Luna Citadel · BOSS',
    subtitle: '4-Lap 1v1 Finale · 2× 6-Point Orbital Crown Arena vs. SELENE-OMEGA!',
    biomeTheme: 'luna',
    worldId: 'luna_ix',
    envBiome: 'orbital_ring',
    timeOfDay: 'night',
    weather: 'fog',
    order: 19,
    isBossDuel: true,
    bossName: 'SELENE-OMEGA',
    bossCarId: 'air_blade',
    bossPaintId: 'gold',
    bossRewardCarId: 'air_blade',
    bossRewardWeaponId: 'scatter',
    gravityScale: 0.56,
    laps: 4,
    skyHex: 0x090704,
    fogDensity: 0.0024,
    groundHex: 0x4b4740,
    cliffHex: 0x26221d,
    roadTintHex: 0x181512,
    accentHex: 0xfbbf24,
    prizeTable: [16000, 6500, 0, 0],
    unlockPrice: 9000,
    trackTrackIdx: 35,
  },
  {
    id: 'new_mojave',
    name: 'Olympus Caldera',
    subtitle: 'Mars Stage 01 · 2.7× Erupting Super-Volcano Ring, Lava Rivers & Clean Banking',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_volcano',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 1,
    gravityScale: 0.82,
    laps: 2,
    skyHex: 0x2a100c,
    fogDensity: 0.0014,
    groundHex: 0x6b2c1d,
    cliffHex: 0x3b1712,
    roadTintHex: 0x2b1f21,
    accentHex: 0xf97316,
    prizeTable: [3200, 1900, 1100, 520],
    unlockPrice: 0,
    trackTrackIdx: 3,
  },
  {
    id: 'olympus_domes',
    name: 'Emerald Biodomes',
    subtitle: 'Mars Stage 02 · 2.7× Green Terraforming Glass Domes & Transit Tubes',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_biodomes',
    timeOfDay: 'day',
    weather: 'clear',
    order: 2,
    gravityScale: 0.82,
    laps: 2,
    skyHex: 0x3b1c14,
    fogDensity: 0.0012,
    groundHex: 0x803923,
    cliffHex: 0x452017,
    roadTintHex: 0x262122,
    accentHex: 0x84cc16,
    prizeTable: [3600, 2150, 1250, 580],
    unlockPrice: 2200,
    trackTrackIdx: 41,
  },
  {
    id: 'marineris_rift',
    name: 'Marineris Rift',
    subtitle: 'Mars Stage 03 · 3.1× Grand Crimson Canyon Sweep & Glowing Magma Veins',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_rift',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 3,
    gravityScale: 0.82,
    laps: 2,
    skyHex: 0x2e0f0c,
    fogDensity: 0.0015,
    groundHex: 0x702819,
    cliffHex: 0x36130e,
    roadTintHex: 0x281c1e,
    accentHex: 0xfb923c,
    prizeTable: [4100, 2450, 1400, 650],
    unlockPrice: 2800,
    trackTrackIdx: 42,
  },
  {
    id: 'iron_foundry',
    name: 'Iron Foundry',
    subtitle: 'Mars Stage 04 · 3.1× Industrial Smelter Stadium & Dust Storm Gales',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_forge',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 4,
    gravityScale: 0.82,
    laps: 2,
    skyHex: 0x33160c,
    fogDensity: 0.0021,
    groundHex: 0x612b1b,
    cliffHex: 0x2f150f,
    roadTintHex: 0x241d1f,
    accentHex: 0xf59e0b,
    prizeTable: [4600, 2750, 1580, 740],
    unlockPrice: 3400,
    trackTrackIdx: 43,
  },
  {
    id: 'elevator_ring',
    name: 'Elevator Ring',
    subtitle: 'Mars Stage 05 · 3.0× Orbital Tether Spire Crescent & Golden Sky Rings',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_elevator',
    timeOfDay: 'day',
    weather: 'clear',
    order: 5,
    gravityScale: 0.82,
    laps: 2,
    skyHex: 0x3d1e15,
    fogDensity: 0.0012,
    groundHex: 0x7c3a24,
    cliffHex: 0x3d1e17,
    roadTintHex: 0x282124,
    accentHex: 0xfbbf24,
    prizeTable: [5200, 3100, 1780, 820],
    unlockPrice: 4000,
    trackTrackIdx: 44,
  },
  {
    id: 'obsidian_core',
    name: 'Obsidian Core',
    subtitle: 'Mars Stage 06 · 2.9× Night Volcanic Reactor Ring & Glowing Lava Chasms',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_volcano',
    timeOfDay: 'night',
    weather: 'fog',
    order: 6,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x1a0814,
    fogDensity: 0.0026,
    groundHex: 0x3a181e,
    cliffHex: 0x1e0c12,
    roadTintHex: 0x251b28,
    accentHex: 0xec4899,
    prizeTable: [5900, 3500, 2000, 920],
    unlockPrice: 4600,
    trackTrackIdx: 6,
  },
  {
    id: 'phobos_plains',
    name: 'Phobos Plains',
    subtitle: 'Mars Stage 07 · 3.0× High-Speed Crimson Mesa Diamond & Sandstorm',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_dustsea',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 7,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x38170d,
    fogDensity: 0.0022,
    groundHex: 0x863b22,
    cliffHex: 0x431c12,
    roadTintHex: 0x2a1f1f,
    accentHex: 0xf43f5e,
    prizeTable: [6500, 3900, 2220, 1020],
    unlockPrice: 5200,
    trackTrackIdx: 45,
  },
  {
    id: 'tharsis_frost',
    name: 'Tharsis Frost',
    subtitle: 'Mars Stage 08 · 2.9× Sculpted Polar Dry-Ice Circuit & Rose Blizzard',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_polar',
    timeOfDay: 'day',
    weather: 'blizzard',
    order: 8,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x40262a,
    fogDensity: 0.0021,
    groundHex: 0x9e7170,
    cliffHex: 0x593a3c,
    roadTintHex: 0x2f262a,
    accentHex: 0x38bdf8,
    prizeTable: [7200, 4300, 2450, 1150],
    unlockPrice: 5800,
    trackTrackIdx: 46,
  },
  {
    id: 'olympus_domes_rev',
    name: 'Emerald Biodomes · Rev',
    subtitle: 'REVERSED Mars Stage 09 · Night Fog Glowing Green Habitat Run',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_biodomes',
    timeOfDay: 'night',
    weather: 'fog',
    order: 9,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x141210,
    fogDensity: 0.0027,
    groundHex: 0x4b261c,
    cliffHex: 0x28130e,
    roadTintHex: 0x1e211e,
    accentHex: 0xa3e635,
    prizeTable: [7900, 4700, 2680, 1250],
    unlockPrice: 6400,
    trackTrackIdx: 47,
  },
  {
    id: 'marineris_rift_rev',
    name: 'Marineris Rift · Rev',
    subtitle: 'REVERSED Mars Stage 10 · Crimson Canyon Dust Storm Sweep',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_rift',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 10,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x2a0f0a,
    fogDensity: 0.0023,
    groundHex: 0x692616,
    cliffHex: 0x30100a,
    roadTintHex: 0x261a1c,
    accentHex: 0xf97316,
    prizeTable: [8600, 5150, 2920, 1380],
    unlockPrice: 7000,
    trackTrackIdx: 48,
  },
  {
    id: 'emerald_corridor',
    name: 'Emerald Transit',
    subtitle: 'Mars Stage 11 · 3.1× Grand Prix Sweeping Biodome Corridor',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_biodomes',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 11,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x2f1812,
    fogDensity: 0.0014,
    groundHex: 0x763420,
    cliffHex: 0x3c1b12,
    roadTintHex: 0x232422,
    accentHex: 0x4ade80,
    prizeTable: [9400, 5600, 3180, 1500],
    unlockPrice: 7600,
    trackTrackIdx: 49,
  },
  {
    id: 'caldera_foundry',
    name: 'Caldera Smelter',
    subtitle: 'Mars Stage 12 · 3.2× Endurance Night Foundry & Orbital Freighters',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_forge',
    timeOfDay: 'night',
    weather: 'clear',
    order: 12,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x1c0d0c,
    fogDensity: 0.0016,
    groundHex: 0x4e2119,
    cliffHex: 0x26100d,
    roadTintHex: 0x221b1d,
    accentHex: 0xfb923c,
    prizeTable: [10300, 6150, 3480, 1650],
    unlockPrice: 8200,
    trackTrackIdx: 50,
  },
  {
    id: 'iron_foundry_rev',
    name: 'Iron Foundry · Rev',
    subtitle: 'REVERSED Mars Stage 13 · Midnight Smelter Haze & Glowing Crucibles',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_forge',
    timeOfDay: 'night',
    weather: 'fog',
    order: 13,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x180b0b,
    fogDensity: 0.0026,
    groundHex: 0x471d16,
    cliffHex: 0x210d0a,
    roadTintHex: 0x20191b,
    accentHex: 0xfbbf24,
    prizeTable: [11200, 6700, 3800, 1800],
    unlockPrice: 8800,
    trackTrackIdx: 51,
  },
  {
    id: 'phobos_plains_rev',
    name: 'Phobos Plains · Rev',
    subtitle: 'REVERSED Mars Stage 14 · Moonlit Crimson Mesa High-Speed Run',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_dustsea',
    timeOfDay: 'night',
    weather: 'clear',
    order: 14,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x1b0b0c,
    fogDensity: 0.0015,
    groundHex: 0x522119,
    cliffHex: 0x29110d,
    roadTintHex: 0x221b1d,
    accentHex: 0xf43f5e,
    prizeTable: [12200, 7300, 4150, 1950],
    unlockPrice: 9500,
    trackTrackIdx: 52,
  },
  {
    id: 'tharsis_frost_rev',
    name: 'Tharsis Frost · Rev',
    subtitle: 'REVERSED Mars Stage 15 · Night Dry-Ice Fog & Polar Harvesters',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_polar',
    timeOfDay: 'night',
    weather: 'fog',
    order: 15,
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x19121a,
    fogDensity: 0.0026,
    groundHex: 0x5c3e44,
    cliffHex: 0x2f1f24,
    roadTintHex: 0x231d24,
    accentHex: 0x22d3ee,
    prizeTable: [13500, 8100, 4600, 2150],
    unlockPrice: 10200,
    trackTrackIdx: 53,
  },
  {
    id: 'ares_olympus_boss',
    name: 'Olympus Citadel · BOSS',
    subtitle: '3-Lap 1v1 Finale · 3.3× Grand Crown Caldera Arena vs. VULCAN-PRIME!',
    biomeTheme: 'mars',
    worldId: 'ares_iv',
    envBiome: 'mars_volcano',
    timeOfDay: 'night',
    weather: 'clear',
    order: 16,
    isBossDuel: true,
    bossName: 'VULCAN-PRIME',
    bossCarId: 'battle_trak',
    bossPaintId: 'gold',
    bossRewardCarId: 'battle_trak',
    bossRewardWeaponId: 'missile',
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x1f0806,
    fogDensity: 0.0014,
    groundHex: 0x591e14,
    cliffHex: 0x2c0e09,
    roadTintHex: 0x241716,
    accentHex: 0xf97316,
    prizeTable: [24000, 9500, 0, 0],
    unlockPrice: 12000,
    trackTrackIdx: 54,
  },
];

export interface UpgradeLevels {
  engine: number;
  tires: number;
  armor: number;
  weapons: number;
  nitro: number;
}

export interface UpgradeConfig {
  key: keyof UpgradeLevels;
  name: string;
  statLabel: string;
  costs: number[];
  maxLevel: number;
}

export const UPGRADE_CONFIGS: UpgradeConfig[] = [
  {
    key: 'engine',
    name: 'Twin-Turbo V8',
    statLabel: 'Top Speed, Acceleration & Gear Pull',
    costs: [0, 320, 720, 1300, 2200],
    maxLevel: 5,
  },
  {
    key: 'tires',
    name: 'Shocks & Drift Tires',
    statLabel: 'Corner Bite, Jump-Jets & Stability',
    costs: [0, 280, 620, 1150, 1900],
    maxLevel: 5,
  },
  {
    key: 'armor',
    name: 'Titanium Rollcage',
    statLabel: 'Max Hull HP & Ram Impact Force',
    costs: [0, 300, 660, 1200, 1950],
    maxLevel: 5,
  },
  {
    key: 'weapons',
    name: 'Ordnance Rack',
    statLabel: 'Extra Ammo Capacity & Blast Damage',
    costs: [0, 360, 780, 1450, 2400],
    maxLevel: 5,
  },
  {
    key: 'nitro',
    name: 'Afterburner & Jumpers',
    statLabel: 'Nitro Capacity & Jump-Jet Recharge',
    costs: [0, 310, 680, 1250, 2050],
    maxLevel: 5,
  },
];

export interface PaintOption {
  id: PaintId;
  name: string;
  primary: string;
  accent: string;
  price: number;
}

export const PAINT_OPTIONS: PaintOption[] = [
  { id: 'crimson', name: 'Hellfire Red', primary: '#dc2626', accent: '#facc15', price: 0 },
  { id: 'cobalt', name: 'Electric Blue', primary: '#2563eb', accent: '#38bdf8', price: 320 },
  { id: 'inferno', name: 'Molten Orange', primary: '#ea580c', accent: '#fef08a', price: 480 },
  { id: 'toxic', name: 'Venom Green', primary: '#16a34a', accent: '#bef264', price: 650 },
  { id: 'gold', name: 'Champion Gold', primary: '#d97706', accent: '#ffffff', price: 1200 },
];

export type ContractId = 'none' | 'takedowns_2' | 'no_wrecks' | 'podium_1';

export interface ContractSpec {
  id: ContractId;
  name: string;
  sponsor: string;
  objective: string;
  bonusCash: number;
}

export const CONTRACT_CATALOG: ContractSpec[] = [
  {
    id: 'takedowns_2',
    name: 'Bounty Hunter',
    sponsor: 'Valkyrie Munitions',
    objective: 'Score 2 or more combat takedowns',
    bonusCash: 650,
  },
  {
    id: 'no_wrecks',
    name: 'Iron Hull',
    sponsor: 'Titan Heavy Plate',
    objective: 'Finish the race without getting wrecked',
    bonusCash: 500,
  },
  {
    id: 'podium_1',
    name: 'Apex Predator',
    sponsor: 'Redline Fuel Corp',
    objective: 'Claim 1st Place Victory',
    bonusCash: 750,
  },
  {
    id: 'none',
    name: 'Freelance Run',
    sponsor: 'Independent',
    objective: 'Standard race purse with no contract clause',
    bonusCash: 0,
  },
];

export interface RivalDossier {
  name: string;
  carId: CarId;
  vehicleName: string;
  frontWeapon: string;
  rearWeapon: string;
  aggression: number; // 1..10
  bio: string;
}

export const RIVAL_DOSSIERS: RivalDossier[] = [
  {
    name: 'Rip',
    carId: 'marauder',
    vehicleName: 'V8 Interceptor',
    frontWeapon: 'KO-800 Homing Missile',
    rearWeapon: 'Cryo-Oil Slick',
    aggression: 8,
    bio: 'Corner-ambush specialist who chains oil slicks with homing salvos.',
  },
  {
    name: 'Shredder',
    carId: 'battle_trak',
    vehicleName: 'Iron Rhino',
    frontWeapon: 'Hellfire Tri-Barrage',
    rearWeapon: 'Cluster Time-Bomb',
    aggression: 9,
    bio: 'Heavy armored brawler that dominates pack fights with cluster mines.',
  },
  {
    name: 'Viper',
    carId: 'air_blade',
    vehicleName: 'Hover-Viper',
    frontWeapon: 'X-90 Ion Laser',
    rearWeapon: 'Repulsor Shock-Trap',
    aggression: 10,
    bio: 'Division ace piloting a grav-racer with instant-beam sniping.',
  },
];

export interface PlanetDivisionInfo {
  division: string;
  sectorCode: string;
  threatLevel: number; // 1..5
  bossName: string;
  hazardNote: string;
  unlockHint: string;
}

export const PLANET_DIVISIONS: Record<PlanetId, PlanetDivisionInfo> = {
  chem_vi: {
    division: 'Division B',
    sectorCode: 'SECTOR 01 · CHEM-VI',
    threatLevel: 2,
    bossName: 'Rip',
    hazardNote: 'High-altitude canyon jumps & tight hairpin walls',
    unlockHint: 'Open Circuit',
  },
  drakonis: {
    division: 'Division A',
    sectorCode: 'SECTOR 02 · DRAKONIS',
    threatLevel: 4,
    bossName: 'Shredder',
    hazardNote: 'Elevated ice bridges, steep drops & ambush straights',
    unlockHint: 'Open Circuit',
  },
  luna_crater: {
    division: 'Luna · Stage 01',
    sectorCode: 'LUNA-01 · CRATER BASE',
    threatLevel: 3,
    bossName: 'Rip',
    hazardNote: '2× crater ring: golden colony biodomes, pipelines, 0.60G mega jumps & dropships',
    unlockHint: 'Open Lunar Sector',
  },
  mare_tranquil: {
    division: 'Luna · Stage 02',
    sectorCode: 'LUNA-02 · MARE TRANQUIL',
    threatLevel: 3,
    bossName: 'Shredder',
    hazardNote: '2× crescent dust sea: wide fast regolith sweepers & deep crater rims',
    unlockHint: 'Win Crater Base or pay $1,400',
  },
  helios_ring: {
    division: 'Luna · Stage 03',
    sectorCode: 'LUNA-03 · HELIOS RING',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: '2× orbital figure-arc: glowing golden rail arches & solar wing arrays',
    unlockHint: 'Win Mare Tranquillitatis or pay $1,800',
  },
  he3_refinery: {
    division: 'Luna · Stage 04',
    sectorCode: 'LUNA-04 · HE-3 REFINERY',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: '2× industrial hex yard: pressurized He-3 silos, drill rigs & dust haze',
    unlockHint: 'Win Helios Ring or pay $2,200',
  },
  shackleton_ice: {
    division: 'Luna · Stage 05',
    sectorCode: 'LUNA-05 · SHACKLETON ICE',
    threatLevel: 4,
    bossName: 'Shredder',
    hazardNote: '2× polar serpentine: cyan frozen ice lakes, cryo-spires & crystal blizzard',
    unlockHint: 'Win He-3 Refinery or pay $2,600',
  },
  tycho_basalt: {
    division: 'Luna · Stage 06',
    sectorCode: 'LUNA-06 · TYCHO TUBES',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: '2× collapsed lava tube ribbon: dark basalt ribs & glowing amber fissures',
    unlockHint: 'Win Shackleton Ice or pay $3,000',
  },
  deep_relay: {
    division: 'Luna · Stage 07',
    sectorCode: 'LUNA-07 · DEEP RELAY',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: '2× twin-dish dumbbell (3 Laps): giant radio telescopes & crater rim spires',
    unlockHint: 'Win Tycho Tubes or pay $3,400',
  },
  apollo_dock: {
    division: 'Luna · Stage 08',
    sectorCode: 'LUNA-08 · APOLLO DOCK',
    threatLevel: 4,
    bossName: 'Shredder',
    hazardNote: '2× spaceport runway (3 Laps): shuttle gantries, cranes & beacon lanes',
    unlockHint: 'Win Deep Relay or pay $3,800',
  },
  mare_tranquil_rev: {
    division: 'Luna · Stage 09 · REV',
    sectorCode: 'LUNA-09 · MARE REV',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: 'REVERSED Mare Tranquillitatis (3 Laps): electrostatic dust storm & blind jumps',
    unlockHint: 'Win Apollo Dock or pay $4,200',
  },
  cryo_rift: {
    division: 'Luna · Stage 10 · REV',
    sectorCode: 'LUNA-10 · POLAR REV',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: 'REVERSED Shackleton Ice (3 Laps): deep eclipse mist & cyan frozen craters',
    unlockHint: 'Win Mare Rev or pay $4,600',
  },
  kepler_domes: {
    division: 'Luna · Stage 11',
    sectorCode: 'LUNA-11 · KEPLER DOMES',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '2× 4-crater clover (3 Laps): amber glass biodomes linked by fuel conduits',
    unlockHint: 'Win Polar Rev or pay $5,000',
  },
  helios_ring_rev: {
    division: 'Luna · Stage 12 · REV',
    sectorCode: 'LUNA-12 · HELIOS REV',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: 'REVERSED Helios Ring (3 Laps): eclipse fog & glowing golden rail gates',
    unlockHint: 'Win Kepler Domes or pay $5,400',
  },
  selene_spire: {
    division: 'Luna · Stage 13',
    sectorCode: 'LUNA-13 · SELENE RIDGE',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '2× terminator ridge S-drop (3 Laps): harsh solar glare & dust storm',
    unlockHint: 'Win Helios Rev or pay $5,800',
  },
  he3_refinery_rev: {
    division: 'Luna · Stage 14 · REV',
    sectorCode: 'LUNA-14 · HE-3 REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED He-3 Refinery (3 Laps): night extraction shift & floodlight lanes',
    unlockHint: 'Win Selene Ridge or pay $6,200',
  },
  tycho_basalt_rev: {
    division: 'Luna · Stage 15 · REV',
    sectorCode: 'LUNA-15 · TYCHO REV',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: 'REVERSED Tycho Lava Tubes (3 Laps): eclipse fog & glowing magma vents',
    unlockHint: 'Win He-3 Rev or pay $6,600',
  },
  gantry_orbit: {
    division: 'Luna · Stage 16',
    sectorCode: 'LUNA-16 · ORBITAL YARD',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '2× asymmetric launch loop (3 Laps): overhead cargo barges & dock fog',
    unlockHint: 'Win Tycho Rev or pay $7,000',
  },
  kepler_domes_rev: {
    division: 'Luna · Stage 17 · REV',
    sectorCode: 'LUNA-17 · KEPLER REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Kepler Biodomes (3 Laps): foggy eclipse run past amber domes',
    unlockHint: 'Win Orbital Yard or pay $7,500',
  },
  deep_relay_rev: {
    division: 'Luna · Stage 18 · REV',
    sectorCode: 'LUNA-18 · RELAY REV',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: 'REVERSED Deep-Space Relay (3 Laps): dust storm & steep antenna drops',
    unlockHint: 'Win Kepler Rev or pay $8,000',
  },
  luna_citadel_boss: {
    division: 'LUNAR BOSS · 1v1',
    sectorCode: 'LUNA-19 · LUNA CITADEL',
    threatLevel: 5,
    bossName: 'SELENE-OMEGA',
    hazardNote: '4-Lap 2× Orbital Crown Arena vs. Selene-Omega (Gold Air Blade). Win her racer & tri-barrage!',
    unlockHint: 'Win Relay Rev or pay $9,000',
  },
  new_mojave: {
    division: 'Mars Stage 01',
    sectorCode: 'ARES-01 · OLYMPUS CALDERA',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: '2.7× erupting volcano ring: glowing magma rivers, mining derricks & clean wide turns',
    unlockHint: 'Unlocked Mars Starting Circuit',
  },
  olympus_domes: {
    division: 'Mars Stage 02',
    sectorCode: 'ARES-02 · EMERALD BIODOMES',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: '2.7× terraforming colony: glowing green glass biodomes & pressurized transit tubes',
    unlockHint: 'Win Olympus Caldera or pay $2,200',
  },
  marineris_rift: {
    division: 'Mars Stage 03',
    sectorCode: 'ARES-03 · MARINERIS RIFT',
    threatLevel: 4,
    bossName: 'Shredder',
    hazardNote: '3.1× crimson canyon sweep: towering rift walls & molten floor veins',
    unlockHint: 'Win Emerald Biodomes or pay $2,800',
  },
  iron_foundry: {
    division: 'Mars Stage 04',
    sectorCode: 'ARES-04 · IRON FOUNDRY',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: '3.1× industrial smelter stadium: dust storms, smokestacks & glowing crucibles',
    unlockHint: 'Win Marineris Rift or pay $3,400',
  },
  elevator_ring: {
    division: 'Mars Stage 05',
    sectorCode: 'ARES-05 · ELEVATOR RING',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: '3.0× crescent circuit beneath space-elevator tether spires & golden orbital rings',
    unlockHint: 'Win Iron Foundry or pay $4,000',
  },
  rust_gorge: {
    division: 'Heavy Division',
    sectorCode: 'SECTOR 05 · RUST GORGE',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: '2–4 lane bottlenecks, sheared bridge gaps, fragile plates & canyon shortcuts',
    unlockHint: 'Requires $1,800 License Fee',
  },
  cryo_spire: {
    division: 'Sub-Zero Elite',
    sectorCode: 'SECTOR 06 · CRYO SPIRE',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'Collapsing ice bridges, center chasm gaps & cliffside bypasses',
    unlockHint: 'Requires $2,500 License Fee',
  },
  obsidian_core: {
    division: 'Mars Stage 06',
    sectorCode: 'ARES-06 · OBSIDIAN CORE',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '2.9× night volcano reactor ring: magenta magma seams, fog & clean bypass cuts',
    unlockHint: 'Win Elevator Ring or pay $4,600',
  },
  phobos_plains: {
    division: 'Mars Stage 07',
    sectorCode: 'ARES-07 · PHOBOS PLAINS',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '3.0× high-speed diamond circuit across rust mesas in thick red sandstorm',
    unlockHint: 'Win Obsidian Core or pay $5,200',
  },
  tharsis_frost: {
    division: 'Mars Stage 08',
    sectorCode: 'ARES-08 · THARSIS FROST',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '2.9× sculpted polar hourglass through dry-ice spires & rose blizzard',
    unlockHint: 'Win Phobos Plains or pay $5,800',
  },
  olympus_domes_rev: {
    division: 'Mars Stage 09 · REV',
    sectorCode: 'ARES-09 · BIODOMES REV',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: 'REVERSED Emerald Biodomes (3 Laps): glowing green glass colonies in night fog',
    unlockHint: 'Win Tharsis Frost or pay $6,400',
  },
  marineris_rift_rev: {
    division: 'Mars Stage 10 · REV',
    sectorCode: 'ARES-10 · MARINERIS REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Marineris Rift (3 Laps): crimson canyon walls & dust storm',
    unlockHint: 'Win Biodomes Rev or pay $7,000',
  },
  emerald_corridor: {
    division: 'Mars Stage 11',
    sectorCode: 'ARES-11 · EMERALD TRANSIT',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '3.1× Grand Prix sweeping transit corridor lined with connected green domes',
    unlockHint: 'Win Marineris Rev or pay $7,600',
  },
  caldera_foundry: {
    division: 'Mars Stage 12',
    sectorCode: 'ARES-12 · CALDERA SMELTER',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '3.2× endurance night foundry loop beneath orbiting Mars freighters',
    unlockHint: 'Win Emerald Transit or pay $8,200',
  },
  iron_foundry_rev: {
    division: 'Mars Stage 13 · REV',
    sectorCode: 'ARES-13 · FOUNDRY REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Iron Foundry (3 Laps): midnight industrial haze & glowing crucibles',
    unlockHint: 'Win Caldera Smelter or pay $8,800',
  },
  phobos_plains_rev: {
    division: 'Mars Stage 14 · REV',
    sectorCode: 'ARES-14 · PHOBOS REV',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: 'REVERSED Phobos Plains (3 Laps): crimson moonlight across sweeping mesas',
    unlockHint: 'Win Foundry Rev or pay $9,500',
  },
  tharsis_frost_rev: {
    division: 'Mars Stage 15 · REV',
    sectorCode: 'ARES-15 · THARSIS REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Tharsis Frost (3 Laps): night dry-ice fog & polar harvesters',
    unlockHint: 'Win Phobos Rev or pay $10,200',
  },
  ares_olympus_boss: {
    division: 'MARS BOSS · 1v1',
    sectorCode: 'ARES-16 · OLYMPUS CITADEL',
    threatLevel: 5,
    bossName: 'VULCAN-PRIME',
    hazardNote: '3-Lap 3.3× Grand Caldera Arena vs. Vulcan-Prime (Gold Battle Trak). Win his tank & missiles!',
    unlockHint: 'Win Tharsis Rev or pay $12,000',
  },
  canyon_monolith: {
    division: 'Terra Stage 05',
    sectorCode: 'SECTOR 05 · BASALT CLIFFS',
    threatLevel: 3,
    bossName: 'Rip',
    hazardNote: 'Hourglass cliff circuit with twin canyon pinches, climbs & sharp drops',
    unlockHint: 'Win Cryo Spire or pay $1,300',
  },
  pine_hollow: {
    division: 'Terra Stage 06',
    sectorCode: 'SECTOR 06 · PINE HOLLOW',
    threatLevel: 3,
    bossName: 'Shredder',
    hazardNote: '3-lobe forest rally circuit with tight spruce chicanes & timber jumps',
    unlockHint: 'Win Basalt Cliffs or pay $1,500',
  },
  mist_timberline: {
    division: 'Terra Stage 07 · REV',
    sectorCode: 'SECTOR 07 · PINE HOLLOW REV',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: 'REVERSED Pine Hollow (4 Laps): opposite ramps/arrows, thick fog & warm lanterns',
    unlockHint: 'Win Pine Hollow or pay $1,700',
  },
  saguaro_dunes: {
    division: 'Terra Stage 08',
    sectorCode: 'SECTOR 08 · SAGUARO DUNES',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: 'Wide desert tri-oval (4 Laps): giant cacti, fast drift flats & dune jumps',
    unlockHint: 'Win Pine Hollow Rev or pay $1,900',
  },
  red_dust_storm: {
    division: 'Terra Stage 09 · REV',
    sectorCode: 'SECTOR 09 · SAGUARO DUNES REV',
    threatLevel: 4,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Saguaro Dunes (4 Laps): opposite flow, dust storm & broken bridge leaps',
    unlockHint: 'Win Saguaro Dunes or pay $2,100',
  },
  frost_pines: {
    division: 'Terra Stage 10',
    sectorCode: 'SECTOR 10 · ALPINE PINES',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: 'Diagonal serpentine summit (4 Laps): 50m drop, blizzard & fragile ice decks',
    unlockHint: 'Win Saguaro Dunes Rev or pay $2,300',
  },
  neon_metropolis: {
    division: 'Terra Stage 11',
    sectorCode: 'SECTOR 11 · METRO SKYLINE',
    threatLevel: 4,
    bossName: 'Rip',
    hazardNote: '90° skyscraper city grid (4 Laps): night avenue straights & high-beam racing',
    unlockHint: 'Win Alpine Pines or pay $2,500',
  },
  fog_downtown: {
    division: 'Terra Stage 12 · REV',
    sectorCode: 'SECTOR 12 · METRO SKYLINE REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Metro Skyline (5 Laps): opposite city turns, thick smog & lamp cones',
    unlockHint: 'Win Metro Skyline or pay $2,700',
  },
  midnight_glacier: {
    division: 'Terra Stage 13 · REV',
    sectorCode: 'SECTOR 13 · CRYO SPIRE REV',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: 'REVERSED Cryo Spire (5 Laps): opposite glacier jumps under aurora night fog',
    unlockHint: 'Win Metro Skyline Rev or pay $3,000',
  },
  black_ridge_night: {
    division: 'Terra Stage 14 · REV',
    sectorCode: 'SECTOR 14 · BASALT CLIFFS REV',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: 'REVERSED Basalt Cliffs (5 Laps): opposite hourglass ridge lit by moon & lamps',
    unlockHint: 'Win Cryo Spire Rev or pay $3,300',
  },
  terra_apex_boss: {
    division: 'FINAL BOSS · 1v1',
    sectorCode: 'STAGE 15 · APEX CITADEL',
    threatLevel: 5,
    bossName: 'KRONOS REX',
    hazardNote: '5-Lap 1v1 Crown Arena vs. Kronos Rex (Gold Havoc Titan). Win his car & laser!',
    unlockHint: 'Win Basalt Cliffs Rev or pay $4,000',
  },
};

export type CareerWorldId = 'terra_prime' | 'luna_ix' | 'ares_iv' | 'kronos_v';

export interface CareerWorldSpec {
  id: CareerWorldId;
  code: string;
  name: string;
  designation: string;
  description: string;
  gravity: string;
  atmosphere: string;
  temperature: string;
  sectorsCount: number;
  threatLevel: number;
  unlocked: boolean;
  accentHex: string;
  hasRings?: boolean;
  hasMoon?: boolean;
}

export const CAREER_WORLDS: CareerWorldSpec[] = [
  {
    id: 'terra_prime',
    code: 'SYS-01',
    name: 'Terra Prime',
    designation: 'Terra Industrial Orbit',
    description:
      '15-stage Earth championship across industrial canyons, basalt cliffs, pine forests, cactus deserts, snowy peaks, foggy night cities & the 1v1 Final Boss duel.',
    gravity: '1.00 G',
    atmosphere: 'N₂ / O₂ Dense',
    temperature: '+18°C',
    sectorsCount: 15,
    threatLevel: 5,
    unlocked: true,
    accentHex: '#00f0ff',
    hasMoon: true,
  },
  {
    id: 'luna_ix',
    code: 'SYS-02',
    name: 'Luna-IX',
    designation: 'Orbital Crater Citadel',
    description:
      '19 double-length low-gravity lunar circuits across golden crater biodomes, orbital rail rings, He-3 refineries, polar ice craters, lava tubes, radar arrays & spaceports.',
    gravity: '0.60 G',
    atmosphere: 'Vacuum · Sealed',
    temperature: '-130°C',
    sectorsCount: 19,
    threatLevel: 5,
    unlocked: true,
    accentHex: '#f59e0b',
    hasRings: true,
    hasMoon: true,
  },
  {
    id: 'ares_iv',
    code: 'SYS-03',
    name: 'Ares IV',
    designation: 'Mars Forge Expanse',
    description:
      '16 giant non-overlapping Martian circuits (2.7×–3.3× Earth length) around the erupting Olympus caldera, glowing emerald biodomes, Marineris rift canyons, iron smelters, space-elevator spires & dry-ice polar mesas.',
    gravity: '0.82 G',
    atmosphere: 'CO₂ Thin',
    temperature: '-45°C',
    sectorsCount: 16,
    threatLevel: 5,
    unlocked: true,
    accentHex: '#f97316',
    hasRings: true,
    hasMoon: true,
  },
  {
    id: 'kronos_v',
    code: 'SYS-04',
    name: 'Kronos-V',
    designation: 'Apex Ringed Citadel',
    description:
      'Suspended orbital hyper-tracks weaving through crystalline ice rings above a raging storm giant.',
    gravity: '1.42 G',
    atmosphere: 'Plasma Storm',
    temperature: '-165°C',
    sectorsCount: 3,
    threatLevel: 5,
    unlocked: false,
    accentHex: '#a855f7',
    hasRings: true,
  },
];

export interface PlanetProgress {
  wins: number;
  bestPlace: number | null;
  races: number;
}

export type Language = 'en' | 'uk';

export interface SaveState {
  cash: number;
  wins: number;
  takedowns: number;
  selectedCar: CarId;
  unlockedCars: CarId[];
  selectedPlanet: PlanetId;
  unlockedPlanets: PlanetId[];
  selectedPaint: PaintId;
  unlockedPaints: PaintId[];
  selectedFrontWeapon: FrontWeaponId;
  unlockedFrontWeapons: FrontWeaponId[];
  selectedRearWeapon: RearWeaponId;
  unlockedRearWeapons: RearWeaponId[];
  upgrades: UpgradeLevels;
  pilotName: string;
  selectedContract: ContractId;
  contractsCompleted: number;
  planetProgress: Record<PlanetId, PlanetProgress>;
  defeatedBosses?: PlanetId[];
  bestTimes?: Partial<Record<PlanetId, number>>;
  claimedRewards?: string[];
  language: Language;
}

export function getPilotRank(wins: number, takedowns: number): { title: string; nextAt: number; score: number } {
  const score = wins * 3 + takedowns;
  if (score >= 45) return { title: 'Apex Warlord', nextAt: 45, score };
  if (score >= 28) return { title: 'Galactic Destroyer', nextAt: 45, score };
  if (score >= 16) return { title: 'Canyon Raider', nextAt: 28, score };
  if (score >= 6) return { title: 'Scrapyard Brawler', nextAt: 16, score };
  return { title: 'Rookie Contender', nextAt: 6, score };
}

export interface MinimapDot {
  x: number;
  y: number;
  isPlayer: boolean;
  color: string;
}

export interface AnnouncerCallout {
  id: number;
  text: string;
  subtext?: string;
  tone: 'gold' | 'cyan' | 'red' | 'emerald';
}

export interface StandingRow {
  name: string;
  isPlayer: boolean;
  isNemesis?: boolean;
  place: number;
  vehicle: string;
  hp: number;
  maxHp: number;
  respawning: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  planetId: PlanetId;
  planetName: string;
  isBossDuel?: boolean;
  bossName?: string;
  envBiome?: EnvironmentBiome;
  timeOfDay?: TimeOfDay;
  weather?: WeatherMode;
  place: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  countdown: number;
  cash: number;
  raceEarnings: number;
  prizeCash: number;
  playerWrecks: number;
  raceElapsedSec: number;
  speedKmh: number;
  gear: number;
  rpmRatio: number;
  hp: number;
  maxHp: number;
  nitro: number;
  jumpCharge: number; // 0..100
  empCharge: number; // 0..100
  driftCharge: number; // 0..100
  rockets: number;
  maxRockets: number;
  mines: number;
  maxMines: number;
  frontWeaponName: string;
  rearWeaponName: string;
  isDrifting: boolean;
  isBoosting: boolean;
  isMiniTurbo: boolean;
  isAirborne: boolean;
  wrongWay: boolean;
  wrongWayResetSec?: number;
  photoFinish: boolean;
  takedowns: number;
  strikePoints: number;
  chopperReady: boolean;
  chopperActive: 'none' | 'allied' | 'hostile' | 'police';
  cameraMode: CameraMode;
  musicTrackIdx: number;
  minimapPath: string;
  shortcutMinimapPaths?: string[];
  minimapDots: MinimapDot[];
  callout: AnnouncerCallout | null;
  bombAlert: { timer: number; dist: number; angleDeg: number } | null;
  threatAlert: {
    kind: 'siege_missile' | 'cluster_barrage' | 'artillery' | 'drone' | 'roadblock';
    dist: number;
    laneHint?: 'left' | 'right';
  } | null;
  trafficAlert?: {
    kind: 'reversing_truck' | 'excavator_work' | 'police_pursuit';
    dist: number;
    laneHint?: 'left' | 'right';
    activeCops?: number;
  } | null;
  routeChangerPrompt?: {
    kind: 'hangar' | 'overpass';
    dist: number;
  } | null;
  cinematic: {
    active: boolean;
    mode:
      | 'threat_intro'
      | 'threat_chase'
      | 'allied_strike'
      | 'impact_explosion'
      | 'abyss_fall'
      | 'wrecked'
      | 'victory'
      | 'artillery_deploy'
      | 'route_changer'
      | null;
    caption: string;
    tone: 'amber' | 'red' | 'cyan';
    autopilot?: boolean;
  };
  standings: StandingRow[];
}
