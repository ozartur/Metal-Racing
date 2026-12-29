import { CarId, FrontWeaponId, Language } from './types';
import { getVehicleHandlingProfile } from './vehiclePhysics';
import { getDefaultIntroCutsceneMuted } from './introAudioPolicy';

// Multi-Track MP3 Music Player + Sample-Driven Engine & Combat Audio Engine

export interface MusicTrackInfo {
  name: string;
  src: string;
}

export const MENU_MUSIC_TRACK: MusicTrackInfo = {
  name: 'Сталь палає v2',
  src: '/assets/aistudio/_____________2_34241124.mp3',
};

export const INTRO_MUSIC_TRACK: MusicTrackInfo = {
  name: 'Тисни, рви',
  src: '/assets/aistudio/__________5bfb503c.mp3',
};

export const RACE_MUSIC_TRACKS: MusicTrackInfo[] = [
  {
    name: 'Пали не чекай',
    src: '/assets/aistudio/______________a606b564.mp3',
  },
  {
    name: 'Сталь палає v2',
    src: '/assets/aistudio/_____________2_34241124.mp3',
  },
  {
    name: 'За межею червоного',
    src: '/assets/aistudio/___________________0d3529b1.mp3',
  },
  {
    name: 'Межа витривалості',
    src: '/assets/aistudio/__________________03ddeff6.mp3',
  },
  {
    name: 'Будівничі вогню',
    src: '/assets/aistudio/________________8ba4c068.mp3',
  },
  {
    name: 'Тисни, рви',
    src: '/assets/aistudio/__________5bfb503c.mp3',
  },
  {
    name: 'Залізна кров',
    src: '/assets/aistudio/_____________3913777e.mp3',
  },
  {
    name: 'Сталь у твоїх очах',
    src: '/assets/aistudio/___________________bcda9d90.mp3',
  },
  {
    name: 'Тисни на газ',
    src: '/assets/aistudio/_____________a069a599.mp3',
  },
  {
    name: 'Вогонь на фініші',
    src: '/assets/aistudio/_________________bc425293.mp3',
  },
  {
    name: 'Поза зоною кривди',
    src: '/assets/aistudio/__________________58dba883.mp3',
  },
  {
    name: 'Вогняна межа',
    src: '/assets/aistudio/_____________fbb87b97.mp3',
  },
  {
    name: 'Траєкторія металу',
    src: '/assets/aistudio/__________________6343cc51.mp3',
  },
  {
    name: 'Розриваємо горизонт',
    src: '/assets/aistudio/____________________5efba115.mp3',
  },
  {
    name: 'Автострадний ад',
    src: '/assets/aistudio/________________43f4bd34.mp3',
  },
  {
    name: 'Рев залізних доріг',
    src: '/assets/aistudio/___________________ee6cabf9.mp3',
  },
  {
    name: 'Архітектори швидкості',
    src: '/assets/aistudio/______________________b882d111.mp3',
  },
  {
    name: 'Асфальт плавиться',
    src: '/assets/aistudio/__________________41438714.mp3',
  },
  {
    name: 'Вище богів',
    src: '/assets/aistudio/___________12d6f550.mp3',
  },
  {
    name: 'Метал і плоть',
    src: '/assets/aistudio/______________677b4914.mp3',
  },
  {
    name: 'На межі зламу',
    src: '/assets/aistudio/______________1c1c3e8d.mp3',
  },
  {
    name: 'Палкий океан',
    src: '/assets/aistudio/_____________2592ca0b.mp3',
  },
  {
    name: 'Tear Down the Artificial Gods',
    src: '/assets/aistudio/Tear_Down_the_Artificial_Gods_f1ccba77.mp3',
  },
  {
    name: 'Where The Metal Ends',
    src: '/assets/aistudio/Where_The_Metal_Ends_901815b4.mp3',
  },
  {
    name: 'Extreme Rock Inspiration',
    src: '/assets/aistudio/moodmode-extreme-rock-inspiration-165380_a16d5bcb.mp3',
  },
  {
    name: 'Charged Adrenaline Action',
    src: '/assets/aistudio/moodmode-charged-adrenaline-action-165362_94c5976f.mp3',
  },
  {
    name: 'Sport Action Rock',
    src: '/assets/aistudio/moodmode-sport-action-rockshort-165423_ded73c20.mp3',
  },
  {
    name: 'The Beast In My Head',
    src: '/assets/aistudio/brightestavenue-the-beast-in-my-head-155364_aa075f9e.mp3',
  },
  {
    name: 'Action Rock Trailer',
    src: '/assets/aistudio/rocknstock-powerful-action-rock-trailer-178442_d606b7ed.mp3',
  },
  {
    name: 'Powerful Metal Action',
    src: '/assets/aistudio/strawberry_candy-action-music-powerful-metal-651391_df51d3f8.mp3',
  },
  {
    name: 'Thrash Metal',
    src: '/assets/aistudio/alex-morgan-thrash-metal-591343_db4e3a7b.mp3',
  },
  {
    name: 'Sport Intense Metal',
    src: '/assets/aistudio/strawberry_candy-sport-intense-metal-fast-and-strong-622134_47ca495f.mp3',
  },
  {
    name: 'Burning Up Heavy Metal',
    src: '/assets/aistudio/strawberry_candy-action-heavy-metal-burning-up-640297_0cf87018.mp3',
  },
  {
    name: 'Angry Maiden Nu-Metal',
    src: '/assets/aistudio/nickpanek-angry-maiden-nu-metal-flute-instrumental-391312_a51d1e19.mp3',
  },
  {
    name: 'Blood Ascendant Metal',
    src: '/assets/aistudio/davidjbarrios-epic-boss-battle-instrumental-metal-quotblood-ascendantquot-515739_ba063d70.mp3',
  },
  {
    name: 'Coffee First Grunge Metal',
    src: '/assets/aistudio/nickpanek-coffee-first-heavy-grunge-metal-instrumental-391308_deb6f515.mp3',
  },
  {
    name: 'Affliction Heavy Metal',
    src: '/assets/aistudio/strawberry_candy-intense-heavy-metal-affliction-582060_9e47f9ac.mp3',
  },
  {
    name: 'Alternative Metal Macfly',
    src: '/assets/aistudio/williamsmyname-altenative-metal-macfly-588662_f6384a1c.mp3',
  },
  {
    name: 'Epic Metal Trailer',
    src: '/assets/aistudio/alec_koff-epic-metal-trailer-484518_3664443f.mp3',
  },
  {
    name: 'Biker Metal',
    src: '/assets/aistudio/the_mountain-biker-metal-158055_0f880da4.mp3',
  },
  {
    name: 'Metal Dark Matter',
    src: '/assets/aistudio/alexgrohl-metal-dark-matter-111451_ad975a03.mp3',
  },
  {
    name: 'Industrial Metal',
    src: '/assets/aistudio/mrclaps-industrial-487142_0a5c978c.mp3',
  },
  {
    name: 'Epic Cyber Rock Industrial',
    src: '/assets/aistudio/alec_koff-epic-cyber-rock-industrial-metal-493403_f3af65d5.mp3',
  },
  {
    name: 'Heavy Industrial Metal',
    src: '/assets/aistudio/331music-industrial-metal-603036_210a9e6c.mp3',
  },
  {
    name: 'Intense Industrial Nu-Metal',
    src: '/assets/aistudio/nickpanek-intense-industrial-nu-metal-instrumental-263374_7d4e28a0.mp3',
  },
  {
    name: 'Socrates Mode Nu-Thrash',
    src: '/assets/aistudio/nickpanek-aggressive-nu-thrash-metal-instrumental-socrates-mode-472080_7dcf1cee.mp3',
  },
  {
    name: 'Heavy Drag Nu-Metal',
    src: '/assets/aistudio/nickpanek-heavy-drag-mid-tempo-nu-metal-instrumental-379674_d1ece7b9.mp3',
  },
  {
    name: 'Rebelexe Thrash Nu-Metal',
    src: '/assets/aistudio/nickpanek-rebelexe-thrash-amp-nu-metal-fusion-328434_4f753fd5.mp3',
  },
  {
    name: 'Subsonic Chaos Nu-Metal',
    src: '/assets/aistudio/nickpanek-subsonic-chaos-aggressive-nu-metal-core-with-turntable-scratches-403034_c75760b3.mp3',
  },
  {
    name: 'Heavy Groove Nu-Metal',
    src: '/assets/aistudio/alec_koff-heavy-groove-nu-metal-493405_a6ff4d68.mp3',
  },
  {
    name: 'Nu-Metal Overdrive',
    src: '/assets/aistudio/audiodollar-nu-metal-476156_9f83acdf.mp3',
  },
];

export const GARAGE_MUSIC_TRACK: MusicTrackInfo = {
  name: 'Garage Pit Rap-Metal',
  src: '/assets/aistudio/yegorr-angry-aggressive-heavy-nu-metal-hip-hop-649962_4d80338a.mp3',
};

export const VICTORY_MUSIC_TRACKS: MusicTrackInfo[] = [
  {
    name: 'Victory Industrial Metalcore',
    src: '/assets/aistudio/farran_ez-industrial-metalcore-background-music-30s-506271_b088d217.mp3',
  },
];

const MENU_TRACK_IDX = -1;
const VICTORY_TRACK_IDX = -2;
const GARAGE_TRACK_IDX = -3;
const INTRO_TRACK_IDX = -4;
const MENU_THEME_STORAGE_KEY = 'metal_racing_menu_theme_idx_v1';
const MUSIC_VOLUME = 0.42;
const SFX_VOLUME = 0.34;

export interface SelectableMusicTrack {
  idx: number;
  name: string;
  isDefault?: boolean;
  group: 'menu' | 'race' | 'garage' | 'victory';
}

function loadSavedMenuThemeIdx(): number {
  try {
    const raw = localStorage.getItem(MENU_THEME_STORAGE_KEY);
    if (raw === null) return MENU_TRACK_IDX;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed)) return MENU_TRACK_IDX;
    if (parsed === MENU_TRACK_IDX || parsed === GARAGE_TRACK_IDX || parsed === VICTORY_TRACK_IDX) {
      return parsed;
    }
    if (parsed >= 0 && parsed < RACE_MUSIC_TRACKS.length) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return MENU_TRACK_IDX;
}

const MISSILE_FIRE_SFX_SRC = '/assets/aistudio/voicebosch-missile-explosion-168600_0c71f1c1.mp3';
const CAR_HIT_EXPLOSION_SFX_SRC = '/assets/aistudio/dragon-studio-massive-explosion-3-397984_b2063ffe.mp3';

const ENGINE_IGNITION_SFX_SRC = '/assets/aistudio/soumages-car-engine-335601_4a663945.mp3';
const ENGINE_ROAR_SFX_SRC = '/assets/aistudio/dragon-studio-car-engine-roaring-376881_530f41c1.mp3';
const CAR_PASSBY_STREET_SFX_SRC = '/assets/aistudio/dragon-studio-car-engine-372477_e88301a9.mp3';
const CAR_PASSBY_RACE_SFX_SRC = '/assets/aistudio/soundreality-race-care-151963_2000df37.mp3';
const NITRO_ACTIVATION_SFX_SRC = '/assets/aistudio/freesound_community-nitro-activation-48077_411910c0.mp3';
const DRIFT_ENTRY_SFX_SRC = '/assets/aistudio/poorartistt-car-drift-sound-effect-type-1-406997_7ff0ac25.mp3';
const DRIFT_SQUEAL_SFX_SRC = '/assets/aistudio/olenchic--110063_41f8ab1b.mp3';
const GRAVEL_SLOW_DRIVE_SFX_SRC =
  '/assets/aistudio/VEHCar_Various_Driving_at_Slow_Speed_15_06_SNDBTS_CRS-MMM_01665a3a.ogg';
const GRAVEL_SKID_LEFT_SFX_SRC =
  '/assets/aistudio/VEHSkid_Tire_Skids_on_Gravel_15_06_SNDBTS_CRS-MMM_Mono_Left_8443bc46.ogg';
const GRAVEL_SKID_RIGHT_SFX_SRC =
  '/assets/aistudio/VEHSkid_Tire_Skids_on_Gravel_15_06_SNDBTS_CRS-MMM_Mono_Right_711a3300.ogg';
const GRAVEL_SKID_STEREO_SFX_SRC =
  '/assets/aistudio/VEHSkid_Tire_Skids_on_Gravel_15_06_SNDBTS_CRS-MMM_Stereo_8e1636be.ogg';

interface GravelSkidTake {
  offset: number;
  dur: number;
  gain: number;
  rateMin: number;
  rateMax: number;
}

// 5 distinct rhythmic takes sliced from the trimmed 5.69s gravel skid recording
const GRAVEL_SKID_TAKES: readonly GravelSkidTake[] = [
  { offset: 0.02, dur: 0.72, gain: 0.96, rateMin: 0.95, rateMax: 1.06 }, // punchy opening burst
  { offset: 0.56, dur: 1.32, gain: 0.90, rateMin: 0.94, rateMax: 1.08 }, // gritty slide-in
  { offset: 1.98, dur: 1.24, gain: 0.94, rateMin: 0.92, rateMax: 1.06 }, // steady mid gravel drift
  { offset: 3.12, dur: 1.18, gain: 0.98, rateMin: 0.93, rateMax: 1.07 }, // rising gravel grind
  { offset: 4.02, dur: 1.60, gain: 1.08, rateMin: 0.91, rateMax: 1.04 }, // heavy aggressive climax
];
const LANDING_SLAM_SFX_SRC = '/assets/aistudio/universfield-heavy-object-falling-291096_138f1f71.mp3';
const CAR_COLLISION_SFX_SRC = '/assets/aistudio/u_mgq59j5ayf-sound-effect-car-crash-394903_d028500d.mp3';
const WALL_CRASH_SFX_SRC = '/assets/aistudio/rsf_studios-car-crash-swerving-and-crash-592672_3818bbb7.mp3';
const METAL_SCRAPE_SFX_SRC = '/assets/aistudio/kai_audio-metal-scrape-478042_2e5e76f7.mp3';
const BIG_EXPLOSION_SFX_SRC = '/assets/aistudio/kave_msri-big-explosion-sfx-369789_fbb38724.mp3';
const TRAP_DROP_SFX_SRC = '/assets/aistudio/freesound_community-clank1-91862_e8d29b11.mp3';
const LASER_SFX_SRC = '/assets/aistudio/dragon-studio-laser-sfx-570449_8d713ea7.mp3';
const POWER_UP_SFX_SRC = '/assets/aistudio/ribhavagrawal-power-up-type-1-230548_6d7189f5.mp3';
const BOMB_COUNTDOWN_SFX_SRC = '/assets/aistudio/freesound_community-bomb-countdown-beeps-6868_d6cbbdae.mp3';
const LOCK_ON_WARNING_SFX_SRC = '/assets/aistudio/freesound_community-beep-warning-6387_d545b67d.mp3';
const RACE_START_BEEPS_SFX_SRC = '/assets/aistudio/transcendedlifting-race-start-beeps-125125_7eb950fb.mp3';
const FINISH_VICTORY_SFX_SRC = '/assets/aistudio/floraphonic-level-up-bonus-sequence-1-186890_c60e13fd.mp3';
const COIN_PURCHASE_SFX_SRC = '/assets/aistudio/Foley_Coin_Flip_Single_Fast_0fc0d1b2.ogg';
const POLICE_SIREN_SFX_SRC = '/assets/aistudio/soundreality-police-operation-siren-144229_bf9ed035.mp3';
const TRUCK_REVERSE_BEEP_SFX_SRC = '/assets/aistudio/pwlpl-truck-reversing-beep-sound-effect-359232_00a63ec7.mp3';
const TRUCK_HORN_SFX_SRC = '/assets/aistudio/universfield-truck-horn-153263_5096511a.mp3';
const HELICOPTER_AMBIENCE_SFX_SRC = '/assets/aistudio/gd_salman-helicopter-ambience-353004_d208d09f.mp3';
const QUADCOPTER_AMBIENCE_SFX_SRC =
  '/assets/aistudio/sfx_drone_rotor_opt.ogg';
const BRIDGE_TRUCK_MONO_SFX_SRC =
  '/assets/aistudio/VEHFrght_Freight_Truck_Pass_By_22_SNDBTS_PB-TTC2_mono_b89e943b.ogg';
const BRIDGE_TRUCK_RTL_SFX_SRC =
  '/assets/aistudio/VEHFrght_Freight_Truck_Pass_By_22_SNDBTS_PB-TTC2_stereo_right_to_left_4ff61c06.ogg';
const ELECTRIC_ARC_SFX_SRC =
  '/assets/aistudio/ELECArc_ArcDesign15_InMotionAudio_Arc_______________310931f7.ogg';
const MOANING_METAL_SFX_SRC =
  '/assets/aistudio/DSGNTonl_Metal_Scrape_Low_Tonal_LFE_4_The_Noisery_Moaning_Metal_a9f3e5d9.ogg';
const RICH_GLITCH_SFX_SRC =
  '/assets/aistudio/UIGlitch_Designed_Glitch_Corrupted_Data_Error_The_Noisery_Rich_Glitch_06_b6b714e6.ogg';
const BASS_DOWNER_SFX_SRC =
  '/assets/aistudio/DSGNBass_Rattling_Downer_3_344_Audio_Bass_Drops_and_Downers_Vol_3_b625bcf5.ogg';
const COLOSSAL_IMPACT_SFX_SRC =
  '/assets/aistudio/Woosh_Debris_e25560ea.ogg';
const JET_BLAST_SFX_SRC =
  '/assets/aistudio/AEROJet_Blast_Off_Clean_344_Audio_Air_Designed_953425f4.ogg';
const FIRE_WHOOSH_SFX_SRC =
  '/assets/aistudio/sfx_fire_whoosh_opt.ogg';
const ELEC_HISS_SFX_SRC =
  '/assets/aistudio/sfx_elec_hiss_opt.ogg';
const GLASS_SHARDS_SFX_SRC =
  '/assets/aistudio/sfx_glass_shards_opt.ogg';
const CAR_DIAL_SFX_SRC =
  '/assets/aistudio/sfx_car_dial_opt.ogg';
const CAR_LATCH_SFX_SRC =
  '/assets/aistudio/sfx_car_latch_opt.ogg';
const CAR_RELAY_SFX_SRC =
  '/assets/aistudio/sfx_car_relay_opt.ogg';
const METAL_CLANG_SFX_SRC =
  '/assets/aistudio/sfx_metal_clang_opt.ogg';
const ICE_CRACK_SFX_SRC =
  '/assets/aistudio/sfx_ice_crack_opt.ogg';
const LOCK_DENY_SFX_SRC =
  '/assets/aistudio/sfx_lock_deny_opt.ogg';
const THERMAL_PORTAL_SFX_SRC =
  '/assets/aistudio/sfx_thermal_portal_opt.ogg';
const SPIRAL_WHOOSH_SFX_SRC =
  '/assets/aistudio/sfx_spiral_whoosh_opt.ogg';
const GARAGE_MEASURE_SFX_SRC =
  '/assets/aistudio/sfx_garage_measure_opt.ogg';
const GARAGE_LID_SFX_SRC =
  '/assets/aistudio/sfx_garage_lid_opt.ogg';
const GARAGE_LOCK_SFX_SRC =
  '/assets/aistudio/sfx_garage_lock_opt.ogg';
const UI_CLICK_SFX_SRC =
  '/assets/aistudio/sfx_ui_click_opt.ogg';
const UI_CONFIRM_SFX_SRC =
  '/assets/aistudio/sfx_ui_confirm_opt.ogg';
const WATER_PLUNGE_SFX_SRC =
  '/assets/aistudio/sfx_water_plunge_opt.ogg';
const TERRA_DOG_SFX_SRC =
  '/assets/aistudio/sfx_terra_dog_opt.ogg';
// 4 individual bark slices packed tightly from 3.3 MB raw WAV -> 13 KB mono OGG (254x smaller)
const TERRA_DOG_SLICES: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.3],
  [0.4, 0.3],
  [0.8, 0.32],
  [1.22, 0.3],
];
const FOREST_AMB_SFX_SRC =
  '/assets/aistudio/sfx_forest_amb_opt.ogg';
const INDUSTRIAL_HUM_SFX_SRC =
  '/assets/aistudio/sfx_industrial_hum_opt.ogg';
// Mustang engine sample edited by user in FL Studio -> deep orbital shuttle / cruiser proximity rumble
const MUSTANG_FL_EDIT_RUMBLE_SFX_SRC =
  '/assets/aistudio/sfx_mustang_fl_edit_opt.ogg';
const SPACE_TRAVEL_SFX_SRC = '/assets/aistudio/sfx_space_travel_opt.ogg';
const SPACE_RADIO_SFX_SRC = '/assets/aistudio/sfx_space_radio_opt.ogg';
// TODO [PENDING_AUDIO]: Early police pursuit radio pre-warning (plays ~5-10s before units enter frame, 78-175m).
// STATUS: EMPTY — awaiting matching deep UK/EN dispatch line (2-3s) or clean radio squelch (.ogg).
// NOTE: Previously uploaded British Police Radio WAVs (Burglary / Car Theft / Standing By) were rejected for mismatched text/accent.
export const POLICE_PREWARN_RADIO_SFX_SRC: string | null = null;
// TODO [PENDING_AUDIO]: Realistic wet oil / tire-slip skid sound (0.4-0.8s .ogg).
// STATUS: EMPTY — removed unrealistic electric hiss (elecHissBuffer) and synth slide placeholder.
export const OIL_SLIP_SFX_SRC: string | null = null;
// TODO [PENDING_AUDIO]: Realistic knockback / heavy pneumatic or hydraulic bumper hit for backward repulsor arrow strips (0.3-0.6s .ogg).
// STATUS: EMPTY — detached from sci-fi electric-arc + BWAAAM drop used by combat rear traps.
export const REPULSOR_STRIP_SFX_SRC: string | null = null;
const POLICE_VOICE_SRCS: Record<'car' | 'heli', Record<Language, string>> = {
  car: {
    uk: '/assets/aistudio/ElevenLabs_audio_elevenlabs-v4__calm__deep_low_2026-12-22T00_27_46___________________________8bbaad9c.mp3',
    en: '/assets/aistudio/ElevenLabs_audio_elevenlabs-v4__calm__deep_low_2026-12-22T00_28_26___________________________9c812ece.mp3',
  },
  heli: {
    uk: '/assets/aistudio/ElevenLabs_audio_elevenlabs-v4__calm__deep_low_2026-12-22T00_32_44_______________________________597826d3.mp3',
    en: '/assets/aistudio/ElevenLabs_audio_elevenlabs-v4__calm__deep_low_2026-12-22T00_32_45______________________________d6bf061d.mp3',
  },
};

interface CarEngineSampleSpec {
  url: string;
  loopStart: number;
  loopEnd: number;
  minRate: number;
  maxRate: number;
  baseGain: number;
  ignitionPitch: number;
  filterBaseHz: number;
  filterSweepHz: number;
  useRacePassBy: boolean;
}

const CAR_ENGINE_SPECS: Record<CarId, CarEngineSampleSpec> = {
  dirt_devil: {
    url: '/assets/aistudio/freesound_community-engine-6000_c688f12e.mp3',
    loopStart: 0.08,
    loopEnd: 1.12,
    minRate: 0.82,
    maxRate: 1.68,
    baseGain: 0.62,
    ignitionPitch: 1.08,
    filterBaseHz: 520,
    filterSweepHz: 2600,
    useRacePassBy: false,
  },
  marauder: {
    url: '/assets/aistudio/freesound_community-car-acceleration-inside-car-7087_a662a967.mp3',
    loopStart: 18.0,
    loopEnd: 20.85,
    minRate: 0.78,
    maxRate: 1.58,
    baseGain: 0.78,
    ignitionPitch: 0.94,
    filterBaseHz: 620,
    filterSweepHz: 2800,
    useRacePassBy: false,
  },
  battle_trak: {
    url: '/assets/aistudio/spinopel-car-engine-noise-321224_6fc8b5ea.mp3',
    loopStart: 1.2,
    loopEnd: 18.5,
    minRate: 0.74,
    maxRate: 1.42,
    baseGain: 0.66,
    ignitionPitch: 0.84,
    filterBaseHz: 380,
    filterSweepHz: 1850,
    useRacePassBy: false,
  },
  air_blade: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.88,
    maxRate: 1.95,
    baseGain: 0.56,
    ignitionPitch: 1.22,
    filterBaseHz: 680,
    filterSweepHz: 3400,
    useRacePassBy: true,
  },
  havoc_titan: {
    url: '/assets/aistudio/u_xg7ssi08yr-race-car-362035_ba07884b.mp3',
    loopStart: 14.5,
    loopEnd: 25.5,
    minRate: 0.76,
    maxRate: 1.58,
    baseGain: 0.64,
    ignitionPitch: 1.04,
    filterBaseHz: 560,
    filterSweepHz: 3200,
    useRacePassBy: true,
  },
  selene_cyber: {
    url: '/assets/aistudio/u_xg7ssi08yr-race-car-362035_ba07884b.mp3',
    loopStart: 14.5,
    loopEnd: 25.5,
    minRate: 0.78,
    maxRate: 1.7,
    baseGain: 0.69,
    ignitionPitch: 1.04,
    filterBaseHz: 560,
    filterSweepHz: 3450,
    useRacePassBy: true,
  },
  omega_archon: {
    url: '/assets/aistudio/u_xg7ssi08yr-race-car-362035_ba07884b.mp3',
    loopStart: 14.5,
    loopEnd: 25.5,
    minRate: 0.7,
    maxRate: 1.68,
    baseGain: 0.68,
    ignitionPitch: 0.92,
    filterBaseHz: 520,
    filterSweepHz: 3500,
    useRacePassBy: true,
  },
  spec_chopper: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.78,
    maxRate: 1.65,
    baseGain: 0.56,
    ignitionPitch: 1.12,
    filterBaseHz: 580,
    filterSweepHz: 2900,
    useRacePassBy: true,
  },
  spec_police_chopper: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.82,
    maxRate: 1.72,
    baseGain: 0.58,
    ignitionPitch: 1.18,
    filterBaseHz: 620,
    filterSweepHz: 3100,
    useRacePassBy: true,
  },
  spec_lunar_dropship: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.92,
    maxRate: 2.0,
    baseGain: 0.54,
    ignitionPitch: 1.28,
    filterBaseHz: 720,
    filterSweepHz: 3600,
    useRacePassBy: true,
  },
  spec_mars_tiltjet: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.86,
    maxRate: 1.88,
    baseGain: 0.58,
    ignitionPitch: 1.2,
    filterBaseHz: 640,
    filterSweepHz: 3300,
    useRacePassBy: true,
  },
  spec_mlrs: {
    url: '/assets/aistudio/spinopel-car-engine-noise-321224_6fc8b5ea.mp3',
    loopStart: 1.2,
    loopEnd: 18.5,
    minRate: 0.68,
    maxRate: 1.32,
    baseGain: 0.68,
    ignitionPitch: 0.78,
    filterBaseHz: 340,
    filterSweepHz: 1650,
    useRacePassBy: false,
  },
  spec_drone: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 1.08,
    maxRate: 2.15,
    baseGain: 0.48,
    ignitionPitch: 1.38,
    filterBaseHz: 840,
    filterSweepHz: 3900,
    useRacePassBy: true,
  },
  spec_police_car: {
    url: '/assets/aistudio/freesound_community-car-acceleration-inside-car-7087_a662a967.mp3',
    loopStart: 18.0,
    loopEnd: 20.85,
    minRate: 0.8,
    maxRate: 1.62,
    baseGain: 0.76,
    ignitionPitch: 0.98,
    filterBaseHz: 620,
    filterSweepHz: 2750,
    useRacePassBy: false,
  },
  spec_semi_truck: {
    url: '/assets/aistudio/spinopel-car-engine-noise-321224_6fc8b5ea.mp3',
    loopStart: 1.2,
    loopEnd: 18.5,
    minRate: 0.64,
    maxRate: 1.24,
    baseGain: 0.7,
    ignitionPitch: 0.74,
    filterBaseHz: 310,
    filterSweepHz: 1500,
    useRacePassBy: false,
  },
  spec_lunar_rover: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.72,
    maxRate: 1.48,
    baseGain: 0.56,
    ignitionPitch: 0.95,
    filterBaseHz: 500,
    filterSweepHz: 2400,
    useRacePassBy: false,
  },
  spec_mars_hauler: {
    url: '/assets/aistudio/spinopel-car-engine-noise-321224_6fc8b5ea.mp3',
    loopStart: 1.2,
    loopEnd: 18.5,
    minRate: 0.66,
    maxRate: 1.28,
    baseGain: 0.7,
    ignitionPitch: 0.76,
    filterBaseHz: 320,
    filterSweepHz: 1580,
    useRacePassBy: false,
  },
  spec_excavator: {
    url: '/assets/aistudio/spinopel-car-engine-noise-321224_6fc8b5ea.mp3',
    loopStart: 1.2,
    loopEnd: 18.5,
    minRate: 0.62,
    maxRate: 1.18,
    baseGain: 0.7,
    ignitionPitch: 0.72,
    filterBaseHz: 300,
    filterSweepHz: 1450,
    useRacePassBy: false,
  },
  spec_lunar_harvester: {
    url: '/assets/aistudio/freesound_community-engine-47745_0ae17d58.mp3',
    loopStart: 0.16,
    loopEnd: 2.02,
    minRate: 0.7,
    maxRate: 1.42,
    baseGain: 0.58,
    ignitionPitch: 0.92,
    filterBaseHz: 460,
    filterSweepHz: 2200,
    useRacePassBy: false,
  },
  spec_mars_cutter: {
    url: '/assets/aistudio/spinopel-car-engine-noise-321224_6fc8b5ea.mp3',
    loopStart: 1.2,
    loopEnd: 18.5,
    minRate: 0.65,
    maxRate: 1.26,
    baseGain: 0.68,
    ignitionPitch: 0.76,
    filterBaseHz: 340,
    filterSweepHz: 1620,
    useRacePassBy: false,
  },
};

class RockAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private softClipCurve: Float32Array<ArrayBuffer> | null = null;
  private hardClipCurve: Float32Array<ArrayBuffer> | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  // Sample-Based Engine Loop Rig + Fallback
  private engineSampleSrc: AudioBufferSourceNode | null = null;
  private engineSampleCarId: CarId | null = null;
  private engineSampleGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineSubFilter: BiquadFilterNode | null = null;
  private engineSynthFilter: BiquadFilterNode | null = null;
  private engineTurboOsc: OscillatorNode | null = null;
  private engineTurboFilter: BiquadFilterNode | null = null;
  private engineNoiseSrc: AudioBufferSourceNode | null = null;
  private engineNoiseFilter: BiquadFilterNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineTurboGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private activeCarId: CarId = 'dirt_devil';

  // Continuous Tire Drift & Nitro Afterburner Layers
  private driftSrc: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private driftSampleSrc: AudioBufferSourceNode | null = null;
  private driftSampleGain: GainNode | null = null;
  private gravelDriveSampleSrc: AudioBufferSourceNode | null = null;
  private gravelDriveFilter: BiquadFilterNode | null = null;
  private gravelDriveSampleGain: GainNode | null = null;
  private gravelDriftSampleSrc: AudioBufferSourceNode | null = null;
  private gravelDriftFilter: BiquadFilterNode | null = null;
  private gravelDriftSampleGain: GainNode | null = null;
  private scrapeSampleSrc: AudioBufferSourceNode | null = null;
  private scrapeSampleGain: GainNode | null = null;
  private nitroSrc: AudioBufferSourceNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroSampleSrc: AudioBufferSourceNode | null = null;
  private nitroSampleGain: GainNode | null = null;
  private jetAirLoopSrc: AudioBufferSourceNode | null = null;
  private jetAirFilter: BiquadFilterNode | null = null;
  private jetAirGain: GainNode | null = null;

  // Continuous Attack Chopper Rotor Chop Loop (synth fallback + real MP3 for Terra helicopters)
  private chopperSrc: AudioBufferSourceNode | null = null;
  private chopperLfo: OscillatorNode | null = null;
  private chopperGain: GainNode | null = null;
  private chopperRealSrc: AudioBufferSourceNode | null = null;
  private chopperRealGain: GainNode | null = null;

  // Continuous Pursuing Quadcopter / Strike Drone Rotor Loop (pre-sculpted warm tactical loop)
  private quadcopterSrc: AudioBufferSourceNode | null = null;
  private quadcopterFilter: BiquadFilterNode | null = null;
  private quadcopterPanner: StereoPannerNode | null = null;
  private quadcopterGain: GainNode | null = null;
  private quadcopterActiveSince = 0;
  private quadcopterWasActive = false;

  // Music Player (single reusable element + automatic Web Audio fallback)
  private musicEl: HTMLAudioElement | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private currentMusicSrc = '';
  private currentMusicLoop = false;
  private musicPlayToken = 0;
  private pendingSeekSec: number | null = null;
  private preGarageTrack: number | null = null;
  private preGarageTime = 0;
  private musicFallbackGain: GainNode | null = null;
  private musicFallbackSrc: AudioBufferSourceNode | null = null;
  private musicFallbackBuffers: Map<string, AudioBuffer> = new Map();
  private usingFallback = false;
  private fallbackFailedForSrc: Set<string> = new Set();
  private onTrackChangeListener: ((idx: number) => void) | null = null;

  private initialized = false;
  private sfxMuted = false;
  private musicMuted = false;
  private introCutsceneActive = false;
  private introCutsceneMuted = getDefaultIntroCutsceneMuted();
  private sfxVolumeScale = 1.0;
  private musicVolumeScale = 1.0;
  private voiceVolumeScale = 0.85;
  private chopperCutsceneDuck = 1.0;
  private policeVoiceDuck = 1.0;
  private introMusicFade = 1.0;
  private jCutMusicFade = 1.0;
  private overheadShipDuck = 1.0;
  private jCutFadeTimer: number | null = null;
  private revLimitActiveLast = false;
  private revLimitPhase = 0;
  private revLimitLastMs = 0;
  private revLimitBurbleCooldown = 0;
  private aerialExplosionToggle = false;
  private lastAerialExplosionAt = -10;
  private musicActive = false;
  private pendingPlay = false;
  private gestureBound = false;
  private lifecycleBound = false;
  private currentTrack = MENU_TRACK_IDX;
  private menuThemeTrackIdx = loadSavedMenuThemeIdx();
  private menuThemeSwitchToken = 0;
  private racePlaylistCursor = 0; // Start with newly added Ukrainian tracks, then rotate through all race tracks
  private victoryPlaylistCursor = 0;
  private musicRetryTimer: number | null = null;
  private musicStallCount = 0;
  private musicNeedsCanPlayRetry = false;
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 24;
  private lastResumeAttemptAt = 0;
  private activeLanguage: Language = 'en';

  // Sample-based Realistic SFX & Engine Buffers
  private missileFireBuffer: AudioBuffer | null = null;
  private carHitExplosionBuffer: AudioBuffer | null = null;
  private engineIgnitionBuffer: AudioBuffer | null = null;
  private engineRoarBuffer: AudioBuffer | null = null;
  private passByStreetBuffer: AudioBuffer | null = null;
  private passByRaceBuffer: AudioBuffer | null = null;
  private nitroActivationBuffer: AudioBuffer | null = null;
  private nitroLoopBuffer: AudioBuffer | null = null;
  private jetAirLoopBuffer: AudioBuffer | null = null;
  private driftEntryBuffer: AudioBuffer | null = null;
  private driftSquealLoopBuffer: AudioBuffer | null = null;
  private gravelSkidLeftBuffer: AudioBuffer | null = null;
  private gravelSkidRightBuffer: AudioBuffer | null = null;
  private gravelSkidStereoBuffer: AudioBuffer | null = null;
  private gravelSkidLoopBuffer: AudioBuffer | null = null;
  private gravelSlowDriveLoopBuffer: AudioBuffer | null = null;
  private landingSlamBuffer: AudioBuffer | null = null;
  private carCollisionBuffer: AudioBuffer | null = null;
  private wallCrashBuffer: AudioBuffer | null = null;
  private metalScrapeLoopBuffer: AudioBuffer | null = null;
  private bigExplosionBuffer: AudioBuffer | null = null;
  private trapDropBuffer: AudioBuffer | null = null;
  private laserBuffer: AudioBuffer | null = null;
  private powerUpBuffer: AudioBuffer | null = null;
  private bombCountdownBuffer: AudioBuffer | null = null;
  private lockOnWarningBuffer: AudioBuffer | null = null;
  private raceStartBeepsBuffer: AudioBuffer | null = null;
  private finishVictoryBuffer: AudioBuffer | null = null;
  private coinPurchaseBuffer: AudioBuffer | null = null;
  private policeSirenBuffer: AudioBuffer | null = null;
  private truckReverseBeepBuffer: AudioBuffer | null = null;
  private truckHornBuffer: AudioBuffer | null = null;
  private bridgeTruckMonoBuffer: AudioBuffer | null = null;
  private bridgeTruckRtlBuffer: AudioBuffer | null = null;
  private bridgeTruckLtrBuffer: AudioBuffer | null = null;
  private electricArcBuffer: AudioBuffer | null = null;
  private moaningMetalBuffer: AudioBuffer | null = null;
  private richGlitchBuffer: AudioBuffer | null = null;
  private bassDownerBuffer: AudioBuffer | null = null;
  private colossalImpactBuffer: AudioBuffer | null = null;
  private jetBlastBuffer: AudioBuffer | null = null;
  private fireWhooshBuffer: AudioBuffer | null = null;
  private elecHissBuffer: AudioBuffer | null = null;
  private glassShardsBuffer: AudioBuffer | null = null;
  private carDialBuffer: AudioBuffer | null = null;
  private carLatchBuffer: AudioBuffer | null = null;
  private carRelayBuffer: AudioBuffer | null = null;
  private metalClangBuffer: AudioBuffer | null = null;
  private iceCrackBuffer: AudioBuffer | null = null;
  private lockDenyBuffer: AudioBuffer | null = null;
  private thermalPortalBuffer: AudioBuffer | null = null;
  private spiralWhooshBuffer: AudioBuffer | null = null;
  private garageMeasureBuffer: AudioBuffer | null = null;
  private garageLidBuffer: AudioBuffer | null = null;
  private garageLockBuffer: AudioBuffer | null = null;
  private uiClickBuffer: AudioBuffer | null = null;
  private uiConfirmBuffer: AudioBuffer | null = null;
  private waterPlungeBuffer: AudioBuffer | null = null;
  private terraDogBuffer: AudioBuffer | null = null;
  private forestAmbBuffer: AudioBuffer | null = null;
  private forestAmbSrc: AudioBufferSourceNode | null = null;
  private forestAmbGain: GainNode | null = null;
  private forestAmbActive = false;
  private forestAmbStopTimer: number | null = null;
  private industrialHumBuffer: AudioBuffer | null = null;
  private industrialHumSrc: AudioBufferSourceNode | null = null;
  private industrialHumGain: GainNode | null = null;
  private industrialHumActive = false;
  private industrialHumStopTimer: number | null = null;
  private shuttleRumbleBuffer: AudioBuffer | null = null;
  private shuttleRumbleSrc: AudioBufferSourceNode | null = null;
  private shuttleRumbleGain: GainNode | null = null;
  private shuttleRumbleFilter: BiquadFilterNode | null = null;
  private shuttleRumblePan: StereoPannerNode | null = null;
  private lastShuttleDuck = 1.0;
  private chopperRealBuffer: AudioBuffer | null = null;
  private quadcopterBuffer: AudioBuffer | null = null;
  private rocketLaunchBuffer: AudioBuffer | null = null;
  private spaceRadioBuffer: AudioBuffer | null = null;
  private policeVoiceBuffers: Partial<Record<'car' | 'heli', { lang: Language; buffer: AudioBuffer; normGain: number }>> = {};
  private carEngineLoopBuffers: Partial<Record<CarId, AudioBuffer>> = {};
  private engineLoopBufferByKey = new Map<string, AudioBuffer>();
  private engineUrlPromises = new Map<string, Promise<AudioBuffer | null>>();
  private engineSynthMuted = false;
  private lastEngineUpdateMs = 0;
  private activeBombCountdownSrcs: Set<AudioBufferSourceNode> = new Set();
  private activeCountdownSrcs: Set<AudioBufferSourceNode> = new Set();
  private activePoliceSirenSrc: AudioBufferSourceNode | null = null;
  private activePoliceSirenGain: GainNode | null = null;
  private activePoliceVoiceSrc: AudioBufferSourceNode | null = null;
  private activePoliceVoiceKind: 'car' | 'heli' | null = null;
  private policeVoiceRequestToken = 0;
  private policeVoicePreloadTimer: number | null = null;
  private activeTruckReverseSrc: AudioBufferSourceNode | null = null;
  private activeTruckHornSrc: AudioBufferSourceNode | null = null;
  private activeRocketLaunchSrc: AudioBufferSourceNode | null = null;
  private activeSpaceRadioSrc: AudioBufferSourceNode | null = null;
  private rocketLaunchRequestToken = 0;
  private sfxPreloadStarted = false;

  // Cooldowns to prevent overlapping impact spam
  private lastCollisionAt = 0;
  private lastGuardrailAt = 0;
  private lastArmorHitAt = -10;
  private lastAnnounceAt = 0;
  private lastMassiveExplosionAt = -10;
  private lastBigExplosionAt = -10;
  private lastClusterSubAt = -10;
  private lastLockWarningAt = 0;
  private lastPassByAt = 0;
  private lastEngineRoarAt = 0;
  private lastBoostAt = 0;
  private lastDriftEntryAt = 0;
  private lastGravelTakeIdx = -1;
  private lastPlayerGravelSkidAt = -10;
  private lastRivalGravelLeftAt = -10;
  private lastRivalGravelRightAt = -10;
  private lastRivalGravelCenterAt = -10;
  private lastBridgeTruckPassAt = -10;
  private lastMoaningMetalAt = -10;
  private lastRichGlitchAt = -10;
  private lastBassDownerAt = -10;
  private lastColossalImpactAt = -10;
  private lastGlassShardsAt = -10;
  private lastTurboBlowOffAt = -10;
  private lastOilSlipAt = -10;
  private lastJumpAt = -10;
  private lastMiniTurboAt = -10;
  private lastUiClickAt = -10;
  private lastGearShiftAt = -10;
  private lastMetalClangAt = -10;
  private lastIceCrackAt = -10;
  private lastFireBlastAt = -10;
  private lastLockDenyAt = -10;
  private lastThermalPortalAt = -10;
  private lastThermalPortalHitAt = -10;
  private lastSpiralWhooshAt = -10;
  private lastWaterPlungeAt = -10;
  private lastDogBarkAt = -10;
  private lastPlasmaElecAt = -10;
  private lastLandAt = 0;
  private lastPoliceVoiceAt: Record<'car' | 'heli', number> = { car: -60, heli: -60 };

  private safeFinite(value: number, fallback: number): number {
    return Number.isFinite(value) ? value : fallback;
  }

  private ensureContextRunning(force = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const state = ctx.state as string;
    if (state === 'running' || state === 'closed') return;
    if (state === 'suspended' || state === 'interrupted') {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (!force && nowMs - this.lastResumeAttemptAt < 1000) return;
      this.lastResumeAttemptAt = nowMs;
      try {
        void ctx.resume().catch(() => {
          // ignore autoplay/browser rejection
        });
      } catch {
        // ignore
      }
    }
  }

  private clearMusicRetryTimer(): void {
    if (this.musicRetryTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.musicRetryTimer);
      this.musicRetryTimer = null;
    }
  }

  private scheduleMusicRetry(delayMs = 450): void {
    if (!this.musicActive || this.musicMuted || this.usingFallback || typeof window === 'undefined') return;
    if (this.musicRetryTimer !== null) return;
    const token = this.musicPlayToken;
    this.musicRetryTimer = window.setTimeout(() => {
      this.musicRetryTimer = null;
      if (token !== this.musicPlayToken || !this.musicActive || this.musicMuted || this.usingFallback) return;
      if (this.musicEl && this.musicEl.paused) {
        this.tryPlayActiveAudio();
      }
    }, delayMs);
  }

  private attachAutoDisconnect(
    src: AudioScheduledSourceNode,
    nodes: (AudioNode | null | undefined)[],
    countVoice = false,
    extraOnEnded?: () => void,
    maxHoldMs = 12000,
  ): void {
    let cleaned = false;
    let timerId: number | null = null;
    if (countVoice) {
      this.activeSfxVoices += 1;
    }
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (timerId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (countVoice) {
        this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
      }
      try {
        src.onended = null;
      } catch {
        // ignore
      }
      try {
        src.disconnect();
      } catch {
        // ignore
      }
      for (const n of nodes) {
        if (!n) continue;
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
      extraOnEnded?.();
    };
    src.onended = cleanup;
    if (countVoice && typeof window !== 'undefined') {
      // Safety net in case onended is skipped when context suspends mid-voice
      timerId = window.setTimeout(cleanup, maxHoldMs);
    }
  }

  private handleLifecycleRecovery = (): void => {
    if (typeof document !== 'undefined' && document.hidden) return;
    this.ensureContextRunning(true);
    if (this.musicActive && !this.musicMuted) {
      if (this.usingFallback) {
        this.syncMusicGain();
      } else if (this.musicEl && this.musicEl.paused) {
        this.tryPlayActiveAudio();
      }
    }
  };

  private bindLifecycleRecovery(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    window.addEventListener('focus', this.handleLifecycleRecovery, { passive: true });
    window.addEventListener('pageshow', this.handleLifecycleRecovery, { passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleLifecycleRecovery, { passive: true });
    }
  }

  private unbindLifecycleRecovery(): void {
    if (!this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = false;
    window.removeEventListener('focus', this.handleLifecycleRecovery);
    window.removeEventListener('pageshow', this.handleLifecycleRecovery);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleLifecycleRecovery);
    }
  }

  private handleFirstGesture = (): void => {
    this.unlock();
    if (this.musicActive && !this.musicMuted && (this.pendingPlay || (this.musicEl?.paused && !this.usingFallback))) {
      this.tryPlayActiveAudio();
    }
  };

  private bindGestureUnlock(): void {
    if (this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = true;
    window.addEventListener('pointerdown', this.handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', this.handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', this.handleFirstGesture, { capture: true, passive: true });
  }

  private unbindGestureUnlock(): void {
    if (!this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = false;
    window.removeEventListener('pointerdown', this.handleFirstGesture, true);
    window.removeEventListener('keydown', this.handleFirstGesture, true);
    window.removeEventListener('touchstart', this.handleFirstGesture, true);
  }

  public setTrackChangeListener(cb: ((idx: number) => void) | null): void {
    this.onTrackChangeListener = cb;
  }

  private getEffectiveMusicVolume(): number {
    return (
      MUSIC_VOLUME *
      this.musicVolumeScale *
      this.chopperCutsceneDuck *
      this.policeVoiceDuck *
      this.introMusicFade *
      this.jCutMusicFade *
      this.overheadShipDuck
    );
  }

  private isEffectiveMusicMuted(): boolean {
    return this.musicMuted || (this.introCutsceneActive && this.introCutsceneMuted);
  }

  private isEffectiveSfxMuted(): boolean {
    return this.sfxMuted || (this.introCutsceneActive && this.introCutsceneMuted);
  }

  private syncSfxGain(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.sfxGain.gain.setTargetAtTime(
      this.isEffectiveSfxMuted() ? 0 : SFX_VOLUME * this.sfxVolumeScale,
      this.ctx.currentTime,
      0.04,
    );
  }

  private syncMusicGain(): void {
    const vol = this.getEffectiveMusicVolume();
    const effMuted = this.isEffectiveMusicMuted();
    if (this.musicEl) {
      this.musicEl.volume = vol;
      this.musicEl.muted = effMuted;
    }
    if (this.musicFallbackGain && this.ctx) {
      this.musicFallbackGain.gain.setTargetAtTime(
        effMuted ? 0 : vol,
        this.ctx.currentTime,
        0.04,
      );
    }
    this.syncForestAmbienceGain();
    this.syncIndustrialHumGain();
  }

  private stopFallbackMusic(): void {
    if (this.musicFallbackSrc) {
      try {
        this.musicFallbackSrc.onended = null;
        this.musicFallbackSrc.stop();
        this.musicFallbackSrc.disconnect();
      } catch {
        // ignore
      }
      this.musicFallbackSrc = null;
    }
    this.usingFallback = false;
  }

  private ensureMusicElement(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.musicEl) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.volume = this.getEffectiveMusicVolume();
      audio.muted = this.isEffectiveMusicMuted();
      audio.addEventListener('loadedmetadata', () => {
        if (this.pendingSeekSec !== null) {
          const seekTo = this.pendingSeekSec;
          this.pendingSeekSec = null;
          try {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              audio.currentTime = Math.min(Math.max(0, seekTo), Math.max(0, audio.duration - 0.5));
            } else {
              audio.currentTime = Math.max(0, seekTo);
            }
          } catch {
            // ignore
          }
        }
      });
      audio.addEventListener('playing', () => {
        this.musicStallCount = 0;
        this.musicNeedsCanPlayRetry = false;
        this.clearMusicRetryTimer();
        this.pendingPlay = false;
      });
      audio.addEventListener('canplay', () => {
        if (this.musicNeedsCanPlayRetry && this.musicActive && !this.musicMuted && !this.usingFallback && audio.paused) {
          this.musicNeedsCanPlayRetry = false;
          this.tryPlayActiveAudio();
        }
      });
      audio.addEventListener('stalled', () => {
        if (!this.musicActive || this.musicMuted || this.usingFallback) return;
        this.musicStallCount += 1;
        if (this.musicStallCount >= 3 && this.currentMusicSrc) {
          this.musicStallCount = 0;
          const offset = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
          void this.playViaWebAudioFallback(this.currentMusicSrc, this.currentMusicLoop, offset, this.musicPlayToken);
        } else {
          this.scheduleMusicRetry(650);
        }
      });
      audio.addEventListener('waiting', () => {
        if (!this.musicActive || this.musicMuted || this.usingFallback) return;
        this.scheduleMusicRetry(1200);
      });
      audio.addEventListener('ended', () => {
        if (this.usingFallback || !this.musicActive) return;
        if (this.currentTrack >= 0) {
          const next = this.cycleMusicTrack(false);
          this.onTrackChangeListener?.(next);
        }
      });
      audio.addEventListener('error', () => {
        if (!this.musicActive || !this.currentMusicSrc || this.usingFallback) return;
        const src = this.currentMusicSrc;
        const token = this.musicPlayToken;
        if (this.fallbackFailedForSrc.has(src)) {
          return;
        }
        void this.playViaWebAudioFallback(src, this.currentMusicLoop, 0, token);
      });
      this.musicEl = audio;
      this.activeAudio = audio;
    }
    return this.musicEl;
  }

  private async playViaWebAudioFallback(
    src: string,
    loop: boolean,
    offsetSec: number,
    token: number,
  ): Promise<void> {
    if (this.fallbackFailedForSrc.has(src)) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || (ctx.state as string) === 'closed') return;

    if (!this.musicFallbackGain) {
      const g = ctx.createGain();
      g.gain.value = this.isEffectiveMusicMuted() ? 0 : this.getEffectiveMusicVolume();
      g.connect(ctx.destination);
      this.musicFallbackGain = g;
    }

    this.ensureContextRunning(true);

    let buffer = this.musicFallbackBuffers.get(src) ?? null;
    if (!buffer) {
      buffer = await this.loadAudioBuffer(ctx, src);
      if (buffer) {
        // Keep cache tight (max 2 decoded stereo tracks) so PCM RAM cannot starve WebGL/WebAudio
        while (this.musicFallbackBuffers.size >= 2) {
          const oldestKey = this.musicFallbackBuffers.keys().next().value;
          if (oldestKey) this.musicFallbackBuffers.delete(oldestKey);
          else break;
        }
        this.musicFallbackBuffers.set(src, buffer);
      }
    }

    if (token !== this.musicPlayToken || !this.musicActive || this.currentMusicSrc !== src || this.ctx !== ctx) {
      return;
    }

    if (!buffer) {
      this.fallbackFailedForSrc.add(src);
      return;
    }

    if (this.musicEl) {
      this.musicEl.pause();
    }
    this.stopFallbackMusic();

    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.connect(this.musicFallbackGain);
      source.onended = () => {
        try {
          source.disconnect();
        } catch {
          // ignore
        }
        if (token !== this.musicPlayToken || !this.musicActive || loop || !this.usingFallback) return;
        this.musicFallbackSrc = null;
        this.usingFallback = false;
        if (this.currentTrack >= 0) {
          const next = this.cycleMusicTrack(false);
          this.onTrackChangeListener?.(next);
        }
      };

      const safeOffset = Math.max(0, Math.min(this.safeFinite(offsetSec, 0), Math.max(0, buffer.duration - 0.5)));
      this.musicFallbackSrc = source;
      this.usingFallback = true;
      this.pendingPlay = (ctx.state as string) !== 'running';
      if (this.pendingPlay) {
        this.bindGestureUnlock();
      } else {
        this.unbindGestureUnlock();
      }
      this.syncMusicGain();
      source.start(0, safeOffset);
    } catch {
      this.musicFallbackSrc = null;
      this.usingFallback = false;
    }
  }

  private tryPlayActiveAudio(): void {
    if (!this.musicActive || !this.currentMusicSrc) return;
    const token = this.musicPlayToken;

    if (this.usingFallback) {
      this.ensureContextRunning(true);
      this.syncMusicGain();
      return;
    }

    const audio = this.ensureMusicElement();
    if (!audio) return;

    audio.volume = this.getEffectiveMusicVolume();
    audio.muted = this.isEffectiveMusicMuted();

    const src = this.currentMusicSrc;
    const loop = this.currentMusicLoop;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (token !== this.musicPlayToken) return;
          this.pendingPlay = false;
          this.musicNeedsCanPlayRetry = false;
          this.clearMusicRetryTimer();
          this.unbindGestureUnlock();
        })
        .catch((err: unknown) => {
          if (token !== this.musicPlayToken || !this.musicActive) return;
          const name =
            err && typeof err === 'object' && 'name' in err
              ? String((err as { name: unknown }).name)
              : '';
          if (name === 'AbortError') {
            this.musicNeedsCanPlayRetry = true;
            this.scheduleMusicRetry(320);
            return;
          }
          if (name === 'NotAllowedError') {
            this.pendingPlay = true;
            this.bindGestureUnlock();
            return;
          }
          void this.playViaWebAudioFallback(src, loop, 0, token);
        });
    } else {
      this.pendingPlay = false;
    }
  }

  private playMusicSource(src: string, loop: boolean, resetTime: boolean, seekSec: number | null = null): void {
    const audio = this.ensureMusicElement();
    this.musicPlayToken += 1;
    this.clearMusicRetryTimer();
    this.musicStallCount = 0;
    this.musicNeedsCanPlayRetry = false;
    this.stopFallbackMusic();
    this.musicActive = true;
    this.currentMusicLoop = loop;

    if (!audio) {
      this.currentMusicSrc = src;
      return;
    }

    const srcChanged = this.currentMusicSrc !== src;
    this.currentMusicSrc = src;
    audio.loop = loop;
    audio.volume = this.getEffectiveMusicVolume();
    audio.muted = this.isEffectiveMusicMuted();

    if (srcChanged) {
      this.pendingSeekSec = seekSec;
      audio.pause();
      audio.src = src;
      audio.load();
    } else if (seekSec !== null) {
      this.pendingSeekSec = null;
      try {
        audio.currentTime = Math.max(0, seekSec);
      } catch {
        this.pendingSeekSec = seekSec;
      }
    } else if (resetTime) {
      this.pendingSeekSec = null;
      try {
        audio.currentTime = 0;
      } catch {
        // ignore
      }
    }

    if (!this.musicMuted) {
      this.tryPlayActiveAudio();
    } else {
      this.pendingPlay = false;
    }
  }

  private getTrackSpecByIdx(idx: number): { normalizedIdx: number; src: string; loop: boolean } {
    if (idx === INTRO_TRACK_IDX) {
      return { normalizedIdx: INTRO_TRACK_IDX, src: INTRO_MUSIC_TRACK.src, loop: true };
    }
    if (idx === GARAGE_TRACK_IDX) {
      return { normalizedIdx: GARAGE_TRACK_IDX, src: GARAGE_MUSIC_TRACK.src, loop: true };
    }
    if (idx === VICTORY_TRACK_IDX) {
      const subIdx = this.victoryPlaylistCursor % Math.max(1, VICTORY_MUSIC_TRACKS.length);
      return {
        normalizedIdx: VICTORY_TRACK_IDX,
        src: VICTORY_MUSIC_TRACKS[subIdx]?.src ?? MENU_MUSIC_TRACK.src,
        loop: true,
      };
    }
    if (idx < 0) {
      return { normalizedIdx: MENU_TRACK_IDX, src: MENU_MUSIC_TRACK.src, loop: true };
    }
    const norm = ((idx % RACE_MUSIC_TRACKS.length) + RACE_MUSIC_TRACKS.length) % RACE_MUSIC_TRACKS.length;
    return { normalizedIdx: norm, src: RACE_MUSIC_TRACKS[norm].src, loop: false };
  }

  private playTrack(idx: number, resetTime: boolean, seekSec: number | null = null): void {
    this.preGarageTrack = null;
    this.preGarageTime = 0;
    this.introMusicFade = 1.0;

    const spec = this.getTrackSpecByIdx(idx);
    this.currentTrack = spec.normalizedIdx;
    this.playMusicSource(spec.src, spec.loop, resetTime, seekSec);
  }

  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const durSec = 2.0;
    const len = Math.floor(ctx.sampleRate * durSec);

    const white = ctx.createBuffer(1, len, ctx.sampleRate);
    const pink = ctx.createBuffer(1, len, ctx.sampleRate);
    const brown = ctx.createBuffer(1, len, ctx.sampleRate);

    const wData = white.getChannelData(0);
    const pData = pink.getChannelData(0);
    const bData = brown.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let lastBrown = 0;

    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      wData[i] = w;

      // Paul Kellet pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
      b6 = w * 0.115926;

      // Warm brownian rumble
      lastBrown = (lastBrown + 0.035 * w) / 1.035;
      bData[i] = Math.max(-1, Math.min(1, lastBrown * 3.4));
    }

    this.whiteNoiseBuffer = white;
    this.pinkNoiseBuffer = pink;
    this.brownNoiseBuffer = brown;
  }

  private buildCanyonReverbImpulse(ctx: AudioContext): AudioBuffer {
    const dur = 0.92;
    const len = Math.floor(ctx.sampleRate * dur);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);

    const earlyTaps = [0.014, 0.029, 0.047, 0.071, 0.105];
    for (let ch = 0; ch < 2; ch++) {
      const out = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const decay = Math.exp(-t * 4.8);
        const sample = (Math.random() * 2 - 1) * decay;
        lp = lp * 0.72 + sample * 0.28;
        out[i] = lp * 0.55;
      }
      earlyTaps.forEach((tapSec, idx) => {
        const tapIdx = Math.floor((tapSec + ch * 0.004) * ctx.sampleRate);
        if (tapIdx < len) {
          out[tapIdx] += (0.45 / (idx + 1)) * (idx % 2 === 0 ? 1 : -1);
        }
      });
    }
    return ir;
  }

  public isUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  public unlock(): void {
    this.bindLifecycleRecovery();
    if (this.initialized) {
      this.ensureContextRunning(true);
      if (this.musicActive && !this.musicMuted && (this.pendingPlay || (this.musicEl?.paused && !this.usingFallback))) {
        this.tryPlayActiveAudio();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    ctx.onstatechange = () => {
      if (this.ctx !== ctx) return;
      const state = ctx.state as string;
      if ((state === 'suspended' || state === 'interrupted') && (typeof document === 'undefined' || !document.hidden)) {
        this.ensureContextRunning(false);
      } else if (state === 'running' && this.musicActive && this.usingFallback && !this.musicMuted) {
        this.pendingPlay = false;
        this.syncMusicGain();
      }
    };

    // Master Compressor Bus
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.knee.value = 10;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.002;
    comp.release.value = 0.16;
    comp.connect(ctx.destination);
    this.compressor = comp;

    const sfx = ctx.createGain();
    sfx.gain.value = this.isEffectiveSfxMuted() ? 0 : SFX_VOLUME * this.sfxVolumeScale;
    sfx.connect(comp);
    this.sfxGain = sfx;

    this.softClipCurve = this.makeDistortionCurve(3.4);
    this.hardClipCurve = this.makeDistortionCurve(8.5);
    this.buildNoiseBuffers(ctx);

    // Canyon / Arena Convolution Reverb Send
    const convolver = ctx.createConvolver();
    convolver.buffer = this.buildCanyonReverbImpulse(ctx);
    const revReturn = ctx.createGain();
    revReturn.gain.value = 0.28;
    const revSend = ctx.createGain();
    revSend.gain.value = 1.0;
    revSend.connect(convolver);
    convolver.connect(revReturn);
    revReturn.connect(sfx);
    this.reverbSend = revSend;

    // Engine Mix Bus (Sample Loop Primary + Synth Fallback only before buffer loads)
    const engSampleGain = ctx.createGain();
    engSampleGain.gain.value = 0;
    const engSampleFilter = ctx.createBiquadFilter();
    engSampleFilter.type = 'lowpass';
    engSampleFilter.frequency.value = 1800;
    engSampleFilter.Q.value = 0.8;
    engSampleFilter.connect(engSampleGain);
    engSampleGain.connect(sfx);

    const engGain = ctx.createGain();
    engGain.gain.value = 0;

    // Layer 2: Mid-range harmonic growl (dual detuned oscillators -> soft-clip -> load/RPM resonant filter)
    const engDrive = ctx.createWaveShaper();
    engDrive.curve = this.softClipCurve;

    const engSynthFilter = ctx.createBiquadFilter();
    engSynthFilter.type = 'lowpass';
    engSynthFilter.frequency.value = 620;
    engSynthFilter.Q.value = 2.1;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 48;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 48.35;

    // Layer 1: Low-end cylinder combustion rumble (sub-octave through dedicated warm lowpass)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.value = 24;
    const engSubFilter = ctx.createBiquadFilter();
    engSubFilter.type = 'lowpass';
    engSubFilter.frequency.value = 135;
    engSubFilter.Q.value = 1.4;

    // Layer 4: Supercharger / Turbo whine (reacts to RPM + full throttle load + boost)
    const turboOsc = ctx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 920;
    const turboFilter = ctx.createBiquadFilter();
    turboFilter.type = 'bandpass';
    turboFilter.frequency.value = 1400;
    turboFilter.Q.value = 1.6;
    const turboGain = ctx.createGain();
    turboGain.gain.value = 0;

    // Layer 3: Intake & exhaust combustion rasp texture
    const engNoise = ctx.createBufferSource();
    engNoise.buffer = this.brownNoiseBuffer;
    engNoise.loop = true;
    const engNoiseFilter = ctx.createBiquadFilter();
    engNoiseFilter.type = 'bandpass';
    engNoiseFilter.frequency.value = 220;
    engNoiseFilter.Q.value = 1.4;
    const engNoiseGain = ctx.createGain();
    engNoiseGain.gain.value = 0.28;

    osc1.connect(engDrive);
    osc2.connect(engDrive);
    engDrive.connect(engSynthFilter);
    engSynthFilter.connect(engGain);

    subOsc.connect(engSubFilter);
    engSubFilter.connect(engGain);

    engNoise.connect(engNoiseFilter);
    engNoiseFilter.connect(engNoiseGain);
    engNoiseGain.connect(engGain);

    // Connect turbo whine directly to SFX bus so it layers cleanly with real engine MP3 loops
    turboOsc.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(sfx);
    engGain.connect(sfx);

    osc1.start();
    osc2.start();
    subOsc.start();
    turboOsc.start();
    engNoise.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineSubOsc = subOsc;
    this.engineSubFilter = engSubFilter;
    this.engineSynthFilter = engSynthFilter;
    this.engineTurboOsc = turboOsc;
    this.engineTurboFilter = turboFilter;
    this.engineTurboGain = turboGain;
    this.engineNoiseSrc = engNoise;
    this.engineNoiseFilter = engNoiseFilter;
    this.engineNoiseGain = engNoiseGain;
    this.engineFilter = engSampleFilter;
    this.engineGain = engGain;
    this.engineSampleGain = engSampleGain;

    // Continuous Drift / Gravel Skid Loop (fallback until real tire squeal loads)
    const driftSrc = ctx.createBufferSource();
    driftSrc.buffer = this.pinkNoiseBuffer;
    driftSrc.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 1150;
    driftFilter.Q.value = 3.2;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(sfx);
    driftGain.connect(revSend);
    driftSrc.start();
    this.driftSrc = driftSrc;
    this.driftFilter = driftFilter;
    this.driftGain = driftGain;

    const driftSampleGain = ctx.createGain();
    driftSampleGain.gain.value = 0;
    driftSampleGain.connect(sfx);
    driftSampleGain.connect(revSend);
    this.driftSampleGain = driftSampleGain;

    // Continuous low-speed gravel driving bed (VEHCar_Various_Driving_at_Slow_Speed)
    const gravelDriveFilter = ctx.createBiquadFilter();
    gravelDriveFilter.type = 'lowpass';
    gravelDriveFilter.frequency.value = 1850;
    gravelDriveFilter.Q.value = 0.7;
    const gravelDriveSampleGain = ctx.createGain();
    gravelDriveSampleGain.gain.value = 0;
    gravelDriveFilter.connect(gravelDriveSampleGain);
    gravelDriveSampleGain.connect(sfx);
    this.gravelDriveFilter = gravelDriveFilter;
    this.gravelDriveSampleGain = gravelDriveSampleGain;

    // Continuous player center gravel drift bed (VEHSkid Stereo)
    const gravelDriftFilter = ctx.createBiquadFilter();
    gravelDriftFilter.type = 'lowpass';
    gravelDriftFilter.frequency.value = 3900;
    gravelDriftFilter.Q.value = 0.7;
    const gravelDriftSampleGain = ctx.createGain();
    gravelDriftSampleGain.gain.value = 0;
    gravelDriftFilter.connect(gravelDriftSampleGain);
    gravelDriftSampleGain.connect(sfx);
    gravelDriftSampleGain.connect(revSend);
    this.gravelDriftFilter = gravelDriftFilter;
    this.gravelDriftSampleGain = gravelDriftSampleGain;

    const scrapeSampleGain = ctx.createGain();
    scrapeSampleGain.gain.value = 0;
    scrapeSampleGain.connect(sfx);
    scrapeSampleGain.connect(revSend);
    this.scrapeSampleGain = scrapeSampleGain;

    // Continuous Nitro Afterburner Loop (fallback until real sample loads)
    const nitroSrc = ctx.createBufferSource();
    nitroSrc.buffer = this.brownNoiseBuffer;
    nitroSrc.loop = true;
    const nitroBp = ctx.createBiquadFilter();
    nitroBp.type = 'bandpass';
    nitroBp.frequency.value = 340;
    nitroBp.Q.value = 0.9;
    const nitroGain = ctx.createGain();
    nitroGain.gain.value = 0;
    nitroSrc.connect(nitroBp);
    nitroBp.connect(nitroGain);
    nitroGain.connect(sfx);
    nitroGain.connect(revSend);
    nitroSrc.start();
    this.nitroSrc = nitroSrc;
    this.nitroGain = nitroGain;

    const nitroSampleGain = ctx.createGain();
    nitroSampleGain.gain.value = 0;
    nitroSampleGain.connect(sfx);
    nitroSampleGain.connect(revSend);
    this.nitroSampleGain = nitroSampleGain;

    // Continuous pressurized air-turbine loop (AEROJet_Blast_Off_Clean) sustained during jumps & nitro
    const jetAirFilter = ctx.createBiquadFilter();
    jetAirFilter.type = 'lowpass';
    jetAirFilter.frequency.value = 2600;
    jetAirFilter.Q.value = 0.7;
    const jetAirGain = ctx.createGain();
    jetAirGain.gain.value = 0;
    jetAirFilter.connect(jetAirGain);
    jetAirGain.connect(sfx);
    jetAirGain.connect(revSend);
    this.jetAirFilter = jetAirFilter;
    this.jetAirGain = jetAirGain;

    // Continuous Attack Chopper Twin-Blade Rotor Chop Loop (13.5 Hz blade thump)
    const chSrc = ctx.createBufferSource();
    chSrc.buffer = this.brownNoiseBuffer;
    chSrc.loop = true;
    const chLp = ctx.createBiquadFilter();
    chLp.type = 'lowpass';
    chLp.frequency.value = 340;
    chLp.Q.value = 2.2;
    const chModGain = ctx.createGain();
    chModGain.gain.value = 0.55;
    const chLfo = ctx.createOscillator();
    chLfo.type = 'triangle';
    chLfo.frequency.value = 13.5;
    const chLfoDepth = ctx.createGain();
    chLfoDepth.gain.value = 0.45;
    chLfo.connect(chLfoDepth);
    chLfoDepth.connect(chModGain.gain);

    const chGain = ctx.createGain();
    chGain.gain.value = 0;
    chSrc.connect(chLp);
    chLp.connect(chModGain);
    chModGain.connect(chGain);
    chGain.connect(sfx);
    chGain.connect(revSend);
    chSrc.start();
    chLfo.start();
    this.chopperSrc = chSrc;
    this.chopperLfo = chLfo;
    this.chopperGain = chGain;

    const chRealGain = ctx.createGain();
    chRealGain.gain.value = 0;
    const chRealHp = ctx.createBiquadFilter();
    chRealHp.type = 'highpass';
    chRealHp.frequency.value = 48;
    const chRealRevSend = ctx.createGain();
    chRealRevSend.gain.value = 0.14;
    chRealGain.connect(chRealHp);
    chRealHp.connect(sfx);
    chRealHp.connect(chRealRevSend);
    chRealRevSend.connect(revSend);
    this.chopperRealGain = chRealGain;

    const qcGain = ctx.createGain();
    qcGain.gain.value = 0;
    const qcFilter = ctx.createBiquadFilter();
    qcFilter.type = 'lowpass';
    qcFilter.frequency.value = 420;
    qcFilter.Q.value = 0.65;
    const qcPanner = ctx.createStereoPanner();
    qcPanner.pan.value = 0;
    const qcRevSend = ctx.createGain();
    qcRevSend.gain.value = 0.16;
    qcGain.connect(qcFilter);
    qcFilter.connect(qcPanner);
    qcPanner.connect(sfx);
    qcPanner.connect(qcRevSend);
    qcRevSend.connect(revSend);
    this.quadcopterGain = qcGain;
    this.quadcopterFilter = qcFilter;
    this.quadcopterPanner = qcPanner;

    this.initialized = true;
    // Start decoding the active player car engine MP3 immediately so cars never fall back to synth buzz
    void this.ensureCarEngineLoaded(this.activeCarId);
    // Slight defer lets music playback and UI click finish cleanly before decoding remaining SFX MP3s
    window.setTimeout(() => {
      if (this.ctx === ctx && (ctx.state as string) !== 'closed') {
        void this.preloadSampleSfx(ctx);
      }
    }, 120);

    if (this.musicActive && this.pendingPlay && !this.musicMuted) {
      this.tryPlayActiveAudio();
    }
  }

  private async loadAudioBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const bytes = await res.arrayBuffer();
      return await ctx.decodeAudioData(bytes);
    } catch {
      return null;
    }
  }

  private makeSeamlessLoopBuffer(
    ctx: AudioContext,
    src: AudioBuffer,
    startSec: number,
    endSec: number,
    fadeSec = 0.065,
  ): AudioBuffer {
    const sr = src.sampleRate;
    const startIdx = Math.max(0, Math.min(src.length - 1, Math.floor(startSec * sr)));
    const endIdx = Math.min(src.length, Math.floor(endSec * sr));
    const span = endIdx - startIdx;
    const safeStart = span > sr * 0.35 ? startIdx : 0;
    const safeEnd = span > sr * 0.35 ? endIdx : src.length;
    const rawLen = safeEnd - safeStart;
    const fadeLen = Math.min(Math.floor(fadeSec * sr), Math.floor(rawLen * 0.2));
    const outLen = Math.max(1, rawLen - fadeLen);

    const out = ctx.createBuffer(src.numberOfChannels, outLen, sr);
    for (let ch = 0; ch < src.numberOfChannels; ch++) {
      const srcData = src.getChannelData(ch);
      const outData = out.getChannelData(ch);
      for (let i = 0; i < outLen; i++) {
        outData[i] = srcData[safeStart + i];
      }
      if (fadeLen > 0) {
        for (let i = 0; i < fadeLen; i++) {
          const alpha = i / fadeLen;
          const tailSample = srcData[safeStart + outLen + i];
          outData[i] = outData[i] * alpha + tailSample * (1 - alpha);
        }
      }
    }
    return out;
  }

  private getEngineLoopKey(spec: CarEngineSampleSpec): string {
    return `${spec.url}|${spec.loopStart}|${spec.loopEnd}`;
  }

  private buildNormalizedEngineLoop(ctx: AudioContext, raw: AudioBuffer, spec: CarEngineSampleSpec): AudioBuffer {
    const key = this.getEngineLoopKey(spec);
    const existing = this.engineLoopBufferByKey.get(key);
    if (existing) return existing;

    const loopBuf = this.makeSeamlessLoopBuffer(ctx, raw, spec.loopStart, spec.loopEnd, 0.09);
    let sumSq = 0;
    let sampleCount = 0;
    for (let ch = 0; ch < loopBuf.numberOfChannels; ch++) {
      const data = loopBuf.getChannelData(ch);
      for (let i = 0; i < data.length; i += 4) {
        sumSq += data[i] * data[i];
        sampleCount++;
      }
    }
    const rms = sampleCount > 0 ? Math.sqrt(sumSq / sampleCount) : 0;
    if (rms > 0.005) {
      const targetRms = 0.19;
      const gainScale = Math.min(3.5, Math.max(0.65, targetRms / rms));
      if (Math.abs(gainScale - 1.0) > 0.06) {
        for (let ch = 0; ch < loopBuf.numberOfChannels; ch++) {
          const data = loopBuf.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            const v = data[i] * gainScale;
            data[i] = v > 0.95 ? 0.95 : v < -0.95 ? -0.95 : v;
          }
        }
      }
    }
    this.engineLoopBufferByKey.set(key, loopBuf);
    return loopBuf;
  }

  private loadSharedEngineUrl(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    const existing = this.engineUrlPromises.get(url);
    if (existing) return existing;
    const p = this.loadAudioBuffer(ctx, url).then((buf) => {
      if (!buf) {
        // Allow retry if a transient network glitch failed the decode
        this.engineUrlPromises.delete(url);
      }
      return buf;
    });
    this.engineUrlPromises.set(url, p);
    return p;
  }

  private async ensureCarEngineLoaded(carId: CarId): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || (ctx.state as string) === 'closed') return;
    if (this.carEngineLoopBuffers[carId]) {
      if (this.activeCarId === carId) this.ensureEngineSampleLoop(carId);
      return;
    }
    const spec = CAR_ENGINE_SPECS[carId];
    const key = this.getEngineLoopKey(spec);
    const cachedLoop = this.engineLoopBufferByKey.get(key);
    if (cachedLoop) {
      this.carEngineLoopBuffers[carId] = cachedLoop;
      if (this.activeCarId === carId) this.ensureEngineSampleLoop(carId);
      return;
    }
    const raw = await this.loadSharedEngineUrl(ctx, spec.url);
    if (!raw || this.ctx !== ctx || (ctx.state as string) === 'closed') return;
    const loopBuf = this.buildNormalizedEngineLoop(ctx, raw, spec);
    // Assign immediately to EVERY car sharing this exact loop window (zero duplicate PCM copies!)
    const allIds = Object.keys(CAR_ENGINE_SPECS) as CarId[];
    for (let i = 0; i < allIds.length; i++) {
      const id = allIds[i];
      if (this.getEngineLoopKey(CAR_ENGINE_SPECS[id]) === key) {
        this.carEngineLoopBuffers[id] = loopBuf;
      }
    }
    if (this.activeCarId === carId || this.getEngineLoopKey(CAR_ENGINE_SPECS[this.activeCarId]) === key) {
      this.ensureEngineSampleLoop(this.activeCarId);
    }
  }

  private async preloadSampleSfx(ctx: AudioContext): Promise<void> {
    if (this.sfxPreloadStarted) return;
    this.sfxPreloadStarted = true;
    const carIds = Object.keys(CAR_ENGINE_SPECS) as CarId[];

    // Wave 0 (highest priority): active car engine MP3 + remaining unique engine MP3s FIRST
    // so real car engines play instantly without waiting behind 20+ unrelated SFX files.
    await this.ensureCarEngineLoaded(this.activeCarId);
    if (this.ctx !== ctx || (ctx.state as string) === 'closed') return;

    // Decode start countdown beeps immediately without waiting on larger SFX assets
    void this.loadAudioBuffer(ctx, RACE_START_BEEPS_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx) {
        this.raceStartBeepsBuffer = buf;
      }
    });

    // Load remaining unique car engines right away (only ~4 other files total!)
    const engineLoadQueue = carIds.filter((id) => !this.carEngineLoopBuffers[id]);
    const seenKeys = new Set<string>();
    const uniqueEngineIds: CarId[] = [];
    for (const id of engineLoadQueue) {
      const k = this.getEngineLoopKey(CAR_ENGINE_SPECS[id]);
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        uniqueEngineIds.push(id);
      }
    }
    for (const id of uniqueEngineIds) {
      if (this.ctx !== ctx || (ctx.state as string) === 'closed') return;
      await this.ensureCarEngineLoaded(id);
      await new Promise<void>((r) => window.setTimeout(r, 10));
    }

    // Preload real helicopter ambience loop & rocket launch collage independently
    void this.loadAudioBuffer(ctx, HELICOPTER_AMBIENCE_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        const trimEnd = Math.max(2.0, buf.duration - 0.6);
        const trimStart = buf.duration > 3.5 ? 0.45 : 0.1;
        const loopBuf = this.makeSeamlessLoopBuffer(ctx, buf, trimStart, trimEnd, 0.18);
        // Gently soft-boost the -18.5 dB raw MP3 so rotor blades cut clearly through engines and heavy metal
        for (let ch = 0; ch < loopBuf.numberOfChannels; ch++) {
          const data = loopBuf.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.tanh(data[i] * 3.2);
          }
        }
        this.chopperRealBuffer = loopBuf;
        if (this.chopperRealGain && !this.chopperRealSrc) {
          try {
            const rSrc = ctx.createBufferSource();
            rSrc.buffer = this.chopperRealBuffer;
            rSrc.loop = true;
            rSrc.connect(this.chopperRealGain);
            rSrc.start(ctx.currentTime);
            this.chopperRealSrc = rSrc;
          } catch {
            // ignore
          }
        }
      }
    });
    void this.loadAudioBuffer(ctx, QUADCOPTER_AMBIENCE_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        // Pre-sculpted, pre-crossfaded, distortion-free tactical drone loop (mean -19.0 dB / peak -5.2 dB)
        this.quadcopterBuffer = buf;
        if (this.quadcopterGain && !this.quadcopterSrc) {
          try {
            const qSrc = ctx.createBufferSource();
            qSrc.buffer = this.quadcopterBuffer;
            qSrc.loop = true;
            qSrc.playbackRate.value = 0.86;
            qSrc.connect(this.quadcopterGain);
            qSrc.start(ctx.currentTime);
            this.quadcopterSrc = qSrc;
          } catch {
            // ignore
          }
        }
      }
    });
    void this.loadAudioBuffer(ctx, BRIDGE_TRUCK_MONO_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.bridgeTruckMonoBuffer = buf;
      }
    });
    void this.loadAudioBuffer(ctx, BRIDGE_TRUCK_RTL_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.bridgeTruckRtlBuffer = buf;
        if (buf.numberOfChannels >= 2) {
          const ltr = ctx.createBuffer(2, buf.length, buf.sampleRate);
          ltr.copyToChannel(buf.getChannelData(1), 0);
          ltr.copyToChannel(buf.getChannelData(0), 1);
          this.bridgeTruckLtrBuffer = ltr;
        }
      }
    });
    void this.loadAudioBuffer(ctx, ELECTRIC_ARC_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.electricArcBuffer = buf;
      }
    });
    void this.loadAudioBuffer(ctx, MOANING_METAL_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.moaningMetalBuffer = buf;
      }
    });
    void this.loadAudioBuffer(ctx, RICH_GLITCH_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.richGlitchBuffer = buf;
      }
    });
    void this.loadAudioBuffer(ctx, BASS_DOWNER_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.bassDownerBuffer = buf;
      }
    });
    void this.loadAudioBuffer(ctx, COLOSSAL_IMPACT_SFX_SRC).then((buf) => {
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed') {
        this.colossalImpactBuffer = buf;
      }
    });
    // Interplanetary warp & radio static are lazy-loaded strictly when entering the space cutscene

    const urlCache = new Map<string, Promise<AudioBuffer | null>>();
    const loadBatched = async (urls: string[], concurrency = 2): Promise<(AudioBuffer | null)[]> => {
      const uniqueUrls = Array.from(new Set(urls));
      let cursor = 0;
      const worker = async () => {
        while (cursor < uniqueUrls.length) {
          if (this.ctx !== ctx || (ctx.state as string) === 'closed') return;
          const url = uniqueUrls[cursor++];
          const p = this.loadAudioBuffer(ctx, url);
          urlCache.set(url, p);
          await p;
          // Yield a short breath to keep frame pacing & music stream smooth
          await new Promise<void>((r) => window.setTimeout(r, 12));
        }
      };
      const workers: Promise<void>[] = [];
      for (let i = 0; i < Math.min(concurrency, uniqueUrls.length); i++) {
        workers.push(worker());
      }
      await Promise.all(workers);
      return Promise.all(urls.map((u) => urlCache.get(u) ?? Promise.resolve(null)));
    };

    // Priority combat/explosion/impact SFX wave
    const priorityTasks: Promise<void>[] = [
      this.loadAudioBuffer(ctx, CAR_HIT_EXPLOSION_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.carHitExplosionBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, BIG_EXPLOSION_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.bigExplosionBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, MISSILE_FIRE_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.missileFireBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, LASER_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.laserBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, CAR_COLLISION_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.carCollisionBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, WALL_CRASH_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.wallCrashBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, NITRO_ACTIVATION_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.nitroActivationBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, LANDING_SLAM_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.landingSlamBuffer = buf;
      }),
      this.loadAudioBuffer(ctx, JET_BLAST_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) {
          this.jetBlastBuffer = buf;
          if (this.jetAirFilter && !this.jetAirLoopSrc && buf.duration > 6.5) {
            this.jetAirLoopBuffer = this.makeSeamlessLoopBuffer(
              ctx,
              buf,
              5.05,
              Math.min(7.65, buf.duration - 0.15),
              0.22,
            );
            try {
              const jSrc = ctx.createBufferSource();
              jSrc.buffer = this.jetAirLoopBuffer;
              jSrc.loop = true;
              jSrc.connect(this.jetAirFilter);
              jSrc.start(ctx.currentTime);
              this.jetAirLoopSrc = jSrc;
            } catch {
              // ignore
            }
          }
        }
      }),
      this.loadAudioBuffer(ctx, CAR_LATCH_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) this.carLatchBuffer = buf;
      }),
    ];
    await Promise.all(priorityTasks);
    if (this.ctx !== ctx || (ctx.state as string) === 'closed') return;

    const sfxUrls = [
      ENGINE_IGNITION_SFX_SRC,
      ENGINE_ROAR_SFX_SRC,
      CAR_PASSBY_STREET_SFX_SRC,
      CAR_PASSBY_RACE_SFX_SRC,
      NITRO_ACTIVATION_SFX_SRC,
      DRIFT_ENTRY_SFX_SRC,
      DRIFT_SQUEAL_SFX_SRC,
      GRAVEL_SLOW_DRIVE_SFX_SRC,
      GRAVEL_SKID_LEFT_SFX_SRC,
      GRAVEL_SKID_RIGHT_SFX_SRC,
      GRAVEL_SKID_STEREO_SFX_SRC,
      LANDING_SLAM_SFX_SRC,
      TRAP_DROP_SFX_SRC,
      POWER_UP_SFX_SRC,
      BOMB_COUNTDOWN_SFX_SRC,
      LOCK_ON_WARNING_SFX_SRC,
      FINISH_VICTORY_SFX_SRC,
      COIN_PURCHASE_SFX_SRC,
      POLICE_SIREN_SFX_SRC,
      TRUCK_REVERSE_BEEP_SFX_SRC,
      TRUCK_HORN_SFX_SRC,
      METAL_SCRAPE_SFX_SRC,
      JET_BLAST_SFX_SRC,
      FIRE_WHOOSH_SFX_SRC,
      ELEC_HISS_SFX_SRC,
      GLASS_SHARDS_SFX_SRC,
      CAR_DIAL_SFX_SRC,
      CAR_LATCH_SFX_SRC,
      CAR_RELAY_SFX_SRC,
      METAL_CLANG_SFX_SRC,
      ICE_CRACK_SFX_SRC,
      LOCK_DENY_SFX_SRC,
      THERMAL_PORTAL_SFX_SRC,
      SPIRAL_WHOOSH_SFX_SRC,
      GARAGE_MEASURE_SFX_SRC,
      GARAGE_LID_SFX_SRC,
      GARAGE_LOCK_SFX_SRC,
      UI_CLICK_SFX_SRC,
      UI_CONFIRM_SFX_SRC,
      WATER_PLUNGE_SFX_SRC,
      TERRA_DOG_SFX_SRC,
      FOREST_AMB_SFX_SRC,
      INDUSTRIAL_HUM_SFX_SRC,
      MUSTANG_FL_EDIT_RUMBLE_SFX_SRC,
    ];

    const loaded = await loadBatched(sfxUrls, 2);
    if (this.ctx !== ctx || (ctx.state as string) === 'closed') return;

    const [
      ignitionBuf,
      roarBuf,
      passStreetBuf,
      passRaceBuf,
      nitroBuf,
      driftEntryBuf,
      driftSquealBuf,
      gravelSlowDriveBuf,
      gravelSkidLeftBuf,
      gravelSkidRightBuf,
      gravelSkidStereoBuf,
      landingBuf,
      trapDropBuf,
      powerUpBuf,
      bombCountdownBuf,
      lockOnWarningBuf,
      finishVictoryBuf,
      coinPurchaseBuf,
      policeSirenBuf,
      truckReverseBeepBuf,
      truckHornBuf,
      scrapeBuf,
      jetBlastBuf,
      fireWhooshBuf,
      elecHissBuf,
      glassShardsBuf,
      carDialBuf,
      carLatchBuf,
      carRelayBuf,
      metalClangBuf,
      iceCrackBuf,
      lockDenyBuf,
      thermalPortalBuf,
      spiralWhooshBuf,
      garageMeasureBuf,
      garageLidBuf,
      garageLockBuf,
      uiClickBuf,
      uiConfirmBuf,
      waterPlungeBuf,
      terraDogBuf,
      forestAmbBuf,
      industrialHumBuf,
      shuttleRumbleBuf,
    ] = loaded;

    this.engineIgnitionBuffer = ignitionBuf;
    this.engineRoarBuffer = roarBuf;
    this.passByStreetBuffer = passStreetBuf;
    this.passByRaceBuffer = passRaceBuf;
    this.nitroActivationBuffer = nitroBuf;
    this.landingSlamBuffer = landingBuf;
    this.trapDropBuffer = trapDropBuf;
    this.powerUpBuffer = powerUpBuf;
    this.bombCountdownBuffer = bombCountdownBuf;
    this.lockOnWarningBuffer = lockOnWarningBuf;
    this.finishVictoryBuffer = finishVictoryBuf;
    this.coinPurchaseBuffer = coinPurchaseBuf;
    this.policeSirenBuffer = policeSirenBuf;
    this.truckReverseBeepBuffer = truckReverseBeepBuf;
    this.truckHornBuffer = truckHornBuf;
    this.jetBlastBuffer = jetBlastBuf;
    if (jetBlastBuf && this.jetAirFilter && !this.jetAirLoopSrc && jetBlastBuf.duration > 6.5) {
      this.jetAirLoopBuffer = this.makeSeamlessLoopBuffer(ctx, jetBlastBuf, 5.05, Math.min(7.65, jetBlastBuf.duration - 0.15), 0.22);
      try {
        const jSrc = ctx.createBufferSource();
        jSrc.buffer = this.jetAirLoopBuffer;
        jSrc.loop = true;
        jSrc.connect(this.jetAirFilter);
        jSrc.start(ctx.currentTime);
        this.jetAirLoopSrc = jSrc;
      } catch {
        // ignore
      }
    }
    this.fireWhooshBuffer = fireWhooshBuf;
    this.elecHissBuffer = elecHissBuf;
    this.glassShardsBuffer = glassShardsBuf;
    this.carDialBuffer = carDialBuf;
    this.carLatchBuffer = carLatchBuf;
    this.carRelayBuffer = carRelayBuf;
    this.metalClangBuffer = metalClangBuf;
    this.iceCrackBuffer = iceCrackBuf;
    this.lockDenyBuffer = lockDenyBuf;
    this.thermalPortalBuffer = thermalPortalBuf;
    this.spiralWhooshBuffer = spiralWhooshBuf;
    this.garageMeasureBuffer = garageMeasureBuf;
    this.garageLidBuffer = garageLidBuf;
    this.garageLockBuffer = garageLockBuf;
    this.uiClickBuffer = uiClickBuf;
    this.uiConfirmBuffer = uiConfirmBuf;
    this.waterPlungeBuffer = waterPlungeBuf;
    this.terraDogBuffer = terraDogBuf;
    this.forestAmbBuffer = forestAmbBuf;
    if (forestAmbBuf && this.forestAmbActive) {
      this.syncForestAmbienceGain();
    }
    this.industrialHumBuffer = industrialHumBuf;
    if (industrialHumBuf && this.industrialHumActive) {
      this.syncIndustrialHumGain();
    }
    this.shuttleRumbleBuffer = shuttleRumbleBuf;
    if (scrapeBuf) {
      this.metalScrapeLoopBuffer = this.makeSeamlessLoopBuffer(ctx, scrapeBuf, 0.22, 3.15, 0.09);
      if (this.scrapeSampleGain && !this.scrapeSampleSrc) {
        try {
          const sSrc = ctx.createBufferSource();
          sSrc.buffer = this.metalScrapeLoopBuffer;
          sSrc.loop = true;
          sSrc.connect(this.scrapeSampleGain);
          sSrc.start(ctx.currentTime);
          this.scrapeSampleSrc = sSrc;
        } catch {
          // ignore
        }
      }
    }
    if (nitroBuf) {
      this.nitroLoopBuffer = this.makeSeamlessLoopBuffer(ctx, nitroBuf, 0.85, 2.3, 0.08);
      if (this.nitroSampleGain && !this.nitroSampleSrc) {
        try {
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = this.nitroLoopBuffer;
          nSrc.loop = true;
          nSrc.connect(this.nitroSampleGain);
          nSrc.start(ctx.currentTime);
          this.nitroSampleSrc = nSrc;
        } catch {
          // ignore
        }
      }
    }

    this.driftEntryBuffer = driftEntryBuf;
    if (driftSquealBuf) {
      this.driftSquealLoopBuffer = this.makeSeamlessLoopBuffer(ctx, driftSquealBuf, 0.25, 2.05, 0.08);
      if (this.driftSampleGain && !this.driftSampleSrc) {
        try {
          const dSrc = ctx.createBufferSource();
          dSrc.buffer = this.driftSquealLoopBuffer;
          dSrc.loop = true;
          const dLp = ctx.createBiquadFilter();
          dLp.type = 'lowpass';
          dLp.frequency.value = 3400;
          dSrc.connect(dLp);
          dLp.connect(this.driftSampleGain);
          dSrc.start(ctx.currentTime);
          this.driftSampleSrc = dSrc;
        } catch {
          // ignore
        }
      }
    }

    this.gravelSkidLeftBuffer = gravelSkidLeftBuf;
    this.gravelSkidRightBuffer = gravelSkidRightBuf;
    this.gravelSkidStereoBuffer = gravelSkidStereoBuf;

    if (gravelSlowDriveBuf) {
      // Trim to the clean steady rolling section (0.35–4.15s) so baked-in wheelspin bursts don't double-trigger on turns
      this.gravelSlowDriveLoopBuffer = this.makeSeamlessLoopBuffer(ctx, gravelSlowDriveBuf, 0.35, 4.15, 0.14);
      if (this.gravelDriveFilter && !this.gravelDriveSampleSrc) {
        try {
          const gSrc = ctx.createBufferSource();
          gSrc.buffer = this.gravelSlowDriveLoopBuffer;
          gSrc.loop = true;
          gSrc.connect(this.gravelDriveFilter);
          gSrc.start(ctx.currentTime);
          this.gravelDriveSampleSrc = gSrc;
        } catch {
          // ignore
        }
      }
    }

    if (gravelSkidStereoBuf) {
      this.gravelSkidLoopBuffer = this.makeSeamlessLoopBuffer(ctx, gravelSkidStereoBuf, 1.95, 5.45, 0.14);
      if (this.gravelDriftFilter && !this.gravelDriftSampleSrc) {
        try {
          const gdSrc = ctx.createBufferSource();
          gdSrc.buffer = this.gravelSkidLoopBuffer;
          gdSrc.loop = true;
          gdSrc.connect(this.gravelDriftFilter);
          gdSrc.start(ctx.currentTime);
          this.gravelDriftSampleSrc = gdSrc;
        } catch {
          // ignore
        }
      }
    }

    // Defer single-language police voice decoding until core SFX/engines finish so frame pacing never spikes
    this.schedulePoliceVoicePrewarm(1200);
  }

  private schedulePoliceVoicePrewarm(delayMs = 1200): void {
    if (typeof window === 'undefined') return;
    if (this.policeVoicePreloadTimer !== null) {
      window.clearTimeout(this.policeVoicePreloadTimer);
      this.policeVoicePreloadTimer = null;
    }
    const ctx = this.ctx;
    if (!this.initialized || !ctx || (ctx.state as string) === 'closed') return;
    const lang = this.activeLanguage;
    this.policeVoicePreloadTimer = window.setTimeout(() => {
      this.policeVoicePreloadTimer = null;
      void this.prewarmPoliceVoices(ctx, lang);
    }, delayMs);
  }

  private computeVoiceNormGain(buf: AudioBuffer): number {
    const chCount = Math.max(1, buf.numberOfChannels);
    const len = buf.length;
    if (len < 1024) return 1.0;
    // Measure active-speech RMS in 50ms windows so pauses/silence don't skew loudness
    const win = Math.max(256, Math.floor(buf.sampleRate * 0.05));
    const channels: Float32Array[] = [];
    for (let c = 0; c < chCount; c++) {
      channels.push(buf.getChannelData(c));
    }
    let activeSumSq = 0;
    let activeFrames = 0;
    let peak = 0;
    for (let start = 0; start + win <= len; start += win) {
      let winSumSq = 0;
      for (let i = start; i < start + win; i++) {
        let s = 0;
        for (let c = 0; c < chCount; c++) s += channels[c][i];
        s /= chCount;
        const abs = s < 0 ? -s : s;
        if (abs > peak) peak = abs;
        winSumSq += s * s;
      }
      const frameRms = Math.sqrt(winSumSq / win);
      if (frameRms > 0.02) {
        activeSumSq += frameRms * frameRms;
        activeFrames += 1;
      }
    }
    if (activeFrames === 0) return 1.0;
    const activeRms = Math.sqrt(activeSumSq / activeFrames);
    // Match all UK/EN car & heli radio lines to a consistent active-speech loudness (~ -16 dBFS)
    const targetActiveRms = 0.16;
    const rmsGain = targetActiveRms / Math.max(0.025, activeRms);
    return Math.max(0.85, Math.min(2.2, rmsGain));
  }

  private async prewarmPoliceVoices(ctx: AudioContext, lang: Language): Promise<void> {
    const kinds: Array<'car' | 'heli'> = ['car', 'heli'];
    for (const kind of kinds) {
      if (this.ctx !== ctx || (ctx.state as string) === 'closed' || this.activeLanguage !== lang) return;
      const cached = this.policeVoiceBuffers[kind];
      if (cached && cached.lang === lang) continue;
      const buf = await this.loadAudioBuffer(ctx, POLICE_VOICE_SRCS[kind][lang]);
      if (buf && this.ctx === ctx && (ctx.state as string) !== 'closed' && this.activeLanguage === lang) {
        this.policeVoiceBuffers[kind] = { lang, buffer: buf, normGain: this.computeVoiceNormGain(buf) };
      }
      // Yield cleanly between decodes so audio/render threads keep full FPS
      await new Promise<void>((r) => window.setTimeout(r, 140));
    }
  }

  public setLanguage(lang: Language): void {
    if (this.activeLanguage === lang) return;
    this.activeLanguage = lang;
    // Evict unused-language PCM buffers immediately to keep RAM & GC pressure minimal
    (['car', 'heli'] as const).forEach((k) => {
      if (this.policeVoiceBuffers[k]?.lang !== lang) {
        delete this.policeVoiceBuffers[k];
      }
    });
    if (this.initialized && this.ctx && (this.ctx.state as string) !== 'closed') {
      this.schedulePoliceVoicePrewarm(650);
    }
  }

  private ensureEngineSampleLoop(carId: CarId): boolean {
    if (!this.ctx || !this.engineFilter || (this.ctx.state as string) === 'closed') return false;
    const buf = this.carEngineLoopBuffers[carId];
    if (!buf) return false;
    if (this.engineSampleSrc && this.engineSampleCarId === carId) {
      return true;
    }

    if (this.engineSampleSrc) {
      try {
        this.engineSampleSrc.stop();
        this.engineSampleSrc.disconnect();
      } catch {
        // ignore
      }
      this.engineSampleSrc = null;
    }

    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.setValueAtTime(
        Math.max(0.25, this.safeFinite(CAR_ENGINE_SPECS[carId].minRate, 1.0)),
        this.ctx.currentTime,
      );
      src.connect(this.engineFilter);
      src.start(this.ctx.currentTime);
      this.engineSampleSrc = src;
      this.engineSampleCarId = carId;
      return true;
    } catch {
      this.engineSampleSrc = null;
      return false;
    }
  }

  public setCarProfile(carId: CarId): void {
    this.activeCarId = carId;
    if (this.initialized) {
      if (!this.ensureEngineSampleLoop(carId)) {
        void this.ensureCarEngineLoaded(carId);
      }
    }
  }

  private playSampleBuffer(
    buffer: AudioBuffer | null,
    gainLevel: number,
    playbackRate = 1.0,
    reverbAmt = 0.14,
    startOffset = 0,
    priority = false,
    delaySec = 0,
  ): boolean {
    if (!this.ctx || !this.sfxGain || !buffer || this.sfxMuted) return false;
    if ((this.ctx.state as string) === 'closed') return false;
    if ((this.ctx.state as string) !== 'running') {
      this.ensureContextRunning(false);
    }
    const voiceLimit = priority ? this.maxSfxVoices + 6 : this.maxSfxVoices;
    if (this.activeSfxVoices >= voiceLimit) {
      return !priority;
    }

    const safeRate = Math.max(0.2, Math.min(4.0, this.safeFinite(playbackRate, 1.0)));
    const safeGain = Math.max(0.001, Math.min(2.5, this.safeFinite(gainLevel, 0.5)));
    const safeReverb = Math.max(0, Math.min(1.0, this.safeFinite(reverbAmt, 0.14)));
    const safeOffset = Math.max(0, Math.min(Math.max(0, buffer.duration - 0.05), this.safeFinite(startOffset, 0)));
    const safeDelay = Math.max(0, Math.min(0.5, this.safeFinite(delaySec, 0)));

    try {
      const now = this.ctx.currentTime;
      const startAt = now + safeDelay;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(safeRate, startAt);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(safeGain, startAt);

      let rs: GainNode | null = null;
      src.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend && safeReverb > 0) {
        rs = this.ctx.createGain();
        rs.gain.value = safeReverb;
        g.connect(rs);
        rs.connect(this.reverbSend);
      }

      const playDur = Math.max(0.05, buffer.duration - safeOffset);
      const maxHoldMs = Math.min(15000, Math.max(500, Math.ceil((playDur / safeRate + safeDelay) * 1000) + 400));
      this.attachAutoDisconnect(src, [g, rs], true, undefined, maxHoldMs);
      if (safeOffset > 0) {
        src.start(startAt, safeOffset);
      } else {
        src.start(startAt);
      }
      return true;
    } catch {
      return false;
    }
  }

  public isMuted(): boolean {
    return this.sfxMuted && this.musicMuted;
  }

  public isIntroCutsceneMuted(): boolean {
    return this.introCutsceneMuted;
  }

  public setIntroCutsceneActive(active: boolean): void {
    if (this.introCutsceneActive === active) return;
    this.introCutsceneActive = active;
    this.syncMusicGain();
    this.syncSfxGain();
    if (!active && this.musicActive && !this.musicMuted && this.musicEl?.paused && !this.usingFallback) {
      this.tryPlayActiveAudio();
    }
  }

  public setIntroCutsceneMuted(muted: boolean): void {
    this.introCutsceneMuted = muted;
    this.syncMusicGain();
    this.syncSfxGain();
    if (muted && this.introCutsceneActive) {
      this.stopPoliceVoice('car');
      this.stopPoliceSiren();
    } else if (!muted && this.introCutsceneActive && this.musicActive && !this.musicMuted) {
      if (this.musicEl?.paused && !this.usingFallback) {
        this.tryPlayActiveAudio();
      }
    }
  }

  public toggleIntroCutsceneMute(): boolean {
    const next = !this.introCutsceneMuted;
    this.setIntroCutsceneMuted(next);
    return next;
  }

  public getMusicVolume(): number {
    return this.musicVolumeScale;
  }

  public getSfxVolume(): number {
    return this.sfxVolumeScale;
  }

  public getVoiceVolume(): number {
    return this.voiceVolumeScale;
  }

  public setMusicVolume(scale: number): void {
    this.musicVolumeScale = Math.max(0, Math.min(1, scale));
    this.syncMusicGain();
  }

  public setSfxVolume(scale: number): void {
    this.sfxVolumeScale = Math.max(0, Math.min(1, scale));
    this.syncSfxGain();
  }

  public setVoiceVolume(scale: number): void {
    this.voiceVolumeScale = Math.max(0, Math.min(1, scale));
  }

  public toggleMuteAll(): boolean {
    const next = !(this.sfxMuted && this.musicMuted);
    this.sfxMuted = next;
    this.musicMuted = next;
    this.syncSfxGain();
    this.syncMusicGain();
    this.syncForestAmbienceGain();
    this.syncIndustrialHumGain();
    if (next) {
      this.musicEl?.pause();
    } else if (this.musicActive) {
      this.tryPlayActiveAudio();
    }
    return next;
  }

  public cycleMusicTrack(includeMenu = false): number {
    let nextIdx: number;
    if (includeMenu) {
      if (this.currentTrack < 0) {
        nextIdx = 0;
      } else if (this.currentTrack >= RACE_MUSIC_TRACKS.length - 1) {
        nextIdx = MENU_TRACK_IDX;
      } else {
        nextIdx = this.currentTrack + 1;
      }
    } else {
      nextIdx = this.currentTrack < 0 ? 0 : (this.currentTrack + 1) % RACE_MUSIC_TRACKS.length;
    }

    if (nextIdx >= 0) {
      this.racePlaylistCursor = (nextIdx + 1) % RACE_MUSIC_TRACKS.length;
    }
    this.playTrack(nextIdx, true);
    this.onTrackChangeListener?.(this.currentTrack);
    return this.currentTrack;
  }

  public selectMusicTrack(idx: number): number {
    const target =
      idx < 0
        ? MENU_TRACK_IDX
        : ((idx % RACE_MUSIC_TRACKS.length) + RACE_MUSIC_TRACKS.length) % RACE_MUSIC_TRACKS.length;
    if (target >= 0) {
      this.racePlaylistCursor = (target + 1) % RACE_MUSIC_TRACKS.length;
    }
    this.playTrack(target, true);
    this.onTrackChangeListener?.(this.currentTrack);
    return this.currentTrack;
  }

  public getTrackCount(): number {
    return RACE_MUSIC_TRACKS.length;
  }

  public getTrackName(idx = this.currentTrack): string {
    if (idx === INTRO_TRACK_IDX) {
      return INTRO_MUSIC_TRACK.name;
    }
    if (idx === GARAGE_TRACK_IDX) {
      return GARAGE_MUSIC_TRACK.name;
    }
    if (idx === VICTORY_TRACK_IDX) {
      return VICTORY_MUSIC_TRACKS[0]?.name ?? 'Victory Theme';
    }
    if (idx < 0) return MENU_MUSIC_TRACK.name;
    const norm = ((idx % RACE_MUSIC_TRACKS.length) + RACE_MUSIC_TRACKS.length) % RACE_MUSIC_TRACKS.length;
    return RACE_MUSIC_TRACKS[norm].name;
  }

  public getCurrentTrackIdx(): number {
    return this.currentTrack;
  }

  public getMenuThemeTrackIdx(): number {
    return this.menuThemeTrackIdx;
  }

  public getAllMusicTracks(): SelectableMusicTrack[] {
    const tracks: SelectableMusicTrack[] = [
      {
        idx: MENU_TRACK_IDX,
        name: MENU_MUSIC_TRACK.name,
        isDefault: true,
        group: 'menu',
      },
    ];
    for (let i = 0; i < RACE_MUSIC_TRACKS.length; i++) {
      const t = RACE_MUSIC_TRACKS[i];
      if (t.src === MENU_MUSIC_TRACK.src) continue;
      tracks.push({
        idx: i,
        name: t.name,
        group: 'race',
      });
    }
    tracks.push({
      idx: GARAGE_TRACK_IDX,
      name: GARAGE_MUSIC_TRACK.name,
      group: 'garage',
    });
    if (VICTORY_MUSIC_TRACKS[0]) {
      tracks.push({
        idx: VICTORY_TRACK_IDX,
        name: VICTORY_MUSIC_TRACKS[0].name,
        group: 'victory',
      });
    }
    return tracks;
  }

  private normalizeMenuThemeIdx(idx: number): number {
    if (idx === MENU_TRACK_IDX || idx === GARAGE_TRACK_IDX || idx === VICTORY_TRACK_IDX) {
      return idx;
    }
    if (idx >= 0 && idx < RACE_MUSIC_TRACKS.length) {
      if (RACE_MUSIC_TRACKS[idx].src === MENU_MUSIC_TRACK.src) {
        return MENU_TRACK_IDX;
      }
      return idx;
    }
    return MENU_TRACK_IDX;
  }

  public setMenuThemeTrack(idx: number, crossfade = true): number {
    const normalized = this.normalizeMenuThemeIdx(idx);
    this.menuThemeTrackIdx = normalized;
    try {
      localStorage.setItem(MENU_THEME_STORAGE_KEY, String(normalized));
    } catch {
      // ignore storage errors
    }

    const token = ++this.menuThemeSwitchToken;
    this.introMusicFade = 1.0;

    if (!crossfade || this.musicMuted || !this.musicActive) {
      const spec = this.getTrackSpecByIdx(normalized);
      this.currentTrack = spec.normalizedIdx;
      this.playMusicSource(spec.src, true, true);
      this.onTrackChangeListener?.(this.currentTrack);
      return this.currentTrack;
    }

    void this.fadeOutMusic(0.32).then(() => {
      if (token !== this.menuThemeSwitchToken) return;
      const spec = this.getTrackSpecByIdx(normalized);
      this.currentTrack = spec.normalizedIdx;
      this.jCutMusicFade = 0;
      this.playMusicSource(spec.src, true, true);
      this.fadeInMusic(0.45);
      this.onTrackChangeListener?.(this.currentTrack);
    });
    return normalized;
  }

  public setIntroMusicFade(factor: number): void {
    const next = Math.max(0, Math.min(1, Number.isFinite(factor) ? factor : 1));
    if (Math.abs(next - this.introMusicFade) < 0.002) return;
    this.introMusicFade = next;
    this.syncMusicGain();
  }

  public startIntroMusic(): void {
    this.menuThemeSwitchToken += 1;
    this.introMusicFade = 1.0;
    this.setIntroCutsceneActive(true);
    this.playTrack(INTRO_TRACK_IDX, true);
    this.onTrackChangeListener?.(this.currentTrack);
  }

  public startMenuMusic(): void {
    this.menuThemeSwitchToken += 1;
    this.introMusicFade = 1.0;
    this.setIntroCutsceneActive(false);
    const targetIdx = this.normalizeMenuThemeIdx(this.menuThemeTrackIdx);
    const shouldReset = this.currentTrack !== targetIdx || !this.musicActive;
    const spec = this.getTrackSpecByIdx(targetIdx);
    this.preGarageTrack = null;
    this.preGarageTime = 0;
    this.currentTrack = spec.normalizedIdx;
    this.playMusicSource(spec.src, true, shouldReset);
    this.onTrackChangeListener?.(this.currentTrack);
  }

  public startGarageMusic(): void {
    this.setIntroCutsceneActive(false);
    if (this.currentTrack === GARAGE_TRACK_IDX && this.musicActive) {
      if (this.musicEl && this.musicEl.paused && !this.usingFallback && !this.musicMuted) {
        this.tryPlayActiveAudio();
      }
      return;
    }

    // Save previous track & position so returning from the garage resumes smoothly
    this.preGarageTrack = this.currentTrack;
    this.preGarageTime = !this.usingFallback && this.musicEl ? this.musicEl.currentTime : 0;

    this.currentTrack = GARAGE_TRACK_IDX;
    this.playMusicSource(GARAGE_MUSIC_TRACK.src, true, true);
    this.onTrackChangeListener?.(this.currentTrack);
  }

  public exitGarageMusic(): void {
    const prevTrack = this.preGarageTrack;
    const prevTime = this.preGarageTime;
    this.preGarageTrack = null;
    this.preGarageTime = 0;

    if (this.currentTrack !== GARAGE_TRACK_IDX) return;

    if (prevTrack !== null && prevTrack !== GARAGE_TRACK_IDX) {
      this.playTrack(prevTrack, false, prevTime);
      this.onTrackChangeListener?.(this.currentTrack);
      return;
    }

    this.startMenuMusic();
  }

  public startVictoryMusic(): void {
    this.setIntroCutsceneActive(false);
    if (VICTORY_MUSIC_TRACKS.length === 0) return;
    this.preGarageTrack = null;
    this.preGarageTime = 0;
    const subIdx = this.victoryPlaylistCursor % VICTORY_MUSIC_TRACKS.length;
    this.victoryPlaylistCursor = (this.victoryPlaylistCursor + 1) % VICTORY_MUSIC_TRACKS.length;
    const src = VICTORY_MUSIC_TRACKS[subIdx]?.src ?? MENU_MUSIC_TRACK.src;
    this.currentTrack = VICTORY_TRACK_IDX;
    this.playMusicSource(src, true, true);
    this.onTrackChangeListener?.(this.currentTrack);
  }

  public startMusic(trackIdx?: number): void {
    this.setIntroCutsceneActive(false);
    let target: number;
    if (trackIdx !== undefined) {
      target = trackIdx;
    } else {
      target = this.racePlaylistCursor;
      this.racePlaylistCursor = (this.racePlaylistCursor + 1) % RACE_MUSIC_TRACKS.length;
    }
    const shouldReset = this.currentTrack !== target || !this.musicActive;
    this.playTrack(target, shouldReset);
    this.onTrackChangeListener?.(this.currentTrack);
  }

  public cancelJCutFade(): void {
    if (this.jCutFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.jCutFadeTimer);
      this.jCutFadeTimer = null;
    }
  }

  /** Smoothly fades out outgoing music over durationSec (default 0.8s) using linear envelope ramps. */
  public fadeOutMusic(durationSec = 0.8): Promise<void> {
    this.cancelJCutFade();
    const safeDur = Math.max(0.1, durationSec);
    if (!this.musicActive || this.jCutMusicFade <= 0.005) {
      this.jCutMusicFade = 0;
      this.syncMusicGain();
      this.stopMusic();
      this.jCutMusicFade = 1.0;
      return Promise.resolve();
    }

    // Smooth Web Audio gain ramp if fallback node is active
    if (this.musicFallbackGain && this.ctx && (this.ctx.state as string) !== 'closed') {
      const now = this.ctx.currentTime;
      try {
        this.musicFallbackGain.gain.cancelScheduledValues(now);
        this.musicFallbackGain.gain.setValueAtTime(this.musicFallbackGain.gain.value, now);
        this.musicFallbackGain.gain.linearRampToValueAtTime(0, now + safeDur);
      } catch {
        // ignore
      }
    }

    return new Promise((resolve) => {
      const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const startFade = this.jCutMusicFade;
      const tick = () => {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const t = Math.min(1, (nowMs - startMs) / (safeDur * 1000));
        this.jCutMusicFade = startFade * (1 - t);
        if (this.musicEl) {
          this.musicEl.volume = this.getEffectiveMusicVolume();
        }
        if (t >= 1) {
          this.cancelJCutFade();
          this.stopMusic();
          this.jCutMusicFade = 1.0;
          resolve();
        }
      };
      this.jCutFadeTimer = window.setInterval(tick, 20);
      tick();
    });
  }

  /** Smoothly fades IN incoming scene music over durationSec (default 1.5s) for J-Cut audio pre-lap. */
  public fadeInMusic(durationSec = 1.5): void {
    this.cancelJCutFade();
    const safeDur = Math.max(0.1, durationSec);
    this.jCutMusicFade = 0;
    this.syncMusicGain();

    if (this.musicFallbackGain && this.ctx && (this.ctx.state as string) !== 'closed') {
      const targetVol = this.isEffectiveMusicMuted()
        ? 0
        : MUSIC_VOLUME *
          this.musicVolumeScale *
          this.chopperCutsceneDuck *
          this.policeVoiceDuck *
          this.introMusicFade;
      const now = this.ctx.currentTime;
      try {
        this.musicFallbackGain.gain.cancelScheduledValues(now);
        this.musicFallbackGain.gain.setValueAtTime(0, now);
        this.musicFallbackGain.gain.linearRampToValueAtTime(targetVol, now + safeDur);
      } catch {
        // ignore
      }
    }

    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.jCutFadeTimer = window.setInterval(() => {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const t = Math.min(1, (nowMs - startMs) / (safeDur * 1000));
      this.jCutMusicFade = t;
      if (this.musicEl) {
        this.musicEl.volume = this.getEffectiveMusicVolume();
      }
      if (t >= 1) {
        this.jCutMusicFade = 1.0;
        this.syncMusicGain();
        this.cancelJCutFade();
      }
    }, 20);
  }

  /**
   * Starts the incoming scene's music immediately behind the black LOADING... screen
   * and smoothly fades it in over `fadeInSec` (default 1.5s) for the J-Cut pre-lap.
   */
  public startSceneMusicJCut(
    mode: 'intro' | 'menu' | 'garage' | 'race',
    fadeInSec = 1.5,
  ): void {
    this.jCutMusicFade = 0;
    if (mode === 'intro') {
      this.startIntroMusic();
    } else if (mode === 'garage') {
      this.startGarageMusic();
    } else if (mode === 'race') {
      this.startMusic();
    } else {
      this.startMenuMusic();
    }
    this.fadeInMusic(fadeInSec);
  }

  public stopMusic(): void {
    this.cancelJCutFade();
    this.musicPlayToken += 1;
    this.clearMusicRetryTimer();
    this.musicNeedsCanPlayRetry = false;
    this.musicStallCount = 0;
    this.musicActive = false;
    this.pendingPlay = false;
    this.pendingSeekSec = null;
    this.preGarageTrack = null;
    this.preGarageTime = 0;
    this.introMusicFade = 1.0;
    this.jCutMusicFade = 1.0;
    this.stopFallbackMusic();
    if (this.musicEl) {
      this.musicEl.pause();
      try {
        this.musicEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  // Helper to spawn a short filtered noise burst
  private triggerNoiseBurst(
    buffer: AudioBuffer | null,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainStart: number,
    reverbAmt = 0.25,
    useHardClip = false,
  ): void {
    if (!this.ctx || !this.sfxGain || !buffer || (this.ctx.state as string) === 'closed') return;
    if (this.activeSfxVoices >= this.maxSfxVoices) return;
    const safeDur = Math.max(0.02, Math.min(3.0, this.safeFinite(duration, 0.15)));
    const safeStart = Math.max(this.ctx.currentTime, this.safeFinite(startTime, this.ctx.currentTime));
    const safeFreqStart = Math.max(20, Math.min(20000, this.safeFinite(freqStart, 800)));
    const safeFreqEnd = Math.max(20, Math.min(20000, this.safeFinite(freqEnd, 240)));
    const safeGain = Math.max(0.001, Math.min(2.0, this.safeFinite(gainStart, 0.2)));
    const safeQ = Math.max(0.001, Math.min(30, this.safeFinite(q, 1.0)));

    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = safeQ;
      filter.frequency.setValueAtTime(safeFreqStart, safeStart);
      filter.frequency.exponentialRampToValueAtTime(safeFreqEnd, safeStart + safeDur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(safeGain, safeStart);
      g.gain.exponentialRampToValueAtTime(0.001, safeStart + safeDur);

      let shaper: WaveShaperNode | null = null;
      if (useHardClip && this.hardClipCurve) {
        shaper = this.ctx.createWaveShaper();
        shaper.curve = this.hardClipCurve;
        src.connect(filter);
        filter.connect(shaper);
        shaper.connect(g);
      } else {
        src.connect(filter);
        filter.connect(g);
      }

      let rs: GainNode | null = null;
      g.connect(this.sfxGain);
      if (this.reverbSend && reverbAmt > 0) {
        rs = this.ctx.createGain();
        rs.gain.value = Math.min(1, reverbAmt);
        g.connect(rs);
        rs.connect(this.reverbSend);
      }

      this.attachAutoDisconnect(src, [filter, shaper, g, rs], true, undefined, Math.ceil((safeDur + 0.5) * 1000));
      src.start(safeStart);
      src.stop(safeStart + safeDur + 0.03);
    } catch {
      // ignore
    }
  }

  // 1. Real Car Starter Ignition & Catch Sample (per-car pitch profile)
  public playEngineIgnition(carId: CarId = this.activeCarId): void {
    this.setCarProfile(carId);
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const spec = CAR_ENGINE_SPECS[carId];

    if (this.engineIgnitionBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.engineIgnitionBuffer;
      src.playbackRate.setValueAtTime(spec.ignitionPitch, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.85, now + 0.05);
      g.gain.setValueAtTime(0.85, now + 1.85);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.75);

      src.connect(g);
      g.connect(this.sfxGain);
      let rs: GainNode | null = null;
      if (this.reverbSend) {
        rs = this.ctx.createGain();
        rs.gain.value = 0.14;
        g.connect(rs);
        rs.connect(this.reverbSend);
      }
      this.attachAutoDisconnect(src, [g, rs], true, undefined, 3400);
      src.start(now, 0, 2.8);
      return;
    }

    // Minimal fallback only if sample hasn't decoded yet
    this.triggerNoiseBurst(this.brownNoiseBuffer, now, 0.35, 'lowpass', 620, 180, 1.0, 0.32, 0.2, true);
  }

  // Aggressive engine roar burst for start-line launch, Nitro surge, or Garage car preview
  public playEngineRoar(carId: CarId = this.activeCarId, level = 0.65): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEngineRoarAt < 2.4) return;
    this.lastEngineRoarAt = now;

    const spec = CAR_ENGINE_SPECS[carId];
    if (this.engineRoarBuffer) {
      const rate = spec.ignitionPitch * (carId === 'marauder' ? 0.96 : 1.02);
      this.playSampleBuffer(this.engineRoarBuffer, level, rate, 0.16);
    }
  }

  public playCarSelectPreview(carId: CarId): void {
    this.setCarProfile(carId);
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const loopBuf = this.carEngineLoopBuffers[carId];
    const spec = CAR_ENGINE_SPECS[carId];
    if (loopBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = loopBuf;
      src.loop = true;
      src.playbackRate.setValueAtTime(spec.minRate * 1.05, now);
      src.playbackRate.exponentialRampToValueAtTime(spec.maxRate * 0.9, now + 0.45);
      src.playbackRate.exponentialRampToValueAtTime(spec.minRate * 1.02, now + 1.15);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.6, now + 0.08);
      g.gain.setValueAtTime(0.55, now + 0.7);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

      src.connect(g);
      g.connect(this.sfxGain);
      this.attachAutoDisconnect(src, [g], true, undefined, 1800);
      src.start(now);
      src.stop(now + 1.3);
      return;
    }
    void this.ensureCarEngineLoaded(carId);
    this.playEngineRoar(carId, 0.52);
  }

  // Doppler pass-by whoosh when a rival car flies past close to the player
  public playCarPassBy(carId: CarId, relSpeed: number, pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPassByAt < 1.55) return;
    this.lastPassByAt = now;

    const spec = CAR_ENGINE_SPECS[carId];
    const useRace = spec.useRacePassBy || relSpeed > 42;
    const buf = useRace ? (this.passByRaceBuffer ?? this.passByStreetBuffer) : (this.passByStreetBuffer ?? this.passByRaceBuffer);
    if (!buf) return;

    const offset = useRace ? 0.35 : 0.2;
    const dur = Math.min(2.3, Math.max(0.8, buf.duration - offset - 0.1));
    const speedFactor = Math.max(0.92, Math.min(1.25, 0.9 + relSpeed * 0.006));
    const level = Math.max(0.32, Math.min(0.75, 0.32 + relSpeed * 0.008));

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(speedFactor, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.12);
    g.gain.setValueAtTime(level, now + Math.max(0.15, dur - 0.45));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, this.safeFinite(pan, 0))), now);
      src.connect(g);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      src.connect(g);
      g.connect(this.sfxGain);
    }

    let rs: GainNode | null = null;
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.16;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }

    this.attachAutoDisconnect(src, [g, panner, rs], true, undefined, Math.ceil((dur + 0.5) * 1000));
    try {
      src.start(now, offset, dur);
    } catch {
      // ignore
    }
  }

  public playDriftEntry(gravelWeight = 0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.driftEntryBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastDriftEntryAt < 1.6) return;
    this.lastDriftEntryAt = now;

    const gWeight = Math.max(0, Math.min(1, this.safeFinite(gravelWeight, 0)));
    const hasGravel = Boolean(this.gravelSkidStereoBuffer || this.gravelSkidLeftBuffer || this.gravelSkidRightBuffer);
    const asphaltGain = hasGravel ? Math.max(0.08, 0.45 * (1 - gWeight * 0.78)) : 0.45;
    if (asphaltGain <= 0.09 && hasGravel) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.driftEntryBuffer;
    src.playbackRate.setValueAtTime(0.98 + Math.random() * 0.08, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(asphaltGain, now + 0.08);
    g.gain.setValueAtTime(asphaltGain * 0.93, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.85);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.14;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, 2500);
    try {
      src.start(now, 0.06, 1.9);
    } catch {
      // ignore
    }
  }

  public playGravelSkid(options?: {
    pan?: number;
    distance?: number;
    intensity?: number;
    isPlayer?: boolean;
    surfaceFactor?: number;
    takeIdx?: number;
  }): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const isPlayer = Boolean(options?.isPlayer);
    const surfaceFactor = Math.max(0, Math.min(1, this.safeFinite(options?.surfaceFactor ?? 1, 1)));
    if (surfaceFactor < 0.12) return;

    const maxDist = 68;
    const distance = isPlayer ? 0 : Math.max(0, this.safeFinite(options?.distance ?? 0, 0));
    if (!isPlayer && distance >= maxDist) return;

    const rawPan = isPlayer ? 0 : Math.max(-0.95, Math.min(0.95, this.safeFinite(options?.pan ?? 0, 0)));
    const intensity = Math.max(0.2, Math.min(1.35, this.safeFinite(options?.intensity ?? 1, 1)));
    const now = this.ctx.currentTime;

    // Independent cooldowns so left, right, and center skids can coexist naturally without spam
    if (isPlayer) {
      if (now - this.lastPlayerGravelSkidAt < 0.42) return;
      this.lastPlayerGravelSkidAt = now;
    } else if (rawPan < -0.08) {
      if (now - this.lastRivalGravelLeftAt < 0.95) return;
      this.lastRivalGravelLeftAt = now;
    } else if (rawPan > 0.08) {
      if (now - this.lastRivalGravelRightAt < 0.95) return;
      this.lastRivalGravelRightAt = now;
    } else {
      if (now - this.lastRivalGravelCenterAt < 0.95) return;
      this.lastRivalGravelCenterAt = now;
    }

    // Select channel buffer: Player -> Stereo center, Rival Left -> Mono Left, Rival Right -> Mono Right
    const buf = isPlayer
      ? (this.gravelSkidStereoBuffer ?? this.gravelSkidLeftBuffer ?? this.gravelSkidRightBuffer)
      : rawPan < -0.08
        ? (this.gravelSkidLeftBuffer ?? this.gravelSkidStereoBuffer)
        : rawPan > 0.08
          ? (this.gravelSkidRightBuffer ?? this.gravelSkidStereoBuffer)
          : (this.gravelSkidStereoBuffer ?? this.gravelSkidLeftBuffer ?? this.gravelSkidRightBuffer);
    if (!buf) return;

    // Pick a distinct take ("різний такт") without repeating the previous one
    let takeIndex: number;
    if (options?.takeIdx !== undefined && Number.isInteger(options.takeIdx)) {
      takeIndex = ((options.takeIdx % GRAVEL_SKID_TAKES.length) + GRAVEL_SKID_TAKES.length) % GRAVEL_SKID_TAKES.length;
    } else {
      const count = GRAVEL_SKID_TAKES.length;
      takeIndex = Math.floor(Math.random() * count);
      if (takeIndex === this.lastGravelTakeIdx) {
        takeIndex = (takeIndex + 1 + Math.floor(Math.random() * (count - 1))) % count;
      }
    }
    this.lastGravelTakeIdx = takeIndex;
    const take = GRAVEL_SKID_TAKES[takeIndex];

    const safeOffset = Math.max(0, Math.min(take.offset, Math.max(0, buf.duration - 0.3)));
    const safeDur = Math.max(0.28, Math.min(take.dur, buf.duration - safeOffset));

    // Distance attenuation & acoustic low-pass roll-off
    const distAtt = isPlayer
      ? 1.0
      : distance <= 6
        ? 1.0
        : Math.pow(Math.max(0, 1 - (distance - 6) / (maxDist - 6)), 1.55);
    const level = Math.max(
      0.015,
      Math.min(0.82, (isPlayer ? 0.56 : 0.68) * take.gain * intensity * surfaceFactor * distAtt),
    );
    if (level < 0.02) return;

    const rate =
      take.rateMin +
      Math.random() * (take.rateMax - take.rateMin) +
      (isPlayer ? (intensity - 0.8) * 0.05 : 0);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(Math.max(0.75, Math.min(1.28, rate)), now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isPlayer ? 5600 : 1050 + distAtt * 4200, now);
    lp.Q.value = 0.65;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.04);
    g.gain.setValueAtTime(level * 0.9, now + Math.max(0.08, safeDur - 0.22));
    g.gain.exponentialRampToValueAtTime(0.001, now + safeDur);

    let panner: StereoPannerNode | null = null;
    src.connect(lp);
    lp.connect(g);
    if (!isPlayer && typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      const finalPan =
        rawPan < -0.08
          ? Math.max(-0.95, Math.min(-0.18, rawPan))
          : rawPan > 0.08
            ? Math.min(0.95, Math.max(0.18, rawPan))
            : rawPan;
      panner.pan.setValueAtTime(finalPan, now);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }

    let rs: GainNode | null = null;
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = isPlayer ? 0.12 : 0.12 + (1 - distAtt) * 0.22;
      (panner ?? g).connect(rs);
      rs.connect(this.reverbSend);
    }

    this.attachAutoDisconnect(src, [lp, g, panner, rs], true, undefined, Math.ceil((safeDur + 0.4) * 1000));
    try {
      src.start(now, safeOffset, safeDur);
    } catch {
      // ignore
    }
  }

  public playGearShift(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGearShiftAt < 0.14) return;
    this.lastGearShiftAt = now;
    // Tactile mechanical latch clunk + brief exhaust pop on shift cut
    this.playSliceSfx(this.carLatchBuffer, 0.14, 0.34, 0.56, 0.94, 1.08, 0.008, 0.1, 0.12);
    this.triggerNoiseBurst(this.brownNoiseBuffer, now, 0.085, 'lowpass', 620, 130, 1.3, 0.28, 0.22, true);
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.015, 0.14, 'bandpass', 3000, 1150, 4.2, 0.11, 0.18);
  }

  private playSliceSfx(
    buf: AudioBuffer | null,
    offset: number,
    dur: number,
    level: number,
    rateMin: number,
    rateMax: number,
    fadeIn = 0.02,
    fadeOut = 0.14,
    reverb = 0.18,
    priority = false,
    delaySec = 0,
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !buf) return false;
    const limit = priority ? this.maxSfxVoices + 4 : this.maxSfxVoices;
    if (this.activeSfxVoices >= limit) return false;
    const safeDelay = Math.max(0, Math.min(2, delaySec));
    const now = this.ctx.currentTime + safeDelay;
    const safeOffset = Math.max(0, Math.min(offset, Math.max(0, buf.duration - 0.12)));
    const safeDur = Math.max(0.1, Math.min(dur, buf.duration - safeOffset));
    const rate = rateMin + Math.random() * Math.max(0, rateMax - rateMin);
    const amp = Math.max(0.04, Math.min(1.15, level));

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const g = this.ctx.createGain();
    const fi = Math.max(0.008, Math.min(fadeIn, safeDur * 0.35));
    const fo = Math.max(0.04, Math.min(fadeOut, safeDur * 0.55));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + fi);
    if (safeDur - fo > fi) {
      g.gain.setValueAtTime(amp * 0.94, now + safeDur - fo);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + safeDur);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && reverb > 0.01) {
      rs = this.ctx.createGain();
      rs.gain.value = reverb;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((safeDelay + safeDur / rate) * 1000) + 280);
    try {
      src.start(now, safeOffset, safeDur);
      return true;
    } catch {
      return false;
    }
  }

  public playTurboBlowOff(intensity = 0.75): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTurboBlowOffAt < 0.28) return;
    this.lastTurboBlowOffAt = now;
    const amp = Math.max(0.1, Math.min(1, this.safeFinite(intensity, 0.75)));
    if (this.playSliceSfx(this.jetBlastBuffer, 5.8, 0.42, 0.56 * amp, 1.55, 1.72, 0.015, 0.16, 0.14)) {
      return;
    }
    // Fallback crisp high-pressure turbo blow-off hiss ("pssh") + subtle flutter tail
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.16, 'bandpass', 3400, 1250, 3.8, 0.14 * amp, 0.16);
    this.triggerNoiseBurst(this.pinkNoiseBuffer, now + 0.055, 0.09, 'bandpass', 2400, 1100, 4.6, 0.065 * amp, 0.12);
  }

  public playBackfirePop(intensity = 0.75): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const amp = Math.max(0.1, Math.min(1, this.safeFinite(intensity, 0.75)));
    const now = this.ctx.currentTime;
    // Soft, heavily low-pass filtered (< 220 Hz) muffled exhaust burble — ZERO sharp tapping/clicking noise!
    this.triggerNoiseBurst(this.brownNoiseBuffer, now, 0.095, 'lowpass', 210, 82, 0.9, 0.22 * amp, 0.14, true);
  }

  public updateEngine(
    active: boolean,
    rpmRatio: number,
    boosting: boolean,
    airborne: boolean,
    drifting = false,
    scrapeLevel = 0,
    nitroPct = 100,
    throttleLoad = 0.5,
    isRevLimiting = false,
    gravelDriveAmount = 0,
    gravelDriftAmount = 0,
  ): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineSampleGain) return;
    if ((this.ctx.state as string) === 'closed') return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.engineSampleGain.gain.setTargetAtTime(0, now, 0.08);
      this.engineTurboGain?.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.08);
      this.driftSampleGain?.gain.setTargetAtTime(0, now, 0.08);
      this.gravelDriveSampleGain?.gain.setTargetAtTime(0, now, 0.08);
      this.gravelDriftSampleGain?.gain.setTargetAtTime(0, now, 0.08);
      this.scrapeSampleGain?.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroSampleGain?.gain.setTargetAtTime(0, now, 0.08);
      this.jetAirGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const safeRpm = Math.max(0, Math.min(1, this.safeFinite(rpmRatio, 0)));
    const safeLoad = Math.max(0, Math.min(1, this.safeFinite(throttleLoad, 0.5)));
    const safeScrape = Math.max(0, Math.min(1, this.safeFinite(scrapeLevel, 0)));
    const safeNitroPct = Math.max(0, Math.min(100, this.safeFinite(nitroPct, 100)));

    // Throttle WebAudio parameter scheduling (~60Hz max) so sub-step physics never flood the audio thread
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastEngineUpdateMs < 14) return;
    this.lastEngineUpdateMs = nowMs;

    const loadBoost = 0.55 + safeLoad * 0.45 + (boosting ? 0.18 : 0);

    const engClass = getVehicleHandlingProfile(this.activeCarId).engineClass;

    // Compute true ~14 Hz automotive fuel-cut envelope directly inside the engine gain bus
    // (smooth linearRampToValueAtTime attack/release — zero harsh clicks, zero synthetic tapping!)
    let revCutGainEnv = 1.0;
    let revCutPitchEnv = 1.0;
    if (isRevLimiting) {
      const dtSec =
        this.revLimitLastMs > 0 ? Math.min(0.08, Math.max(0.001, (nowMs - this.revLimitLastMs) / 1000)) : 0.016;
      this.revLimitLastMs = nowMs;
      this.revLimitPhase = (this.revLimitPhase + dtSec * 14.0) % 1.0;
      // Smooth trapezoid/raised-cosine flutter ("brrr-brrr-brrr") dipping to ~28% power on fuel cut
      const wave = 0.5 + 0.5 * Math.cos(this.revLimitPhase * Math.PI * 2);
      const shaped = wave * wave; // stays full longer, dips cleanly without clicks
      revCutGainEnv = 0.28 + 0.72 * shaped;
      revCutPitchEnv = 0.955 + 0.05 * shaped;
      this.revLimitActiveLast = true;
      // Rare soft (<220 Hz) muffled exhaust burble only while holding limiter continuously
      this.revLimitBurbleCooldown = Math.max(0, this.revLimitBurbleCooldown - dtSec);
      if (this.revLimitBurbleCooldown <= 0 && !airborne) {
        this.revLimitBurbleCooldown = 0.95 + Math.random() * 0.45;
        this.playBackfirePop(0.32);
      }
    } else {
      if (this.revLimitActiveLast) {
        this.revLimitActiveLast = false;
        this.revLimitPhase = 0;
        this.revLimitLastMs = 0;
        this.revLimitBurbleCooldown = 0.35;
      }
    }

    // Primary: real normalized car engine MP3 sample loop (ZERO MIDI sawtooth/sine buzzing!)
    const spec = CAR_ENGINE_SPECS[this.activeCarId];
    const hasSampleLoop = this.ensureEngineSampleLoop(this.activeCarId);
    if (hasSampleLoop && this.engineSampleSrc) {
      if (!this.engineSynthMuted) {
        this.engineSynthMuted = true;
        this.engineGain.gain.setTargetAtTime(0, now, 0.035);
      }
      const rate =
        (spec.minRate +
          safeRpm * (spec.maxRate - spec.minRate) +
          (boosting ? 0.14 : 0) +
          (airborne ? 0.08 : 0)) *
        revCutPitchEnv;
      this.engineSampleSrc.playbackRate.setTargetAtTime(Math.max(0.25, rate), now, 0.025);
      const cutoff =
        (spec.filterBaseHz +
          safeRpm * spec.filterSweepHz * (0.72 + safeLoad * 0.36) +
          (boosting ? 750 : 0)) *
        (isRevLimiting ? 0.72 + 0.28 * revCutGainEnv : 1.0);
      this.engineFilter?.frequency.setTargetAtTime(Math.max(200, Math.min(18000, cutoff)), now, 0.03);
      const sampleBlend = Math.max(
        0,
        spec.baseGain * 0.96 * (0.62 + safeRpm * 0.4) * loadBoost * revCutGainEnv,
      );
      if (isRevLimiting) {
        try {
          this.engineSampleGain.gain.cancelScheduledValues(now);
          this.engineSampleGain.gain.setValueAtTime(this.engineSampleGain.gain.value, now);
          this.engineSampleGain.gain.linearRampToValueAtTime(sampleBlend, now + 0.02);
        } catch {
          this.engineSampleGain.gain.setTargetAtTime(sampleBlend, now, 0.015);
        }
      } else {
        this.engineSampleGain.gain.setTargetAtTime(sampleBlend, now, 0.05);
      }
    } else {
      // Soft muffled temporary rumble ONLY while the car's real MP3 is still downloading/decoding
      this.engineSynthMuted = false;
      this.engineSampleGain.gain.setTargetAtTime(0, now, 0.04);
      const idleHz = engClass === 'heavy_truck' ? 34 : engClass === 'hover_turbine' ? 68 : 48;
      const peakHz = engClass === 'heavy_truck' ? 92 : engClass === 'hover_turbine' ? 185 : 138;
      const baseHz = (idleHz + safeRpm * (peakHz - idleHz) + (boosting ? 14 : 0)) * revCutPitchEnv;
      this.engineOsc1?.frequency.setTargetAtTime(baseHz, now, 0.03);
      this.engineOsc2?.frequency.setTargetAtTime(baseHz * 1.008, now, 0.03);
      this.engineSubOsc?.frequency.setTargetAtTime(baseHz * 0.5, now, 0.03);
      this.engineSynthFilter?.frequency.setTargetAtTime(
        (160 + safeRpm * 240) * (isRevLimiting ? 0.65 + 0.35 * revCutGainEnv : 1.0),
        now,
        0.035,
      );
      this.engineSynthFilter?.Q.setTargetAtTime(0.8, now, 0.05);
      this.engineNoiseFilter?.frequency.setTargetAtTime(180 + safeRpm * 420, now, 0.05);
      this.engineNoiseGain?.gain.setTargetAtTime(0.32 * (0.5 + safeRpm * 0.5), now, 0.05);
      const synthBlend = Math.max(0, 0.085 * loadBoost * revCutGainEnv);
      if (isRevLimiting) {
        try {
          this.engineGain.gain.cancelScheduledValues(now);
          this.engineGain.gain.setValueAtTime(this.engineGain.gain.value, now);
          this.engineGain.gain.linearRampToValueAtTime(synthBlend, now + 0.02);
        } catch {
          this.engineGain.gain.setTargetAtTime(synthBlend, now, 0.015);
        }
      } else {
        this.engineGain.gain.setTargetAtTime(synthBlend, now, 0.05);
      }
    }

    // Subtle zero-allocation supercharger / turbo / turbine whine tuned per engine class under throttle load
    if (this.engineTurboOsc && this.engineTurboGain) {
      const turboMinHz =
        engClass === 'heavy_truck'
          ? 640
          : engClass === 'v8_muscle'
          ? 760
          : engClass === 'hover_turbine'
          ? 520
          : 960;
      const turboMaxHz =
        engClass === 'heavy_truck'
          ? 1680
          : engClass === 'v8_muscle'
          ? 2150
          : engClass === 'hover_turbine'
          ? 1980
          : 2850;
      const spool = Math.max(0, (safeRpm - 0.2) / 0.8);
      const loadGate = Math.max(0.18, Math.max(0, (safeLoad - 0.18) / 0.82));
      const turboHz = turboMinHz + spool * (turboMaxHz - turboMinHz) + (boosting ? 340 : 0);
      const classLevel =
        engClass === 'hover_turbine' ? 0.052 : engClass === 'v8_muscle' ? 0.032 : engClass === 'heavy_truck' ? 0.024 : 0.03;
      const turboLevel =
        (spool * loadGate * classLevel + (boosting ? classLevel * 0.45 : 0)) * (isRevLimiting ? revCutGainEnv : 1.0);
      this.engineTurboOsc.frequency.setTargetAtTime(turboHz, now, 0.055);
      this.engineTurboFilter?.frequency.setTargetAtTime(turboHz, now, 0.055);
      this.engineTurboGain.gain.setTargetAtTime(turboLevel, now, 0.035);
    }

    const safeGravelDrive = Math.max(0, Math.min(1, this.safeFinite(gravelDriveAmount, 0)));
    const safeGravelDrift = Math.max(0, Math.min(1, this.safeFinite(gravelDriftAmount, 0)));

    // Continuous tire screech / gravel skid layer (crossfades cleanly by surface gravel factor)
    const hasGravelDriftLoop = Boolean(this.gravelDriftSampleSrc && this.gravelDriftSampleGain);
    if (this.driftSampleSrc && this.driftSampleGain) {
      this.driftGain?.gain.setTargetAtTime(0, now, 0.04);
      this.driftSampleSrc.playbackRate.setTargetAtTime(0.88 + safeRpm * 0.26, now, 0.06);
      const asphaltScale = hasGravelDriftLoop ? Math.max(0.18, 1 - safeGravelDrift * 0.72) : 1.0;
      this.driftSampleGain.gain.setTargetAtTime(
        drifting && !airborne ? 0.34 * asphaltScale : 0,
        now,
        0.05,
      );
    } else {
      this.driftFilter?.frequency.setTargetAtTime(980 + safeRpm * 420, now, 0.06);
      this.driftGain?.gain.setTargetAtTime(drifting && !airborne ? 0.14 : 0, now, 0.05);
    }

    // Continuous player center gravel drift bed (VEHSkid Stereo)
    if (this.gravelDriftSampleSrc && this.gravelDriftSampleGain) {
      this.gravelDriftSampleSrc.playbackRate.setTargetAtTime(0.9 + safeRpm * 0.22, now, 0.04);
      this.gravelDriftFilter?.frequency.setTargetAtTime(2400 + safeRpm * 2400, now, 0.04);
      this.gravelDriftSampleGain.gain.setTargetAtTime(
        drifting && !airborne ? 0.34 * safeGravelDrift : 0,
        now,
        0.025,
      );
    }

    // Continuous low-speed gravel rolling bed (VEHCar_Various_Driving_at_Slow_Speed, +15% volume)
    if (this.gravelDriveSampleSrc && this.gravelDriveSampleGain) {
      this.gravelDriveSampleSrc.playbackRate.setTargetAtTime(0.76 + safeRpm * 0.42, now, 0.05);
      this.gravelDriveFilter?.frequency.setTargetAtTime(1250 + safeGravelDrive * 1550, now, 0.045);
      this.gravelDriveSampleGain.gain.setTargetAtTime(
        !airborne && safeGravelDrive > 0.02 ? 0.207 * safeGravelDrive : 0,
        now,
        0.035,
      );
    }

    // Continuous guardrail metal-scrape layer
    if (this.scrapeSampleSrc && this.scrapeSampleGain) {
      this.scrapeSampleSrc.playbackRate.setTargetAtTime(0.85 + safeScrape * 0.35, now, 0.05);
      this.scrapeSampleGain.gain.setTargetAtTime(
        !airborne && safeScrape > 0.02 ? 0.14 + safeScrape * 0.38 : 0,
        now,
        0.04,
      );
    }

    // Continuous nitro jet layer (real MP3 loop when loaded, brown-noise fallback otherwise)
    const lowNitroScale = safeNitroPct < 10 ? 0.25 + 0.75 * Math.max(0, safeNitroPct / 10) : 1.0;
    if (this.nitroSampleSrc && this.nitroSampleGain) {
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.04);
      this.nitroSampleGain.gain.setTargetAtTime(boosting ? 0.42 * lowNitroScale : 0, now, 0.06);
    } else {
      this.nitroGain?.gain.setTargetAtTime(boosting ? 0.22 * lowNitroScale : 0, now, 0.05);
    }

    // Sustained air-turbine loop (AEROJet_Blast_Off_Clean): grounded weight during jumps & nitro boost
    if (this.jetAirLoopSrc && this.jetAirGain && this.jetAirFilter) {
      const airBoost = boosting && airborne;
      const targetGain = airBoost
        ? 0.56 * (0.45 + 0.55 * lowNitroScale)
        : airborne
          ? 0.42
          : boosting
            ? 0.3 * lowNitroScale
            : 0;
      const targetRate = airborne
        ? 1.06 + safeRpm * 0.14 + (boosting ? 0.08 : 0)
        : 1.0 + safeRpm * 0.22;
      const targetCutoff = airborne
        ? 2650 + safeRpm * 1500 + (boosting ? 650 : 0)
        : 2150 + safeRpm * 1450;
      this.jetAirLoopSrc.playbackRate.setTargetAtTime(targetRate, now, 0.06);
      this.jetAirFilter.frequency.setTargetAtTime(targetCutoff, now, 0.06);
      this.jetAirGain.gain.setTargetAtTime(targetGain, now, targetGain > 0 ? 0.07 : 0.11);
    }
  }

  public playWeaponFire(kind: FrontWeaponId, volumeScale = 1.0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;

    // Dedicated ion laser cannon ('laser') uses the uploaded laser sample
    if (kind === 'laser' && this.laserBuffer) {
      const rate = 1.02 + Math.random() * 0.08;
      if (this.playSampleBuffer(this.laserBuffer, 0.82 * volumeScale, rate, 0.16)) {
        return;
      }
    }

    // Plasma Twin, Homing Missiles & Tri-Barrage Rockets use the missile launch sample
    if (this.missileFireBuffer) {
      const rate = kind === 'plasma' ? 1.14 : kind === 'scatter' ? 0.96 : 1.0;
      const level = (kind === 'plasma' ? 0.85 : kind === 'scatter' ? 1.15 : 1.08) * volumeScale;
      if (this.playSampleBuffer(this.missileFireBuffer, level, rate, 0.15, 0.42)) {
        if (kind === 'plasma' && this.elecHissBuffer) {
          const tNow = this.ctx.currentTime;
          if (tNow - this.lastPlasmaElecAt >= 0.14) {
            if (this.playSliceSfx(this.elecHissBuffer, 0, 0.42, 0.42 * volumeScale, 1.38, 1.52, 0.008, 0.14, 0.14, false)) {
              this.lastPlasmaElecAt = tNow;
            }
          }
        }
        if (kind === 'missile' && this.spiralWhooshBuffer) {
          const tNow = this.ctx.currentTime;
          if (tNow - this.lastSpiralWhooshAt >= 0.22) {
            if (this.playSliceSfx(this.spiralWhooshBuffer, 0, 1.04, 0.72 * volumeScale, 1.04, 1.18, 0.015, 0.24, 0.22, false, 0.03)) {
              this.lastSpiralWhooshAt = tNow;
            }
          }
        }
        return;
      }
    }

    const now = this.ctx.currentTime;

    if (kind === 'plasma') {
      // High-energy railgun/plasma capacitor snap + sub-punch + ionized sizzle
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.17);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(190, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.12);
      sg.gain.setValueAtTime(0.4, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      sub.connect(sg);
      sg.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 0.14);

      this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.16, 'bandpass', 3200, 620, 2.2, 0.26, 0.35);
      return;
    }

    if (kind === 'scatter') {
      // Triple staggered heavy autocannon/rocket salvo
      [0, 0.045, 0.09].forEach((offset) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'triangle';
        kick.frequency.setValueAtTime(220, t);
        kick.frequency.exponentialRampToValueAtTime(42, t + 0.14);
        kg.gain.setValueAtTime(0.42, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        kick.connect(kg);
        kg.connect(this.sfxGain);
        kick.start(t);
        kick.stop(t + 0.17);

        this.triggerNoiseBurst(this.pinkNoiseBuffer, t, 0.2, 'bandpass', 1850, 260, 1.1, 0.36, 0.38, true);
      });
      return;
    }

    // Heavy KO-800 Homing Missile: pneumatic launcher thunk + rocket motor roar
    const tube = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    tube.type = 'sine';
    tube.frequency.setValueAtTime(175, now);
    tube.frequency.exponentialRampToValueAtTime(44, now + 0.13);
    tg.gain.setValueAtTime(0.46, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    tube.connect(tg);
    tg.connect(this.sfxGain);
    tube.start(now);
    tube.stop(now + 0.16);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.08, 'highpass', 2200, 1200, 1.0, 0.26, 0.25);
    this.triggerNoiseBurst(this.pinkNoiseBuffer, now + 0.02, 0.42, 'bandpass', 1400, 380, 0.9, 0.44, 0.45, true);
  }

  // Metal-on-Metal Car Slam scaled by collision velocity
  public playCarCollision(intensity = 0.7): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCollisionAt < 0.18) return;
    this.lastCollisionAt = now;

    const power = Math.max(0.28, Math.min(1.0, intensity));

    if (this.carCollisionBuffer) {
      const rate = 0.94 + Math.random() * 0.12 + (1 - power) * 0.08;
      this.playSampleBuffer(this.carCollisionBuffer, 0.45 + power * 0.55, rate, 0.18);
      if (
        power >= 0.78 &&
        this.wallCrashBuffer &&
        this.activeSfxVoices < this.maxSfxVoices &&
        now - this.lastMassiveExplosionAt >= 1.2 &&
        now - this.lastAerialExplosionAt >= 1.2 &&
        now - this.lastArmorHitAt >= 0.9
      ) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.wallCrashBuffer;
        src.playbackRate.setValueAtTime(0.96, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.42, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        src.connect(g);
        g.connect(this.sfxGain);
        this.attachAutoDisconnect(src, [g], true, undefined, 2200);
        try {
          src.start(now, 1.0, 1.45);
        } catch {
          // ignore
        }
      }
      if (power >= 0.68) {
        this.playColossalImpact(0.38 + power * 0.38, 0.9, 1.04, 0.22, 0.32);
      }
      if (power >= 0.72) {
        this.playMoaningMetalSlice(0.85, 1.35, 0.34 + power * 0.28, 1.08 + Math.random() * 0.14, 0.24, 0.55);
      }
      return;
    }

    // Fallback only if buffer hasn't decoded yet
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now);
    thump.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    tg.gain.setValueAtTime(0.55 * power, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(tg);
    tg.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.21);

    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.22, 'bandpass', 1350, 240, 1.4, 0.48 * power, 0.35, true);
  }

  public playGuardrailHit(intensity = 0.6): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGuardrailAt < 0.24) return;
    // Never let a wall/guardrail crash override or chase a combat/explosion hit
    if (
      now - this.lastMassiveExplosionAt < 1.35 ||
      now - this.lastAerialExplosionAt < 1.35 ||
      now - this.lastArmorHitAt < 1.05
    ) {
      return;
    }
    if (this.activeSfxVoices >= this.maxSfxVoices) return;
    this.lastGuardrailAt = now;

    const power = Math.max(0.25, Math.min(1.0, intensity));

    if (this.wallCrashBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.wallCrashBuffer;
      // Start right at the crash impact transient (skip pre-crash skid)
      const rate = 1.02 + Math.random() * 0.12 + (1 - power) * 0.08;
      src.playbackRate.setValueAtTime(rate, now);

      const g = this.ctx.createGain();
      const level = 0.36 + power * 0.56;
      const dur = 0.9 + power * 0.9;
      g.gain.setValueAtTime(level, now);
      g.gain.setValueAtTime(level * 0.7, now + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      let rs: GainNode | null = null;
      src.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) {
        rs = this.ctx.createGain();
        rs.gain.value = 0.16;
        g.connect(rs);
        rs.connect(this.reverbSend);
      }
      this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((dur + 0.5) * 1000));
      try {
        src.start(now, 0.98, dur + 0.05);
      } catch {
        // ignore
      }
      if (power >= 0.62) {
        this.playColossalImpact(0.34 + power * 0.34, 0.96, 1.12, 0.18, 0.38);
      }
      if (power >= 0.65) {
        this.playMoaningMetalSlice(0.88, 1.15, 0.28 + power * 0.28, 1.12 + Math.random() * 0.16, 0.22, 0.6);
      }
      return;
    }

    if (this.carCollisionBuffer) {
      this.playSampleBuffer(this.carCollisionBuffer, 0.38 + power * 0.45, 1.15, 0.16);
      return;
    }

    // Fallback only if buffer hasn't decoded yet
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.16, 'bandpass', 2400, 950, 2.5, 0.28 * power, 0.25);
  }

  // Metallic pipe/sign/cone knock-down clang (with subtle secondary bounce on light props)
  public playMetalPropHit(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastMetalClangAt < 0.12) return;
    this.lastMetalClangAt = now;

    if (this.metalClangBuffer) {
      const level = heavy ? 0.88 : 0.72;
      const rateMin = heavy ? 0.86 : 0.96;
      const rateMax = heavy ? 0.98 : 1.18;
      this.playSliceSfx(this.metalClangBuffer, 0, 0.47, level, rateMin, rateMax, 0.004, 0.16, 0.22);
      if (!heavy && this.activeSfxVoices < this.maxSfxVoices) {
        const bounceAt = now + 0.13 + Math.random() * 0.05;
        const rate = 1.1 + Math.random() * 0.14;
        const src = this.ctx.createBufferSource();
        src.buffer = this.metalClangBuffer;
        src.playbackRate.setValueAtTime(rate, bounceAt);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.32, bounceAt);
        src.connect(g);
        g.connect(this.sfxGain);
        this.attachAutoDisconnect(src, [g], true, undefined, 900);
        try {
          src.start(bounceAt, 0, 0.36);
        } catch {
          // ignore
        }
      }
      return;
    }

    this.playCarCollision(heavy ? 0.72 : 0.38);
  }

  // Spatial glass shatter strictly for (a) wrecked opponent cars (originates from their side/distance)
  // and (b) heavy obstacle impacts that actually stop/stall the player's car.
  public playGlassShatter(pan = 0, distance = 0, level = 0.72): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.glassShardsBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;
    if (now - this.lastGlassShardsAt < 0.28) return false;
    const safeDist = Math.max(0, this.safeFinite(distance, 0));
    const distGain = safeDist <= 14 ? 1.0 : Math.max(0, 1 - (safeDist - 14) / 82);
    if (distGain <= 0.05) return false;
    this.lastGlassShardsAt = now;

    const buf = this.glassShardsBuffer;
    const offset = Math.min(0.85, Math.max(0, buf.duration - 0.3));
    const dur = Math.min(0.9, buf.duration - offset);
    const rate = 1.04 + Math.random() * 0.18;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const distRatio = Math.min(1, safeDist / 90);
    lp.frequency.setValueAtTime(4800 - distRatio * 3650, now);

    const g = this.ctx.createGain();
    const peak = Math.max(0.05, Math.min(0.95, level * distGain));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.setValueAtTime(peak * 0.9, now + Math.max(0.06, dur - 0.22));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, this.safeFinite(pan, 0))), now);
    }

    let rs: GainNode | null = null;
    src.connect(lp);
    lp.connect(g);
    const outNode: AudioNode = panner ? (g.connect(panner), panner) : g;
    outNode.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.2 * distGain;
      outNode.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [lp, g, panner, rs], true, undefined, Math.ceil((dur / rate) * 1000) + 300);
    try {
      src.start(now, offset, dur);
      return true;
    } catch {
      return false;
    }
  }

  // Deep structural concrete/steel groan for cracking bridges (NO glass/bolt clatter!)
  public playBridgeCrack(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    if (this.playMoaningMetalSlice(0.25, 2.2, 0.72, 0.78 + Math.random() * 0.08, 0.36, 0.45)) {
      return;
    }
    this.playColossalImpact(0.68, 0.72, 0.84, 0.3, 0.35);
  }

  // Spatial crystalline ice-block crack/snap strictly for icy biomes (off-road hits & collapsing road elements)
  public playIceCrack(pan = 0, distance = 0, level = 0.85, rateScale = 1.0): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.iceCrackBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;
    if (now - this.lastIceCrackAt < 0.26) return false;
    const safeDist = Math.max(0, this.safeFinite(distance, 0));
    const distGain = safeDist <= 18 ? 1.0 : Math.max(0, 1 - (safeDist - 18) / 105);
    if (distGain <= 0.05) return false;
    this.lastIceCrackAt = now;

    const buf = this.iceCrackBuffer;
    const rate = Math.max(0.7, Math.min(1.3, rateScale * (0.94 + Math.random() * 0.14)));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const distRatio = Math.min(1, safeDist / 110);
    lp.frequency.setValueAtTime(9200 - distRatio * 6800, now);

    const g = this.ctx.createGain();
    const peak = Math.max(0.06, Math.min(0.95, level * distGain));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.012);
    g.gain.setValueAtTime(peak * 0.92, now + Math.max(0.1, buf.duration - 0.35));
    g.gain.exponentialRampToValueAtTime(0.001, now + buf.duration);

    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, this.safeFinite(pan, 0))), now);
    }

    let rs: GainNode | null = null;
    src.connect(lp);
    lp.connect(g);
    const outNode: AudioNode = panner ? (g.connect(panner), panner) : g;
    outNode.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.28 * distGain;
      outNode.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [lp, g, panner, rs], true, undefined, Math.ceil((buf.duration / rate) * 1000) + 320);
    try {
      src.start(now, 0, buf.duration);
      return true;
    } catch {
      return false;
    }
  }

  // Spatial deep water impact + submerge bubble tail (used automatically via isWaterBiome() when water/coastal planets exist)
  public playWaterPlunge(pan = 0, distance = 0, level = 0.85, rateScale = 1.0): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.waterPlungeBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;
    if (now - this.lastWaterPlungeAt < 0.45) return false;
    const safeDist = Math.max(0, this.safeFinite(distance, 0));
    const distGain = safeDist <= 22 ? 1.0 : Math.max(0, 1 - (safeDist - 22) / 130);
    if (distGain <= 0.05) return false;
    this.lastWaterPlungeAt = now;

    const buf = this.waterPlungeBuffer;
    const rate = Math.max(0.75, Math.min(1.32, rateScale * (0.95 + Math.random() * 0.1)));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const distRatio = Math.min(1, safeDist / 120);
    lp.frequency.setValueAtTime(7400 - distRatio * 5600, now);

    const g = this.ctx.createGain();
    // Cap peak at 0.85 to preserve clean headroom (source encodes to ~0 dBFS peak)
    const peak = Math.max(0.08, Math.min(0.85, level * distGain));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.setValueAtTime(peak * 0.9, now + Math.max(0.2, buf.duration - 0.55));
    g.gain.exponentialRampToValueAtTime(0.001, now + buf.duration);

    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, this.safeFinite(pan, 0))), now);
    }

    let rs: GainNode | null = null;
    src.connect(lp);
    lp.connect(g);
    const outNode: AudioNode = panner ? (g.connect(panner), panner) : g;
    outNode.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.34 * distGain;
      outNode.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [lp, g, panner, rs], true, undefined, Math.ceil((buf.duration / rate) * 1000) + 360);
    try {
      src.start(now, 0, buf.duration);
      return true;
    } catch {
      return false;
    }
  }

  // Distant outdoor Terra ambient dog bark (4-slice mono sprite + distance lowpass + room-boom highpass + pan + delay)
  public playTerraDogBark(
    pan = 0,
    distance = 55,
    level = 0.28,
    rateScale = 1.0,
    sliceIdx?: number,
    delaySec = 0,
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.terraDogBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const safeDist = Math.max(20, this.safeFinite(distance, 55));
    const distGain = safeDist <= 24 ? 1.0 : Math.max(0, 1 - (safeDist - 24) / 96);
    if (distGain <= 0.08) return false;

    const idx =
      sliceIdx !== undefined
        ? Math.abs(sliceIdx) % TERRA_DOG_SLICES.length
        : Math.floor(Math.random() * TERRA_DOG_SLICES.length);
    const [offset, dur] = TERRA_DOG_SLICES[idx];
    const startAt = this.ctx.currentTime + Math.max(0, delaySec);
    const buf = this.terraDogBuffer;
    const safeOffset = Math.min(offset, Math.max(0, buf.duration - 0.08));
    const safeDur = Math.min(dur, Math.max(0.08, buf.duration - safeOffset));
    const rate = Math.max(0.78, Math.min(1.26, rateScale));

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, startAt);

    // Strip indoor boxiness so distant barks sit naturally in open outdoor air
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(240, startAt);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const distRatio = Math.min(1, (safeDist - 20) / 95);
    lp.frequency.setValueAtTime(4600 - distRatio * 3200, startAt);

    const g = this.ctx.createGain();
    const peak = Math.max(0.02, Math.min(0.38, level * distGain));
    g.gain.setValueAtTime(0.0005, startAt);
    g.gain.linearRampToValueAtTime(peak, startAt + 0.014);
    g.gain.setValueAtTime(peak * 0.85, startAt + Math.max(0.04, (safeDur / rate) - 0.07));
    g.gain.exponentialRampToValueAtTime(0.0005, startAt + safeDur / rate);

    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.92, Math.min(0.92, this.safeFinite(pan, 0))), startAt);
    }

    let rs: GainNode | null = null;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    const outNode: AudioNode = panner ? (g.connect(panner), panner) : g;
    outNode.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.38 * distGain;
      outNode.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(
      src,
      [hp, lp, g, panner, rs],
      true,
      undefined,
      Math.ceil((delaySec + safeDur / rate) * 1000) + 340,
    );
    try {
      src.start(startAt, safeOffset, safeDur);
      return true;
    } catch {
      return false;
    }
  }

  // Schedules 1-3 distant Terra dogs replying at staggered delays, varied pitch, distance, and stereo pan
  public playTerraDogPack(speedKmh = 0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.terraDogBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastDogBarkAt < 8.5) return;
    this.lastDogBarkAt = now;

    // Gentle speed ducking: clear during countdown/idle/slow cruising, subtle texture at 250 km/h
    const speedT = Math.max(0, Math.min(1, (speedKmh - 55) / 170));
    const speedDuck = 1.0 - speedT * 0.62;
    const baseLevel = 0.32 * speedDuck;
    const baseSide = Math.random() < 0.5 ? -1 : 1;
    const baseDist = 34 + Math.random() * 32;
    const roll = Math.random();
    const count = roll < 0.35 ? 1 : roll < 0.75 ? 2 : 3;
    const startSlice = Math.floor(Math.random() * TERRA_DOG_SLICES.length);

    let delay = 0;
    for (let i = 0; i < count; i++) {
      const dist = Math.min(108, baseDist + i * (10 + Math.random() * 18));
      const panSpread = (0.48 + Math.random() * 0.42) * (i === 1 && Math.random() < 0.55 ? -baseSide : baseSide);
      const rate = 0.84 + Math.random() * 0.34;
      const lvl = baseLevel * (i === 0 ? 1.0 : 0.72 + Math.random() * 0.22);
      this.playTerraDogBark(panSpread, dist, lvl, rate, startSlice + i, delay);
      delay += 0.28 + Math.random() * 0.62;
    }
  }

  // Smart CPU-saving 2-zone inverse ambience curve:
  //  - music >= 75%: 0 (stops looping node -> zero CPU/voice overhead)
  //  - music 75% -> 20%: smoothly fades IN (0 -> 1.0, rich full ambience at 20%)
  //  - music 20% -> 0%: smoothly fades OUT (1.0 -> 0, silences everything at 0% & stops node)
  //  - explicit Mute Music button (while slider > 0%): keeps ambience at 1.0
  private computeInverseAmbienceFactor(): number {
    if (this.sfxMuted) return 0;
    const vol = this.musicVolumeScale;
    if (this.musicMuted) {
      return vol <= 0.005 ? 0 : 1.0;
    }
    if (vol >= 0.75 || vol <= 0.005) return 0;
    if (vol >= 0.20) {
      const t = (0.75 - vol) / 0.55;
      return t * t * (3 - 2 * t);
    }
    const t = vol / 0.20;
    return t * t * (3 - 2 * t);
  }

  private stopForestAmbienceNode(): void {
    if (this.forestAmbStopTimer !== null) {
      window.clearTimeout(this.forestAmbStopTimer);
      this.forestAmbStopTimer = null;
    }
    if (this.forestAmbSrc) {
      try {
        this.forestAmbSrc.stop();
        this.forestAmbSrc.disconnect();
      } catch {
        // ignore
      }
      this.forestAmbSrc = null;
    }
    if (this.forestAmbGain) {
      try {
        this.forestAmbGain.disconnect();
      } catch {
        // ignore
      }
      this.forestAmbGain = null;
    }
  }

  private ensureForestAmbienceNode(): void {
    if (!this.ctx || !this.sfxGain || !this.forestAmbBuffer || this.forestAmbSrc) return;
    if (this.forestAmbStopTimer !== null) {
      window.clearTimeout(this.forestAmbStopTimer);
      this.forestAmbStopTimer = null;
    }
    try {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.sfxGain);
      const src = this.ctx.createBufferSource();
      src.buffer = this.forestAmbBuffer;
      src.loop = true;
      src.connect(gain);
      src.start(this.ctx.currentTime);
      this.forestAmbGain = gain;
      this.forestAmbSrc = src;
    } catch {
      // ignore transient audio context errors
    }
  }

  private syncForestAmbienceGain(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const factor = this.forestAmbActive ? this.computeInverseAmbienceFactor() : 0;
    if (factor <= 0.002) {
      if (this.forestAmbGain) {
        this.forestAmbGain.gain.setTargetAtTime(0, now, 0.16);
        if (this.forestAmbStopTimer === null) {
          this.forestAmbStopTimer = window.setTimeout(() => {
            this.forestAmbStopTimer = null;
            if (!this.forestAmbActive || this.computeInverseAmbienceFactor() <= 0.002) {
              this.stopForestAmbienceNode();
            }
          }, 680);
        }
      }
      return;
    }
    if (this.forestAmbStopTimer !== null) {
      window.clearTimeout(this.forestAmbStopTimer);
      this.forestAmbStopTimer = null;
    }
    if (!this.forestAmbSrc) {
      this.ensureForestAmbienceNode();
    }
    if (this.forestAmbGain) {
      this.forestAmbGain.gain.setTargetAtTime(factor * 1.65, now, 0.24);
    }
  }

  public setNatureAmbienceActive(active: boolean): void {
    if (this.forestAmbActive === active) {
      this.syncForestAmbienceGain();
      return;
    }
    this.forestAmbActive = active;
    this.syncForestAmbienceGain();
  }

  private stopIndustrialHumNode(): void {
    if (this.industrialHumStopTimer !== null) {
      window.clearTimeout(this.industrialHumStopTimer);
      this.industrialHumStopTimer = null;
    }
    if (this.industrialHumSrc) {
      try {
        this.industrialHumSrc.stop();
        this.industrialHumSrc.disconnect();
      } catch {
        // ignore
      }
      this.industrialHumSrc = null;
    }
    if (this.industrialHumGain) {
      try {
        this.industrialHumGain.disconnect();
      } catch {
        // ignore
      }
      this.industrialHumGain = null;
    }
  }

  private ensureIndustrialHumNode(): void {
    if (!this.ctx || !this.sfxGain || !this.industrialHumBuffer || this.industrialHumSrc) return;
    if (this.industrialHumStopTimer !== null) {
      window.clearTimeout(this.industrialHumStopTimer);
      this.industrialHumStopTimer = null;
    }
    try {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.sfxGain);
      const src = this.ctx.createBufferSource();
      src.buffer = this.industrialHumBuffer;
      src.loop = true;
      src.connect(gain);
      src.start(this.ctx.currentTime);
      this.industrialHumGain = gain;
      this.industrialHumSrc = src;
    } catch {
      // ignore transient audio context errors
    }
  }

  private syncIndustrialHumGain(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const factor = this.industrialHumActive ? this.computeInverseAmbienceFactor() : 0;
    if (factor <= 0.002) {
      if (this.industrialHumGain) {
        this.industrialHumGain.gain.setTargetAtTime(0, now, 0.18);
        if (this.industrialHumStopTimer === null) {
          this.industrialHumStopTimer = window.setTimeout(() => {
            this.industrialHumStopTimer = null;
            if (!this.industrialHumActive || this.computeInverseAmbienceFactor() <= 0.002) {
              this.stopIndustrialHumNode();
            }
          }, 720);
        }
      }
      return;
    }
    if (this.industrialHumStopTimer !== null) {
      window.clearTimeout(this.industrialHumStopTimer);
      this.industrialHumStopTimer = null;
    }
    if (!this.industrialHumSrc) {
      this.ensureIndustrialHumNode();
    }
    if (this.industrialHumGain) {
      this.industrialHumGain.gain.setTargetAtTime(factor * 0.65, now, 0.28);
    }
  }

  public setIndustrialAmbienceActive(active: boolean): void {
    if (this.industrialHumActive === active) {
      this.syncIndustrialHumGain();
      return;
    }
    this.industrialHumActive = active;
    this.syncIndustrialHumGain();
  }

  private ensureShuttleRumbleNode(): void {
    if (!this.ctx || !this.sfxGain || !this.shuttleRumbleBuffer || this.shuttleRumbleSrc) return;
    try {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      filter.Q.value = 0.7;

      const pan = this.ctx.createStereoPanner();
      pan.pan.value = 0;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      const src = this.ctx.createBufferSource();
      src.buffer = this.shuttleRumbleBuffer;
      src.loop = true;

      src.connect(filter);
      filter.connect(pan);
      pan.connect(gain);
      gain.connect(this.sfxGain);
      src.start(this.ctx.currentTime);

      this.shuttleRumbleFilter = filter;
      this.shuttleRumblePan = pan;
      this.shuttleRumbleGain = gain;
      this.shuttleRumbleSrc = src;
    } catch {
      // ignore transient audio context errors
    }
  }

  // Zero-GC spatial proximity update for orbiting shuttles/cruisers, docked gantries & future sprint slow overhead flyovers.
  public updateOverheadShipAudio(proximity: number, pan = 0, active = true): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = active && !this.sfxMuted ? Math.max(0, Math.min(1, proximity)) : 0;

    if (p > 0.01 && this.shuttleRumbleBuffer && !this.shuttleRumbleSrc) {
      this.ensureShuttleRumbleNode();
    }

    if (this.shuttleRumbleGain && this.shuttleRumbleFilter && this.shuttleRumblePan) {
      if (p <= 0.005) {
        this.shuttleRumbleGain.gain.setTargetAtTime(0, now, 0.35);
      } else {
        const gainVal = Math.pow(p, 1.35) * 1.15;
        const cutoff = 190 + p * 490;
        const clampedPan = Math.max(-0.88, Math.min(0.88, pan));
        this.shuttleRumbleGain.gain.setTargetAtTime(gainVal, now, 0.18);
        this.shuttleRumbleFilter.frequency.setTargetAtTime(cutoff, now, 0.2);
        this.shuttleRumblePan.pan.setTargetAtTime(clampedPan, now, 0.14);
      }
    }

    // Dynamic music ducking (~-3.6 dB max at proximity=1.0) so overhead ship rumble breathes cinematically
    const targetDuck = 1.0 - p * 0.34;
    if (Math.abs(targetDuck - this.lastShuttleDuck) > 0.008) {
      this.lastShuttleDuck = targetDuck;
      this.overheadShipDuck = targetDuck;
      this.syncMusicGain();
    }
  }

  // Spatial ominous dark braam for glowing vertical portal-beam road hazards (timed thermal geysers)
  public playThermalPortal(kind: 'ignite' | 'hit' = 'ignite', pan = 0, distance = 0): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.thermalPortalBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;
    const isHit = kind === 'hit';
    if (isHit) {
      if (now - this.lastThermalPortalHitAt < 0.85) return false;
    } else if (now - this.lastThermalPortalAt < 3.2) {
      return false;
    }

    const safeDist = isHit ? 0 : Math.max(0, this.safeFinite(distance, 0));
    const distGain = isHit ? 1.0 : safeDist <= 14 ? 1.0 : Math.max(0, 1 - (safeDist - 14) / 38);
    if (distGain <= 0.08) return false;

    if (isHit) {
      this.lastThermalPortalHitAt = now;
    } else {
      this.lastThermalPortalAt = now;
    }

    const buf = this.thermalPortalBuffer;
    const offset = isHit ? 0.55 : 0.22;
    const dur = Math.max(0.4, Math.min(isHit ? 1.2 : 1.95, buf.duration - offset));
    const rate = isHit ? 1.12 + Math.random() * 0.1 : 0.94 + Math.random() * 0.08;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const distRatio = Math.min(1, safeDist / 52);
    lp.frequency.setValueAtTime(isHit ? 6200 : 4800 - distRatio * 3600, now);

    const g = this.ctx.createGain();
    const peak = Math.max(0.06, Math.min(0.95, (isHit ? 0.92 : 0.72) * distGain));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + (isHit ? 0.02 : 0.16));
    g.gain.setValueAtTime(peak * 0.9, now + Math.max(0.18, dur - (isHit ? 0.35 : 0.55)));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(isHit ? 0 : Math.max(-0.92, Math.min(0.92, this.safeFinite(pan, 0))), now);
    }

    let rs: GainNode | null = null;
    src.connect(lp);
    lp.connect(g);
    const outNode: AudioNode = panner ? (g.connect(panner), panner) : g;
    outNode.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = (isHit ? 0.38 : 0.34) * distGain;
      outNode.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [lp, g, panner, rs], true, undefined, Math.ceil((dur / rate) * 1000) + 320);
    try {
      src.start(now, offset, dur);
      return true;
    } catch {
      return false;
    }
  }

  // Sharp armor-piercing rocket/mine impact on vehicle
  public playArmorHit(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBigExplosionAt < 0.28) return;
    if (now - this.lastArmorHitAt < 0.12) return;
    this.lastArmorHitAt = now;

    if (this.carHitExplosionBuffer) {
      const level = heavy ? 1.38 : 1.16;
      const rate = heavy ? 0.95 : 1.03;
      if (this.playSampleBuffer(this.carHitExplosionBuffer, level, rate, 0.18, 0.11, true)) {
        this.lastMassiveExplosionAt = now;
        return;
      }
    }

    const scale = heavy ? 1.15 : 0.85;
    const punch = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(170, now);
    punch.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    pg.gain.setValueAtTime(0.5 * scale, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    punch.connect(pg);
    pg.connect(this.sfxGain);
    punch.start(now);
    punch.stop(now + 0.19);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.09, 'highpass', 1800, 750, 1.5, 0.34 * scale, 0.3, true);
  }

  // Dedicated multi-shot explosion for helicopter cannon/rocket impacts (never blocked by curb hits or burst cooldowns)
  public playAerialShotExplosion(heavy = true): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastAerialExplosionAt < 0.055) return;
    this.lastAerialExplosionAt = now;
    this.aerialExplosionToggle = !this.aerialExplosionToggle;

    const useCarHit = this.aerialExplosionToggle
      ? Boolean(this.carHitExplosionBuffer)
      : !this.bigExplosionBuffer && Boolean(this.carHitExplosionBuffer);
    const primaryBuf = useCarHit ? this.carHitExplosionBuffer : this.bigExplosionBuffer;
    if (primaryBuf) {
      const rate = 0.9 + Math.random() * 0.16;
      const level = heavy ? 1.42 : 1.24;
      const offset = useCarHit ? 0.11 : 0;
      if (this.playSampleBuffer(primaryBuf, level, rate, 0.24, offset, true)) {
        this.lastMassiveExplosionAt = now;
        return;
      }
    }

    this.playExplosion(1.35);
  }

  public playTrapDrop(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;

    if (this.trapDropBuffer) {
      const rate = 0.96 + Math.random() * 0.08;
      if (this.playSampleBuffer(this.trapDropBuffer, 0.85, rate, 0.16)) {
        return;
      }
    }

    const now = this.ctx.currentTime;

    // Fallback only if buffer hasn't decoded yet
    const thunk = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thunk.type = 'triangle';
    thunk.frequency.setValueAtTime(240, now);
    thunk.frequency.exponentialRampToValueAtTime(68, now + 0.11);
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thunk.connect(tg);
    tg.connect(this.sfxGain);
    thunk.start(now);
    thunk.stop(now + 0.13);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.02, 0.1, 'bandpass', 2800, 1200, 2.0, 0.2, 0.15);
  }

  // TODO [PENDING_AUDIO]: Realistic wet oil / tire-slip skid SFX slot (OIL_SLIP_SFX_SRC).
  // Removed unrealistic electric hiss (elecHissBuffer) and synth oscillator slide per sound design review.
  public playOilSlip(): void {
    if (!OIL_SLIP_SFX_SRC) return;
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastOilSlipAt < 0.35) return;
    this.lastOilSlipAt = now;
  }

  // TODO [PENDING_AUDIO]: Realistic physical/hydraulic knockback hit for backward repulsor road arrow strips (REPULSOR_STRIP_SFX_SRC).
  // Separated from playRepulsor() so backward strips no longer play the sci-fi electric-arc + bass drop.
  public playRepulsorStrip(): void {
    if (!REPULSOR_STRIP_SFX_SRC) return;
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
  }

  public playRepulsor(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    if (this.electricArcBuffer) {
      this.playSampleBuffer(this.electricArcBuffer, 0.92, 1.12, 0.38);
      if (!this.playBassDowner('repulsor', 1.0)) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(125, now);
        sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
        sg.gain.setValueAtTime(0.46, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        sub.connect(sg);
        sg.connect(this.sfxGain);
        sub.start(now);
        sub.stop(now + 0.4);
      }
      return;
    }
    if (this.playBassDowner('repulsor', 1.05)) {
      this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.03, 0.3, 'bandpass', 3200, 240, 2.0, 0.28, 0.42);
      return;
    }

    // Electromagnetic charge -> massive cinematic BWAAAM shockwave drop (fallback)
    const charge = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    charge.type = 'sawtooth';
    charge.frequency.setValueAtTime(180, now);
    charge.frequency.exponentialRampToValueAtTime(840, now + 0.055);
    charge.frequency.exponentialRampToValueAtTime(34, now + 0.46);
    cg.gain.setValueAtTime(0.45, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    charge.connect(cg);
    cg.connect(this.sfxGain);
    if (this.reverbSend) cg.connect(this.reverbSend);
    charge.start(now);
    charge.stop(now + 0.5);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.04, 0.36, 'bandpass', 3400, 220, 2.0, 0.36, 0.45);
  }

  // Reuses already-preloaded fireWhooshBuffer (sfx_fire_whoosh_opt.ogg, 47 KB) pitched lower than mini-turbo
  // Non-priority + cooldown-gated so explosion booms always win voice budget at locked 60 FPS
  private playFireBlastLayer(kind: 'demo' | 'car' | 'barrel' | 'hit', levelScale = 1): void {
    if (!this.ctx || !this.fireWhooshBuffer) return;
    const now = this.ctx.currentTime;
    const cooldown = kind === 'demo' ? 0.35 : 0.3;
    if (now - this.lastFireBlastAt < cooldown) return;

    let played = false;
    if (kind === 'demo') {
      played = this.playSliceSfx(this.fireWhooshBuffer, 0.22, 1.65, 0.74 * levelScale, 0.62, 0.72, 0.025, 0.42, 0.36, false);
    } else if (kind === 'car') {
      played = this.playSliceSfx(this.fireWhooshBuffer, 0.28, 1.45, 0.68 * levelScale, 0.68, 0.78, 0.02, 0.38, 0.32, false);
    } else if (kind === 'barrel') {
      played = this.playSliceSfx(this.fireWhooshBuffer, 0.28, 1.15, 0.64 * levelScale, 0.8, 0.92, 0.02, 0.3, 0.26, false);
    } else {
      played = this.playSliceSfx(this.fireWhooshBuffer, 0.3, 0.95, 0.48 * levelScale, 0.86, 0.96, 0.018, 0.26, 0.22, false);
    }

    if (played) {
      this.lastFireBlastAt = now;
    }
  }

  // Massive car destruction or barrel detonation blast
  public playBigExplosion(kind: 'car' | 'barrel' = 'car'): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBigExplosionAt < 0.16) return;
    this.lastBigExplosionAt = now;

    if (this.bigExplosionBuffer) {
      const rate = kind === 'barrel' ? 1.03 + Math.random() * 0.06 : 0.94 + Math.random() * 0.06;
      const level = kind === 'car' ? 1.32 : 1.2;
      if (this.playSampleBuffer(this.bigExplosionBuffer, level, rate, 0.22, 0, true)) {
        this.lastMassiveExplosionAt = now;
        this.playFireBlastLayer(kind);
        return;
      }
    }

    this.playExplosion(1.6);
  }

  private playMoaningMetalSlice(
    offset: number,
    dur: number,
    level: number,
    rate: number,
    reverbAmt: number,
    minCooldown = 0.5,
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.moaningMetalBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;
    if (minCooldown > 0 && now - this.lastMoaningMetalAt < minCooldown) return false;
    this.lastMoaningMetalAt = now;

    const buf = this.moaningMetalBuffer;
    const safeOffset = Math.max(0, Math.min(offset, Math.max(0, buf.duration - 0.35)));
    const safeDur = Math.max(0.3, Math.min(dur, buf.duration - safeOffset));

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.45, rate)), now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.06);
    g.gain.setValueAtTime(level * 0.92, now + Math.max(0.12, safeDur * 0.55));
    g.gain.exponentialRampToValueAtTime(0.001, now + safeDur);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && reverbAmt > 0.01) {
      rs = this.ctx.createGain();
      rs.gain.value = reverbAmt;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((safeDur / rate) * 1000) + 450);
    try {
      src.start(now, safeOffset, safeDur);
      return true;
    } catch {
      return false;
    }
  }

  public playDemolitionBlast(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (this.bigExplosionBuffer && this.playSampleBuffer(this.bigExplosionBuffer, 1.45, 0.86, 0.28, 0, true)) {
      this.lastMassiveExplosionAt = now;
      this.playFireBlastLayer('demo');
    } else {
      this.playExplosion(1.6);
    }

    // Real low-tonal LFE moaning/shearing steel collapse groan (replaces synth sawtooth rumble)
    if (this.playMoaningMetalSlice(0.25, 5.2, 1.05, 0.9 + Math.random() * 0.08, 0.42, 0)) {
      return;
    }

    // Fallback synth structural collapse rumble until decoded
    const rumble = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(92, now);
    rumble.frequency.exponentialRampToValueAtTime(24, now + 0.95);
    rg.gain.setValueAtTime(0.45, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    rumble.connect(rg);
    rg.connect(this.sfxGain);
    if (this.reverbSend) rg.connect(this.reverbSend);
    rumble.start(now);
    rumble.stop(now + 1.05);

    this.triggerNoiseBurst(this.brownNoiseBuffer, now + 0.08, 0.9, 'lowpass', 1400, 90, 1.2, 0.65, 0.45, true);
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.14, 0.45, 'bandpass', 1900, 520, 2.4, 0.26, 0.35);
  }

  public playBombCountdown(distance = 0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    if (!this.bombCountdownBuffer) return;

    const distScale = distance <= 22 ? 1.0 : Math.max(0.25, 1 - (distance - 22) / 75);
    const gainLevel = 1.2 * distScale; // +20% louder countdown beeps
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bombCountdownBuffer;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainLevel, now);
    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.14;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }

    this.activeBombCountdownSrcs.add(src);
    this.attachAutoDisconnect(
      src,
      [g, rs],
      false,
      () => {
        this.activeBombCountdownSrcs.delete(src);
      },
      6000,
    );
    try {
      src.start(now);
      src.stop(now + Math.min(5.05, this.bombCountdownBuffer.duration));
    } catch {
      this.activeBombCountdownSrcs.delete(src);
    }
  }

  public stopBombCountdowns(): void {
    for (const src of this.activeBombCountdownSrcs) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeBombCountdownSrcs.clear();
  }

  public playClusterSubExplosion(distance = 0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastClusterSubAt < 0.065) return;
    this.lastClusterSubAt = now;

    const distScale = distance <= 25 ? 1.0 : Math.max(0.35, 1 - (distance - 25) / 80);
    if (this.carHitExplosionBuffer) {
      const rate = 1.08 + Math.random() * 0.18;
      if (this.playSampleBuffer(this.carHitExplosionBuffer, 0.92 * distScale, rate, 0.18, 0.11, true)) {
        this.lastMassiveExplosionAt = now;
        return;
      }
    }
    if (this.bigExplosionBuffer) {
      const rate = 1.18 + Math.random() * 0.15;
      if (this.playSampleBuffer(this.bigExplosionBuffer, 0.78 * distScale, rate, 0.16, 0, true)) {
        this.lastMassiveExplosionAt = now;
      }
    }
  }

  // Blockbuster Multi-Stage Explosion (Shock crack + Sub-bass wave + Fireball roar + Debris)
  public playExplosion(scale = 1.0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Avoid double-triggering on top of a direct car-hit or big explosion sound
    if (now - this.lastMassiveExplosionAt < 0.18) {
      return;
    }

    if (this.bigExplosionBuffer && scale >= 1.35) {
      this.playBigExplosion('barrel');
      return;
    }

    if (this.carHitExplosionBuffer && scale >= 0.7) {
      const rate = 0.92 + Math.random() * 0.12;
      if (this.playSampleBuffer(this.carHitExplosionBuffer, Math.min(1.42, 0.98 + scale * 0.28), rate, 0.2, 0.11, true)) {
        this.lastMassiveExplosionAt = now;
        this.playFireBlastLayer('hit', Math.min(1.18, 0.75 + scale * 0.32));
        return;
      }
    }

    const s = Math.max(0.65, Math.min(1.5, scale));

    // Stage 1: Sub-sonic chest-rattling shockwave
    const sub = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.softClipCurve;
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.55 * s);
    subGain.gain.setValueAtTime(0.82 * s, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62 * s);
    sub.connect(shaper);
    shaper.connect(subGain);
    subGain.connect(this.sfxGain);
    if (this.reverbSend) subGain.connect(this.reverbSend);
    sub.start(now);
    sub.stop(now + 0.64 * s);

    // Stage 2: Supersonic transient crack
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.075, 'highpass', 1500, 650, 0.8, 0.55 * s, 0.35, true);

    // Stage 3: Deep rolling fireball roar
    this.triggerNoiseBurst(
      this.brownNoiseBuffer,
      now + 0.015,
      0.88 * s,
      'lowpass',
      2400,
      110,
      0.9,
      0.72 * s,
      0.55,
      true,
    );

    // Stage 4: Secondary hot shrapnel debris
    [0.09, 0.19, 0.29].forEach((offset, idx) => {
      this.triggerNoiseBurst(
        this.pinkNoiseBuffer,
        now + offset,
        0.16,
        'bandpass',
        1800 - idx * 350,
        420,
        2.2,
        0.22 * s,
        0.4,
      );
    });
  }

  public playBoost(nitroPct = 100): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBoostAt < 0.35) return;
    this.lastBoostAt = now;

    // Full punch during normal boost (>= 10%), softer when tank is near-empty (< 10%)
    const lowNitroScale = nitroPct < 10 ? 0.26 + 0.54 * Math.max(0, nitroPct / 10) : 1.0;

    if (this.nitroActivationBuffer) {
      if (this.playSampleBuffer(this.nitroActivationBuffer, 0.85 * lowNitroScale, 1.02, 0.16)) {
        return;
      }
    }

    // Fallback only if buffer hasn't decoded yet
    const bass = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    bg.gain.setValueAtTime(0.4 * lowNitroScale, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    bass.connect(bg);
    bg.connect(this.sfxGain);
    bass.start(now);
    bass.stop(now + 0.25);

    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.42, 'bandpass', 420, 1950, 1.1, 0.44 * lowNitroScale, 0.35, true);
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastJumpAt < 0.28) return;
    this.lastJumpAt = now;

    if (this.playSliceSfx(this.jetBlastBuffer, 4.9, this.jetAirLoopSrc ? 0.62 : 1.15, 0.96, 1.12, 1.22, 0.016, 0.22, 0.24, true)) {
      return;
    }
    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.34, 'bandpass', 520, 1450, 1.2, 0.42, 0.35);
  }

  private playColossalImpact(
    level = 0.72,
    rateMin = 0.9,
    rateMax = 1.06,
    reverb = 0.22,
    cooldown = 0.22,
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.colossalImpactBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;
    if (cooldown > 0 && now - this.lastColossalImpactAt < cooldown) return false;
    this.lastColossalImpactAt = now;

    const buf = this.colossalImpactBuffer;
    const rate = rateMin + Math.random() * Math.max(0, rateMax - rateMin);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.08, Math.min(0.95, level)), now);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && reverb > 0.01) {
      rs = this.ctx.createGain();
      rs.gain.value = reverb;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((buf.duration / rate) * 1000) + 300);
    try {
      src.start(now, 0, buf.duration);
      return true;
    } catch {
      return false;
    }
  }

  public playLand(impactVelocity = 12): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLandAt < 0.32) return;
    this.lastLandAt = now;
    const power = Math.max(0.45, Math.min(1.25, impactVelocity / 15));

    // Layer 1 (0ms): Deep tire-on-asphalt impact foundation (Woosh_Debris)
    const playedPrimary = this.playColossalImpact(
      Math.min(0.88, 0.54 + power * 0.28),
      0.86 + Math.min(0.1, power * 0.04),
      0.98 + Math.min(0.1, power * 0.05),
      0.22,
      0,
    );

    // Layer 2 (+32ms sample-accurate): Heavy chassis/suspension compression thump (universfield-heavy-object-falling)
    // Micro-stagger lets both real recordings be heard distinctly (tires hit -> sprung mass compresses) without masking.
    let playedSlam = false;
    if (this.landingSlamBuffer) {
      const rate = 0.92 + Math.min(0.16, power * 0.08);
      playedSlam = this.playSampleBuffer(
        this.landingSlamBuffer,
        Math.min(0.82, 0.56 * power),
        rate,
        0.18,
        0,
        true,
        playedPrimary ? 0.032 : 0,
      );
    }

    if (playedPrimary || playedSlam) {
      return;
    }

    // Fallback only if buffer hasn't decoded yet
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(112, now);
    thud.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    tg.gain.setValueAtTime(0.54 * power, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.21);

    this.triggerNoiseBurst(this.brownNoiseBuffer, now, 0.16, 'lowpass', 720, 160, 1.4, 0.42 * power, 0.25);
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.08, 'bandpass', 1650, 900, 3.0, 0.18 * power, 0.2);
  }

  public playPickup(kind: 'ammo' | 'repair' | 'cash' | 'lap' | 'nitro' = 'cash', finalLap = false): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    if (kind === 'ammo') {
      if (this.powerUpBuffer) {
        if (this.playSampleBuffer(this.powerUpBuffer, 0.88, 0.92 + Math.random() * 0.04, 0.14)) {
          return;
        }
      }
      // Fallback: heavy mechanical ordnance rack CHA-CHACK reload
      this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.06, 'bandpass', 2200, 1400, 2.5, 0.32, 0.2);
      this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.075, 0.07, 'bandpass', 2800, 1800, 2.8, 0.36, 0.22);
      return;
    }

    if (kind === 'nitro') {
      if (this.powerUpBuffer) {
        if (this.playSampleBuffer(this.powerUpBuffer, 0.85, 1.1 + Math.random() * 0.05, 0.16)) {
          return;
        }
      }
      // Fallback: high-energy electric turbine charge sweep
      [440, 659.25, 880, 1174.66].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3200;
        const t = now + idx * 0.032;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.17);
      });
      return;
    }

    if (kind === 'repair') {
      if (this.powerUpBuffer) {
        if (this.playSampleBuffer(this.powerUpBuffer, 0.85, 0.99 + Math.random() * 0.04, 0.16)) {
          return;
        }
      }
      // Fallback: nano-weld shield + pneumatic restore chord
      this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.14, 'bandpass', 1600, 2800, 2.0, 0.22, 0.25);
      [392.0, 587.33, 783.99].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.25);
      });
      return;
    }

    if (kind === 'lap') {
      const notes = finalLap ? [587.33, 783.99, 1174.66] : [523.25, 783.99];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 2600;
        const t = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(f);
        f.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      return;
    }

    // Cash crate pickup: crisp licensed coin flip (starts at 0s transient)
    if (this.coinPurchaseBuffer) {
      this.playCoinFlip(0.95, 0.99 + Math.random() * 0.06, 0.14, 0);
      return;
    }

    // Fallback metallic chime while sample is decoding
    [659.25, 987.77].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  private playCoinFlip(level: number, rate: number, reverb: number, delaySec: number): boolean {
    if (!this.ctx || !this.sfxGain || !this.coinPurchaseBuffer) return false;
    const startAt = this.ctx.currentTime + Math.max(0, delaySec);
    const buf = this.coinPurchaseBuffer;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, startAt);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.05, Math.min(1.4, level)), startAt);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && reverb > 0.01) {
      rs = this.ctx.createGain();
      rs.gain.value = reverb;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((delaySec + buf.duration / rate) * 1000) + 300);
    try {
      src.start(startAt, 0, buf.duration);
      return true;
    } catch {
      return false;
    }
  }

  // Garage & Dealership Purchase SFX:
  // 'major' -> crisp double coin flip (cars, weapons, planets)
  // 'upgrade' -> single coin flip + bright metallic wrench/bolt clang (tuning upgrades, paints)
  public playGaragePurchase(tier: 'upgrade' | 'major' = 'upgrade'): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;

    if (this.coinPurchaseBuffer) {
      if (tier === 'major') {
        this.playCoinFlip(1.1, 0.96, 0.16, 0);
        this.playCoinFlip(0.95, 1.12, 0.18, 0.11);
      } else {
        this.playCoinFlip(1.08, 1.0 + Math.random() * 0.05, 0.14, 0);
        if (this.metalClangBuffer && this.activeSfxVoices < this.maxSfxVoices) {
          const startAt = this.ctx.currentTime + 0.06;
          const rate = 0.94 + Math.random() * 0.14;
          const src = this.ctx.createBufferSource();
          src.buffer = this.metalClangBuffer;
          src.playbackRate.setValueAtTime(rate, startAt);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.58, startAt);
          src.connect(g);
          g.connect(this.sfxGain);
          this.attachAutoDisconnect(src, [g], true, undefined, 900);
          try {
            src.start(startAt, 0, Math.min(0.47, this.metalClangBuffer.duration));
          } catch {
            // ignore
          }
        }
      }
      return;
    }

    if (tier === 'upgrade' && this.metalClangBuffer) {
      this.playMetalPropHit(false);
      return;
    }

    this.playPickup('cash');
  }

  // Tiered UI audio: crisp analog click for menus/tabs, heavy sci-fi bass burst for primary CTAs, mechanical Car Foley for Garage
  public playUiClick(
    kind: 'relay' | 'dial' | 'latch' | 'measure' | 'lid' | 'lock' | 'uiClick' | 'confirm' = 'relay',
  ): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const minCd = kind === 'confirm' ? 0.12 : kind === 'latch' ? 0.08 : 0.04;
    if (now - this.lastUiClickAt < minCd) return;
    this.lastUiClickAt = now;

    if (kind === 'confirm' && this.playSliceSfx(this.uiConfirmBuffer, 0, 0.31, 0.82, 0.98, 1.03, 0.005, 0.05, 0.16)) {
      return;
    }
    if (kind === 'uiClick' && this.playSliceSfx(this.uiClickBuffer, 0, 0.17, 0.78, 0.96, 1.06, 0.003, 0.03, 0.06)) {
      return;
    }
    if (kind === 'dial' && this.playSliceSfx(this.carDialBuffer, 0.21, 0.26, 0.85, 0.95, 1.12, 0.008, 0.08, 0.08)) {
      return;
    }
    if (kind === 'latch' && this.playSliceSfx(this.carLatchBuffer, 0.14, 0.34, 0.72, 0.94, 1.06, 0.008, 0.1, 0.1)) {
      return;
    }
    if (kind === 'measure' && this.playSliceSfx(this.garageMeasureBuffer, 0, 0.33, 0.86, 0.96, 1.08, 0.006, 0.06, 0.08)) {
      return;
    }
    if (kind === 'lid' && this.playSliceSfx(this.garageLidBuffer, 0, 0.36, 0.84, 0.94, 1.06, 0.006, 0.06, 0.1)) {
      return;
    }
    if (kind === 'lock' && this.playSliceSfx(this.garageLockBuffer, 0, 0.34, 0.88, 0.95, 1.05, 0.006, 0.06, 0.1)) {
      return;
    }
    if (this.playSliceSfx(this.carRelayBuffer, 0, 0.34, 0.72, 0.94, 1.08, 0.006, 0.08, 0.08)) {
      return;
    }

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.022, 'bandpass', 2400, 1400, 2.2, 0.16, 0.06);

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.032);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // Motorsports Starting-Gantry Traffic Light Countdown (3-2-1-GO)
  public playCountdownBeep(finalGo: boolean, step?: number): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    if (this.raceStartBeepsBuffer) {
      const buf = this.raceStartBeepsBuffer;
      let offset = 2.0;
      let dur = 0.62;
      if (finalGo || step === 0) {
        offset = Math.min(3.0, Math.max(0, buf.duration - 0.5));
        dur = Math.max(0.45, buf.duration - offset);
      } else if (step === 3) {
        offset = 0.0;
        dur = Math.min(0.62, buf.duration);
      } else if (step === 2) {
        offset = Math.min(1.0, Math.max(0, buf.duration - 0.62));
        dur = Math.min(0.62, Math.max(0.25, buf.duration - offset));
      } else {
        offset = Math.min(2.0, Math.max(0, buf.duration - 0.62));
        dur = Math.min(0.62, Math.max(0.25, buf.duration - offset));
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const g = this.ctx.createGain();
      const level = finalGo ? 0.72 : 0.62;
      const fadeStart = Math.max(0.05, dur - 0.025);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(level, now + 0.008);
      g.gain.setValueAtTime(level, now + fadeStart);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) {
        const rs = this.ctx.createGain();
        rs.gain.value = 0.12;
        g.connect(rs);
        rs.connect(this.reverbSend);
      }

      this.activeCountdownSrcs.add(src);
      src.onended = () => {
        this.activeCountdownSrcs.delete(src);
      };
      src.start(now, offset, dur);
      return;
    }

    // Relay mechanical clack + synth fallback while sample buffer is decoding
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.025, 'highpass', 2000, 1200, 1.5, 0.18, 0.1);

    const freqs = finalGo ? [523.25, 659.25, 783.99] : [329.63, 493.88];
    const dur = finalGo ? 0.56 : 0.22;

    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(finalGo ? 2600 : 1500, now);
      lp.frequency.exponentialRampToValueAtTime(900, now + dur);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime((finalGo ? 0.16 : 0.14) / (idx === 0 ? 1 : 1.3), now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  public stopCountdownBeeps(): void {
    for (const src of this.activeCountdownSrcs) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeCountdownSrcs.clear();
  }

  public playFinishFanfare(won: boolean): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;

    if (this.finishVictoryBuffer) {
      const rate = won ? 1.0 : 0.92;
      const level = won ? 0.9 : 0.72;
      if (this.playSampleBuffer(this.finishVictoryBuffer, level, rate, 0.22)) {
        return;
      }
    }

    const now = this.ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 311.13];

    notes.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.12;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f * 0.5, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, t);
      lp.frequency.exponentialRampToValueAtTime(1100, t + 0.45);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.5);
      osc2.stop(t + 0.5);
    });
  }

  public updateChopperAudio(
    active: boolean,
    distance: number,
    isRealHelicopter = true,
    inCutscene = false,
  ): void {
    const targetDuck = active && inCutscene ? 0.52 : 1.0;
    if (!active && Math.abs(this.chopperCutsceneDuck - 1.0) > 0.001) {
      this.chopperCutsceneDuck = 1.0;
      this.syncMusicGain();
    } else if (Math.abs(this.chopperCutsceneDuck - targetDuck) > 0.01) {
      this.chopperCutsceneDuck += (targetDuck - this.chopperCutsceneDuck) * 0.18;
      if (Math.abs(this.chopperCutsceneDuck - targetDuck) <= 0.01) {
        this.chopperCutsceneDuck = targetDuck;
      }
      this.syncMusicGain();
    }

    if (!this.initialized || !this.ctx || !this.chopperGain || (this.ctx.state as string) === 'closed') return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.chopperGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.chopperRealGain) {
        this.chopperRealGain.gain.setTargetAtTime(0, now, 0.08);
      }
      return;
    }

    // Safety guard: ensure the decoded real helicopter loop is running once ready
    if (isRealHelicopter && this.chopperRealBuffer && this.chopperRealGain && !this.chopperRealSrc) {
      try {
        const rSrc = this.ctx.createBufferSource();
        rSrc.buffer = this.chopperRealBuffer;
        rSrc.loop = true;
        rSrc.connect(this.chopperRealGain);
        rSrc.start(now);
        this.chopperRealSrc = rSrc;
      } catch {
        // ignore
      }
    }

    const baseProx = Math.max(0, Math.min(1, 1 - distance / 220));
    const proximity = inCutscene ? Math.max(0.85, baseProx) : baseProx;

    const voiceRotorDuck = this.activePoliceVoiceSrc ? 0.54 : 1.0;
    if (isRealHelicopter && this.chopperRealSrc && this.chopperRealGain) {
      // Soft-normalized real helicopter MP3: audible on approach, front-and-center in chase & cutscenes
      const realLevel = (inCutscene ? 2.45 : 0.42 + proximity * 1.65) * voiceRotorDuck;
      this.chopperRealGain.gain.setTargetAtTime(realLevel, now, 0.06);
      this.chopperGain.gain.setTargetAtTime(0, now, 0.06);
    } else {
      // Non-helicopter spacecraft (e.g., lunar dropship) or brief preload fallback
      const level = (inCutscene ? 0.85 : 0.16 + proximity * 0.62) * voiceRotorDuck;
      this.chopperGain.gain.setTargetAtTime(level, now, 0.06);
      if (this.chopperRealGain) {
        this.chopperRealGain.gain.setTargetAtTime(0, now, 0.06);
      }
    }
  }

  public updateQuadcopterAudio(
    active: boolean,
    distance = 999,
    pan = 0,
    phase: 'approach' | 'lock' | 'dive' = 'approach',
  ): void {
    if (!this.initialized || !this.ctx || !this.quadcopterGain || (this.ctx.state as string) === 'closed') return;
    const now = this.ctx.currentTime;
    if (!active) {
      if (this.quadcopterWasActive) {
        this.quadcopterWasActive = false;
      }
      // Smooth ~1s natural fade-out and filter close (no abrupt cut/pop)
      this.quadcopterGain.gain.setTargetAtTime(0, now, 0.34);
      if (this.quadcopterFilter) {
        this.quadcopterFilter.frequency.setTargetAtTime(320, now, 0.28);
      }
      if (this.quadcopterSrc) {
        this.quadcopterSrc.playbackRate.setTargetAtTime(0.84, now, 0.32);
      }
      return;
    }

    // Track arrival edge for gradual swelling fade-in (no instant jump-scare on spawn)
    if (!this.quadcopterWasActive) {
      this.quadcopterWasActive = true;
      this.quadcopterActiveSince = now;
    }

    // Safety guard: start decoded quadcopter loop once ready
    if (this.quadcopterBuffer && !this.quadcopterSrc) {
      try {
        const qSrc = this.ctx.createBufferSource();
        qSrc.buffer = this.quadcopterBuffer;
        qSrc.loop = true;
        qSrc.playbackRate.value = 0.86;
        qSrc.connect(this.quadcopterGain);
        qSrc.start(now);
        this.quadcopterSrc = qSrc;
      } catch {
        // ignore
      }
    }
    if (!this.quadcopterSrc) return;

    const elapsed = Math.max(0, now - this.quadcopterActiveSince);
    const tIn = Math.min(1, elapsed / 1.15);
    const swellEnv = tIn * tIn * (3 - 2 * tIn); // smoothstep 0 -> 1 over 1.15s

    const rawProx = Math.max(0, Math.min(1, 1 - distance / 145));
    const shapedProx = Math.pow(rawProx, 1.35);
    const phaseGain = phase === 'dive' ? 1.18 : phase === 'lock' ? 1.0 : 0.82;
    const phaseRate =
      phase === 'dive'
        ? 1.04 + shapedProx * 0.1
        : phase === 'lock'
          ? 0.94 + shapedProx * 0.06
          : 0.86 + shapedProx * 0.06;
    const voiceDuck = this.activePoliceVoiceSrc ? 0.65 : 1.0;
    // Calibrated ~30%+ quieter than raw mix with clean headroom (zero clipping/screech)
    const level = (0.06 + shapedProx * 0.56) * phaseGain * voiceDuck * swellEnv * 0.7;

    this.quadcopterGain.gain.setTargetAtTime(level, now, 0.16);
    this.quadcopterSrc.playbackRate.setTargetAtTime(phaseRate, now, 0.22);
    if (this.quadcopterFilter) {
      const targetCutoff = 380 + shapedProx * 1550 + (phase === 'dive' ? 280 : 0);
      this.quadcopterFilter.frequency.setTargetAtTime(targetCutoff * (0.65 + 0.35 * swellEnv), now, 0.18);
    }
    if (this.quadcopterPanner) {
      const clampedPan = Math.max(-0.92, Math.min(0.92, pan));
      this.quadcopterPanner.pan.setTargetAtTime(clampedPan, now, 0.09);
    }
  }

  public playBridgeTruckPassBy(options: {
    direction: 'rtl' | 'ltr' | 'center';
    distance: number;
    heightDiff?: number;
    speed?: number;
  }): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || (this.ctx.state as string) === 'closed') return;
    const now = this.ctx.currentTime;
    if (now - this.lastBridgeTruckPassAt < 1.5) return;

    const maxDist = 115;
    const distance = Math.max(0, this.safeFinite(options.distance, 0));
    if (distance >= maxDist) return;

    const buf =
      options.direction === 'rtl'
        ? (this.bridgeTruckRtlBuffer ?? this.bridgeTruckMonoBuffer)
        : options.direction === 'ltr'
          ? (this.bridgeTruckLtrBuffer ?? this.bridgeTruckRtlBuffer ?? this.bridgeTruckMonoBuffer)
          : (this.bridgeTruckMonoBuffer ?? this.bridgeTruckRtlBuffer);
    if (!buf) return;

    this.lastBridgeTruckPassAt = now;
    const rawAtt = Math.max(0, Math.min(1, 1 - Math.max(0, distance - 10) / (maxDist - 10)));
    const shaped = Math.pow(rawAtt, 1.15);
    const level = Math.max(0.14, Math.min(1.05, 0.26 + shaped * 0.85));
    const speed = this.safeFinite(options.speed ?? 18, 18);
    const rate = Math.max(0.88, Math.min(1.12, 0.94 + ((speed - 16) / 14) * 0.12 + (Math.random() - 0.5) * 0.04));

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1500 + shaped * 11000, now);
    lp.Q.value = 0.65;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.16);
    g.gain.setValueAtTime(level, now + Math.max(0.4, buf.duration * 0.72));
    g.gain.exponentialRampToValueAtTime(0.001, now + buf.duration);

    let rs: GainNode | null = null;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.24;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }

    this.attachAutoDisconnect(src, [lp, g, rs], true, undefined, Math.ceil((buf.duration / rate) * 1000) + 450);
    try {
      src.start(now);
    } catch {
      // ignore
    }
  }

  public playLockOnWarning(kind: 'chopper' | 'missile' = 'missile', gainScale = 1.0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLockWarningAt < 0.95) return;
    this.lastLockWarningAt = now;

    if (this.lockOnWarningBuffer) {
      const rate = kind === 'missile' ? 1.06 : 1.0;
      const level = (kind === 'chopper' ? 0.95 : 0.88) * gainScale;
      if (this.playSampleBuffer(this.lockOnWarningBuffer, level, rate, 0.14)) {
        return;
      }
    }

    // Fallback synth lock-on warning beeps
    [880, 440, 880].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22 * gainScale, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  // Stage-2 incoming cue: shot is already fired and impact countdown/delay is live (low fat dark deny buzz)
  public playIncomingDelay(kind: 'missile' | 'cluster' | 'drone' = 'missile'): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLockDenyAt < 0.45) return;
    this.lastLockDenyAt = now;

    if (this.lockDenyBuffer) {
      const rateMin = kind === 'drone' ? 1.02 : kind === 'cluster' ? 1.08 : 0.96;
      const rateMax = kind === 'drone' ? 1.08 : kind === 'cluster' ? 1.14 : 1.02;
      const level = kind === 'missile' ? 0.92 : kind === 'drone' ? 0.62 : 0.86;
      const delaySec = kind === 'drone' ? 0 : 0.14;
      const reverb = kind === 'missile' ? 0.16 : kind === 'cluster' ? 0.14 : 0.14;
      if (this.playSliceSfx(this.lockDenyBuffer, 0, 0.48, level, rateMin, rateMax, 0.035, 0.08, reverb, true, delaySec)) {
        return;
      }
    }

    this.playLockOnWarning(kind === 'drone' ? 'chopper' : 'missile', kind === 'drone' ? 0.7 : 1.0);
  }

  public playChopperLock(friendly: boolean): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    if (!friendly) {
      this.playLockOnWarning('chopper');
      return;
    }

    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.04, 'bandpass', 2400, 1600, 2.0, 0.2, 0.15);

    [783.99, 1174.66].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playChopperWeapon(mode: 'laser' | 'rocket' = 'laser', friendly = true): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;

    // Heavy tonal electric discharge for aerial gunship beams (distinct from crisp car ion laser)
    if (mode === 'laser' && this.elecHissBuffer) {
      const rateMin = friendly ? 1.04 : 0.84;
      const rateMax = friendly ? 1.12 : 0.92;
      if (this.playSliceSfx(this.elecHissBuffer, 0, 1.05, 0.72, rateMin, rateMax, 0.01, 0.28, 0.26, true)) {
        return;
      }
    }

    if (mode === 'laser' && this.laserBuffer) {
      const rate = friendly ? 0.9 + Math.random() * 0.05 : 0.8 + Math.random() * 0.05;
      if (this.playSampleBuffer(this.laserBuffer, 0.78, rate, 0.2)) {
        return;
      }
    }

    if (mode === 'rocket' && this.missileFireBuffer) {
      const rate = friendly ? 1.06 + Math.random() * 0.05 : 0.96 + Math.random() * 0.05;
      if (this.playSampleBuffer(this.missileFireBuffer, 0.75, rate, 0.18, 0.42)) {
        return;
      }
    }

    const now = this.ctx.currentTime;
    [0, 0.06].forEach((offset) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const punch = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(165, t);
      punch.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      punch.connect(g);
      g.connect(this.sfxGain);
      punch.start(t);
      punch.stop(t + 0.17);

      this.triggerNoiseBurst(this.pinkNoiseBuffer, t, 0.15, 'bandpass', 1750, 290, 1.1, 0.36, 0.4, true);
    });
  }

  public playMiniTurbo(tier = 1): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastMiniTurboAt < 0.25) return;
    this.lastMiniTurboAt = now;
    const rate = tier >= 2 ? 1.14 : 1.02;
    const level = tier >= 2 ? 0.78 : 0.62;
    if (this.playSliceSfx(this.fireWhooshBuffer, 0.25, 1.05, level, rate, rate + 0.06, 0.02, 0.28, 0.24, true)) {
      return;
    }
    const kick = this.ctx.createOscillator();
    const kg = this.ctx.createGain();
    kick.type = 'sawtooth';
    kick.frequency.setValueAtTime(tier >= 2 ? 180 : 140, now);
    kick.frequency.exponentialRampToValueAtTime(tier >= 2 ? 560 : 420, now + 0.22);
    kg.gain.setValueAtTime(0.28, now);
    kg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    kick.connect(lp);
    lp.connect(kg);
    kg.connect(this.sfxGain);
    if (this.reverbSend) kg.connect(this.reverbSend);
    kick.start(now);
    kick.stop(now + 0.28);

    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.34, 'bandpass', 700, 2600, 1.3, 0.42, 0.32, true);
  }

  public playRichGlitch(
    mode: 'emp' | 'blackout' | 'hud' | 'cutscene' = 'hud',
    levelScale = 1.0,
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.richGlitchBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    const now = this.ctx.currentTime;

    const spec =
      mode === 'emp'
        ? { offset: 0.05, dur: 1.35, level: 0.96, rateMin: 0.94, rateMax: 1.04, reverb: 0.34, cooldown: 0 }
        : mode === 'blackout'
          ? { offset: 1.72, dur: 1.45, level: 1.02, rateMin: 0.88, rateMax: 0.98, reverb: 0.36, cooldown: 0.8 }
          : mode === 'cutscene'
            ? { offset: 4.88, dur: 0.52, level: 0.64, rateMin: 0.96, rateMax: 1.04, reverb: 0.28, cooldown: 0.2 }
            : { offset: 3.45, dur: 0.42, level: 0.56, rateMin: 1.02, rateMax: 1.14, reverb: 0.14, cooldown: 0.65 };

    if (spec.cooldown > 0 && now - this.lastRichGlitchAt < spec.cooldown) return false;
    this.lastRichGlitchAt = now;

    const buf = this.richGlitchBuffer;
    const safeOffset = Math.max(0, Math.min(spec.offset, Math.max(0, buf.duration - 0.25)));
    const safeDur = Math.max(0.18, Math.min(spec.dur, buf.duration - safeOffset));
    const level = Math.max(0.08, Math.min(1.25, spec.level * Math.max(0.2, levelScale)));
    const rate = spec.rateMin + Math.random() * (spec.rateMax - spec.rateMin);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.02);
    g.gain.setValueAtTime(level * 0.92, now + Math.max(0.05, safeDur - 0.1));
    g.gain.exponentialRampToValueAtTime(0.001, now + safeDur);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && spec.reverb > 0.01) {
      rs = this.ctx.createGain();
      rs.gain.value = spec.reverb;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((safeDur / rate) * 1000) + 350);
    try {
      src.start(now, safeOffset, safeDur);
      return true;
    } catch {
      return false;
    }
  }

  public playBassDowner(
    mode: 'repulsor' | 'cutscene' | 'boss_spawn' | 'boss_fall' = 'cutscene',
    levelScale = 1.0,
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.bassDownerBuffer) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices + 4) return false;
    const now = this.ctx.currentTime;

    const spec =
      mode === 'repulsor'
        ? { offset: 0.35, dur: 1.55, level: 0.58, rateMin: 1.08, rateMax: 1.16, reverb: 0.32, cooldown: 0.35 }
        : mode === 'boss_spawn'
          ? { offset: 0.1, dur: 4.2, level: 0.82, rateMin: 0.88, rateMax: 0.94, reverb: 0.45, cooldown: 2.0 }
          : mode === 'boss_fall'
            ? { offset: 0.05, dur: 5.3, level: 0.92, rateMin: 0.78, rateMax: 0.86, reverb: 0.48, cooldown: 1.5 }
            : { offset: 0.15, dur: 4.8, level: 0.72, rateMin: 0.94, rateMax: 1.0, reverb: 0.42, cooldown: 1.5 };

    if (spec.cooldown > 0 && now - this.lastBassDownerAt < spec.cooldown) return false;
    this.lastBassDownerAt = now;

    const buf = this.bassDownerBuffer;
    const safeOffset = Math.max(0, Math.min(spec.offset, Math.max(0, buf.duration - 0.3)));
    const safeDur = Math.max(0.25, Math.min(spec.dur, buf.duration - safeOffset));
    const level = Math.max(0.08, Math.min(1.1, spec.level * Math.max(0.2, levelScale)));
    const rate = spec.rateMin + Math.random() * (spec.rateMax - spec.rateMin);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.04);
    g.gain.setValueAtTime(level * 0.95, now + Math.max(0.12, safeDur - 0.35));
    g.gain.exponentialRampToValueAtTime(0.001, now + safeDur);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && spec.reverb > 0.01) {
      rs = this.ctx.createGain();
      rs.gain.value = spec.reverb;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    this.attachAutoDisconnect(src, [g, rs], true, undefined, Math.ceil((safeDur / rate) * 1000) + 450);
    try {
      src.start(now, safeOffset, safeDur);
      return true;
    } catch {
      return false;
    }
  }

  public playEmpBlast(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    if (this.electricArcBuffer) {
      // Real high-voltage electric arc discharge layered with sub-sonic shockwave
      this.playSampleBuffer(this.electricArcBuffer, 0.96, 0.86, 0.34);
    } else if (this.laserBuffer) {
      // Deep electro-wave discharge layered with sub-sonic shockwave
      this.playSampleBuffer(this.laserBuffer, 0.78, 0.62, 0.35);
    } else {
      const zap = this.ctx.createOscillator();
      const zg = this.ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(980, now);
      zap.frequency.exponentialRampToValueAtTime(68, now + 0.42);
      zg.gain.setValueAtTime(0.42, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      zap.connect(zg);
      zg.connect(this.sfxGain);
      if (this.reverbSend) zg.connect(this.reverbSend);
      zap.start(now);
      zap.stop(now + 0.46);
    }

    // Corrupted digital EMP distortion tail layered on top of arc discharge
    this.playRichGlitch('emp', 1.0);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.32);
    sg.gain.setValueAtTime(0.55, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.36);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.26, 'bandpass', 2400, 720, 2.6, 0.34, 0.35, true);
  }

  public playTruckHorn(includeHorn = true): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Real recorded truck air horn (replaces old synthetic 3-oscillator chord)
    if (includeHorn && this.truckHornBuffer) {
      if (this.activeTruckHornSrc) {
        try {
          this.activeTruckHornSrc.stop();
        } catch {
          // already ended
        }
        this.activeTruckHornSrc = null;
      }
      const hBuf = this.truckHornBuffer;
      const hDur = Math.min(2.2, hBuf.duration);
      const hSrc = this.ctx.createBufferSource();
      hSrc.buffer = hBuf;

      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.72, now + 0.04);
      hg.gain.setValueAtTime(0.68, now + Math.max(0.12, hDur - 0.16));
      hg.gain.exponentialRampToValueAtTime(0.001, now + hDur);

      hSrc.connect(hg);
      hg.connect(this.sfxGain);
      if (this.reverbSend) hg.connect(this.reverbSend);
      hSrc.onended = () => {
        if (this.activeTruckHornSrc === hSrc) {
          this.activeTruckHornSrc = null;
        }
      };
      this.activeTruckHornSrc = hSrc;
      hSrc.start(now, 0, hDur);
    }

    // Real recorded truck reversing backup beep (preserved as requested)
    if (this.truckReverseBeepBuffer) {
      if (this.activeTruckReverseSrc) {
        try {
          this.activeTruckReverseSrc.stop();
        } catch {
          // already ended
        }
        this.activeTruckReverseSrc = null;
      }
      const buf = this.truckReverseBeepBuffer;
      const dur = Math.min(2.6, buf.duration);
      const startAt = includeHorn && this.truckHornBuffer ? now + 0.28 : now;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, startAt);
      bg.gain.linearRampToValueAtTime(0.55, startAt + 0.04);
      bg.gain.setValueAtTime(0.52, startAt + Math.max(0.1, dur - 0.18));
      bg.gain.exponentialRampToValueAtTime(0.001, startAt + dur);

      src.connect(bg);
      bg.connect(this.sfxGain);
      if (this.reverbSend) bg.connect(this.reverbSend);
      src.onended = () => {
        if (this.activeTruckReverseSrc === src) {
          this.activeTruckReverseSrc = null;
        }
      };
      this.activeTruckReverseSrc = src;
      src.start(startAt, 0, dur);
    }
  }

  public stopRocketLaunch(): void {
    this.rocketLaunchRequestToken += 1;
    if (this.activeRocketLaunchSrc) {
      try {
        this.activeRocketLaunchSrc.stop();
        this.activeRocketLaunchSrc.disconnect();
      } catch {
        // already ended
      }
      this.activeRocketLaunchSrc = null;
    }
    if (this.activeSpaceRadioSrc) {
      try {
        this.activeSpaceRadioSrc.stop();
        this.activeSpaceRadioSrc.disconnect();
      } catch {
        // already ended
      }
      this.activeSpaceRadioSrc = null;
    }
  }

  public playRocketLaunch(onEnded?: () => void): void {
    this.unlock();
    this.stopRocketLaunch();
    const token = this.rocketLaunchRequestToken;
    const ctx = this.ctx;
    if (!ctx || this.sfxMuted) return;

    const startAstral = (buf: AudioBuffer): void => {
      if (token !== this.rocketLaunchRequestToken || this.ctx !== ctx || this.sfxMuted) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      const level = Math.max(0.2, Math.min(1.0, 0.9 * this.sfxVolumeScale));
      const now = ctx.currentTime;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(level, now + 0.45);
      g.gain.setValueAtTime(level, now + Math.max(0.8, buf.duration - 1.8));
      g.gain.exponentialRampToValueAtTime(0.001, now + buf.duration);
      src.connect(g);
      g.connect(ctx.destination);
      src.onended = () => {
        if (this.activeRocketLaunchSrc === src) {
          this.activeRocketLaunchSrc = null;
          if (this.activeSpaceRadioSrc) {
            try {
              this.activeSpaceRadioSrc.stop();
              this.activeSpaceRadioSrc.disconnect();
            } catch {
              // ignore
            }
            this.activeSpaceRadioSrc = null;
          }
          onEnded?.();
        }
      };
      this.activeRocketLaunchSrc = src;
      src.start(now, 0, buf.duration);
    };

    const startRadio = (buf: AudioBuffer): void => {
      if (token !== this.rocketLaunchRequestToken || this.ctx !== ctx || this.sfxMuted) return;
      if (this.activeSpaceRadioSrc) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const g = ctx.createGain();
      // Subtle ~30% radio static bed underneath the astral travel flow
      const level = Math.max(0.05, Math.min(0.4, 0.27 * this.sfxVolumeScale));
      const now = ctx.currentTime;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(level, now + 0.8);
      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.onended = () => {
        try {
          lp.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
        if (this.activeSpaceRadioSrc === src) {
          this.activeSpaceRadioSrc = null;
        }
      };
      this.activeSpaceRadioSrc = src;
      src.start(now);
    };

    if (this.rocketLaunchBuffer) {
      startAstral(this.rocketLaunchBuffer);
    } else {
      void this.loadAudioBuffer(ctx, SPACE_TRAVEL_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) {
          this.rocketLaunchBuffer = buf;
          startAstral(buf);
        }
      });
    }

    if (this.spaceRadioBuffer) {
      startRadio(this.spaceRadioBuffer);
    } else {
      void this.loadAudioBuffer(ctx, SPACE_RADIO_SFX_SRC).then((buf) => {
        if (buf && this.ctx === ctx) {
          this.spaceRadioBuffer = buf;
          startRadio(buf);
        }
      });
    }
  }

  public playPoliceSiren(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.policeSirenBuffer) return;

    this.stopPoliceSiren();

    const now = this.ctx.currentTime;
    const buf = this.policeSirenBuffer;
    const dur = Math.min(4.6, Math.max(1.2, buf.duration));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const sirenDuck = this.activePoliceVoiceSrc ? 0.52 : 1.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.46 * sirenDuck, now + 0.14);
    g.gain.setValueAtTime(0.42 * sirenDuck, now + Math.max(0.3, dur - 0.55));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    let rs: GainNode | null = null;
    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) {
      rs = this.ctx.createGain();
      rs.gain.value = 0.2;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }

    this.activePoliceSirenSrc = src;
    this.activePoliceSirenGain = g;
    this.attachAutoDisconnect(
      src,
      [g, rs],
      false,
      () => {
        if (this.activePoliceSirenSrc === src) {
          this.activePoliceSirenSrc = null;
          this.activePoliceSirenGain = null;
        }
      },
      Math.ceil((dur + 0.5) * 1000),
    );
    try {
      src.start(now, 0, dur);
    } catch {
      if (this.activePoliceSirenSrc === src) {
        this.activePoliceSirenSrc = null;
        this.activePoliceSirenGain = null;
      }
    }
  }

  public stopPoliceSiren(): void {
    if (!this.activePoliceSirenSrc) return;
    try {
      this.activePoliceSirenSrc.stop();
      this.activePoliceSirenSrc.disconnect();
    } catch {
      // ignore
    }
    this.activePoliceSirenSrc = null;
    this.activePoliceSirenGain = null;
  }

  // TODO [PENDING_AUDIO]: Hook for early police pursuit radio pre-warning (5-10s before units arrive).
  // Currently intentionally silent until POLICE_PREWARN_RADIO_SFX_SRC is assigned a matching audio file.
  public playPolicePreWarning(): boolean {
    if (!POLICE_PREWARN_RADIO_SFX_SRC) return false;
    return false;
  }

  public playPoliceVoice(kind: 'car' | 'heli', lang: Language = this.activeLanguage): void {
    if (this.activeLanguage !== lang) {
      this.setLanguage(lang);
    }
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || this.sfxMuted || (ctx.state as string) === 'closed') return;
    if ((ctx.state as string) !== 'running') {
      this.ensureContextRunning(false);
    }

    const nowSec = ctx.currentTime;
    const minCooldown = kind === 'heli' ? 18.0 : 14.0;
    if (nowSec - this.lastPoliceVoiceAt[kind] < minCooldown) return;
    // Never stack two police radio lines on top of each other
    if (this.activePoliceVoiceSrc) return;

    const token = ++this.policeVoiceRequestToken;

    const startVoice = (buf: AudioBuffer, normGain: number): void => {
      if (
        token !== this.policeVoiceRequestToken ||
        this.ctx !== ctx ||
        !this.sfxGain ||
        this.sfxMuted ||
        (ctx.state as string) === 'closed' ||
        this.activePoliceVoiceSrc ||
        this.activeSfxVoices >= this.maxSfxVoices
      ) {
        return;
      }
      const t = ctx.currentTime;
      if (t - this.lastPoliceVoiceAt[kind] < minCooldown) return;
      this.lastPoliceVoiceAt[kind] = t;

      const dur = Math.max(0.4, buf.duration);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      // Normalize active-speech RMS so EN & UK car/heli lines hit the exact same broadcast level
      const preGain = ctx.createGain();
      preGain.gain.value = normGain;

      // Subtle speech presence boost so dialogue cuts cleanly over rotor & engine rumble
      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2100;
      presence.Q.value = 0.85;
      presence.gain.value = 2.6;

      // Broadcast radio leveler lifts quiet opening syllables (e.g. EN heli intro) & tames sharp peaks
      const leveler = ctx.createDynamicsCompressor();
      leveler.threshold.value = -20;
      leveler.knee.value = 14;
      leveler.ratio.value = 3.2;
      leveler.attack.value = 0.005;
      leveler.release.value = 0.14;

      const g = ctx.createGain();
      const baseLevel = kind === 'heli' ? 1.38 : 1.32;
      // Makeup gain (~1.32×) compensates cleanly for the gentle compressor gain reduction
      const level = baseLevel * 1.32 * this.voiceVolumeScale;
      if (level <= 0.01) return;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(level, t + 0.03);
      g.gain.setValueAtTime(level, t + Math.max(0.08, dur - 0.12));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      let rs: GainNode | null = null;
      src.connect(preGain);
      preGain.connect(presence);
      presence.connect(leveler);
      leveler.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) {
        rs = ctx.createGain();
        rs.gain.value = 0.08;
        g.connect(rs);
        rs.connect(this.reverbSend);
      }

      this.activePoliceVoiceSrc = src;
      this.activePoliceVoiceKind = kind;
      this.policeVoiceDuck = 0.54;
      this.syncMusicGain();
      if (this.activePoliceSirenGain) {
        try {
          this.activePoliceSirenGain.gain.cancelScheduledValues(t);
          this.activePoliceSirenGain.gain.setTargetAtTime(0.24, t, 0.06);
        } catch {
          // ignore
        }
      }

      const restoreDuck = (): void => {
        if (this.activePoliceVoiceSrc === src) {
          this.activePoliceVoiceSrc = null;
          this.activePoliceVoiceKind = null;
          this.policeVoiceDuck = 1.0;
          this.syncMusicGain();
          if (this.activePoliceSirenGain && this.ctx && (this.ctx.state as string) !== 'closed') {
            try {
              this.activePoliceSirenGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.12);
            } catch {
              // ignore
            }
          }
        }
      };

      this.attachAutoDisconnect(
        src,
        [preGain, presence, leveler, g, rs],
        true,
        restoreDuck,
        Math.ceil((dur + 0.8) * 1000),
      );

      try {
        src.start(t, 0, dur);
      } catch {
        restoreDuck();
      }
    };

    const cached = this.policeVoiceBuffers[kind];
    if (cached && cached.lang === lang) {
      startVoice(cached.buffer, cached.normGain);
      return;
    }

    void this.loadAudioBuffer(ctx, POLICE_VOICE_SRCS[kind][lang]).then((buf) => {
      if (!buf || this.ctx !== ctx || (ctx.state as string) === 'closed') return;
      const normGain = this.computeVoiceNormGain(buf);
      if (this.activeLanguage === lang) {
        this.policeVoiceBuffers[kind] = { lang, buffer: buf, normGain };
      }
      startVoice(buf, normGain);
    });
  }

  public stopPoliceVoice(onlyKind?: 'car' | 'heli'): void {
    if (onlyKind && this.activePoliceVoiceKind && this.activePoliceVoiceKind !== onlyKind) {
      return;
    }
    this.policeVoiceRequestToken += 1;
    if (this.activePoliceVoiceSrc) {
      try {
        this.activePoliceVoiceSrc.stop();
        this.activePoliceVoiceSrc.disconnect();
      } catch {
        // ignore
      }
      this.activePoliceVoiceSrc = null;
    }
    this.activePoliceVoiceKind = null;
    if (this.policeVoiceDuck !== 1.0) {
      this.policeVoiceDuck = 1.0;
      this.syncMusicGain();
    }
    if (this.activePoliceSirenGain && this.ctx && (this.ctx.state as string) !== 'closed') {
      try {
        this.activePoliceSirenGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.12);
      } catch {
        // ignore
      }
    }
  }

  public announce(text: string, priority = false, lang: 'en' | 'uk' = 'en'): void {
    if (this.sfxMuted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const nowMs = performance.now();
    if (!priority && nowMs - this.lastAnnounceAt < 2400) return;
    this.lastAnnounceAt = nowMs;
    try {
      const synth = window.speechSynthesis;
      if (priority) synth.cancel();
      else if (synth.speaking) return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'uk' ? 'uk-UA' : 'en-US';
      utter.rate = 1.18;
      utter.pitch = 0.95;
      if (this.voiceVolumeScale <= 0.01) return;
      utter.volume = Math.max(0, Math.min(1, 0.85 * this.voiceVolumeScale));
      synth.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.unbindGestureUnlock();
    this.unbindLifecycleRecovery();
    this.clearMusicRetryTimer();
    this.currentMusicSrc = '';
    this.stopFallbackMusic();
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.removeAttribute('src');
      this.musicEl.load();
      this.musicEl = null;
    }
    this.activeAudio = null;
    this.musicFallbackGain = null;
    this.musicFallbackBuffers.clear();
    this.activeSfxVoices = 0;
    this.onTrackChangeListener = null;
    try {
      this.engineSampleSrc?.stop();
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSubOsc?.stop();
      this.engineTurboOsc?.stop();
      this.engineNoiseSrc?.stop();
      this.driftSrc?.stop();
      this.driftSampleSrc?.stop();
      this.gravelDriveSampleSrc?.stop();
      this.gravelDriftSampleSrc?.stop();
      this.scrapeSampleSrc?.stop();
      this.nitroSrc?.stop();
      this.nitroSampleSrc?.stop();
      this.jetAirLoopSrc?.stop();
      this.chopperSrc?.stop();
      this.chopperLfo?.stop();
      this.chopperRealSrc?.stop();
      this.quadcopterSrc?.stop();
      this.forestAmbSrc?.stop();
      this.industrialHumSrc?.stop();
      this.shuttleRumbleSrc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
    this.ctx = null;
    this.engineSampleSrc = null;
    this.engineSampleCarId = null;
    this.engineSubFilter = null;
    this.engineSynthFilter = null;
    this.engineNoiseFilter = null;
    this.engineNoiseGain = null;
    this.driftSampleSrc = null;
    this.gravelDriveSampleSrc = null;
    this.gravelDriveFilter = null;
    this.gravelDriveSampleGain = null;
    this.gravelDriftSampleSrc = null;
    this.gravelDriftFilter = null;
    this.gravelDriftSampleGain = null;
    this.scrapeSampleSrc = null;
    this.nitroSampleSrc = null;
    this.jetAirLoopSrc = null;
    this.jetAirFilter = null;
    this.jetAirGain = null;
    this.chopperRealSrc = null;
    this.chopperRealGain = null;
    this.quadcopterSrc = null;
    this.quadcopterFilter = null;
    this.quadcopterPanner = null;
    this.quadcopterGain = null;
    this.quadcopterActiveSince = 0;
    this.quadcopterWasActive = false;
    this.chopperCutsceneDuck = 1.0;
    this.policeVoiceDuck = 1.0;
    if (this.policeVoicePreloadTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.policeVoicePreloadTimer);
      this.policeVoicePreloadTimer = null;
    }
    this.sfxPreloadStarted = false;
    this.missileFireBuffer = null;
    this.carHitExplosionBuffer = null;
    this.engineIgnitionBuffer = null;
    this.engineRoarBuffer = null;
    this.passByStreetBuffer = null;
    this.passByRaceBuffer = null;
    this.nitroActivationBuffer = null;
    this.nitroLoopBuffer = null;
    this.jetAirLoopBuffer = null;
    this.driftEntryBuffer = null;
    this.driftSquealLoopBuffer = null;
    this.gravelSkidLeftBuffer = null;
    this.gravelSkidRightBuffer = null;
    this.gravelSkidStereoBuffer = null;
    this.gravelSkidLoopBuffer = null;
    this.gravelSlowDriveLoopBuffer = null;
    this.landingSlamBuffer = null;
    this.carCollisionBuffer = null;
    this.wallCrashBuffer = null;
    this.metalScrapeLoopBuffer = null;
    this.bigExplosionBuffer = null;
    this.trapDropBuffer = null;
    this.laserBuffer = null;
    this.stopBombCountdowns();
    this.stopCountdownBeeps();
    this.stopPoliceSiren();
    this.stopPoliceVoice();
    this.stopRocketLaunch();
    if (this.activeTruckReverseSrc) {
      try {
        this.activeTruckReverseSrc.stop();
      } catch {
        // already ended
      }
      this.activeTruckReverseSrc = null;
    }
    if (this.activeTruckHornSrc) {
      try {
        this.activeTruckHornSrc.stop();
      } catch {
        // already ended
      }
      this.activeTruckHornSrc = null;
    }
    this.powerUpBuffer = null;
    this.bombCountdownBuffer = null;
    this.lockOnWarningBuffer = null;
    this.raceStartBeepsBuffer = null;
    this.finishVictoryBuffer = null;
    this.coinPurchaseBuffer = null;
    this.policeSirenBuffer = null;
    this.truckReverseBeepBuffer = null;
    this.truckHornBuffer = null;
    this.bridgeTruckMonoBuffer = null;
    this.bridgeTruckRtlBuffer = null;
    this.bridgeTruckLtrBuffer = null;
    this.electricArcBuffer = null;
    this.moaningMetalBuffer = null;
    this.richGlitchBuffer = null;
    this.bassDownerBuffer = null;
    this.colossalImpactBuffer = null;
    this.jetBlastBuffer = null;
    this.fireWhooshBuffer = null;
    this.elecHissBuffer = null;
    this.glassShardsBuffer = null;
    this.carDialBuffer = null;
    this.carLatchBuffer = null;
    this.carRelayBuffer = null;
    this.metalClangBuffer = null;
    this.iceCrackBuffer = null;
    this.lockDenyBuffer = null;
    this.thermalPortalBuffer = null;
    this.spiralWhooshBuffer = null;
    this.garageMeasureBuffer = null;
    this.garageLidBuffer = null;
    this.garageLockBuffer = null;
    this.uiClickBuffer = null;
    this.uiConfirmBuffer = null;
    this.waterPlungeBuffer = null;
    this.terraDogBuffer = null;
    if (this.forestAmbStopTimer !== null) {
      window.clearTimeout(this.forestAmbStopTimer);
      this.forestAmbStopTimer = null;
    }
    if (this.industrialHumStopTimer !== null) {
      window.clearTimeout(this.industrialHumStopTimer);
      this.industrialHumStopTimer = null;
    }
    this.forestAmbBuffer = null;
    this.forestAmbSrc = null;
    this.forestAmbGain = null;
    this.forestAmbActive = false;
    this.industrialHumBuffer = null;
    this.industrialHumSrc = null;
    this.industrialHumGain = null;
    this.industrialHumActive = false;
    this.shuttleRumbleBuffer = null;
    this.shuttleRumbleSrc = null;
    this.shuttleRumbleGain = null;
    this.shuttleRumbleFilter = null;
    this.shuttleRumblePan = null;
    this.overheadShipDuck = 1.0;
    this.lastShuttleDuck = 1.0;
    this.chopperRealBuffer = null;
    this.quadcopterBuffer = null;
    this.rocketLaunchBuffer = null;
    this.spaceRadioBuffer = null;
    this.policeVoiceBuffers = {};
    this.carEngineLoopBuffers = {};
    this.engineLoopBufferByKey.clear();
    this.engineUrlPromises.clear();
    this.engineSynthMuted = false;
    this.lastEngineUpdateMs = 0;
  }
}

export const soundEngine = new RockAudioEngine();
