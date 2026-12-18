import {
  CameraMode,
  CAR_CATALOG,
  CAREER_WORLDS,
  CareerWorldId,
  CarId,
  CONTRACT_CATALOG,
  ContractId,
  FRONT_WEAPONS,
  FrontWeaponId,
  getPilotRank,
  Language,
  PAINT_OPTIONS,
  PaintId,
  PLANETS,
  PLANET_DIVISIONS,
  PlanetId,
  REAR_WEAPONS,
  RearWeaponId,
  RIVAL_DOSSIERS,
  UPGRADE_CONFIGS,
  UpgradeLevels,
} from './types';

export interface UiLocale {
  title: {
    wins: string;
    ko: string;
    bank: string;
    switchMusicHint: string;
    muteAudio: string;
    unmuteAudio: string;
    muted: string;
    audio: string;
    championship: string;
    rig: string;
    activeSector: string;
    careerMode: string;
    quickRace: string;
    garageArmory: string;
    pilotSettings: string;
    pressEnterHint: string;
    keyDrive: string;
    keyDrift: string;
    keyNitro: string;
    keyJump: string;
    keyFire: string;
    keyTrap: string;
    keyGunship: string;
    keyMusic: string;
  };
  galaxyMap: {
    back: string;
    levelLabel: string;
    heading: string;
    garage: string;
    orbitalRoute: string;
    activeOrbit: string;
    lockedOrbit: string;
    comingSoon: string;
    gravity: string;
    atmosphere: string;
    temperature: string;
    tracksCount: string;
    threatLevel: string;
    sectorsCleared: string;
    enterPlanetSectors: string;
    lockedNotice: string;
    returnToTerra: string;
    dragToSpin: string;
    footerHint: string;
  };
  careerMap: {
    back: string;
    levelLabel: string;
    heading: string;
    sectorsWon: string;
    garage: string;
    gold: string;
    alt: string;
    jumpRamps: string;
    threatLevel: string;
    sectorAce: string;
    firstPlacePurse: string;
    enterBriefing: string;
    unlockSector: string;
    footerHint: string;
    activeRig: string;
    licenseHeader: string;
    close: string;
    division: string;
    firstPrize: string;
    licenseFee: string;
    abort: string;
    unlockAndEnter: string;
    needCash: string;
    mapLegendShortcuts: string;
    mapLegendGaps: string;
    mapLegendFragile: string;
    classicCircuit: string;
    dynamicCircuit: string;
  };
  briefing: {
    backToMap: string;
    levelLabel: string;
    availableCredits: string;
    trackIntel: string;
    lapsLabel: string;
    racersLabel: string;
    elevation: string;
    launchRamps: string;
    pursePayout: string;
    rivalGrid: string;
    opponentsCount: string;
    sectorAce: string;
    gunPrefix: string;
    trapPrefix: string;
    nemesisMultiplier: string;
    tripleCash: string;
    sponsorContract: string;
    bonusClause: string;
    sponsorPrefix: string;
    rig: string;
    primary: string;
    rearTrap: string;
    launchRace: string;
    prepGarage: string;
    footerHint: string;
    keyHint: string;
  };
  settings: {
    back: string;
    subtitle: string;
    heading: string;
    identityTitle: string;
    pilotCallsign: string;
    save: string;
    raceWins: string;
    takedowns: string;
    contractsWon: string;
    garageFleet: string;
    rankProgress: string;
    pts: string;
    sectorsUnlocked: string;
    mixerTitle: string;
    languageLabel: string;
    languageHint: string;
    musicVolume: string;
    sfxVolume: string;
    mute: string;
    unmute: string;
    bindingsTitle: string;
    bindings: [string, string][];
    autoSaveFooter: string;
  };
  garage: {
    roofMount: string;
    chassisIntegrity: string;
    exitToCircuit: string;
    terminalSub: string;
    tabs: {
      chassis: string;
      upgrades: string;
      arsenal: string;
      circuits: string;
    };
    availableCredits: string;
    selectCombatRig: string;
    ownedCount: string;
    filterAll: string;
    filterRacers: string;
    filterSpecial: string;
    specialBadge: string;
    active: string;
    owned: string;
    inspectUnlock: string;
    hullCoating: string;
    metallic: string;
    matte: string;
    perfTuning: string;
    clickToInspect: string;
    maxed: string;
    peakOutput: string;
    inspectDelta: string;
    primaryOrdnance: string;
    turretLive: string;
    equipped: string;
    dmg: string;
    ammo: string;
    inspectBallistics: string;
    rearTraps: string;
    inspectPayload: string;
    planetaryCircuits: string;
    activeCount: string;
    selected: string;
    open: string;
    firstPrize: string;
    ramps: string;
    orbitHint: string;
    nitroLive: string;
    idle: string;
    chassisTelemetry: string;
    activeRigTag: string;
    previewTag: string;
    statSpeed: string;
    statAccel: string;
    statGrip: string;
    statArmor: string;
    statFirepower: string;
    primary: string;
    rearTrap: string;
    maxHull: string;
    readyForCombat: string;
    moduleSpec: string;
    closeInspection: string;
    currentLevel: string;
    projectedGain: string;
    maxOutput: string;
    salvoDamage: string;
    baseAmmoRack: string;
    rounds: string;
    deliverySystem: string;
    deliveryInstant: string;
    deliveryHoming: string;
    deliveryBallistic: string;
    blastDamage: string;
    trapCapacity: string;
    charges: string;
    tacticalEffect: string;
    speedLabel: string;
    armorLabel: string;
    signatureWeapon: string;
    liverySuffix: string;
    liveryDesc: string;
    champFirstPrize: string;
    abort: string;
    maxLevelInstalled: string;
    equipModule: string;
    installFor: string;
    needCash: string;
    upgradeDeltaLabels: Record<keyof UpgradeLevels, string>;
    effectNames: Record<'explode' | 'spin' | 'knockback' | 'cluster', string>;
  };
  hud: {
    lap: string;
    nemesis: string;
    hullIntact: string;
    wreck: string;
    pos: string;
    photoFinish: string;
    wrongWay: string;
    clusterBomb: string;
    garage: string;
    switchCameraHint: string;
    cameraModes: Record<CameraMode, string>;
    touchCam: string;
    switchMusicHint: string;
    mute: string;
    unmute: string;
    pause: string;
    touchFire: string;
    touchTrap: string;
    touchJump: string;
    touchEmp: string;
    touchChopper: string;
    touchGas: string;
    touchBrake: string;
    touchDrift: string;
    touchNitro: string;
    touchModeToggle: string;
    controlsBar: string;
    gear: string;
    ko: string;
    hull: string;
    turbo: string;
    bountyChopper: string;
    evade: string;
    gunshipHunting: string;
    active: string;
    callGunship: string;
    cinematicRec: string;
    alliedChopperIntro: string;
    hostileChopperIntro: string;
    wreckedCaption: string;
    victoryLap1Win: string;
    victoryLap1Finish: string;
    victoryLap2: string;
    victoryLap3: string;
    policeChopper: string;
    policeChopperIntro: string;
    artilleryIntro: string;
    threatSiegeMissile: string;
    threatClusterBarrage: string;
    threatArtillery: string;
    threatDrone: string;
    threatRoadblock: string;
    keepLeft: string;
    keepRight: string;
    alliedStrikeFiring: string;
    alliedStrikeHit: string;
    alliedStrikeDestroyed: string;
    alliedStrikeMissed: string;
    impactImminent: string;
    autopilotActive: string;
    abyssFallCaption: string;
    shortcutEntered: string;
    shortcutSub: string;
    bridgeCracked: string;
    bridgeCollapsed: string;
    detonateCharge: string;
    detonateHangarSub: string;
    detonateOverpassSub: string;
    routeChangedTitle: string;
    routeChangedSub: string;
    routeChangerCaption: string;
    tacticalTakedownFuel: string;
    tacticalTakedownCrane: string;
    debrisSmashed: string;
    cautionObstacle: string;
    trafficTruck: string;
    trafficTruckSub: string;
    trafficExcavator: string;
    trafficExcavatorSub: string;
    trafficPolicePursuit: string;
    trafficPoliceSub: string;
    copWrecked: string;
    copWreckedSub: string;
  };
  pause: {
    levelLabel: string;
    lap: string;
    currentPosition: string;
    liveStandings: string;
    takedownsProgress: (cur: number) => string;
    hullIntact: string;
    failedWrecks: (w: number) => string;
    leadingTarget: string;
    currentPosNeed1: (place: number) => string;
    noActiveContract: string;
    audioMixer: string;
    music: string;
    sfxEngine: string;
    resumeRace: string;
    restart: string;
    garage: string;
    briefing: string;
    titleScreen: string;
  };
  postRace: {
    stepLabel: (step: number) => string;
    firstVictory: string;
    finishedPlace: (place: number) => string;
    time: string;
    takedowns: string;
    nemesis: string;
    continueSettlement: string;
    settlementTitle: string;
    settlementSub: string;
    circuitPrize: (place: number) => string;
    combatDestruction: (ko: number) => string;
    sponsorContract: string;
    cleared: string;
    failed: string;
    totalEarned: string;
    updatedBalance: string;
    viewRankUnlocks: string;
    progressionTitle: string;
    progressionSub: string;
    pilotRank: string;
    goldSuffix: string;
    availableInDealership: string;
    vehicleReadyUnlock: string;
    nextSector: string;
    raceAgain: string;
    toGarage: string;
    careerMap: string;
    returnToTitle: string;
  };
  toasts: {
    contractCleared: string;
    pilotUpdated: string;
    callsignPrefix: string;
    upgradeInstalled: string;
    levelLabel: string;
    chassisSelected: string;
    readyForCombat: string;
    newVehicleUnlocked: string;
    addedToGarage: string;
    primaryEquipped: string;
    ordnancePurchased: string;
    mounted: string;
    rearTrapEquipped: string;
    trapPurchased: string;
    armed: string;
    liveryUnlocked: string;
    coatingApplied: string;
    circuitUnlocked: string;
    championshipOpen: string;
    languageChanged: string;
    languageDetail: string;
  };
}

