export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'raceFinish';

export type CarId =
  | 'dirt_devil'
  | 'marauder'
  | 'battle_trak'
  | 'air_blade'
  | 'havoc_titan'
  | 'selene_cyber'
  | 'omega_archon'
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
  | 'kronos_citadel_gate'
  | 'kronos_ice_ring'
  | 'kronos_storm_eye'
  | 'kronos_hyper_rail'
  | 'kronos_shipyard'
  | 'kronos_prism_spire'
  | 'kronos_turbine_deck'
  | 'kronos_void_arch'
  | 'kronos_sky_bridges'
  | 'kronos_frost_shard'
  | 'kronos_tesla_ridge'
  | 'kronos_golden_arc'
  | 'kronos_freight_bay'
  | 'kronos_crystal_vein'
  | 'kronos_storm_archon'
  | 'kronos_aurora_belt'
  | 'kronos_monolith_spire'
  | 'kronos_ion_maelstrom'
  | 'kronos_chrono_rail'
  | 'kronos_dreadnought_yard'
  | 'kronos_obsidian_prism'
  | 'kronos_vortex_stators'
  | 'kronos_eclipse_gate'
  | 'kronos_celestial_arch'
  | 'kronos_cryo_comet'
  | 'kronos_lightning_anvil'
  | 'kronos_solar_slingshot'
  | 'kronos_leviathan_dock'
  | 'kronos_starlight_vein'
  | 'kronos_magma_turbine'
  | 'kronos_nexus_abyss'
  | 'kronos_imperial_crown'
  | 'kronos_omega_sovereign'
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
  | 'terra_apex_boss'
  | 'aegir_ice_canyon';
export type PlanetBiomeTheme = 'terra' | 'luna' | 'mars' | 'kronos';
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
  | 'mars_polar'
  | 'kronos_citadel'
  | 'kronos_rings'
  | 'kronos_storm'
  | 'kronos_hyperrail'
  | 'kronos_dock'
  | 'kronos_prism'
  | 'kronos_turbine'
  | 'kronos_voidgate';
export type TimeOfDay = 'day' | 'dusk' | 'night';
export type WeatherMode = 'clear' | 'fog' | 'blizzard' | 'sandstorm';
export type CameraMode = 'third' | 'hood' | 'cockpit';
export type HullFinish = 'gloss' | 'metallic' | 'matte';

