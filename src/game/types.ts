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
  | 'new_mojave'
  | 'rust_gorge'
  | 'cryo_spire'
  | 'obsidian_core';
export type PlanetBiomeTheme = 'terra' | 'luna' | 'mars';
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
    id: 'luna_crater',
    name: 'Luna Crater Base',
    subtitle: 'Low-G Lunar Outpost · Regolith Craters, Mega Jumps & Orbital Dropships',
    biomeTheme: 'luna',
    gravityScale: 0.6,
    laps: 3,
    skyHex: 0x040712,
    fogDensity: 0.0011,
    groundHex: 0x64748b,
    cliffHex: 0x334155,
    roadTintHex: 0x1e293b,
    accentHex: 0x38bdf8,
    prizeTable: [2000, 1200, 680, 310],
    unlockPrice: 0,
    trackTrackIdx: 2,
  },
  {
    id: 'new_mojave',
    name: 'New Mojave',
    subtitle: 'Mars Forge Caldera · Red Canyon Lava Chasms, Banking & Mega Ramps',
    biomeTheme: 'mars',
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x220c14,
    fogDensity: 0.0019,
    groundHex: 0x4f211c,
    cliffHex: 0x2b1214,
    roadTintHex: 0x2a1f24,
    accentHex: 0xf43f5e,
    prizeTable: [2400, 1450, 820, 380],
    unlockPrice: 1200,
    trackTrackIdx: 3,
  },
  {
    id: 'rust_gorge',
    name: 'Rust Gorge',
    subtitle: 'Terra Foundry Span · Variable Lanes, Broken Bridges & Shortcuts',
    biomeTheme: 'terra',
    gravityScale: 1.0,
    laps: 3,
    skyHex: 0x1b1711,
    fogDensity: 0.0018,
    groundHex: 0x573b1d,
    cliffHex: 0x332417,
    roadTintHex: 0x2d2b26,
    accentHex: 0xf97316,
    prizeTable: [2900, 1750, 980, 460],
    unlockPrice: 1800,
    trackTrackIdx: 4,
  },
  {
    id: 'cryo_spire',
    name: 'Cryo Spire',
    subtitle: 'Terra Glacier Pass · Collapsing Ice Decks, Abyss Gaps & Bypasses',
    biomeTheme: 'terra',
    gravityScale: 0.96,
    laps: 3,
    skyHex: 0x09192b,
    fogDensity: 0.0018,
    groundHex: 0xa5d8ff,
    cliffHex: 0x2c4a6b,
    roadTintHex: 0x1e2e46,
    accentHex: 0x22d3ee,
    prizeTable: [3500, 2100, 1180, 560],
    unlockPrice: 2500,
    trackTrackIdx: 5,
  },
  {
    id: 'obsidian_core',
    name: 'Obsidian Core',
    subtitle: 'Mars Reactor Ring · Fragile Overpasses, Chasm Jumps & Canyon Cuts',
    biomeTheme: 'mars',
    gravityScale: 0.82,
    laps: 3,
    skyHex: 0x1a0814,
    fogDensity: 0.0019,
    groundHex: 0x2b1523,
    cliffHex: 0x170b15,
    roadTintHex: 0x251b28,
    accentHex: 0xec4899,
    prizeTable: [4500, 2700, 1500, 720],
    unlockPrice: 3400,
    trackTrackIdx: 6,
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
    division: 'Lunar Division',
    sectorCode: 'SECTOR 03 · LUNA CRATER BASE',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: '0.60G low-gravity mega jumps, 8x8 cargo rovers, mining harvesters & dropships',
    unlockHint: 'Open Lunar Sector',
  },
  new_mojave: {
    division: 'Mars Forge League',
    sectorCode: 'SECTOR 04 · NEW MOJAVE',
    threatLevel: 4,
    bossName: 'Viper',
    hazardNote: '0.82G red caldera chasms, tilt-jet gunships & mega ramps',
    unlockHint: 'Requires $1,200 License Fee',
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
    division: 'Omega Championship',
    sectorCode: 'SECTOR 07 · OBSIDIAN CORE',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '0.82G magma abyss launch ramps, unstable decks & high-speed reactor cuts',
    unlockHint: 'Requires $3,400 License Fee',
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
      'Industrial Earth-class frontier featuring Chem VI, Drakonis, Rust Gorge & Cryo Spire with combat choppers, semi-trucks & excavators.',
    gravity: '1.00 G',
    atmosphere: 'N₂ / O₂ Dense',
    temperature: '+18°C',
    sectorsCount: 4,
    threatLevel: 4,
    unlocked: true,
    accentHex: '#00f0ff',
    hasMoon: true,
  },
  {
    id: 'luna_ix',
    code: 'SYS-02',
    name: 'Luna-IX',
    designation: 'Luna Crater Base',
    description:
      '0.60G low-gravity regolith circuit patrolled by orbital dropships, 8x8 lunar cargo rovers & laser mining harvesters.',
    gravity: '0.60 G',
    atmosphere: 'Vacuum · Sealed',
    temperature: '-130°C',
    sectorsCount: 1,
    threatLevel: 4,
    unlocked: true,
    accentHex: '#38bdf8',
  },
  {
    id: 'ares_iv',
    code: 'SYS-03',
    name: 'Ares IV',
    designation: 'Mars Forge Expanse',
    description:
      '0.82G crimson forge canyons (New Mojave & Obsidian Core) guarded by tilt-jet gunships, armored ore haulers & trench cutters.',
    gravity: '0.82 G',
    atmosphere: 'CO₂ Thin',
    temperature: '-45°C',
    sectorsCount: 2,
    threatLevel: 5,
    unlocked: true,
    accentHex: '#f97316',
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