const EN_LOCALE: UiLocale = {
  title: {
    wins: 'Wins',
    ko: 'K.O.',
    bank: 'Bank',
    switchMusicHint: 'Switch Music Track (M)',
    muteAudio: 'Mute audio',
    unmuteAudio: 'Unmute audio',
    muted: 'Muted',
    audio: 'Audio',
    championship: 'Interplanetary Combat Championship',
    rig: 'RIG',
    activeSector: 'ACTIVE SECTOR',
    careerMode: 'Career Mode',
    quickRace: 'Quick Race',
    garageArmory: 'Garage & Armory',
    pilotSettings: 'Pilot Profile & Settings',
    pressEnterHint: 'Press ENTER to Open Planetary Career',
    keyDrive: 'Drive',
    keyDrift: 'Drift',
    keyNitro: 'Nitro',
    keyJump: 'Jump-Jets',
    keyFire: 'Fire',
    keyTrap: 'Trap',
    keyGunship: 'Gunship',
    keyMusic: 'Music',
  },
  galaxyMap: {
    back: 'Back',
    levelLabel: 'Level 02 · Interplanetary Career Route',
    heading: 'Select Planetary Orbit',
    garage: 'Garage',
    orbitalRoute: 'SOLAR EXPANSION ROUTE',
    activeOrbit: 'ACTIVE ORBIT',
    lockedOrbit: 'LOCKED SECTOR',
    comingSoon: 'ORBITAL EXPANSION · UNAVAILABLE YET',
    gravity: 'GRAVITY',
    atmosphere: 'ATMOSPHERE',
    temperature: 'SURFACE TEMP',
    tracksCount: 'CIRCUITS',
    threatLevel: 'THREAT RATING',
    sectorsCleared: 'SECTORS CONQUERED',
    enterPlanetSectors: 'Enter Planet Sectors',
    lockedNotice: 'Flight path restricted — Terra Prime, Luna-IX & Ares IV are live. Kronos-V unlocks in the next galactic phase.',
    returnToTerra: 'Focus Terra Prime',
    dragToSpin: 'DRAG TO ROTATE 3D PLANET',
    footerHint: 'SELECT AN ACTIVE PLANET TO DEPLOY TO ITS TRACK SECTORS',
  },
  careerMap: {
    back: 'Back',
    levelLabel: 'Level 03 · Planetary Combat Sectors',
    heading: 'Select Track & Division',
    sectorsWon: 'SECTORS WON',
    garage: 'Garage',
    gold: 'GOLD',
    alt: 'ALT',
    jumpRamps: 'JUMP RAMPS',
    threatLevel: 'THREAT LEVEL',
    sectorAce: 'SECTOR ACE',
    firstPlacePurse: '1ST PLACE PURSE',
    enterBriefing: 'Enter Race Briefing',
    unlockSector: 'Unlock Sector',
    footerHint: 'SELECT ANY UNLOCKED SECTOR TO ENTER PRE-RACE BRIEFING',
    activeRig: 'ACTIVE RIG',
    licenseHeader: 'Sector Access License',
    close: 'Close',
    division: 'DIVISION',
    firstPrize: '1ST PLACE PRIZE',
    licenseFee: 'LICENSE FEE',
    abort: 'Abort',
    unlockAndEnter: 'Unlock & Enter',
    needCash: 'Need',
    mapLegendShortcuts: 'Shortcuts',
    mapLegendGaps: 'Gaps',
    mapLegendFragile: 'Fragile',
    classicCircuit: 'Classic 3-Lane Circuit',
    dynamicCircuit: 'Dynamic Hazard Track',
  },
  briefing: {
    backToMap: 'Back to Map',
    levelLabel: 'Level 04 · Pre-Race Tactical Briefing',
    availableCredits: 'Available Credits',
    trackIntel: 'Track Hologram & Intel',
    lapsLabel: 'LAPS',
    racersLabel: '4 RACERS',
    elevation: 'ELEVATION',
    launchRamps: 'LAUNCH RAMPS',
    pursePayout: 'Circuit Purse Payout',
    rivalGrid: 'Rival Combat Grid',
    opponentsCount: '3 ARMED OPPONENTS',
    sectorAce: 'Sector Ace',
    gunPrefix: 'GUN',
    trapPrefix: 'TRAP',
    nemesisMultiplier: 'NEMESIS BOUNTY MULTIPLIER',
    tripleCash: '3X CASH ($540)',
    sponsorContract: 'Sponsor Contract',
    bonusClause: 'BONUS CLAUSE',
    sponsorPrefix: 'SPONSOR',
    rig: 'Rig',
    primary: 'Primary',
    rearTrap: 'Rear Trap',
    launchRace: 'Launch Race',
    prepGarage: 'Prep Vehicle in Garage',
    footerHint: 'COMPLETE SPONSOR CONTRACTS FOR EXTRA UPGRADE CREDITS',
    keyHint: 'PRESS ENTER TO LAUNCH · ESC TO RETURN',
  },
  settings: {
    back: 'Back',
    subtitle: 'Pilot Dossier & System Mixer',
    heading: 'Pilot Profile & Settings',
    identityTitle: 'Pilot Identity & Career',
    pilotCallsign: 'Pilot Callsign',
    save: 'Save',
    raceWins: 'RACE WINS',
    takedowns: 'TAKEDOWNS',
    contractsWon: 'CONTRACTS WON',
    garageFleet: 'GARAGE FLEET',
    rankProgress: 'RANK PROGRESS',
    pts: 'PTS',
    sectorsUnlocked: 'SECTORS UNLOCKED',
    mixerTitle: 'Audio Mixer, Language & Controls',
    languageLabel: 'INTERFACE LANGUAGE',
    languageHint: 'Instant switch across HUD, Garage & Briefing',
    musicVolume: 'MUSIC VOLUME',
    sfxVolume: 'SFX & ENGINE VOLUME',
    mute: 'MUTE',
    unmute: 'UNMUTE',
    bindingsTitle: 'Combat Control Bindings',
    bindings: [
      ['WASD / ARROWS', 'Drive'],
      ['SPACE', 'Drift'],
      ['SHIFT', 'Nitro Boost'],
      ['C', 'Jump-Jets'],
      ['V', 'Switch Camera (3rd / Hood / Cockpit)'],
      ['E / J', 'Fire Primary'],
      ['Q / K', 'Drop Rear Trap'],
      ['F', 'EMP Shockwave'],
      ['R / H', 'Call Gunship'],
      ['M', 'Next Music Track'],
      ['ESC / P', 'Tactical Pause'],
    ],
    autoSaveFooter: 'ALL CAREER PROGRESS IS AUTO-SAVED TO LOCAL BROWSER STORAGE',
  },
  garage: {
    roofMount: 'ROOF MOUNT',
    chassisIntegrity: 'CHASSIS INTEGRITY',
    exitToCircuit: 'Exit to Circuit',
    terminalSub: 'Pit Stop Terminal · Dealership & Armory',
    tabs: {
      chassis: '01. CHASSIS',
      upgrades: '02. UPGRADES',
      arsenal: '03. ARSENAL',
      circuits: '04. CIRCUITS',
    },
    availableCredits: 'Available Credits',
    selectCombatRig: 'Select Combat Rig',
    ownedCount: 'OWNED',
    filterAll: 'ALL',
    filterRacers: 'RACERS',
    filterSpecial: 'SPECIAL TECH',
    specialBadge: 'SPEC',
    active: 'ACTIVE',
    owned: 'OWNED',
    inspectUnlock: 'Inspect & Unlock',
    hullCoating: 'Hull Coating',
    metallic: 'metallic',
    matte: 'matte',
    perfTuning: 'Performance Tuning',
    clickToInspect: 'CLICK TO INSPECT',
    maxed: 'MAXED',
    peakOutput: 'PEAK OUTPUT ACHIEVED',
    inspectDelta: 'INSPECT DELTA',
    primaryOrdnance: 'Primary Ordnance [E]',
    turretLive: '3D TURRET LIVE',
    equipped: 'EQUIPPED',
    dmg: 'DMG',
    ammo: 'AMMO',
    inspectBallistics: 'INSPECT BALLISTICS',
    rearTraps: 'Rear Traps & Mines [Q]',
    inspectPayload: 'INSPECT PAYLOAD',
    planetaryCircuits: 'Planetary Circuits',
    activeCount: 'ACTIVE',
    selected: 'SELECTED',
    open: 'OPEN',
    firstPrize: '1ST PRIZE',
    ramps: 'RAMPS',
    orbitHint: 'DRAG TO ORBIT 360° · SCROLL TO ZOOM',
    nitroLive: 'NITRO LIVE',
    idle: 'IDLE',
    chassisTelemetry: 'Chassis Telemetry',
    activeRigTag: 'ACTIVE RIG',
    previewTag: 'PREVIEW',
    statSpeed: 'TOP SPEED',
    statAccel: 'ACCELERATION',
    statGrip: 'TRACTION / GRIP',
    statArmor: 'HULL ARMOR',
    statFirepower: 'FIREPOWER',
    primary: 'Primary',
    rearTrap: 'Rear Trap',
    maxHull: 'Max Hull',
    readyForCombat: 'Ready for Combat',
    moduleSpec: 'Module Specification · Layer 03',
    closeInspection: 'Close inspection',
    currentLevel: 'CURRENT LEVEL',
    projectedGain: 'PROJECTED GAIN',
    maxOutput: 'MAX OUTPUT',
    salvoDamage: 'SALVO DAMAGE',
    baseAmmoRack: 'BASE AMMO RACK',
    rounds: 'ROUNDS',
    deliverySystem: 'DELIVERY SYSTEM',
    deliveryInstant: 'Instant Beam',
    deliveryHoming: 'Lock-On Homing',
    deliveryBallistic: 'Ballistic Projectile',
    blastDamage: 'BLAST DAMAGE',
    trapCapacity: 'TRAP CAPACITY',
    charges: 'CHARGES',
    tacticalEffect: 'TACTICAL EFFECT',
    speedLabel: 'SPEED',
    armorLabel: 'ARMOR',
    signatureWeapon: 'SIGNATURE WEAPON',
    liverySuffix: 'Livery',
    liveryDesc: 'Unlock custom tactical hull coating for all vehicles in your garage.',
    champFirstPrize: 'CHAMPIONSHIP 1ST PRIZE',
    abort: 'Abort',
    maxLevelInstalled: 'Max Level Installed',
    equipModule: 'Equip Module',
    installFor: 'Install',
    needCash: 'Need',
    upgradeDeltaLabels: {
      engine: 'TOP SPEED & TORQUE',
      tires: 'TRACTION & JUMP STABILITY',
      armor: 'HULL ARMOR & RAM FORCE',
      weapons: 'FIREPOWER & AMMO RACK',
      nitro: 'NITRO BURN & ACCEL',
    },
    effectNames: {
      explode: 'High-Explosive Blast',
      spin: 'Spinout Hazard',
      knockback: 'Shockwave Knockback',
      cluster: 'Timed Cluster Barrage',
    },
  },
  hud: {
    lap: 'LAP',
    nemesis: 'NEMESIS',
    hullIntact: 'HULL INTACT',
    wreck: 'WRECK',
    pos: 'POS',
    photoFinish: 'PHOTO FINISH!',
    wrongWay: 'WRONG WAY · TURN AROUND',
    clusterBomb: 'CLUSTER BOMB',
    garage: 'Garage',
    switchCameraHint: 'Cycle Camera View (V): Overview / Hood / Close Chase',
    cameraModes: {
      third: 'OVERVIEW',
      hood: 'HOOD',
      cockpit: 'CLOSE CHASE',
    },
    touchCam: 'CAM',
    switchMusicHint: 'Switch Music Track (M)',
    mute: 'Mute',
    unmute: 'Unmute',
    pause: 'Pause',
    touchFire: 'FIRE',
    touchTrap: 'TRAP',
    touchJump: 'JUMP',
    touchEmp: 'EMP',
    touchChopper: 'CHOPPER',
    touchGas: 'GAS',
    touchBrake: 'REV',
    touchDrift: 'DRIFT',
    touchNitro: 'NITRO',
    touchModeToggle: 'TOUCH',
    controlsBar: 'WASD Drive · Space Drift · Shift Nitro · C Jump · V Camera · E Fire · Q Trap · F EMP · R Gunship · M Music',
    gear: 'GEAR',
    ko: 'K.O.',
    hull: 'HULL',
    turbo: 'TURBO',
    bountyChopper: 'BOUNTY CHOPPER!',
    evade: 'EVADE',
    gunshipHunting: 'GUNSHIP HUNTING',
    active: 'ACTIVE',
    callGunship: 'CALL GUNSHIP',
    cinematicRec: 'TAC-CAM // LIVE',
    alliedChopperIntro: 'ALLIED GUNSHIP DEPLOYED — LOCKING TARGET',
    hostileChopperIntro: 'BOUNTY HUNTER CHOPPER INBOUND — EVADE!',
    wreckedCaption: 'CRITICAL HULL FAILURE — EMERGENCY EJECT',
    victoryLap1Win: 'VICTORY LAP · CHECKERED FLAG',
    victoryLap1Finish: 'RACE COMPLETE · FINISH CROSSED',
    victoryLap2: 'FULL THROTTLE · CHAMPIONS PACE',
    victoryLap3: 'LIVE TELEMETRY · PODIUM RESULTS',
    policeChopper: 'POLICE INTERCEPTOR!',
    policeChopperIntro: 'POLICE INTERCEPTOR CHOPPER — EVADE PURSUIT!',
    artilleryIntro: 'MOBILE MLRS ARTILLERY DEPLOYED — BRACE FOR IMPACT!',
    threatSiegeMissile: 'HEAVY SIEGE MISSILE',
    threatClusterBarrage: 'CARPET CLUSTER STRIKE',
    threatArtillery: 'MLRS SALVO INBOUND',
    threatDrone: 'KAMIKAZE DRONE LOCK',
    threatRoadblock: 'ROADBLOCK AHEAD',
    keepLeft: 'KEEP LEFT',
    keepRight: 'KEEP RIGHT',
    alliedStrikeFiring: 'GUNSHIP ENGAGING — WEAPONS HOT!',
    alliedStrikeHit: 'DIRECT HIT ON TARGET!',
    alliedStrikeDestroyed: 'TARGET DESTROYED — SPLASH ONE!',
    alliedStrikeMissed: 'TARGET EVADED — SHOTS WIDE!',
    impactImminent: 'IMPACT IMMINENT — BRACE!',
    autopilotActive: 'AUTOPILOT ENGAGED',
    abyssFallCaption: 'BRIDGE GAP PLUNGE — EMERGENCY RESPAWN',
    shortcutEntered: 'SHORTCUT ROUTE',
    shortcutSub: 'Tight canyon bypass · High risk, faster split',
    bridgeCracked: 'CRACKING BRIDGE DECK!',
    bridgeCollapsed: 'DECK COLLAPSE BEHIND YOU!',
    detonateCharge: '[E] DETONATE CHARGE // OPEN SHORTCUT',
    detonateHangarSub: 'BREACH SMELTER HANGAR SHIELD',
    detonateOverpassSub: 'DROP OVERHEAD FREIGHT VIADUCT',
    routeChangedTitle: 'ROUTE ALTERED! SHORTCUT OPEN',
    routeChangedSub: 'Demolition charge blasted a direct path open!',
    routeChangerCaption: 'DETONATION CONFIRMED // NEW ROUTE BREACHED',
    tacticalTakedownFuel: 'FUEL STATION OBLITERATED! +$95',
    tacticalTakedownCrane: 'STRUCTURE TOPPLED ON RIVALS! +$95',
    debrisSmashed: 'WRECKAGE SHATTERED! +$75',
    cautionObstacle: 'CAUTION // OBSTACLE AHEAD',
    trafficTruck: 'REVERSING SEMI-TRUCK',
    trafficTruckSub: 'Semi-trailer backing onto lane — dodge into open corridor!',
    trafficExcavator: 'ROADWORK & EXCAVATOR',
    trafficExcavatorSub: 'Active road repair & excavator ahead — follow detour arrows!',
    trafficPolicePursuit: 'INTERCEPTORS IN PURSUIT',
    trafficPoliceSub: 'Police cruisers closing from behind — ram, mine or outrun!',
    copWrecked: 'COP WRECKED +$400',
    copWreckedSub: 'Interceptor destroyed · Pursuit bounty awarded!',
  },
  pause: {
    levelLabel: 'Level 05 · Tactical Race Pause',
    lap: 'Lap',
    currentPosition: 'CURRENT POSITION',
    liveStandings: 'Live Race Standings',
    takedownsProgress: (cur) => `${cur} / 2 Takedowns`,
    hullIntact: 'Hull Intact (0 Wrecks)',
    failedWrecks: (w) => `Failed (${w} Wreck)`,
    leadingTarget: 'Leading #1 (On Target)',
    currentPosNeed1: (place) => `Current #${place} (Need #1)`,
    noActiveContract: 'No Active Contract',
    audioMixer: 'Audio Mixer',
    music: 'Music',
    sfxEngine: 'SFX & Engine',
    resumeRace: 'Resume Race',
    restart: 'Restart',
    garage: 'Garage',
    briefing: 'Briefing',
    titleScreen: 'Title Screen',
  },
  postRace: {
    stepLabel: (step) => `Level 06 · Post-Race Sequence · Step ${step}/3`,
    firstVictory: '1st Place Victory!',
    finishedPlace: (place) => `Finished #${place}`,
    time: 'Time',
    takedowns: 'Takedowns',
    nemesis: 'NEMESIS',
    continueSettlement: 'Continue to Cash Settlement',
    settlementTitle: 'Purse & Contract Settlement',
    settlementSub: 'CREDITS TRANSFERRED TO PILOT ACCOUNT',
    circuitPrize: (place) => `CIRCUIT FINISH PRIZE (#${place})`,
    combatDestruction: (ko) => `COMBAT & DESTRUCTION (${ko} K.O.)`,
    sponsorContract: 'SPONSOR CONTRACT',
    cleared: 'CLEARED',
    failed: 'FAILED',
    totalEarned: 'Total Earned',
    updatedBalance: 'UPDATED BANK BALANCE',
    viewRankUnlocks: 'View Rank & Unlocks',
    progressionTitle: 'Pilot Progression',
    progressionSub: 'CAREER STANDING & GARAGE OPPORTUNITIES',
    pilotRank: 'PILOT RANK',
    goldSuffix: 'GOLD',
    availableInDealership: 'Available in Dealership',
    vehicleReadyUnlock: 'VEHICLE READY TO UNLOCK',
    nextSector: 'NEXT SECTOR',
    raceAgain: 'Race Again',
    toGarage: 'To Garage',
    careerMap: 'Career Map',
    returnToTitle: 'Return to Title Screen',
  },
  toasts: {
    contractCleared: 'Contract Cleared!',
    pilotUpdated: 'Pilot Profile Updated',
    callsignPrefix: 'Callsign',
    upgradeInstalled: 'Upgrade Installed',
    levelLabel: 'Level',
    chassisSelected: 'Chassis Selected',
    readyForCombat: 'ready for combat',
    newVehicleUnlocked: 'New Vehicle Unlocked',
    addedToGarage: 'added to garage',
    primaryEquipped: 'Primary Equipped',
    ordnancePurchased: 'Ordnance Purchased',
    mounted: 'mounted',
    rearTrapEquipped: 'Rear Trap Equipped',
    trapPurchased: 'Trap Purchased',
    armed: 'armed',
    liveryUnlocked: 'Livery Unlocked',
    coatingApplied: 'Coating Applied',
    circuitUnlocked: 'Circuit Unlocked',
    championshipOpen: 'championship open',
    languageChanged: 'Language Switched',
    languageDetail: 'Interface set to English',
  },
};