export type PaintId = 'crimson' | 'cobalt' | 'inferno' | 'toxic' | 'gold' | 'obsidian';
export type HeadlightId = 'halogen_oem' | 'rally_yellow' | 'xenon_hid' | 'led_pure' | 'laser_xenon';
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
  isBossCar?: boolean;
  unlockBossPlanetId?: PlanetId;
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
    hoverHeight: 0,
    showcaseZoom: 7.8,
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
    id: 'selene_cyber',
    name: 'Selene-Cyber',
    tagline: 'Luna-IX Boss cyberpunk hyper-interceptor with twin rear thrusters, cyan rim arcs & plasma blades',
    category: 'racer',
    isBossCar: true,
    unlockBossPlanetId: 'luna_citadel_boss',
    showcaseZoom: 7.3,
    price: 0,
    baseSpeed: 10,
    baseAccel: 9,
    baseHandling: 9,
    baseArmor: 8,
    maxSpeed: 74,
    accelForce: 60,
    turnRate: 3.15,
    maxHp: 195,
    hoverHeight: 0,
    defaultFrontWeapon: 'scatter',
  },
  {
    id: 'omega_archon',
    name: 'Omega-Archon',
    tagline: 'Final Boss hyper-behemoth forged in the Kronos-V voidgate with sovereign plasma armor',
    category: 'racer',
    isBossCar: true,
    unlockBossPlanetId: 'kronos_omega_sovereign',
    showcaseZoom: 7.4,
    price: 0,
    baseSpeed: 10,
    baseAccel: 10,
    baseHandling: 10,
    baseArmor: 10,
    maxSpeed: 76,
    accelForce: 62,
    turnRate: 3.2,
    maxHp: 210,
    hoverHeight: 0.76,
    defaultFrontWeapon: 'laser',
  },
  {
    id: 'spec_chopper',
    name: 'Apache Gunship',
    tagline: 'Twin-rotor tactical attack helicopter with nose cannon & laser targeting pod',
    category: 'special',
    showcaseZoom: 18.5,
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
    showcaseZoom: 17.8,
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
    showcaseZoom: 19.5,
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
    showcaseZoom: 19.0,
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
    showcaseZoom: 14.5,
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
    showcaseZoom: 8.4,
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
    showcaseZoom: 16.5,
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
    showcaseZoom: 15.8,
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
    showcaseZoom: 16.5,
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
    showcaseZoom: 14.2,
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
    showcaseZoom: 14.2,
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
    showcaseZoom: 14.2,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 5,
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
    laps: 5,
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
    laps: 5,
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
    laps: 5,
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
    laps: 5,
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
    laps: 6,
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
    laps: 6,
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
    laps: 6,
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
    laps: 6,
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
    id: 'aegir_ice_canyon',
    name: 'Aegir Ice Canyon',
    subtitle: 'Glacius-VII · Multi-Deck Crystal Gorge, Overpasses & Deep Cryo Haze',
    biomeTheme: 'terra',
    worldId: 'glacius_vii',
    envBiome: 'snow',
    timeOfDay: 'dusk',
    weather: 'blizzard',
    order: 1,
    gravityScale: 0.78,
    laps: 3,
    skyHex: 0x0b1f33,
    fogDensity: 0.0019,
    groundHex: 0x1e3a52,
    cliffHex: 0x0f2538,
    roadTintHex: 0x172433,
    accentHex: 0x38bdf8,
    prizeTable: [3600, 2100, 1200, 580],
    unlockPrice: 0,
    trackTrackIdx: 18,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    bossCarId: 'selene_cyber',
    bossPaintId: 'obsidian',
    bossRewardCarId: 'selene_cyber',
    bossRewardWeaponId: 'scatter',
    gravityScale: 0.56,
    laps: 5,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 3,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
    laps: 4,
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
  // =========================================================================
  // KRONOS-V — BATCH 1 (Stages 1–15 of 33) · Storm Gas Giant Hyper-Circuits
  // =========================================================================
  {
    id: 'kronos_citadel_gate',
    name: 'Citadel Crown Gate',
    subtitle: 'Kronos-V Stage 01 · CW · 4.0× Floating Gothic Citadel & Golden Dusk Skybridges',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_citadel',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 1,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x1e1136,
    fogDensity: 0.0009,
    groundHex: 0x261642,
    cliffHex: 0x180f2b,
    roadTintHex: 0x1d1a2a,
    accentHex: 0xfbbf24,
    prizeTable: [14000, 8400, 4800, 2200],
    unlockPrice: 0,
    trackTrackIdx: 60,
  },
  {
    id: 'kronos_ice_ring',
    name: 'Glacial Ring Arc',
    subtitle: 'Kronos-V Stage 02 · CCW · 4.0× Icy-Blue Planetary Ring Plane & Frost Asteroids',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_rings',
    timeOfDay: 'day',
    weather: 'clear',
    order: 2,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x12223d,
    fogDensity: 0.0008,
    groundHex: 0x1b3459,
    cliffHex: 0x0f1f3a,
    roadTintHex: 0x182132,
    accentHex: 0x38bdf8,
    prizeTable: [15000, 9000, 5200, 2400],
    unlockPrice: 12000,
    trackTrackIdx: 61,
  },
  {
    id: 'kronos_storm_eye',
    name: 'Storm Eye Vortex',
    subtitle: 'Kronos-V Stage 03 · CW · 3.8× Plunging Cyclone Bowl & Crackling Lightning Coils',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_storm',
    timeOfDay: 'night',
    weather: 'clear',
    order: 3,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x160a2e,
    fogDensity: 0.001,
    groundHex: 0x240f47,
    cliffHex: 0x130829,
    roadTintHex: 0x19152a,
    accentHex: 0xa855f7,
    prizeTable: [16200, 9600, 5600, 2600],
    unlockPrice: 13200,
    trackTrackIdx: 62,
  },
  {
    id: 'kronos_hyper_rail',
    name: 'Hyper-Rail Meridian',
    subtitle: 'Kronos-V Stage 04 · CCW · 3.9× Golden Orbital Accelerator & High-G Banked Arcs',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_hyperrail',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 4,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x26152f,
    fogDensity: 0.00085,
    groundHex: 0x381e30,
    cliffHex: 0x1f1021,
    roadTintHex: 0x1e1924,
    accentHex: 0xf59e0b,
    prizeTable: [17400, 10400, 6000, 2800],
    unlockPrice: 14500,
    trackTrackIdx: 63,
  },
  {
    id: 'kronos_shipyard',
    name: 'Cruiser Drydock Bay',
    subtitle: 'Kronos-V Stage 05 · CW · 3.9× Foggy Orbital Shipyard & Hovering Cyan Freighters',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_dock',
    timeOfDay: 'night',
    weather: 'fog',
    order: 5,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x0f182e,
    fogDensity: 0.0017,
    groundHex: 0x172440,
    cliffHex: 0x0c1426,
    roadTintHex: 0x161d2b,
    accentHex: 0x22d3ee,
    prizeTable: [18600, 11200, 6400, 3000],
    unlockPrice: 15800,
    trackTrackIdx: 64,
  },
  {
    id: 'kronos_prism_spire',
    name: 'Amethyst Prism Hex',
    subtitle: 'Kronos-V Stage 06 · CCW · 4.0× Faceted Quartz Jewel Circuit & Radiant Crystal Towers',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_prism',
    timeOfDay: 'day',
    weather: 'clear',
    order: 6,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x291547,
    fogDensity: 0.0008,
    groundHex: 0x3b1f63,
    cliffHex: 0x21113b,
    roadTintHex: 0x21192f,
    accentHex: 0xe879f9,
    prizeTable: [19800, 11900, 6800, 3200],
    unlockPrice: 17000,
    trackTrackIdx: 65,
  },
  {
    id: 'kronos_turbine_deck',
    name: 'Plasma Turbine Clover',
    subtitle: 'Kronos-V Stage 07 · CW · 4.1× Spinning Storm Stators & Amber Ion Dust Storm',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_turbine',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 7,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x2a1829,
    fogDensity: 0.00145,
    groundHex: 0x3d2236,
    cliffHex: 0x241320,
    roadTintHex: 0x221a24,
    accentHex: 0xfb923c,
    prizeTable: [21200, 12800, 7300, 3400],
    unlockPrice: 18400,
    trackTrackIdx: 66,
  },
  {
    id: 'kronos_void_arch',
    name: 'Void Gate Crescent',
    subtitle: 'Kronos-V Stage 08 · CCW · 3.8× Twin Monumental Portal Arches & +110m Sky Plunge',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_voidgate',
    timeOfDay: 'night',
    weather: 'clear',
    order: 8,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x100824,
    fogDensity: 0.00095,
    groundHex: 0x1d103d,
    cliffHex: 0x0e0621,
    roadTintHex: 0x171326,
    accentHex: 0xc084fc,
    prizeTable: [22600, 13600, 7800, 3600],
    unlockPrice: 19800,
    trackTrackIdx: 67,
  },
  {
    id: 'kronos_sky_bridges',
    name: 'Sovereign Skybridges',
    subtitle: 'Kronos-V Stage 09 · CCW · 4.1× Night Fog Double-Wing Viaducts Between Spires',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_citadel',
    timeOfDay: 'night',
    weather: 'fog',
    order: 9,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x18112e,
    fogDensity: 0.00175,
    groundHex: 0x261a45,
    cliffHex: 0x140d29,
    roadTintHex: 0x1a1728,
    accentHex: 0xfde047,
    prizeTable: [24000, 14400, 8300, 3900],
    unlockPrice: 21200,
    trackTrackIdx: 68,
  },
  {
    id: 'kronos_frost_shard',
    name: 'Frost Shard Blizzard',
    subtitle: 'Kronos-V Stage 10 · CW · 4.3× 5-Petal Crystal Asteroid Run in Heavy Ring Snow',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_rings',
    timeOfDay: 'dusk',
    weather: 'blizzard',
    order: 10,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x162447,
    fogDensity: 0.00155,
    groundHex: 0x223866,
    cliffHex: 0x121f3d,
    roadTintHex: 0x1a2236,
    accentHex: 0x7dd3fc,
    prizeTable: [25500, 15300, 8800, 4100],
    unlockPrice: 22800,
    trackTrackIdx: 69,
  },
  {
    id: 'kronos_tesla_ridge',
    name: 'Thunder Spine Ridge',
    subtitle: 'Kronos-V Stage 11 · CCW · 4.1× +108m Lightning Crest & Deep Cyclone Drop',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_storm',
    timeOfDay: 'night',
    weather: 'clear',
    order: 11,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x0e1330,
    fogDensity: 0.0009,
    groundHex: 0x1b214d,
    cliffHex: 0x0c1029,
    roadTintHex: 0x16192e,
    accentHex: 0x06b6d4,
    prizeTable: [27200, 16300, 9400, 4400],
    unlockPrice: 24500,
    trackTrackIdx: 70,
  },
  {
    id: 'kronos_golden_arc',
    name: 'Golden Ecliptic Oval',
    subtitle: 'Kronos-V Stage 12 · CW · 4.0× Sunlit Orbital Trajectory Rail & Mega Straights',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_hyperrail',
    timeOfDay: 'day',
    weather: 'clear',
    order: 12,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x2d1d3d,
    fogDensity: 0.00075,
    groundHex: 0x452a4a,
    cliffHex: 0x24142b,
    roadTintHex: 0x221b26,
    accentHex: 0xfacc15,
    prizeTable: [28800, 17300, 9900, 4700],
    unlockPrice: 26200,
    trackTrackIdx: 71,
  },
  {
    id: 'kronos_freight_bay',
    name: 'Freighter Trench Dock',
    subtitle: 'Kronos-V Stage 13 · CCW · 4.1× Rectangular Harbor Gantries & High Overpasses',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_dock',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 13,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x161a38,
    fogDensity: 0.00095,
    groundHex: 0x212952,
    cliffHex: 0x101530,
    roadTintHex: 0x181c2e,
    accentHex: 0x60a5fa,
    prizeTable: [30500, 18300, 10500, 5000],
    unlockPrice: 28000,
    trackTrackIdx: 72,
  },
  {
    id: 'kronos_crystal_vein',
    name: 'Iridescent Rift Vein',
    subtitle: 'Kronos-V Stage 14 · CW · 4.3× Mist-Shrouded Amethyst Canyon & 4-Bay Apexes',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_prism',
    timeOfDay: 'night',
    weather: 'fog',
    order: 14,
    gravityScale: 1.42,
    laps: 3,
    skyHex: 0x210d38,
    fogDensity: 0.0017,
    groundHex: 0x311452,
    cliffHex: 0x19092b,
    roadTintHex: 0x1f142c,
    accentHex: 0xf472b6,
    prizeTable: [32500, 19500, 11200, 5400],
    unlockPrice: 30000,
    trackTrackIdx: 73,
  },
  {
    id: 'kronos_storm_archon',
    name: 'Archon Crown · MID-BOSS',
    subtitle: '3-Lap 1v1 Sector Finale · 5.0× Sovereign Storm Citadel vs. AETHER-VORTEX!',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_voidgate',
    timeOfDay: 'night',
    weather: 'clear',
    order: 15,
    isBossDuel: true,
    bossName: 'AETHER-VORTEX',
    bossCarId: 'havoc_titan',
    bossPaintId: 'gold',
    bossRewardCarId: 'havoc_titan',
    bossRewardWeaponId: 'scatter',
    gravityScale: 1.42,
    laps: 4,
    skyHex: 0x140729,
    fogDensity: 0.00085,
    groundHex: 0x280d4d,
    cliffHex: 0x120526,
    roadTintHex: 0x1a1229,
    accentHex: 0xfbbf24,
    prizeTable: [55000, 22000, 0, 0],
    unlockPrice: 34000,
    trackTrackIdx: 74,
  },
  // =========================================================================
  // KRONOS-V — BATCH 2 (Stages 16–33 of 33) · Extreme Finale Hyper-Circuits
  // =========================================================================
  {
    id: 'kronos_aurora_belt',
    name: 'Aurora Belt Viaduct',
    subtitle: 'Kronos-V Stage 16 · CW · 4.2× Rapid 4→2→4 Ring Viaducts & Twin Split Chasms',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_rings',
    timeOfDay: 'night',
    weather: 'clear',
    order: 16,
    gravityScale: 1.44,
    laps: 3,
    skyHex: 0x0d1b38,
    fogDensity: 0.0008,
    groundHex: 0x162d59,
    cliffHex: 0x0b1630,
    roadTintHex: 0x162033,
    accentHex: 0x38bdf8,
    prizeTable: [36000, 21500, 12400, 6000],
    unlockPrice: 36000,
    trackTrackIdx: 75,
  },
  {
    id: 'kronos_monolith_spire',
    name: 'Monolith Spire Ascent',
    subtitle: 'Kronos-V Stage 17 · CCW · 4.3× +116m Foggy Gothic Climb & Laser Gate Gauntlet',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_citadel',
    timeOfDay: 'dusk',
    weather: 'fog',
    order: 17,
    gravityScale: 1.44,
    laps: 3,
    skyHex: 0x201338,
    fogDensity: 0.00165,
    groundHex: 0x2f1c52,
    cliffHex: 0x170d2b,
    roadTintHex: 0x1f182e,
    accentHex: 0xfbbf24,
    prizeTable: [38500, 23000, 13200, 6400],
    unlockPrice: 38000,
    trackTrackIdx: 76,
  },
  {
    id: 'kronos_ion_maelstrom',
    name: 'Ion Maelstrom Gauntlet',
    subtitle: 'Kronos-V Stage 18 · CW · 4.4× Blizzard Storm Squeeze, 3 Gaps & Fragile Decks',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_storm',
    timeOfDay: 'night',
    weather: 'blizzard',
    order: 18,
    gravityScale: 1.45,
    laps: 3,
    skyHex: 0x120a2c,
    fogDensity: 0.0015,
    groundHex: 0x21114a,
    cliffHex: 0x0f0724,
    roadTintHex: 0x18142b,
    accentHex: 0xa855f7,
    prizeTable: [41000, 24500, 14000, 6800],
    unlockPrice: 40000,
    trackTrackIdx: 77,
  },
  {
    id: 'kronos_chrono_rail',
    name: 'Chrono-Rail Accelerator',
    subtitle: 'Kronos-V Stage 19 · CCW · 4.3× 12-Pad Boost Speedway & Razor 2-Lane Apex',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_hyperrail',
    timeOfDay: 'day',
    weather: 'clear',
    order: 19,
    gravityScale: 1.45,
    laps: 3,
    skyHex: 0x2b1733,
    fogDensity: 0.00075,
    groundHex: 0x422138,
    cliffHex: 0x211020,
    roadTintHex: 0x221b26,
    accentHex: 0xf59e0b,
    prizeTable: [43500, 26000, 14800, 7200],
    unlockPrice: 42000,
    trackTrackIdx: 78,
  },
  {
    id: 'kronos_dreadnought_yard',
    name: 'Dreadnought Orbital Yard',
    subtitle: 'Kronos-V Stage 20 · CW · 4.5× Foggy Shipyard Maze & 3 Opposing Route Changers',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_dock',
    timeOfDay: 'night',
    weather: 'fog',
    order: 20,
    gravityScale: 1.45,
    laps: 3,
    skyHex: 0x0c162b,
    fogDensity: 0.0017,
    groundHex: 0x152545,
    cliffHex: 0x0a1224,
    roadTintHex: 0x151c2b,
    accentHex: 0x22d3ee,
    prizeTable: [46000, 27500, 15600, 7600],
    unlockPrice: 44000,
    trackTrackIdx: 79,
  },
  {
    id: 'kronos_obsidian_prism',
    name: 'Obsidian Prism Labyrinth',
    subtitle: 'Kronos-V Stage 21 · CCW · 4.5× 7-Facet Jewel Rhythm & Heavy Repulsor Traps',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_prism',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 21,
    gravityScale: 1.46,
    laps: 3,
    skyHex: 0x24103f,
    fogDensity: 0.00085,
    groundHex: 0x36185e,
    cliffHex: 0x1b0b33,
    roadTintHex: 0x1e152e,
    accentHex: 0xe879f9,
    prizeTable: [48500, 29000, 16500, 8000],
    unlockPrice: 46500,
    trackTrackIdx: 80,
  },
  {
    id: 'kronos_vortex_stators',
    name: 'Twin Vortex Stators',
    subtitle: 'Kronos-V Stage 22 · CW · 4.5× Ion Sandstorm Turbines & 4 Fragile Bridges',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_turbine',
    timeOfDay: 'night',
    weather: 'sandstorm',
    order: 22,
    gravityScale: 1.46,
    laps: 3,
    skyHex: 0x261421,
    fogDensity: 0.00155,
    groundHex: 0x3b1f2e,
    cliffHex: 0x21101a,
    roadTintHex: 0x201720,
    accentHex: 0xfb923c,
    prizeTable: [51000, 30500, 17400, 8400],
    unlockPrice: 49000,
    trackTrackIdx: 81,
  },
  {
    id: 'kronos_eclipse_gate',
    name: 'Eclipse Portal Run',
    subtitle: 'Kronos-V Stage 23 · CCW · 4.4× +162m Sky Plunge & Twin Full Launch Chasms',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_voidgate',
    timeOfDay: 'night',
    weather: 'clear',
    order: 23,
    gravityScale: 1.46,
    laps: 3,
    skyHex: 0x0e0621,
    fogDensity: 0.0009,
    groundHex: 0x1b0c3b,
    cliffHex: 0x0b051a,
    roadTintHex: 0x151124,
    accentHex: 0xc084fc,
    prizeTable: [54000, 32200, 18400, 8800],
    unlockPrice: 52000,
    trackTrackIdx: 82,
  },
  {
    id: 'kronos_celestial_arch',
    name: 'Celestial Sky-Citadel',
    subtitle: 'Kronos-V Stage 24 · CW · 4.6× Golden-Hour Viaducts & 3 Long Outer Bypasses',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_citadel',
    timeOfDay: 'day',
    weather: 'clear',
    order: 24,
    gravityScale: 1.46,
    laps: 3,
    skyHex: 0x2a1842,
    fogDensity: 0.00075,
    groundHex: 0x3d2361,
    cliffHex: 0x1e1133,
    roadTintHex: 0x211b2f,
    accentHex: 0xfde047,
    prizeTable: [57000, 34000, 19400, 9300],
    unlockPrice: 55000,
    trackTrackIdx: 83,
  },
  {
    id: 'kronos_cryo_comet',
    name: 'Cryo-Comet Ring Drift',
    subtitle: 'Kronos-V Stage 25 · CCW · 4.6× Heavy Blizzard Ice-Plane & Slick 2-Lane Ridges',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_rings',
    timeOfDay: 'dusk',
    weather: 'blizzard',
    order: 25,
    gravityScale: 1.47,
    laps: 3,
    skyHex: 0x142447,
    fogDensity: 0.0016,
    groundHex: 0x1f3666,
    cliffHex: 0x0f1c38,
    roadTintHex: 0x182236,
    accentHex: 0x7dd3fc,
    prizeTable: [60000, 35800, 20400, 9800],
    unlockPrice: 58000,
    trackTrackIdx: 84,
  },
  {
    id: 'kronos_lightning_anvil',
    name: 'Lightning Anvil Drop',
    subtitle: 'Kronos-V Stage 26 · CW · 4.6× +156m Roller-Coaster, 8 Ramps & 6 Plasma Gates',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_storm',
    timeOfDay: 'night',
    weather: 'clear',
    order: 26,
    gravityScale: 1.47,
    laps: 3,
    skyHex: 0x0b102b,
    fogDensity: 0.00088,
    groundHex: 0x161d4a,
    cliffHex: 0x090d24,
    roadTintHex: 0x14172b,
    accentHex: 0x06b6d4,
    prizeTable: [63500, 37800, 21600, 10400],
    unlockPrice: 61500,
    trackTrackIdx: 85,
  },
  {
    id: 'kronos_solar_slingshot',
    name: 'Solar Slingshot Ring',
    subtitle: 'Kronos-V Stage 27 · CCW · 4.6× 14-Pad Hyper-Oval & Twin Cliff Launches',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_hyperrail',
    timeOfDay: 'dusk',
    weather: 'clear',
    order: 27,
    gravityScale: 1.47,
    laps: 3,
    skyHex: 0x301b38,
    fogDensity: 0.00072,
    groundHex: 0x47284a,
    cliffHex: 0x241329,
    roadTintHex: 0x231b26,
    accentHex: 0xfacc15,
    prizeTable: [67000, 40000, 22800, 11000],
    unlockPrice: 65000,
    trackTrackIdx: 86,
  },
  {
    id: 'kronos_leviathan_dock',
    name: 'Leviathan Cargo Trench',
    subtitle: 'Kronos-V Stage 28 · CW · 4.8× Colossal Harbor, 3 Split Gaps & 4 Fragile Gantries',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_dock',
    timeOfDay: 'day',
    weather: 'fog',
    order: 28,
    gravityScale: 1.48,
    laps: 3,
    skyHex: 0x161d3b,
    fogDensity: 0.00165,
    groundHex: 0x212c59,
    cliffHex: 0x101630,
    roadTintHex: 0x191e30,
    accentHex: 0x60a5fa,
    prizeTable: [70500, 42200, 24000, 11600],
    unlockPrice: 68500,
    trackTrackIdx: 87,
  },
  {
    id: 'kronos_starlight_vein',
    name: 'Starlight Quartz Spire',
    subtitle: 'Kronos-V Stage 29 · CCW · 4.9× 6-Wing Jewel Cathedral & 11 Barrel Clusters',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_prism',
    timeOfDay: 'night',
    weather: 'clear',
    order: 29,
    gravityScale: 1.48,
    laps: 3,
    skyHex: 0x1f0b36,
    fogDensity: 0.00085,
    groundHex: 0x311254,
    cliffHex: 0x170829,
    roadTintHex: 0x1d132b,
    accentHex: 0xf472b6,
    prizeTable: [74500, 44500, 25400, 12200],
    unlockPrice: 72000,
    trackTrackIdx: 88,
  },
  {
    id: 'kronos_magma_turbine',
    name: 'Amber Storm Reactor',
    subtitle: 'Kronos-V Stage 30 · CW · 4.8× Sandstorm Gauntlet, 4 Fragile Decks & 7 Gates',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_turbine',
    timeOfDay: 'dusk',
    weather: 'sandstorm',
    order: 30,
    gravityScale: 1.49,
    laps: 3,
    skyHex: 0x2e1726,
    fogDensity: 0.0016,
    groundHex: 0x452232,
    cliffHex: 0x24101c,
    roadTintHex: 0x241920,
    accentHex: 0xf97316,
    prizeTable: [79000, 47000, 26800, 13000],
    unlockPrice: 76000,
    trackTrackIdx: 89,
  },
  {
    id: 'kronos_nexus_abyss',
    name: 'Nexus Abyss Crossing',
    subtitle: 'Kronos-V Stage 31 · CCW · 4.9× Foggy Void Endurance, 3 Gaps & 3 Route Changers',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_voidgate',
    timeOfDay: 'night',
    weather: 'fog',
    order: 31,
    gravityScale: 1.49,
    laps: 3,
    skyHex: 0x0d0720,
    fogDensity: 0.00175,
    groundHex: 0x1a0e3d,
    cliffHex: 0x0a051c,
    roadTintHex: 0x151126,
    accentHex: 0xa78bfa,
    prizeTable: [84000, 50000, 28500, 13800],
    unlockPrice: 80000,
    trackTrackIdx: 90,
  },
  {
    id: 'kronos_imperial_crown',
    name: 'Imperial Ring Gauntlet',
    subtitle: 'Kronos-V Stage 32 · CW · 5.2× Blizzard Championship Squeeze & 8 Plasma Gates',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_citadel',
    timeOfDay: 'night',
    weather: 'blizzard',
    order: 32,
    gravityScale: 1.5,
    laps: 3,
    skyHex: 0x160e33,
    fogDensity: 0.00145,
    groundHex: 0x261854,
    cliffHex: 0x120b2b,
    roadTintHex: 0x1a152b,
    accentHex: 0xfbbf24,
    prizeTable: [92000, 55000, 31000, 15000],
    unlockPrice: 86000,
    trackTrackIdx: 91,
  },
  {
    id: 'kronos_omega_sovereign',
    name: 'Omega Sovereign · FINAL BOSS',
    subtitle: '4-Lap 1v1 Grand Finale · 5.6× 6-Wing Storm Citadel vs. OMEGA-ARCHON!',
    biomeTheme: 'kronos',
    worldId: 'kronos_v',
    envBiome: 'kronos_voidgate',
    timeOfDay: 'night',
    weather: 'clear',
    order: 33,
    isBossDuel: true,
    bossName: 'OMEGA-ARCHON',
    bossCarId: 'omega_archon',
    bossPaintId: 'gold',
    bossRewardCarId: 'omega_archon',
    bossRewardWeaponId: 'laser',
    gravityScale: 1.5,
    laps: 5,
    skyHex: 0x100524,
    fogDensity: 0.0008,
    groundHex: 0x230a45,
    cliffHex: 0x0e041f,
    roadTintHex: 0x170f26,
    accentHex: 0xfde047,
    prizeTable: [120000, 48000, 0, 0],
    unlockPrice: 95000,
    trackTrackIdx: 92,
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
  { id: 'obsidian', name: 'Obsidian Black', primary: '#000000', accent: '#64748b', price: 0 },
  { id: 'crimson', name: 'Hellfire Red', primary: '#dc2626', accent: '#facc15', price: 0 },
  { id: 'cobalt', name: 'Electric Blue', primary: '#2563eb', accent: '#38bdf8', price: 320 },
  { id: 'inferno', name: 'Molten Orange', primary: '#ea580c', accent: '#fef08a', price: 480 },
  { id: 'toxic', name: 'Venom Green', primary: '#16a34a', accent: '#bef264', price: 650 },
  { id: 'gold', name: 'Champion Gold', primary: '#d97706', accent: '#ffffff', price: 1200 },
];

export interface HeadlightOption {
  id: HeadlightId;
  name: string;
  description: string;
  kelvin: number;
  price: number;
  swatchHex: string;
  leftHex: string;
  rightHex: string;
  spillHex: string;
  lensEmissiveHex: string;
  haloHex: string;
  fpTintHex: string;
  fpTintMix: number;
  spotScale: number;
  rangeScale: number;
}

export const HEADLIGHT_OPTIONS: HeadlightOption[] = [
  {
    id: 'halogen_oem',
    name: 'OEM Warm Halogen',
    description: 'Factory 3200K tungsten-halogen filaments (#FFF4E4) with soft asphalt contrast and zero surface washout.',
    kelvin: 3200,
    price: 0,
    swatchHex: '#fff4e4',
    leftHex: '#fff4e4',
    rightHex: '#ffe5bd',
    spillHex: '#fff0d8',
    lensEmissiveHex: '#fff4e4',
    haloHex: '#ffebd0',
    fpTintHex: '#fff4e4',
    fpTintMix: 0.35,
    spotScale: 0.94,
    rangeScale: 0.96,
  },
  {
    id: 'rally_yellow',
    name: 'Fog Amber 3000K',
    description: 'Endurance #FFB703 selective-amber optics engineered to cut through thick fog, blizzard mist, and gas-giant haze.',
    kelvin: 3000,
    price: 420,
    swatchHex: '#ffb703',
    leftHex: '#ffc226',
    rightHex: '#ffb703',
    spillHex: '#ffc538',
    lensEmissiveHex: '#ffc83d',
    haloHex: '#ffb703',
    fpTintHex: '#ffd875',
    fpTintMix: 0.16,
    spotScale: 0.98,
    rangeScale: 1.0,
  },
  {
    id: 'xenon_hid',
    name: 'Warm Bi-Xenon HID',
    description: 'High-lumen 4300K warm-xenon (#FFF4E4) arc projectors delivering extended lane reach while preserving road grain.',
    kelvin: 4300,
    price: 780,
    swatchHex: '#fff4e4',
    leftHex: '#fff7eb',
    rightHex: '#fff4e4',
    spillHex: '#fff6e9',
    lensEmissiveHex: '#fff9ef',
    haloHex: '#fff2de',
    fpTintHex: '#fff4e4',
    fpTintMix: 0.5,
    spotScale: 1.04,
    rangeScale: 1.06,
  },
  {
    id: 'led_pure',
    name: 'Moonlight Matrix LED',
    description: 'Precision 5500K moonlight-white (#D8E2DC) diode projectors with crisp ECE cutoff and uniform night carpet.',
    kelvin: 5500,
    price: 1150,
    swatchHex: '#d8e2dc',
    leftHex: '#e3ece7',
    rightHex: '#edf5f0',
    spillHex: '#d8e2dc',
    lensEmissiveHex: '#edf4f0',
    haloHex: '#d8e2dc',
    fpTintHex: '#fff4e4',
    fpTintMix: 0.58,
    spotScale: 1.02,
    rangeScale: 1.05,
  },
  {
    id: 'laser_xenon',
    name: 'Plasma-Laser 6500K',
    description: 'Retro-futuristic #00F5D4 plasma-cyan & #D8E2DC endurance laser beams with built-in hood-cam anti-glare limiter.',
    kelvin: 6500,
    price: 1650,
    swatchHex: '#00f5d4',
    leftHex: '#94fcf0',
    rightHex: '#d8e2dc',
    spillHex: '#7efbe9',
    lensEmissiveHex: '#5cfce6',
    haloHex: '#00f5d4',
    fpTintHex: '#e6fffb',
    fpTintMix: 0.45,
    spotScale: 1.06,
    rangeScale: 1.12,
  },
];

export function getHeadlightOption(id?: HeadlightId | string): HeadlightOption {
  return HEADLIGHT_OPTIONS.find((h) => h.id === id) ?? HEADLIGHT_OPTIONS[0];
}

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
  aegir_ice_canyon: {
    division: 'Glacius Stage 01',
    sectorCode: 'GLACIUS-01 · AEGIR GORGE',
    threatLevel: 4,
    bossName: 'Frost',
    hazardNote: 'Sweeping glacial rift circuit with towering cyan diamond spires, underpass decks & arctic haze',
    unlockHint: 'Unlocked Glacius-VII Starting Circuit',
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
  kronos_citadel_gate: {
    division: 'Kronos-V · Stage 01',
    sectorCode: 'KRV-01 · CITADEL GATE',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.0× CW crown viaduct through glowing gothic spires & golden dusk skybridges.',
    unlockHint: 'Unlocked from start',
  },
  kronos_ice_ring: {
    division: 'Kronos-V · Stage 02',
    sectorCode: 'KRV-02 · GLACIAL RING',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.0× CCW sweeping arc skimming icy-blue planetary ring crystals.',
    unlockHint: 'Win Citadel Gate or pay $12,000',
  },
  kronos_storm_eye: {
    division: 'Kronos-V · Stage 03',
    sectorCode: 'KRV-03 · STORM EYE',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '3.8× CW plunging vortex bowl framed by crackling cyan-violet lightning coils.',
    unlockHint: 'Win Glacial Ring or pay $13,200',
  },
  kronos_hyper_rail: {
    division: 'Kronos-V · Stage 04',
    sectorCode: 'KRV-04 · HYPER RAIL',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '3.9× CCW high-G golden orbital accelerator with banked twin straights.',
    unlockHint: 'Win Storm Eye or pay $14,500',
  },
  kronos_shipyard: {
    division: 'Kronos-V · Stage 05',
    sectorCode: 'KRV-05 · DRYDOCK BAY',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '3.9× CW night-fog orbital shipyard flanked by hovering cyan-thruster freighters.',
    unlockHint: 'Win Hyper Rail or pay $15,800',
  },
  kronos_prism_spire: {
    division: 'Kronos-V · Stage 06',
    sectorCode: 'KRV-06 · PRISM HEX',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.0× CCW crystalline amethyst hexagon with steep terraced climbs.',
    unlockHint: 'Win Drydock Bay or pay $17,000',
  },
  kronos_turbine_deck: {
    division: 'Kronos-V · Stage 07',
    sectorCode: 'KRV-07 · TURBINE CLOVER',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.1× CW 3-lobe clover weaving past massive spinning storm stators in dust storm.',
    unlockHint: 'Win Prism Hex or pay $18,400',
  },
  kronos_void_arch: {
    division: 'Kronos-V · Stage 08',
    sectorCode: 'KRV-08 · VOID CRESCENT',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '3.8× CCW monumental ring-gate cathedral with a jaw-dropping +110m plunge.',
    unlockHint: 'Win Turbine Clover or pay $19,800',
  },
  kronos_sky_bridges: {
    division: 'Kronos-V · Stage 09',
    sectorCode: 'KRV-09 · SKYBRIDGES',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.1× CCW foggy night viaduct diving between hovering golden-lit citadel towers.',
    unlockHint: 'Win Void Crescent or pay $21,200',
  },
  kronos_frost_shard: {
    division: 'Kronos-V · Stage 10',
    sectorCode: 'KRV-10 · FROST SHARD',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.3× CW 5-petal ice asteroid circuit inside a shimmering ring blizzard.',
    unlockHint: 'Win Skybridges or pay $22,800',
  },
  kronos_tesla_ridge: {
    division: 'Kronos-V · Stage 11',
    sectorCode: 'KRV-11 · THUNDER SPINE',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.1× CCW undulating thunder ridge peaking at +108m above the storm giant.',
    unlockHint: 'Win Frost Shard or pay $24,500',
  },
  kronos_golden_arc: {
    division: 'Kronos-V · Stage 12',
    sectorCode: 'KRV-12 · GOLDEN OVAL',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.0× CW ultra-fast ecliptic speedway aligned beneath the golden hyper-ring.',
    unlockHint: 'Win Thunder Spine or pay $26,200',
  },
  kronos_freight_bay: {
    division: 'Kronos-V · Stage 13',
    sectorCode: 'KRV-13 · FREIGHT TRENCH',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.1× CCW wide rectangular orbital harbor with soaring overpass dives.',
    unlockHint: 'Win Golden Oval or pay $28,000',
  },
  kronos_crystal_vein: {
    division: 'Kronos-V · Stage 14',
    sectorCode: 'KRV-14 · CRYSTAL RIFT',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.3× CW misty night quartz canyon featuring 4 dramatic sweeping apexes.',
    unlockHint: 'Win Freight Trench or pay $30,000',
  },
  kronos_storm_archon: {
    division: 'KRONOS MID-BOSS · 1v1',
    sectorCode: 'KRV-15 · ARCHON CROWN',
    threatLevel: 5,
    bossName: 'AETHER-VORTEX',
    hazardNote: '3-Lap 5.0× Sovereign Storm Citadel vs. Aether-Vortex (Gold Havoc Titan). Win his rig & scatter cannon!',
    unlockHint: 'Win Crystal Rift or pay $34,000',
  },
  kronos_aurora_belt: {
    division: 'Kronos-V · Stage 16',
    sectorCode: 'KRV-16 · AURORA BELT',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.2× CW rapid 4→2→4 lane shifts beneath icy rings with twin split chasms and 3 fragile decks.',
    unlockHint: 'Beat Aether-Vortex or pay $36,000',
  },
  kronos_monolith_spire: {
    division: 'Kronos-V · Stage 17',
    sectorCode: 'KRV-17 · MONOLITH SPIRE',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.3× CCW foggy dusk climb (+116m) featuring tight 2-lane spires and laser gate clusters.',
    unlockHint: 'Win Aurora Belt or pay $38,000',
  },
  kronos_ion_maelstrom: {
    division: 'Kronos-V · Stage 18',
    sectorCode: 'KRV-18 · ION MAELSTROM',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.4× CW blizzard cyclone squeeze with 3 staggered gaps and 3 collapsing bridges.',
    unlockHint: 'Win Monolith Spire or pay $40,000',
  },
  kronos_chrono_rail: {
    division: 'Kronos-V · Stage 19',
    sectorCode: 'KRV-19 · CHRONO RAIL',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.3× CCW 12-pad orbital boost speedway slamming into razor 2-lane apex chicanes.',
    unlockHint: 'Win Ion Maelstrom or pay $42,000',
  },
  kronos_dreadnought_yard: {
    division: 'Kronos-V · Stage 20',
    sectorCode: 'KRV-20 · DREADNOUGHT',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.5× CW foggy industrial maze with 3 opposing route changers and fragile dock gantries.',
    unlockHint: 'Win Chrono Rail or pay $44,000',
  },
  kronos_obsidian_prism: {
    division: 'Kronos-V · Stage 21',
    sectorCode: 'KRV-21 · OBSIDIAN PRISM',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.5× CCW 7-facet crystal labyrinth loaded with repulsors, oil slicks, and 3 shortcuts.',
    unlockHint: 'Win Dreadnought Yard or pay $46,500',
  },
  kronos_vortex_stators: {
    division: 'Kronos-V · Stage 22',
    sectorCode: 'KRV-22 · VORTEX STATORS',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.5× CW ion-storm turbine cauldron featuring 4 fragile sky-bridges and 3 chasms.',
    unlockHint: 'Win Obsidian Prism or pay $49,000',
  },
  kronos_eclipse_gate: {
    division: 'Kronos-V · Stage 23',
    sectorCode: 'KRV-23 · ECLIPSE GATE',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.4× CCW brutal +162m portal plunge with twin full-width launch chasms.',
    unlockHint: 'Win Vortex Stators or pay $52,000',
  },
  kronos_celestial_arch: {
    division: 'Kronos-V · Stage 24',
    sectorCode: 'KRV-24 · CELESTIAL ARCH',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.6× CW sunlit golden viaducts with 3 sweeping outer bypasses and alternating split jumps.',
    unlockHint: 'Win Eclipse Gate or pay $55,000',
  },
  kronos_cryo_comet: {
    division: 'Kronos-V · Stage 25',
    sectorCode: 'KRV-25 · CRYO COMET',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.6× CCW blinding ring blizzard with slick oil traps and narrow 2-lane ice ridges.',
    unlockHint: 'Win Celestial Arch or pay $58,000',
  },
  kronos_lightning_anvil: {
    division: 'Kronos-V · Stage 26',
    sectorCode: 'KRV-26 · LIGHTNING ANVIL',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.6× CW violent +156m storm roller-coaster armed with 8 ramps and 6 plasma gates.',
    unlockHint: 'Win Cryo Comet or pay $61,500',
  },
  kronos_solar_slingshot: {
    division: 'Kronos-V · Stage 27',
    sectorCode: 'KRV-27 · SOLAR SLINGSHOT',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.6× CCW hyper-speed mega-oval packing 14 boost pads and twin cliff launch gaps.',
    unlockHint: 'Win Lightning Anvil or pay $65,000',
  },
  kronos_leviathan_dock: {
    division: 'Kronos-V · Stage 28',
    sectorCode: 'KRV-28 · LEVIATHAN DOCK',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.8× CW foggy cargo trench with 3 split gaps, 4 fragile gantries, and 3 route changers.',
    unlockHint: 'Win Solar Slingshot or pay $68,500',
  },
  kronos_starlight_vein: {
    division: 'Kronos-V · Stage 29',
    sectorCode: 'KRV-29 · STARLIGHT VEIN',
    threatLevel: 5,
    bossName: 'Rip',
    hazardNote: '4.9× CCW 6-wing jeweled cathedral packed with 11 explosive barrel clusters and 3 fragile spans.',
    unlockHint: 'Win Leviathan Dock or pay $72,000',
  },
  kronos_magma_turbine: {
    division: 'Kronos-V · Stage 30',
    sectorCode: 'KRV-30 · AMBER REACTOR',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '4.8× CW amber sandstorm reactor combining 2-lane turbine bridges with 7 timed gates.',
    unlockHint: 'Win Starlight Vein or pay $76,000',
  },
  kronos_nexus_abyss: {
    division: 'Kronos-V · Stage 31',
    sectorCode: 'KRV-31 · NEXUS ABYSS',
    threatLevel: 5,
    bossName: 'Viper',
    hazardNote: '4.9× CCW foggy void endurance run with 3 staggered chasms, 4 fragile decks, and 3 route changers.',
    unlockHint: 'Win Amber Reactor or pay $80,000',
  },
  kronos_imperial_crown: {
    division: 'Kronos-V · Stage 32',
    sectorCode: 'KRV-32 · IMPERIAL CROWN',
    threatLevel: 5,
    bossName: 'Shredder',
    hazardNote: '5.2× CW pre-finale blizzard torture test: rapid 4→2 lane squeezes, 4 collapsing spans & 8 plasma gates.',
    unlockHint: 'Win Nexus Abyss or pay $86,000',
  },
  kronos_omega_sovereign: {
    division: 'FINAL BOSS · KRONOS-V',
    sectorCode: 'KRV-33 · OMEGA SOVEREIGN',
    threatLevel: 5,
    bossName: 'OMEGA-ARCHON',
    hazardNote: '4-Lap 5.6× Grand Finale 1v1 Citadel vs. OMEGA-ARCHON (Obsidian Havoc Titan). Win the Laser Cannon & $120k!',
    unlockHint: 'Win Imperial Crown or pay $95,000',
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

export type CareerWorldId = 'terra_prime' | 'glacius_vii' | 'luna_ix' | 'ares_iv' | 'kronos_v';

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
    id: 'glacius_vii',
    code: 'SYS-02',
    name: 'Glacius-VII',
    designation: 'Frozen Crystal Rift',
    description:
      'Low-gravity glacial ocean world carved by colossal glowing diamond-ice canyons, towering overpass viaducts & howling cryo-mist.',
    gravity: '0.78 G',
    atmosphere: 'Cryo-N₂ / Ice Haze',
    temperature: '-195°C',
    sectorsCount: 1,
    threatLevel: 4,
    unlocked: true,
    accentHex: '#38bdf8',
    hasRings: true,
    hasMoon: true,
  },
  {
    id: 'luna_ix',
    code: 'SYS-03',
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
    code: 'SYS-04',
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
    code: 'SYS-05',
    name: 'Kronos-V',
    designation: 'Apex Ringed Citadel',
    description:
      '15 colossal orbital hyper-tracks (3.8×–5.0× Earth, Wave 1 of 33) soaring past floating gothic citadels, icy crystal rings, lightning coils & golden hyper-rails above a raging storm giant.',
    gravity: '1.42 G',
    atmosphere: 'Plasma Storm',
    temperature: '-165°C',
    sectorsCount: 15,
    threatLevel: 5,
    unlocked: true,
    accentHex: '#a855f7',
    hasRings: true,
    hasMoon: true,
  },
];

export interface PlanetProgress {
  wins: number;
  bestPlace: number | null;
  races: number;
}

export type Language = 'en' | 'uk';

export const CAREER_WORLD_ORDER: CareerWorldId[] = ['terra_prime', 'glacius_vii', 'luna_ix', 'ares_iv', 'kronos_v'];

export function getNextCareerWorld(world: CareerWorldId): CareerWorldId | null {
  const idx = CAREER_WORLD_ORDER.indexOf(world);
  if (idx < 0 || idx >= CAREER_WORLD_ORDER.length - 1) return null;
  return CAREER_WORLD_ORDER[idx + 1];
}

export function getPrevCareerWorld(world: CareerWorldId): CareerWorldId | null {
  const idx = CAREER_WORLD_ORDER.indexOf(world);
  if (idx <= 0) return null;
  return CAREER_WORLD_ORDER[idx - 1];
}

export function getCareerWorldBossId(world: CareerWorldId): PlanetId | null {
  switch (world) {
    case 'terra_prime':
      return 'terra_apex_boss';
    case 'luna_ix':
      return 'luna_citadel_boss';
    case 'ares_iv':
      return 'ares_olympus_boss';
    case 'kronos_v':
      return 'kronos_omega_sovereign';
    default:
      return null;
  }
}

export function getCareerWorldProgress(
  world: CareerWorldId,
  saveState: Pick<SaveState, 'planetProgress' | 'defeatedBosses'>,
): { won: number; total: number; bossDefeated: boolean; complete: boolean } {
  const tracks = PLANETS.filter((p) => (p.worldId ?? 'terra_prime') === world);
  const won = tracks.filter((p) => (saveState.planetProgress[p.id]?.wins ?? 0) > 0).length;
  const bossId = getCareerWorldBossId(world);
  const bossDefeated = !!bossId && (saveState.defeatedBosses ?? []).includes(bossId);
  const complete = tracks.length > 0 && (won >= tracks.length || bossDefeated);
  return { won, total: tracks.length, bossDefeated, complete };
}

export function inferLaunchedWorlds(
  saveState: Pick<SaveState, 'launchedWorlds' | 'planetProgress' | 'defeatedBosses'>,
): CareerWorldId[] {
  const rawLaunched = new Set<CareerWorldId>(['terra_prime', ...(saveState.launchedWorlds ?? [])]);
  const validLaunched: CareerWorldId[] = ['terra_prime'];
  for (let i = 1; i < CAREER_WORLD_ORDER.length; i++) {
    const prevWorld = CAREER_WORLD_ORDER[i - 1];
    const world = CAREER_WORLD_ORDER[i];
    const prevProg = getCareerWorldProgress(prevWorld, saveState);
    if (!validLaunched.includes(prevWorld) || !prevProg.complete) {
      break;
    }
    const tracks = PLANETS.filter((p) => (p.worldId ?? 'terra_prime') === world);
    const hasProgress = tracks.some((p) => {
      const prog = saveState.planetProgress?.[p.id];
      return (prog?.wins ?? 0) > 0 || (prog?.races ?? 0) > 0;
    });
    if (rawLaunched.has(world) || hasProgress) {
      validLaunched.push(world);
    } else {
      break;
    }
  }
  return validLaunched;
}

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
  hullFinish?: HullFinish;
  selectedHeadlight?: HeadlightId;
  unlockedHeadlights?: HeadlightId[];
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
  launchedWorlds?: CareerWorldId[];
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

export interface PoliceBoxInHud {
  state: 'pursuit' | 'forming' | 'clamp' | 'regroup';
  boxPhase: 0 | 1 | 2 | 3;
  arrestPct: number;
  overheatPct: number;
  rearTireWearPct: number;
  evadePct?: number;
  blackoutActive?: boolean;
  hasAnchor: boolean;
  hasLeft: boolean;
  hasRight: boolean;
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
  rearThreatActive?: boolean;
  rearKillcam?: {
    active: boolean;
    phase: 'approach' | 'impact' | 'return';
    label: string;
    isAerial?: boolean;
  };
  musicTrackIdx: number;
  minimapPath: string;
  shortcutMinimapPaths?: string[];
  minimapDots: MinimapDot[];
  playerHeadingRad?: number;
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
  policeBoxIn?: PoliceBoxInHud | null;
  pursuitTension?: {
    intensity: number;
    kind: 'cop' | 'chopper' | 'both';
  } | null;
  routeChangerPrompt?: {
    kind: 'hangar' | 'overpass';
    dist: number;
    targetKind?: 'vehicle' | 'chopper' | 'station' | 'building' | 'lunar_tower' | 'mars_cliff';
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
      | 'chopper_takedown'
      | null;
    caption: string;
    tone: 'amber' | 'red' | 'cyan';
    autopilot?: boolean;
  };
  titleIntro?: {
    active: boolean;
    sceneIndex: number;
    progress: number;
    blackAlpha: number;
    titleText: string;
    subtitleText: string;
    awaitingEnter?: boolean;
  };
  standings: StandingRow[];
}

export interface MenuBackdropOption {
  id: PlanetId;
  shortUk: string;
  shortEn: string;
  labelUk: string;
  labelEn: string;
  accent: string;
  isDefault?: boolean;
  /** Future hook: dedicated opening cutscene preset bound to this menu backdrop (not yet active) */
  introCutsceneId?: string;
  /** Future hook: backdrop planet used during the opening cutscene (defaults to Terra Prime) */
  introBackdropPlanetId?: PlanetId;
}

export const MENU_BACKDROP_STORAGE_KEY = 'metal_racing_menu_backdrop_v1';
export const DEFAULT_INTRO_CUTSCENE_PLANET_ID: PlanetId = 'terra_apex_boss';

/**
 * Resolves the planet backdrop for the opening intro cutscene.
 * Currently decoupled from the Main Menu backdrop selector and locked to
 * `terra_apex_boss` until custom per-planet intro cutscenes are wired in.
 */
export function resolveIntroCutscenePlanetId(_menuBackdropId?: PlanetId): PlanetId {
  return DEFAULT_INTRO_CUTSCENE_PLANET_ID;
}

export const MENU_BACKDROP_OPTIONS: MenuBackdropOption[] = [
  {
    id: 'terra_apex_boss',
    shortUk: 'Terra',
    shortEn: 'Terra',
    labelUk: 'Terra · Нічне місто',
    labelEn: 'Terra · Night City',
    accent: '#22d3ee',
    isDefault: true,
    introCutsceneId: 'terra_night_city_default',
    introBackdropPlanetId: 'terra_apex_boss',
  },
  {
    id: 'chem_vi',
    shortUk: 'Chem VI',
    shortEn: 'Chem VI',
    labelUk: 'Terra · Chem VI',
    labelEn: 'Terra · Chem VI',
    accent: '#f97316',
  },
  {
    id: 'new_mojave',
    shortUk: 'Olympus',
    shortEn: 'Olympus',
    labelUk: 'Ares IV · Olympus Caldera',
    labelEn: 'Ares IV · Olympus Caldera',
    accent: '#f97316',
  },
  {
    id: 'phobos_plains_rev',
    shortUk: 'Phobos Rev',
    shortEn: 'Phobos Rev',
    labelUk: 'Ares IV · Phobos Plains · Rev',
    labelEn: 'Ares IV · Phobos Plains · Rev',
    accent: '#f59e0b',
  },
  {
    id: 'aegir_ice_canyon',
    shortUk: 'Glacius',
    shortEn: 'Glacius',
    labelUk: 'Glacius-VII · Крижаний сектор',
    labelEn: 'Glacius-VII · Ice Sector',
    accent: '#38bdf8',
  },
  {
    id: 'luna_citadel_boss',
    shortUk: 'Luna-IX',
    shortEn: 'Luna-IX',
    labelUk: 'Luna-IX · Затемнення',
    labelEn: 'Luna-IX · Eclipse',
    accent: '#c084fc',
  },
  {
    id: 'kronos_citadel_gate',
    shortUk: 'Kronos-V',
    shortEn: 'Kronos-V',
    labelUk: 'Kronos-V · Брама Цитаделі',
    labelEn: 'Kronos-V · Citadel Gate',
    accent: '#fbbf24',
  },
];

export function loadMenuBackdropPlanetId(): PlanetId {
  try {
    const raw = localStorage.getItem(MENU_BACKDROP_STORAGE_KEY);
    if (raw && MENU_BACKDROP_OPTIONS.some((opt) => opt.id === raw)) {
      return raw as PlanetId;
    }
  } catch {
    // ignore storage errors
  }
  return 'terra_apex_boss';
}

export function saveMenuBackdropPlanetId(planetId: PlanetId): void {
  try {
    localStorage.setItem(MENU_BACKDROP_STORAGE_KEY, planetId);
  } catch {
    // ignore storage errors
  }
}