const UK_LOCALE: UiLocale = {
  title: {
    wins: 'Перемоги',
    ko: 'Знищ.',
    bank: 'Баланс',
    switchMusicHint: 'Перемкнути трек (M)',
    muteAudio: 'Вимкнути звук',
    unmuteAudio: 'Увімкнути звук',
    muted: 'Тиша',
    audio: 'Звук',
    championship: 'Міжпланетний бойовий чемпіонат',
    rig: 'БОЛІД',
    activeSector: 'СЕКТОР',
    careerMode: 'Режим Кар’єри',
    quickRace: 'Швидка Гонка',
    garageArmory: 'Гараж і Арсенал',
    pilotSettings: 'Профіль Пілота та Налаштування',
    pressEnterHint: 'Натисни ENTER, щоб відкрити космічну карту кар’єри',
    keyDrive: 'Керування',
    keyDrift: 'Дрифт',
    keyNitro: 'Нітро',
    keyJump: 'Стрибок',
    keyFire: 'Вогонь',
    keyTrap: 'Пастка',
    keyGunship: 'Вертоліт',
    keyMusic: 'Музика',
  },
  galaxyMap: {
    back: 'Назад',
    levelLabel: 'Рівень 02 · Міжпланетний маршрут кар’єри',
    heading: 'Обери Планету Призначення',
    garage: 'Гараж',
    orbitalRoute: 'КОСМІЧНИЙ МАРШРУТ',
    activeOrbit: 'ВІДКРИТА ОРБІТА',
    lockedOrbit: 'НЕДОСТУПНО',
    comingSoon: 'НАСТУПНА ЕКСПЕДИЦІЯ · НЕЗАБАРОМ',
    gravity: 'ГРАВІТАЦІЯ',
    atmosphere: 'АТМОСФЕРА',
    temperature: 'ТЕМПЕРАТУРА',
    tracksCount: 'ТРАС НА ПЛАНЕТІ',
    threatLevel: 'РІВЕНЬ ЗАГРОЗИ',
    sectorsCleared: 'ПРОЙДЕНО СЕКТОРІВ',
    enterPlanetSectors: 'До Секторів Планети',
    lockedNotice: 'Маршрут заблоковано — зараз відкриті Terra Prime, Luna-IX і Ares IV. Kronos-V стане доступною у наступному етапі.',
    returnToTerra: 'Перейти до Terra Prime',
    dragToSpin: 'ТЯГНИ, ЩОБ ОБЕРТАТИ 3D-ПЛАНЕТУ',
    footerHint: 'ОБЕРИ ВІДКРИТУ ПЛАНЕТУ ДЛЯ ВИСАДКИ НА ЇЇ БОЙОВІ ТРАСИ',
  },
  careerMap: {
    back: 'Назад',
    levelLabel: 'Рівень 03 · Сектори планетарних біомів',
    heading: 'Обери Трасу і Дивізіон',
    sectorsWon: 'СЕКТОРІВ ПРОЙДЕНО',
    garage: 'Гараж',
    gold: 'ЗОЛОТО',
    alt: 'ВИС',
    jumpRamps: 'ТРАМПЛІНИ',
    threatLevel: 'РІВЕНЬ ЗАГРОЗИ',
    sectorAce: 'БОС СЕКТОРА',
    firstPlacePurse: 'ПРИЗ ЗА 1-ШЕ МІСЦЕ',
    enterBriefing: 'До Брифінгу Гонки',
    unlockSector: 'Відкрити сектор',
    footerHint: 'ОБЕРИ ВІДКРИТИЙ СЕКТОР ДЛЯ ПЕРЕХОДУ ДО БРИФІНГУ',
    activeRig: 'АКТИВНИЙ БОЛІД',
    licenseHeader: 'Ліцензія доступу до сектора',
    close: 'Закрити',
    division: 'ДИВІЗІОН',
    firstPrize: 'ПРИЗ ЗА 1-ШЕ МІСЦЕ',
    licenseFee: 'ВАРТІСТЬ ЛІЦЕНЗІЇ',
    abort: 'Скасувати',
    unlockAndEnter: 'Відкрити і увійти',
    needCash: 'Потрібно',
    mapLegendShortcuts: 'Зрізки',
    mapLegendGaps: 'Обриви',
    mapLegendFragile: 'Крихкі',
    classicCircuit: 'Класична · 3 смуги',
    dynamicCircuit: 'Динамічна траса',
  },
  briefing: {
    backToMap: 'На Мапу',
    levelLabel: 'Рівень 04 · Передгоночний тактичний брифінг',
    availableCredits: 'Доступні кредити',
    trackIntel: 'Голограма траси й розвіддані',
    lapsLabel: 'КОЛА',
    racersLabel: '4 ГОНЩИКИ',
    elevation: 'РЕЛЬЄФ',
    launchRamps: 'ТРАМПЛІНИ',
    pursePayout: 'Призовий фонд заїзду',
    rivalGrid: 'Бойова сітка суперників',
    opponentsCount: '3 ОЗБРОЄНІ СУПЕРНИКИ',
    sectorAce: 'Ас сектора',
    gunPrefix: 'ГАРМАТА',
    trapPrefix: 'ПАСТКА',
    nemesisMultiplier: 'НАГОРОДА ЗА НЕМЕЗІДУ',
    tripleCash: '3X КЕШ ($540)',
    sponsorContract: 'Спонсорський Контракт',
    bonusClause: 'БОНУСНА УМОВА',
    sponsorPrefix: 'СПОНСОР',
    rig: 'Болід',
    primary: 'Основна зброя',
    rearTrap: 'Тилова пастка',
    launchRace: 'Старт Гонки',
    prepGarage: 'Налаштувати авто в Гаражі',
    footerHint: 'ВИКОНУЙ СПОНСОРСЬКІ КОНТРАКТИ ДЛЯ ДОДАТКОВИХ КРЕДИТІВ',
    keyHint: 'ENTER — СТАРТ · ESC — НАЗАД',
  },
  settings: {
    back: 'Назад',
    subtitle: 'Досьє пілота та системний мікшер',
    heading: 'Профіль Пілота та Налаштування',
    identityTitle: 'Позивний пілота і кар’єра',
    pilotCallsign: 'Позивний пілота',
    save: 'Зберегти',
    raceWins: 'ПЕРЕМОГИ',
    takedowns: 'ЗНИЩЕННЯ',
    contractsWon: 'КОНТРАКТИ',
    garageFleet: 'АВТОПАРК',
    rankProgress: 'ПРОГРЕС РАНГУ',
    pts: 'ОЧК.',
    sectorsUnlocked: 'ВІДКРИТІ СЕКТОРИ',
    mixerTitle: 'Мова, Мікшер Звуку та Керування',
    languageLabel: 'МОВА ІНТЕРФЕЙСУ',
    languageHint: 'Миттєве перемикання меню, гаража та HUD',
    musicVolume: 'ГУЧНІСТЬ МУЗИКИ',
    sfxVolume: 'ЕФЕКТИ ТА ДВИГУН',
    mute: 'ВИМКНУТИ',
    unmute: 'УВІМКНУТИ',
    bindingsTitle: 'Клавіші бойового керування',
    bindings: [
      ['WASD / СТРІЛКИ', 'Їзда'],
      ['SPACE', 'Дрифт'],
      ['SHIFT', 'Нітро'],
      ['C', 'Стрибок (Jump-Jets)'],
      ['V', 'Зміна камери (3-тя / Капот / Кабіна)'],
      ['E / J', 'Основна зброя'],
      ['Q / K', 'Тилова пастка'],
      ['F', 'Електрошок (EMP)'],
      ['R / H', 'Бойовий вертоліт'],
      ['M', 'Наступний трек'],
      ['ESC / P', 'Тактична пауза'],
    ],
    autoSaveFooter: 'УВЕСЬ ПРОГРЕС КАР’ЄРИ АВТОМАТИЧНО ЗБЕРІГАЄТЬСЯ ЛОКАЛЬНО',
  },
  garage: {
    roofMount: 'ДАХОВА ТУРЕЛЬ',
    chassisIntegrity: 'МІЦНІСТЬ КОРПУСУ',
    exitToCircuit: 'Вийти на трасу',
    terminalSub: 'Піт-стоп термінал · Автосалон і Арсенал',
    tabs: {
      chassis: '01. ШАСІ',
      upgrades: '02. ТЮНІНГ',
      arsenal: '03. АРСЕНАЛ',
      circuits: '04. ТРАСИ',
    },
    availableCredits: 'Доступні кредити',
    selectCombatRig: 'Обери бойовий болід',
    ownedCount: 'В ГАРАЖІ',
    filterAll: 'УСІ',
    filterRacers: 'ГОНОЧНІ',
    filterSpecial: 'СПЕЦТЕХНІКА',
    specialBadge: 'СПЕЦ',
    active: 'АКТИВНИЙ',
    owned: 'У ГАРАЖІ',
    inspectUnlock: 'Оглянути і купити',
    hullCoating: 'Фарбування корпусу',
    metallic: 'металік',
    matte: 'матовий',
    perfTuning: 'Модернізація систем',
    clickToInspect: 'НАТИСНИ ДЛЯ ОГЛЯДУ',
    maxed: 'МАКС.',
    peakOutput: 'МАКСИМАЛЬНА ПОТУЖНІСТЬ',
    inspectDelta: 'ПЕРЕГЛЯНУТИ ПРИРІСТ',
    primaryOrdnance: 'Курсова зброя [E]',
    turretLive: '3D-ТУРЕЛЬ НАЖИВО',
    equipped: 'ВСТАНОВЛЕНО',
    dmg: 'УРОН',
    ammo: 'БОЄЗАПАС',
    inspectBallistics: 'ХАРАКТЕРИСТИКИ',
    rearTraps: 'Тилові пастки і міни [Q]',
    inspectPayload: 'ОГЛЯД ЗАРЯДУ',
    planetaryCircuits: 'Планетарні траси',
    activeCount: 'ВІДКРИТО',
    selected: 'ОБРАНО',
    open: 'ВІДКРИТО',
    firstPrize: '1-ШЕ МІСЦЕ',
    ramps: 'ТРАМПЛІНІВ',
    orbitHint: 'ТЯГНИ ДЛЯ ОГЛЯДУ 360° · КОЛЕСО ДЛЯ ЗУМУ',
    nitroLive: 'НІТРО НАЖИВО',
    idle: 'ОЧІКУВАННЯ',
    chassisTelemetry: 'Телеметрія шасі',
    activeRigTag: 'АКТИВНИЙ БОЛІД',
    previewTag: 'ПЕРЕГЛЯД',
    statSpeed: 'МАКС. ШВИДКІСТЬ',
    statAccel: 'ПРИСКОРЕННЯ',
    statGrip: 'ЗЧЕПЛЕННЯ / ДРИФТ',
    statArmor: 'БРОНЯ КОРПУСУ',
    statFirepower: 'ВОГНЕВА МІЦЬ',
    primary: 'Основна зброя',
    rearTrap: 'Тилова пастка',
    maxHull: 'Макс. броня',
    readyForCombat: 'Готовий до бою',
    moduleSpec: 'Специфікація модуля · Рівень 03',
    closeInspection: 'Закрити огляд',
    currentLevel: 'ПОТОЧНИЙ РІВЕНЬ',
    projectedGain: 'ОЧІКУВАНИЙ ПРИРІСТ',
    maxOutput: 'МАКС. РІВЕНЬ',
    salvoDamage: 'УРОН ЗАЛПУ',
    baseAmmoRack: 'БАЗОВИЙ БОЄЗАПАС',
    rounds: 'ЗАЛПІВ',
    deliverySystem: 'ТИП УРАЖЕННЯ',
    deliveryInstant: 'Миттєвий промінь',
    deliveryHoming: 'Самонаведення',
    deliveryBallistic: 'Балістичний снаряд',
    blastDamage: 'УРОН ВИБУХУ',
    trapCapacity: 'БОЄКОМПЛЕКТ',
    charges: 'ЗАРЯДІВ',
    tacticalEffect: 'ТАКТИЧНИЙ ЕФЕКТ',
    speedLabel: 'ШВИДКІСТЬ',
    armorLabel: 'БРОНЯ',
    signatureWeapon: 'ФІРМОВА ЗБРОЯ',
    liverySuffix: '— ліврея',
    liveryDesc: 'Відкрий тактичне покриття корпусу для всіх авто у твоєму гаражі.',
    champFirstPrize: 'ПРИЗ ЧЕМПІОНАТУ ЗА 1-ШЕ МІСЦЕ',
    abort: 'Скасувати',
    maxLevelInstalled: 'Макс. рівень встановлено',
    equipModule: 'Встановити модуль',
    installFor: 'Встановити',
    needCash: 'Потрібно',
    upgradeDeltaLabels: {
      engine: 'МАКС. ШВИДКІСТЬ І ТЯГА',
      tires: 'ЗЧЕПЛЕННЯ ТА СТРИБКИ',
      armor: 'БРОНЯ ТА СИЛА ТАРАНУ',
      weapons: 'УРОН ТА БОЄЗАПАС',
      nitro: 'НІТРО ТА РОЗГІН',
    },
    effectNames: {
      explode: 'Потужний підрив',
      spin: 'Занос і втрата керування',
      knockback: 'Ударне відкидання',
      cluster: 'Таймерний касетний залп',
    },
  },
  hud: {
    lap: 'КОЛО',
    nemesis: 'ВОРОГ',
    hullIntact: 'ЦІЛИЙ КОРПУС',
    wreck: 'ЗНИЩ.',
    pos: 'ПОЗ',
    photoFinish: 'ФОТОФІНІШ!',
    wrongWay: 'ЗУСТРІЧНА · РОЗВЕРНИСЬ',
    clusterBomb: 'КАСЕТНА БОМБА',
    garage: 'Гараж',
    switchCameraHint: 'Перемкнути камеру (V): Огляд / Капот / Позаду',
    cameraModes: {
      third: 'ОГЛЯД',
      hood: 'КАПОТ',
      cockpit: 'ПОЗАДУ',
    },
    touchCam: 'ВИД',
    switchMusicHint: 'Перемкнути трек (M)',
    mute: 'Вимкнути звук',
    unmute: 'Увімкнути звук',
    pause: 'Пауза',
    touchFire: 'ВОГОНЬ',
    touchTrap: 'ПАСТКА',
    touchJump: 'СТРИБОК',
    touchEmp: 'EMP',
    touchChopper: 'ГЕЛІКОП.',
    touchGas: 'ГАЗ',
    touchBrake: 'ГАЛЬМ.',
    touchDrift: 'ДРИФТ',
    touchNitro: 'НІТРО',
    touchModeToggle: 'СЕНСОР',
    controlsBar: 'WASD Їзда · Space Дрифт · Shift Нітро · C Стрибок · V Камера · E Вогонь · Q Пастка · F EMP · R Вертоліт · M Музика',
    gear: 'ПЕРЕД.',
    ko: 'ЗНИЩ.',
    hull: 'БРОНЯ',
    turbo: 'ТУРБО',
    bountyChopper: 'ВОРОЖИЙ ВЕРТОЛІТ!',
    evade: 'УХИЛЯЙСЯ',
    gunshipHunting: 'ВЕРТОЛІТ НА ПОЛЮВАННІ',
    active: 'АКТИВНИЙ',
    callGunship: 'ВИКЛИКАТИ ВЕРТОЛІТ',
    cinematicRec: 'ТАКТ-КАМЕРА // ЕФІР',
    alliedChopperIntro: 'СОЮЗНИЙ ВЕРТОЛІТ У НЕБІ — ЗАХОПЛЕННЯ ЦІЛІ',
    hostileChopperIntro: 'ВОРОЖИЙ ВЕРТОЛІТ-МИСЛИВЕЦЬ — УХИЛЯЙСЯ!',
    wreckedCaption: 'КРИТИЧНЕ РУЙНУВАННЯ — АВАРІЙНИЙ СКИД',
    victoryLap1Win: 'КОЛО ПОШАНИ · ФІНІШНИЙ ПРАПОР',
    victoryLap1Finish: 'ФІНІШ · ЗАЇЗД ЗАВЕРШЕНО',
    victoryLap2: 'ПОВНИЙ ГАЗ · ПЕРЕМОЖНИЙ ХІД',
    victoryLap3: 'ТЕЛЕМЕТРІЯ · ПІДСУМКИ ГОНКИ',
    policeChopper: 'ПОЛІЦІЯ З ПОВІТРЯ!',
    policeChopperIntro: 'ПОЛІЦЕЙСЬКИЙ ПЕРЕХОПЛЮВАЧ — ТІКАЙ ВІД ПОГОНІ!',
    artilleryIntro: 'ГУСЕНИЧНА РСЗВ РОЗГОРТАЄТЬСЯ — ЗАЛП ПО ТРАСІ!',
    threatSiegeMissile: 'ВАЖКА ФУГАСНА РАКЕТА',
    threatClusterBarrage: 'КИЛИМОВИЙ РОЗСИП ПОПЕРЕДУ',
    threatArtillery: 'АРТУДАР РСЗВ ПО ТРАСІ',
    threatDrone: 'АТАКА ДРОНА-КАМІКАДЗЕ',
    threatRoadblock: 'БЛОКПОСТ ПОПЕРЕДУ',
    keepLeft: 'ТРИМАЙСЯ ЛІВОРУЧ',
    keepRight: 'ТРИМАЙСЯ ПРАВОРУЧ',
    alliedStrikeFiring: 'ВЕРТОЛІТ ВІДКРИВ ВОГОНЬ ПО ЦІЛІ!',
    alliedStrikeHit: 'ПРЯМЕ ВЛУЧАННЯ В СУПЕРНИКА!',
    alliedStrikeDestroyed: 'ЦІЛЬ ЗНИЩЕНО — ПОВНИЙ РОЗГРОМ!',
    alliedStrikeMissed: 'СУПЕРНИК УХИЛИВСЯ — ПРОМАХ!',
    impactImminent: 'НЕМИНУЧИЙ ВИБУХ — ТРИМАЙСЯ!',
    autopilotActive: 'АВТОПІЛОТ АКТИВНИЙ',
    abyssFallCaption: 'ПАДІННЯ В ПРІРВУ — АВАРІЙНЕ ВІДНОВЛЕННЯ',
    shortcutEntered: 'СЕКРЕТНА ЗРІЗКА!',
    shortcutSub: 'Вузький об’їзд через каньйон · Високий ризик',
    bridgeCracked: 'ПЛИТА МОСТУ ТРІСКАЄ!',
    bridgeCollapsed: 'МІСТ ОБВАЛИВСЯ ПОЗАДУ!',
    detonateCharge: '[E] ПІДІРВАТИ ЗАРЯД // ВІДКРИТИ ЗРІЗКУ',
    detonateHangarSub: 'ПРОБИТИ ЕНЕРГОЩИТ АНГАРУ',
    detonateOverpassSub: 'ОБВАЛИТИ ВАНТАЖНУ ЕСТАКАДУ',
    routeChangedTitle: 'МАРШРУТ ЗМІНЕНО! ЗРІЗКУ ВІДКРИТО',
    routeChangedSub: 'Підрив пробив прямий бойовий проїзд!',
    routeChangerCaption: 'ПІДРИВ ПІДТВЕРДЖЕНО // ПРОЇЗД ВІДКРИТО',
    tacticalTakedownFuel: 'ПАЛИВНУ СТАНЦІЮ ЗНЕСЕНО! +$95',
    tacticalTakedownCrane: 'ОПОРУ ЗВАЛЕНО НА СУПЕРНИКІВ! +$95',
    debrisSmashed: 'УЛАМКИ ПРОТАРАНЕНО! +$75',
    cautionObstacle: 'УВАГА // ПЕРЕШКОДА ПОПЕРЕДУ',
    trafficTruck: 'ФУРА ЗДАЄ НАЗАД',
    trafficTruckSub: 'Вантажівка перекриває смугу — об’їжджай по вільній!',
    trafficExcavator: 'РЕМОНТ ДОРОГИ · ЕКСКАВАТОР',
    trafficExcavatorSub: 'Техніка на смузі попереду — тримайся жовтих стрілок!',
    trafficPolicePursuit: 'ПОЛІЦЕЙСЬКА ПОГОНЯ',
    trafficPoliceSub: 'Перехоплювачі йдуть на таран — підривай мінами або тисни нітро!',
    copWrecked: 'COP WRECKED +$400',
    copWreckedSub: 'Перехоплювач знищено · Нараховано бойову премію!',
  },
  pause: {
    levelLabel: 'Рівень 05 · Тактична пауза гонки',
    lap: 'Коло',
    currentPosition: 'ПОТОЧНА ПОЗИЦІЯ',
    liveStandings: 'Поточні результати гонки',
    takedownsProgress: (cur) => `${cur} / 2 Знищень`,
    hullIntact: 'Корпус цілий (0 аварій)',
    failedWrecks: (w) => `Провалено (${w} знищ.)`,
    leadingTarget: 'Лідер #1 (Ціль виконано)',
    currentPosNeed1: (place) => `Позиція #${place} (Потрібно #1)`,
    noActiveContract: 'Немає активного контракту',
    audioMixer: 'Аудіомікшер',
    music: 'Музика',
    sfxEngine: 'Ефекти та двигун',
    resumeRace: 'Продовжити гонку',
    restart: 'Рестарт',
    garage: 'Гараж',
    briefing: 'Брифінг',
    titleScreen: 'Головне меню',
  },
  postRace: {
    stepLabel: (step) => `Рівень 06 · Фінішний каскад · Крок ${step}/3`,
    firstVictory: 'Перемога — 1-ше місце!',
    finishedPlace: (place) => `Фініш на #${place} місці`,
    time: 'Час',
    takedowns: 'Знищень',
    nemesis: 'ВОРОГ',
    continueSettlement: 'Перейти до розрахунку виплат',
    settlementTitle: 'Призові та контракти',
    settlementSub: 'КРЕДИТИ ЗАРАХОВАНО НА РАХУНОК ПІЛОТА',
    circuitPrize: (place) => `ПРИЗ ЗА ФІНІШ (#${place})`,
    combatDestruction: (ko) => `БОЙОВІ ЗНИЩЕННЯ (${ko} K.O.)`,
    sponsorContract: 'СПОНСОРСЬКИЙ КОНТРАКТ',
    cleared: 'ВИКОНАНО',
    failed: 'НЕ ВИКОНАНО',
    totalEarned: 'Разом зароблено',
    updatedBalance: 'ОНОВЛЕНИЙ БАЛАНС',
    viewRankUnlocks: 'Ранг і нові можливості',
    progressionTitle: 'Прогрес пілота',
    progressionSub: 'ПОЗИЦІЯ В КАР’ЄРІ ТА ПРОПОЗИЦІЇ ГАРАЖА',
    pilotRank: 'РАНГ ПІЛОТА',
    goldSuffix: 'ЗОЛОТО',
    availableInDealership: 'Доступно в автосалоні',
    vehicleReadyUnlock: 'БОЛІД ГОТОВИЙ ДО ПОКУПКИ',
    nextSector: 'НАСТУПНИЙ СЕКТОР',
    raceAgain: 'Їхати ще раз',
    toGarage: 'До Гаража',
    careerMap: 'Мапа секторів',
    returnToTitle: 'На головний екран',
  },
  toasts: {
    contractCleared: 'Контракт виконано!',
    pilotUpdated: 'Профіль пілота оновлено',
    callsignPrefix: 'Позивний',
    upgradeInstalled: 'Модуль встановлено',
    levelLabel: 'Рівень',
    chassisSelected: 'Болід обрано',
    readyForCombat: 'готовий до гонки',
    newVehicleUnlocked: 'Новий болід відкрито',
    addedToGarage: 'додано до гаража',
    primaryEquipped: 'Основну зброю змінено',
    ordnancePurchased: 'Зброю придбано',
    mounted: 'встановлено',
    rearTrapEquipped: 'Тилову пастку змінено',
    trapPurchased: 'Пастку придбано',
    armed: 'активовано',
    liveryUnlocked: 'Ліврею відкрито',
    coatingApplied: 'Фарбування застосовано',
    circuitUnlocked: 'Сектор відкрито',
    championshipOpen: 'чемпіонат доступний',
    languageChanged: 'Мову змінено',
    languageDetail: 'Інтерфейс переключено на українську',
  },
};

export function getLocale(lang: Language): UiLocale {
  return lang === 'uk' ? UK_LOCALE : EN_LOCALE;
}

export function formatOrdinalPlace(place: number, lang: Language): string {
  if (lang === 'uk') {
    return `${place}-Є`;
  }
  if (place === 1) return '1ST';
  if (place === 2) return '2ND';
  if (place === 3) return '3RD';
  return `${place}TH`;
}

const CAR_UK: Record<CarId, { name: string; tagline: string }> = {
  dirt_devil: {
    name: 'Dune Crusher',
    tagline: 'Трубчастий баггі з високим кліренсом, грязьовими колесами та спареними бластерами',
  },
  marauder: {
    name: 'V8 Interceptor',
    tagline: 'Маслкар-перехоплювач із відкритим нагнітачем V8, тараном та самонавідними ракетами',
  },
  battle_trak: {
    name: 'Iron Rhino',
    tagline: 'Броньований пікап 6x6 із зубастим відвалом, бронеплитами та залпом із 3 ракет',
  },
  air_blade: {
    name: 'Hover-Viper',
    tagline: 'Гравітаційний болід із подвійними передніми турбінами та іонним лазером X-90',
  },
  havoc_titan: {
    name: 'Havoc Titan',
    tagline: 'Елітний супер-перехоплювач із подвійною туреллю, активним сплитером та ракетами',
  },
  spec_chopper: {
    name: 'Бойовий вертоліт',
    tagline: 'Ударний гелікоптер із крилами озброєння, підборідною гарматою та бойовим гвинтом',
  },
  spec_police_chopper: {
    name: 'Поліцейський вертоліт',
    tagline: 'Перехоплювач правоохоронців із червоно-синіми маяками та прожектором погоні',
  },
  spec_lunar_dropship: {
    name: 'Десантний шатл (Luna)',
    tagline: 'Орбітальний шатл із золотистим візором, теплозахистом та подвійними іонними турбінами',
  },
  spec_mars_tiltjet: {
    name: 'Штурмовий конвертоплан (Mars)',
    tagline: 'Важкий марсіанський штурмовик із поворотними гондолами двигунів на кінцівках крил',
  },
  spec_mlrs: {
    name: 'Військова РСЗВ (Град)',
    tagline: 'Гусенична ракетна установка з 12-ствольною туреллю залпового вогню та кабіною',
  },
  spec_drone: {
    name: 'Військовий ударний дрон',
    tagline: 'Бойовий квадрокоптер-камікадзе зі стелс-корпусом, боєголовкою та пропелерами',
  },
  spec_police_car: {
    name: 'Поліцейський перехоплювач',
    tagline: 'Маслкар патрульної служби зі сталевим тараном та проблисковою люстрою',
  },
  spec_semi_truck: {
    name: 'Вантажна фура-тягач',
    tagline: 'Важкий магістральний тягач із довгим причепом, хромованими трубами та проблисковим маяком',
  },
  spec_lunar_rover: {
    name: 'Місячний вантажний ровер',
    tagline: '8-колісний герметичний транспортер із сонячними батареями та кевларовими дисками',
  },
  spec_mars_hauler: {
    name: 'Марсіанський рудовоз',
    tagline: 'Армований кар’єрний самоскид із високим кліренсом для важких рудних трас',
  },
  spec_excavator: {
    name: 'Гусеничний екскаватор',
    tagline: 'Важка дорожньо-будівельна машина з поворотною баштою, стрілою та зубастим ковшем',
  },
  spec_lunar_harvester: {
    name: 'Місячний буровий харвестер',
    tagline: 'Космічний екскаватор-бурильник з обертовим шнеком та плазмовим буром',
  },
  spec_mars_cutter: {
    name: 'Марсіанський траншеєріз',
    tagline: 'Кар’єрна машина з величезним дисковим різаком породи замість стандартного ковша',
  },
};

export function getCarInfo(carId: CarId, lang: Language) {
  const base = CAR_CATALOG.find((c) => c.id === carId) ?? CAR_CATALOG[0];
  if (lang === 'en') return base;
  return { ...base, ...CAR_UK[carId] };
}

const PLANET_UK: Record<PlanetId, { name: string; subtitle: string }> = {
  chem_vi: {
    name: 'Chem VI',
    subtitle: 'Хребет Червоного Каньйону · Високі стрибки, серпантини й арки комбінату',
  },
  drakonis: {
    name: 'Drakonis',
    subtitle: 'Крижаний Альпійський Перевал · Льодові мости та стрімкі спуски',
  },
  luna_crater: {
    name: 'Luna Crater Base',
    subtitle: 'Місячна База Кратерів · Низька гравітація 0.60G, реголіт і десантні шатли',
  },
  new_mojave: {
    name: 'New Mojave',
    subtitle: 'Кільце Вулканічної Кальдери · Лавові ущелини, віражі та мегатрампліни',
  },
  rust_gorge: {
    name: 'Rust Gorge',
    subtitle: 'Зруйнована Ущелина · Змінні смуги, обриви мостів і таємні зрізки',
  },
  cryo_spire: {
    name: 'Cryo Spire',
    subtitle: 'Розколотий Льодовик · Крихкі крижані мости, провалля й об’їзди',
  },
  obsidian_core: {
    name: 'Obsidian Core',
    subtitle: 'Обсидіанове Ядро · Крихкі естакади, стрибки над прірвою і зрізки',
  },
};

export function getPlanetInfo(planetId: PlanetId, lang: Language) {
  const base = PLANETS.find((p) => p.id === planetId) ?? PLANETS[0];
  if (lang === 'en') return base;
  return { ...base, ...PLANET_UK[planetId] };
}

const DIVISION_UK: Record<
  PlanetId,
  { division: string; hazardNote: string; unlockHint: string }
> = {
  chem_vi: {
    division: 'Дивізіон B',
    hazardNote: 'Висотні стрибки через каньйон та вузькі шпильки зі стінами',
    unlockHint: 'Відкрита траса',
  },
  drakonis: {
    division: 'Дивізіон A',
    hazardNote: 'Підняті льодові мости, круті обриви та прямі для засідок',
    unlockHint: 'Відкрита траса',
  },
  luna_crater: {
    division: 'Місячний Дивізіон',
    hazardNote: 'Низька гравітація 0.60G, кратери реголіту, бурові ровери й десантні шатли',
    unlockHint: 'Відкрита траса',
  },
  new_mojave: {
    division: 'Ліга Апекс',
    hazardNote: 'Провалля вулканічної кальдери, нахилені віражі й мегатрампліни',
    unlockHint: 'Потрібна ліцензія $1,200',
  },
  rust_gorge: {
    division: 'Важкий Дивізіон',
    hazardNote: 'Звуження з 4 до 2 смуг, обриви дороги, крихкі плити та зрізки через каньйон',
    unlockHint: 'Потрібна ліцензія $1,800',
  },
  cryo_spire: {
    division: 'Субнульова Еліта',
    hazardNote: 'Крижані мости, що провалюються, центральні обриви та скельні об’їзди',
    unlockHint: 'Потрібна ліцензія $2,500',
  },
  obsidian_core: {
    division: 'Чемпіонат Омега',
    hazardNote: 'Повні обриви з трамплінами, крихкі перекриття й швидкісні реакторні зрізки',
    unlockHint: 'Потрібна ліцензія $3,400',
  },
};

export function getDivisionInfo(planetId: PlanetId, lang: Language) {
  const base = PLANET_DIVISIONS[planetId];
  if (lang === 'en') return base;
  return { ...base, ...DIVISION_UK[planetId] };
}

const FRONT_WEAPON_UK: Record<FrontWeaponId, { name: string; description: string }> = {
  plasma: {
    name: 'Спарена плазма BF-109',
    description: 'Швидкі подвійні енергозаряди зі швидкою перезарядкою та великим боєзапасом',
  },
  missile: {
    name: 'Самонавідні ракети KO-800',
    description: 'Боєголовки з захопленням цілі, що огинають повороти і наносять важкі ушкодження',
  },
  scatter: {
    name: 'Ракетне віяло Hellfire',
    description: 'Випускає залп із 3 ракет віялом — ідеально розбиває групу суперників попереду',
  },
  laser: {
    name: 'Іонний лазер X-90',
    description: 'Миттєвий пробиваючий промінь — нульова затримка польоту й потужний пробій броні',
  },
};

export function getFrontWeaponInfo(id: FrontWeaponId, lang: Language) {
  const base = FRONT_WEAPONS.find((w) => w.id === id) ?? FRONT_WEAPONS[0];
  if (lang === 'en') return base;
  return { ...base, ...FRONT_WEAPON_UK[id] };
}

const REAR_WEAPON_UK: Record<RearWeaponId, { name: string; description: string }> = {
  mine: {
    name: 'Шипована міна',
    description: 'Кріпиться на асфальт і детонує з величезним уроном, підкидаючи переслідувачів',
  },
  oil: {
    name: 'Кріо-масляна пляма',
    description: 'Широка слизька калюжа, що відправляє суперників позаду у неконтрольований занос',
  },
  repulsor: {
    name: 'Імпульсна шок-пастка',
    description: 'Магнітна плита вибуху, що силою відкидає переслідувачів на кілька метрів назад',
  },
  cluster: {
    name: 'Касетна бомба з таймером',
    description: '5-секундний таймер із наростаючим імпульсом, вибухом у центрі та 7 осколками',
  },
};

export function getRearWeaponInfo(id: RearWeaponId, lang: Language) {
  const base = REAR_WEAPONS.find((w) => w.id === id) ?? REAR_WEAPONS[0];
  if (lang === 'en') return base;
  return { ...base, ...REAR_WEAPON_UK[id] };
}

const UPGRADE_UK: Record<keyof UpgradeLevels, { name: string; statLabel: string }> = {
  engine: {
    name: 'Твін-турбо V8',
    statLabel: 'Макс. швидкість, прискорення та тяга на передачах',
  },
  tires: {
    name: 'Підвіска та дрифт-шини',
    statLabel: 'Зчеплення в поворотах, джет-стрибки та стабільність',
  },
  armor: {
    name: 'Титановий каркас',
    statLabel: 'Максимальна броня корпусу та сила тарану',
  },
  weapons: {
    name: 'Бойовий відсік',
    statLabel: 'Додатковий боєзапас і потужність вибухів',
  },
  nitro: {
    name: 'Форсаж і прискорювачі',
    statLabel: 'Ємність нітро та швидкість перезарядки стрибка',
  },
};

export function getUpgradeInfo(key: keyof UpgradeLevels, lang: Language) {
  const base = UPGRADE_CONFIGS.find((u) => u.key === key) ?? UPGRADE_CONFIGS[0];
  if (lang === 'en') return base;
  return { ...base, ...UPGRADE_UK[key] };
}

const PAINT_UK: Record<PaintId, string> = {
  crimson: 'Пекельно-червоний',
  cobalt: 'Електрик синій',
  inferno: 'Розпечений помаранч',
  toxic: 'Отруйно-зелений',
  gold: 'Золото чемпіона',
};

export function getPaintName(id: PaintId, lang: Language): string {
  const base = PAINT_OPTIONS.find((p) => p.id === id) ?? PAINT_OPTIONS[0];
  return lang === 'uk' ? PAINT_UK[id] : base.name;
}

const CONTRACT_UK: Record<ContractId, { name: string; sponsor: string; objective: string }> = {
  takedowns_2: {
    name: 'Мисливець за головами',
    sponsor: 'Valkyrie Munitions',
    objective: 'Знищ 2 або більше суперників у гонці',
  },
  no_wrecks: {
    name: 'Залізний корпус',
    sponsor: 'Titan Heavy Plate',
    objective: 'Фінішуй у гонці без жодного знищення свого авто',
  },
  podium_1: {
    name: 'Апекс Хижак',
    sponsor: 'Redline Fuel Corp',
    objective: 'Вибори 1-ше місце на фініші',
  },
  none: {
    name: 'Вільний заїзд',
    sponsor: 'Незалежний пілот',
    objective: 'Стандартний гонорар без додаткових умов контракту',
  },
};

export function getContractInfo(id: ContractId, lang: Language) {
  const base = CONTRACT_CATALOG.find((c) => c.id === id) ?? CONTRACT_CATALOG[0];
  if (lang === 'en') return base;
  return { ...base, ...CONTRACT_UK[id] };
}

const RIVAL_UK: Record<string, { frontWeapon: string; rearWeapon: string; bio: string }> = {
  Rip: {
    frontWeapon: 'Самонавідні ракети KO-800',
    rearWeapon: 'Кріо-масляна пляма',
    bio: 'Майстер засідок на поворотах, який комбінує оливні плями з самонавідними залпами.',
  },
  Shredder: {
    frontWeapon: 'Ракетне віяло Hellfire',
    rearWeapon: 'Касетна бомба',
    bio: 'Важкий броньований таранник, що домінує у ближньому бою касетними мінами.',
  },
  Viper: {
    frontWeapon: 'Іонний лазер X-90',
    rearWeapon: 'Шок-пастка',
    bio: 'Ас дивізіону на граві-боліді, що снайперськи стріляє миттєвим лазером.',
  },
};

export function getRivalInfo(name: string, lang: Language) {
  const base = RIVAL_DOSSIERS.find((r) => r.name === name) ?? RIVAL_DOSSIERS[0];
  if (lang === 'en') return base;
  const uk = RIVAL_UK[name];
  return uk ? { ...base, ...uk } : base;
}

const RANK_UK: Record<string, string> = {
  'Apex Warlord': 'Воєначальник Апекс',
  'Galactic Destroyer': 'Галактичний Руйнівник',
  'Canyon Raider': 'Рейдер Каньйону',
  'Scrapyard Brawler': 'Боєць Звалища',
  'Rookie Contender': 'Новачок Арени',
};

export function getLocalizedRank(wins: number, takedowns: number, lang: Language) {
  const base = getPilotRank(wins, takedowns);
  if (lang === 'en') return base;
  return {
    ...base,
    title: RANK_UK[base.title] ?? base.title,
  };
}

const WORLD_UK: Record<
  CareerWorldId,
  { name: string; designation: string; description: string; atmosphere: string }
> = {
  terra_prime: {
    name: 'Terra Prime',
    designation: 'Стартова орбіта чемпіонату',
    description:
      'Блакитна індустріальна планета з 6 бойовими трасами: класичні Chem VI, Drakonis і New Mojave та динамічні Rust Gorge, Cryo Spire і Obsidian Core.',
    atmosphere: 'N₂ / O₂ Щільна',
  },
  luna_ix: {
    name: 'Luna-IX',
    designation: 'Кратерний аванпост',
    description:
      'Низькогравітаційна місячна пустка з гелій-3 тунелями, велетенськими стрибками у вакуумі та темними кратерами.',
    atmosphere: 'Вакуум · Герметично',
  },
  ares_iv: {
    name: 'Ares IV',
    designation: 'Червона кузня каньйонів',
    description:
      'Багряні залізні ущелини, скелі вулкана Олімп і пилові бурі навколо куполів тераформування.',
    atmosphere: 'CO₂ Розріджена',
  },
  kronos_v: {
    name: 'Kronos-V',
    designation: 'Цитадель крижаних кілець',
    description:
      'Підвішені гіпертраси крізь кристалічні кільця над шаленим штормовим гігантом.',
    atmosphere: 'Плазмовий шторм',
  },
};

export function getCareerWorldInfo(id: CareerWorldId, lang: Language) {
  const base = CAREER_WORLDS.find((w) => w.id === id) ?? CAREER_WORLDS[0];
  if (lang === 'en') return base;
  return { ...base, ...WORLD_UK[id] };
}
