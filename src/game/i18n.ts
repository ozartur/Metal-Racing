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
  HEADLIGHT_OPTIONS,
  HeadlightId,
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
    gloss: string;
    metallic: string;
    matte: string;
    headlightOptics: string;
    headlightOpticsSection: string;
    hoverPreviewHint: string;
    buyOptic: string;
    equipOptic: string;
    equippedOptic: string;
    freeLabel: string;
    headlightSuffix: string;
    colorTemp: string;
    beamReach: string;
    antiGlareOptic: string;
    antiGlareActive: string;
    headlightLabel: string;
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
    headlightUnlocked: string;
    headlightEquipped: string;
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
    gloss: 'gloss',
    metallic: 'metallic',
    matte: 'matte',
    headlightOptics: 'Headlight Optics',
    headlightOpticsSection: 'Headlight Optics / Beams',
    hoverPreviewHint: 'HOVER TO PREVIEW',
    buyOptic: 'BUY',
    equipOptic: 'EQUIP',
    equippedOptic: 'EQUIPPED',
    freeLabel: 'FREE',
    headlightSuffix: 'Optics',
    colorTemp: 'COLOR TEMP',
    beamReach: 'BEAM REACH',
    antiGlareOptic: 'FPV ANTI-GLARE',
    antiGlareActive: 'Hood Cam Tuned',
    headlightLabel: 'Optics',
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
    headlightUnlocked: 'Optics Unlocked',
    headlightEquipped: 'Headlights Fitted',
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
    gloss: 'глянець',
    metallic: 'металік',
    matte: 'матовий',
    headlightOptics: 'Оптика фар',
    headlightOpticsSection: 'Оптика / Фари',
    hoverPreviewHint: 'НАВЕДИ ДЛЯ ПРЕВ’Ю',
    buyOptic: 'КУПИТИ',
    equipOptic: 'ВСТАНОВИТИ',
    equippedOptic: 'ВСТАНОВЛЕНО',
    freeLabel: 'БАЗОВА',
    headlightSuffix: '— оптика',
    colorTemp: 'ТЕМПЕРАТУРА',
    beamReach: 'ДАЛЬНІСТЬ ПРОМЕНЯ',
    antiGlareOptic: 'FPV АНТИ-БЛІК',
    antiGlareActive: 'Калібрування капота',
    headlightLabel: 'Оптика',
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
    artilleryIntro: 'МОБІЛЬНА АРТИЛЕРІЙСЬКА УСТАНОВКА РОЗГОРТАЄТЬСЯ — ГОТУЙСЯ ДО ЗАЛПУ!',
    threatSiegeMissile: 'ВАЖКА ФУГАСНА РАКЕТА',
    threatClusterBarrage: 'КИЛИМОВИЙ РОЗСИП ПОПЕРЕДУ',
    threatArtillery: 'РАКЕТНИЙ ЗАЛП ПОПЕРЕДУ',
    threatDrone: 'АТАКА УДАРНОГО ДРОНА',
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
    headlightUnlocked: 'Оптику відкрито',
    headlightEquipped: 'Фари встановлено',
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

/**
 * ============================================================================
 * IMMUTABLE LOCALIZATION RULE (applies to Ukrainian & ALL future languages):
 * ----------------------------------------------------------------------------
 * Canonical source of truth: English entries in `CAR_CATALOG` (src/game/types.ts).
 * Every translated name and tagline MUST be a faithful, accurate, neutral
 * translation of the exact English source text. NEVER invent extra labels,
 * real-world military nicknames, weapon codenames, or unprompted slang
 * (e.g., do NOT add "(Град)", "РСЗВ", "камікадзе", or "військовий" when not
 * present in the English source string). Keep proper racer model names intact.
 * ============================================================================
 */
const CAR_UK: Record<CarId, { name: string; tagline: string }> = {
  dirt_devil: {
    name: 'Dune Crusher',
    tagline: 'Трубчастий позашляховий баггі з високим кліренсом, грязьовими шинами та спареними бластерами',
  },
  marauder: {
    name: 'V8 Interceptor',
    tagline: 'Маслкар-перехоплювач із відкритим нагнітачем V8, переднім повітрозабірником та самонавідними ракетами',
  },
  battle_trak: {
    name: 'Iron Rhino',
    tagline: 'Броньований танк-пікап 6x6 із зубастим відвалом, бронеплитами та триракетним залпом',
  },
  air_blade: {
    name: 'Hover-Viper',
    tagline: 'Клиноподібний гравітаційний болід із подвійними передніми турбінами, задніми гусеницями та іонним лазером X-90',
  },
  havoc_titan: {
    name: 'Havoc Titan',
    tagline: 'Найвищий супер-перехоплювач із подвійною туреллю, активним аеросплитером та триракетним залпом',
  },
  selene_cyber: {
    name: 'Selene-Cyber',
    tagline: 'Кіберпанк-гіперкар боса Luna-IX із подвійними реактивними соплами, ціановими дисками та плазмовою оптикою',
  },
  omega_archon: {
    name: 'Omega-Archon',
    tagline: 'Фінальний гіперболід боса, викований у брамі Кронос-V, із суверенною плазмовою бронею',
  },
  spec_chopper: {
    name: 'Ударний гелікоптер Apache',
    tagline: 'Двогвинтовий тактичний ударний гелікоптер із носовою гарматою та лазерним блоком наведення',
  },
  spec_police_chopper: {
    name: 'Поліцейський ударний гелікоптер',
    tagline: 'Патрульний гелікоптер переслідування з червоно-синіми маяками та прожектором',
  },
  spec_lunar_dropship: {
    name: 'Орбітальний десантний корабель',
    tagline: 'Місячний дельта-крилий космічний шатл із золотистим ліхтарем та подвійними бірюзовими іонними двигунами',
  },
  spec_mars_tiltjet: {
    name: 'Марсіанський конвертоплан',
    tagline: 'Багряний марсіанський штурмовик із броньованими поворотними гондолами двигунів на кінцівках крил',
  },
  spec_mlrs: {
    name: 'Багатоствольна ракетна установка',
    tagline: 'Гусенична артилерійська платформа з поворотною 12-ствольною ракетною пусковою установкою',
  },
  spec_drone: {
    name: 'Ударний дрон',
    tagline: 'Малопомітний тактичний квадрокоптер із підвісним зарядом та лазерним цілевказівником',
  },
  spec_police_car: {
    name: 'Поліцейський перехоплювач',
    tagline: 'Швидкісний патрульний маслкар-крейсер зі сталевим тараном та проблисковою балкою на даху',
  },
  spec_semi_truck: {
    name: 'Важкий тягач із причепом',
    tagline: 'Броньований вантажний тягач із причепом, подвійними хромованими трубами та попереджувальними маяками',
  },
  spec_lunar_rover: {
    name: 'Місячний ровер 8x8',
    tagline: 'Герметичний 8-колісний місячний транспортер із баками гелію-3 та сонячними панелями',
  },
  spec_mars_hauler: {
    name: 'Марсіанський рудовоз',
    tagline: 'Важкий планетарний вантажник у червоній броні для заїздів вулканічними каньйонами',
  },
  spec_excavator: {
    name: 'Важкий екскаватор',
    tagline: 'Промисловий гусеничний екскаватор із шарнірною гідравлічною стрілою та ковшем',
  },
  spec_lunar_harvester: {
    name: 'Місячний харвестер',
    tagline: 'Біла титанова місячна бурова установка з обертовим конічним плазмовим шнеком',
  },
  spec_mars_cutter: {
    name: 'Марсіанський траншеєріз',
    tagline: 'Багряний планетарний екскаватор із високообертовою дисковою пилкою для породи',
  },
};

export function getCarInfo(carId: CarId, lang: Language) {
  const base = CAR_CATALOG.find((c) => c.id === carId) ?? CAR_CATALOG[0];
  if (lang === 'en') return base;
  return { ...base, ...CAR_UK[carId] };
}

const PLANET_UK: Record<PlanetId, { name: string; subtitle: string }> = {
  chem_vi: {
    name: 'Хімічний Каньйон',
    subtitle: 'Хребет Червоного Каньйону · Високі стрибки, серпантини й арки комбінату',
  },
  drakonis: {
    name: 'Крижаний Драконіс',
    subtitle: 'Крижаний Альпійський Перевал · Льодові мости та стрімкі спуски',
  },
  luna_crater: {
    name: 'Місячна База Кратерів',
    subtitle: '2× Кільце Кратерів · Золоті біокуполи, трубопроводи та шатли (2 кола)',
  },
  mare_tranquil: {
    name: 'Море Спокою',
    subtitle: '2× Пилина Рівнина · Швидкісні дуги срібного реголіту (2 кола)',
  },
  helios_ring: {
    name: 'Орбітальне Кільце Геліос',
    subtitle: '2× Золота Дуга · Орбітальні арки та сонячні батареї (2 кола)',
  },
  he3_refinery: {
    name: 'Завод Гелію-3',
    subtitle: '2× Промисловий Гексагон · Резервуари Гелію-3, бурові вежі та серпанок (2 кола)',
  },
  shackleton_ice: {
    name: 'Полярний Кратер Шеклтон',
    subtitle: '2× Полярний Серпантин · Блакитні крижані озера, кріо-шпилі та буря (2 кола)',
  },
  tycho_basalt: {
    name: 'Лавові Тунелі Тихо',
    subtitle: '2× Базальтовий Каньйон · Зруйновані арки тунелів та вогняні розломи (2 кола)',
  },
  deep_relay: {
    name: 'Далекокосмічний Релей',
    subtitle: '2× Подвійна Гантеля · Гігантські радіотелескопи та високі антени (3 кола)',
  },
  apollo_dock: {
    name: 'Космопорт Аполлон',
    subtitle: '2× Злітна Смуга · Стартові естакади шатлів і золоті маяки (3 кола)',
  },
  mare_tranquil_rev: {
    name: 'Море Спокою · Реверс Буря',
    subtitle: 'Їзда в іншу сторону · Електростатична пилова буря та стрибки (3 кола)',
  },
  cryo_rift: {
    name: 'Полярний Кратер · Реверс Ніч',
    subtitle: 'Їзда в іншу сторону · Глибоке затемнення, туман і крижані озера (3 кола)',
  },
  kepler_domes: {
    name: 'Біокуполи Кеплера',
    subtitle: '2× Чотирилисник Кратерів · Пов’язані скляні куполи та коридори (3 кола)',
  },
  helios_ring_rev: {
    name: 'Орбітальне Кільце · Реверс Ніч',
    subtitle: 'Їзда в іншу сторону · Нічний туман і сяючі золоті ворота кільця (3 кола)',
  },
  selene_spire: {
    name: 'Сонячний Хребет Селени',
    subtitle: '2× Термінатор · Сліпуче сонце над горизонтом, круті спуски та буря (3 кола)',
  },
  he3_refinery_rev: {
    name: 'Завод Гелію-3 · Реверс Ніч',
    subtitle: 'Їзда в іншу сторону · Нічна зміна видобутку та прожектори (3 кола)',
  },
  tycho_basalt_rev: {
    name: 'Лавові Тунелі · Реверс Ніч',
    subtitle: 'Їзда в іншу сторону · Темні базальтові склепіння й туман (3 кола)',
  },
  gantry_orbit: {
    name: 'Орбітальний Док',
    subtitle: '2× Стартове Кільце · Вантажні баржі над трасою та космічний туман (3 кола)',
  },
  kepler_domes_rev: {
    name: 'Біокуполи Кеплера · Реверс Туман',
    subtitle: 'Їзда в іншу сторону · Золоті колонії у густому тумані (3 кола)',
  },
  deep_relay_rev: {
    name: 'Далекокосмічний Релей · Реверс Буря',
    subtitle: 'Їзда в іншу сторону · Пилова буря між гігантськими антенами (3 кола)',
  },
  luna_citadel_boss: {
    name: 'Місячна Цитадель · БОС',
    subtitle: 'Фінал 1-на-1 (4 кола) · 2× 6-променева арена проти СЕЛЕНИ-ОМЕГИ!',
  },
  new_mojave: {
    name: 'Кальдера Олімп',
    subtitle: 'Марс · Етап 01 · 2.7× Кільце вулкана, річки лави та широкі віражі (2 кола)',
  },
  olympus_domes: {
    name: 'Смарагдові Біокуполи',
    subtitle: 'Марс · Етап 02 · 2.7× Скляні куполи тераформування й тунелі (2 кола)',
  },
  marineris_rift: {
    name: 'Розлом Марінеріс',
    subtitle: 'Марс · Етап 03 · 3.1× Гігантський багряний каньйон і лавові жили (2 кола)',
  },
  iron_foundry: {
    name: 'Залізна Кузня',
    subtitle: 'Марс · Етап 04 · 3.1× Плавильні заводи й пилова буря (2 кола)',
  },
  elevator_ring: {
    name: 'Орбітальний Ліфт',
    subtitle: 'Марс · Етап 05 · 3.0× Щогла ліфта та золоті орбітальні кільця (2 кола)',
  },
  rust_gorge: {
    name: 'Іржава Ущелина',
    subtitle: 'Зруйнована Ущелина · Змінні смуги, обриви мостів і таємні зрізки',
  },
  cryo_spire: {
    name: 'Крижаний Шпиль',
    subtitle: 'Розколотий Льодовик · Крихкі крижані мости, провалля й об’їзди',
  },
  obsidian_core: {
    name: 'Обсидіанове Ядро',
    subtitle: 'Марс · Етап 06 · 2.9× Нічне вулканічне ядро, туман і магма (3 кола)',
  },
  phobos_plains: {
    name: 'Рівнини Фобоса',
    subtitle: 'Марс · Етап 07 · 3.0× Швидкісні червоні плато в пиловій бурі (3 кола)',
  },
  tharsis_frost: {
    name: 'Сухий Лід Тарсіса',
    subtitle: 'Марс · Етап 08 · 2.9× Полярні шпилі сухого льоду та рожева хуртовина (3 кола)',
  },
  olympus_domes_rev: {
    name: 'Смарагдові Біокуполи · Реверс',
    subtitle: 'Їзда в іншу сторону · Сяйво зелених куполів у нічному тумані (3 кола)',
  },
  marineris_rift_rev: {
    name: 'Розлом Марінеріс · Реверс',
    subtitle: 'Їзда в іншу сторону · Багряний каньйон у пиловій бурі (3 кола)',
  },
  emerald_corridor: {
    name: 'Смарагдовий Транзит',
    subtitle: 'Марс · Етап 11 · 3.1× Швидкісний коридор уздовж колоній куполів (3 кола)',
  },
  caldera_foundry: {
    name: 'Плавильня Кальдери',
    subtitle: 'Марс · Етап 12 · 3.2× Нічний завод під орбітальними баржами (3 кола)',
  },
  iron_foundry_rev: {
    name: 'Залізна Кузня · Реверс',
    subtitle: 'Їзда в іншу сторону · Нічний туман і розпечені печі (3 кола)',
  },
  phobos_plains_rev: {
    name: 'Рівнини Фобоса · Реверс',
    subtitle: 'Їзда в іншу сторону · Червоне сяйво Фобоса над плато (3 кола)',
  },
  tharsis_frost_rev: {
    name: 'Сухий Лід Тарсіса · Реверс',
    subtitle: 'Їзда в іншу сторону · Нічний морозний туман і кріо-бури (3 кола)',
  },
  ares_olympus_boss: {
    name: 'Цитадель Олімп · БОС',
    subtitle: 'Фінал 1-на-1 (3 кола) · 3.3× Арена кальдери проти ВУЛКАН-ПРАЙМА!',
  },
  kronos_citadel_gate: {
    name: 'Брама Корони Цитаделі',
    subtitle: 'Кронос-V Етап 01 · CW · 4.0× Летюча готична цитадель і золоті скай-мости',
  },
  kronos_ice_ring: {
    name: 'Крижана Дуга Кільця',
    subtitle: 'Кронос-V Етап 02 · CCW · 4.0× Блакитні кришталеві кільця й льодові астероїди',
  },
  kronos_storm_eye: {
    name: 'Око Штормового Виру',
    subtitle: 'Кронос-V Етап 03 · CW · 3.8× Глибока воронка циклону й блискавичні котушки',
  },
  kronos_hyper_rail: {
    name: 'Гіперрейка Меридіану',
    subtitle: 'Кронос-V Етап 04 · CCW · 3.9× Золотий орбітальний прискорювач і бенкінг-дуги',
  },
  kronos_shipyard: {
    name: 'Док Орбітальних Крейсерів',
    subtitle: 'Кронос-V Етап 05 · CW · 3.9× Нічний туман верфі й бірюзові фрахтери',
  },
  kronos_prism_spire: {
    name: 'Аметистова Призма',
    subtitle: 'Кронос-V Етап 06 · CCW · 4.0× Шестикутний кришталевий контур і терасні підйоми',
  },
  kronos_turbine_deck: {
    name: 'Плазмова Конюшина Турбін',
    subtitle: 'Кронос-V Етап 07 · CW · 4.1× Обертові статори бурі в іонній пиловій завії',
  },
  kronos_void_arch: {
    name: 'Півмісяць Брами Порожнечі',
    subtitle: 'Кронос-V Етап 08 · CCW · 3.8× Монументальні портали й +110м орбітальний спуск',
  },
  kronos_sky_bridges: {
    name: 'Небесні Мости Суверена',
    subtitle: 'Кронос-V Етап 09 · CCW · 4.1× Нічні туманні віадуки між вежами цитаделі',
  },
  kronos_frost_shard: {
    name: 'Хуртовина Крижаних Уламків',
    subtitle: 'Кронос-V Етап 10 · CW · 4.3× 5-пелюсткова траса крізь снігові астероїди кільця',
  },
  kronos_tesla_ridge: {
    name: 'Грозовий Хребет Блискавок',
    subtitle: 'Кронос-V Етап 11 · CCW · 4.1× Вершина +108м над бурею та стрімкий спуск',
  },
  kronos_golden_arc: {
    name: 'Золота Екліптика',
    subtitle: 'Кронос-V Етап 12 · CW · 4.0× Сяюча орбітальна рейка й мега-прямі',
  },
  kronos_freight_bay: {
    name: 'Вантажна Траншея Порту',
    subtitle: 'Кронос-V Етап 13 · CCW · 4.1× Прямокутний док з високими естакадами',
  },
  kronos_crystal_vein: {
    name: 'Райдужна Кришталева Жила',
    subtitle: 'Кронос-V Етап 14 · CW · 4.3× Туманний кварцовий каньйон і 4 швидкі апекси',
  },
  kronos_storm_archon: {
    name: 'Корона Архонта · МІНІ-БОС',
    subtitle: 'Фінал 1-на-1 (3 кола) · 5.0× Цитадель Шторму проти ЕФІР-ВОРТЕКСА!',
  },
  kronos_aurora_belt: {
    name: 'Віадук Сяйва Аврори',
    subtitle: 'Кронос-V Етап 16 · CW · 4.2× Ритм 4→2→4 смуг і подвійні роздільні прірви',
  },
  kronos_monolith_spire: {
    name: 'Шпиль Моноліту',
    subtitle: 'Кронос-V Етап 17 · CCW · 4.3× Туманний підйом +116м і лазерні ворота',
  },
  kronos_ion_maelstrom: {
    name: 'Іонний Вихор',
    subtitle: 'Кронос-V Етап 18 · CW · 4.4× Завірюха, 3 прірви й крихкі мости над бурею',
  },
  kronos_chrono_rail: {
    name: 'Хроно-Рейковий Прискорювач',
    subtitle: 'Кронос-V Етап 19 · CCW · 4.3× Траса з 12 прискорювачами й вузьким апексом',
  },
  kronos_dreadnought_yard: {
    name: 'Верф Дредноутів',
    subtitle: 'Кронос-V Етап 20 · CW · 4.5× Туманний док і 3 зустрічні розвʼязки',
  },
  kronos_obsidian_prism: {
    name: 'Обсидіановий Призм-Лабіринт',
    subtitle: 'Кронос-V Етап 21 · CCW · 4.5× 7-гранний кристал, репульсори й 3 зрізки',
  },
  kronos_vortex_stators: {
    name: 'Подвійні Статори Вихру',
    subtitle: 'Кронос-V Етап 22 · CW · 4.5× Іонна піщана буря та 4 крихкі мости',
  },
  kronos_eclipse_gate: {
    name: 'Коридор Затемнення',
    subtitle: 'Кронос-V Етап 23 · CCW · 4.4× Урвище +162м і два повні стрибки через безодню',
  },
  kronos_celestial_arch: {
    name: 'Небесна Цитадель',
    subtitle: 'Кронос-V Етап 24 · CW · 4.6× Золоті віадуки та 3 довгі обхідні шляхи',
  },
  kronos_cryo_comet: {
    name: 'Крижана Комета',
    subtitle: 'Кронос-V Етап 25 · CCW · 4.6× Снігова буря, ожеледь і вузькі 2-смугові хребти',
  },
  kronos_lightning_anvil: {
    name: 'Громове Ковадло',
    subtitle: 'Кронос-V Етап 26 · CW · 4.6× Американські гірки +156м, 8 трамплінів і 6 воріт',
  },
  kronos_solar_slingshot: {
    name: 'Сонячна Праща',
    subtitle: 'Кронос-V Етап 27 · CCW · 4.6× Мега-овал із 14 бустами й подвійним стрибком',
  },
  kronos_leviathan_dock: {
    name: 'Док Левіафана',
    subtitle: 'Кронос-V Етап 28 · CW · 4.8× Гігантський порт, 3 прірви й 4 крихкі естакади',
  },
  kronos_starlight_vein: {
    name: 'Зоряний Кварцовий Шпиль',
    subtitle: 'Кронос-V Етап 29 · CCW · 4.9× 6-крилий кристал і 11 вибухових секторів',
  },
  kronos_magma_turbine: {
    name: 'Бурштиновий Реактор',
    subtitle: 'Кронос-V Етап 30 · CW · 4.8× Буря реакторів, 4 крихкі настили й 7 воріт',
  },
  kronos_nexus_abyss: {
    name: 'Перетин Безодні Нексусу',
    subtitle: 'Кронос-V Етап 31 · CCW · 4.9× Туманний марафон, 3 прірви й 3 розвʼязки',
  },
  kronos_imperial_crown: {
    name: 'Імперська Корона Кільця',
    subtitle: 'Кронос-V Етап 32 · CW · 5.2× Передфінальне пекло у заметілі та 8 плазмових воріт',
  },
  kronos_omega_sovereign: {
    name: 'Омега-Суверен · ФІНАЛЬНИЙ БОС',
    subtitle: 'Фінал 1-на-1 (4 кола) · 5.6× 6-крила Цитадель проти ОМЕГА-АРХОНТА!',
  },
  canyon_monolith: {
    name: 'Базальтові Скелі',
    subtitle: 'Каньйон «Пісочний Годинник» · Дві шпильки, моноліти й круті спуски',
  },
  pine_hollow: {
    name: 'Ялиновий Ліс',
    subtitle: 'Лісовий Трилисник · Густі ялинки, швидкі S-повороти та трампліни',
  },
  mist_timberline: {
    name: 'Ялиновий Ліс · Реверс Туман',
    subtitle: 'Їзда в іншу сторону · Густий туман, ліхтарі й обернені трампліни (4 кола)',
  },
  saguaro_dunes: {
    name: 'Пустеля Кактусів',
    subtitle: 'Швидкісний Трі-Овал · Широкі бархани, кактуси та довгі віражі (4 кола)',
  },
  red_dust_storm: {
    name: 'Пустеля Кактусів · Реверс Буря',
    subtitle: 'Їзда в іншу сторону · Піщана буря, маяки й стрибки через обрив (4 кола)',
  },
  frost_pines: {
    name: 'Засніжений Ліс',
    subtitle: 'Гірський Серпантин · Перепад 50м, хуртовина й крижані мости (4 кола)',
  },
  neon_metropolis: {
    name: 'Нічний Мегаполіс',
    subtitle: 'Квартали Хмарочосів · Прямі проспекти 90°, ліхтарі й світло фар (4 кола)',
  },
  fog_downtown: {
    name: 'Нічний Мегаполіс · Реверс Туман',
    subtitle: 'Їзда в іншу сторону · Щільний нічний туман, ліхтарі й естакади (5 кіл)',
  },
  midnight_glacier: {
    name: 'Крижаний Шпиль · Реверс Ніч',
    subtitle: 'Їзда в іншу сторону · Північне сяйво, нічний туман і крига (5 кіл)',
  },
  black_ridge_night: {
    name: 'Базальтові Скелі · Реверс Ніч',
    subtitle: 'Їзда в іншу сторону · Місячний хребет, ліхтарі й стрибки над прірвою (5 кіл)',
  },
  terra_apex_boss: {
    name: 'Апекс-Цитадель · БОС',
    subtitle: 'Фінал 1-на-1 (5 кіл) · Зоряна арена проти КРОНОС РЕКСА!',
  },
  aegir_ice_canyon: {
    name: 'Крижаний Каньйон Егір',
    subtitle: 'Гласіус-VII · Багаторівневі естакади, гігантські кристали та крижана імла',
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
    division: 'Місяць · Етап 01',
    hazardNote: '2× кільце кратерів: золоті біокуполи, трубопроводи, гравітація 0.60G і шатли',
    unlockHint: 'Відкрита траса',
  },
  mare_tranquil: {
    division: 'Місяць · Етап 02',
    hazardNote: '2× півмісяць: широкі швидкісні дуги реголіту та глибокі кратери',
    unlockHint: 'Переможи на Базі Кратерів або $1,400',
  },
  helios_ring: {
    division: 'Місяць · Етап 03',
    hazardNote: '2× орбітальна дуга: сяючі золоті арки кільця й сонячні панелі',
    unlockHint: 'Переможи у Морі Спокою або $1,800',
  },
  he3_refinery: {
    division: 'Місяць · Етап 04',
    hazardNote: '2× промисловий гексагон: силоси Гелію-3, бурові вежі й пилова імла',
    unlockHint: 'Переможи на Орбітальному Кільці або $2,200',
  },
  shackleton_ice: {
    division: 'Місяць · Етап 05',
    hazardNote: '2× полярна чаша: блакитні крижані озера, кріо-шпилі та крижана буря',
    unlockHint: 'Переможи на Заводі Гелію-3 або $2,600',
  },
  tycho_basalt: {
    division: 'Місяць · Етап 06',
    hazardNote: '2× лавові тунелі: темні базальтові ребра й гарячі розломи',
    unlockHint: 'Переможи у Кратері Шеклтон або $3,000',
  },
  deep_relay: {
    division: 'Місяць · Етап 07',
    hazardNote: '2× подвійна гантеля (3 кола): гігантські радіотелескопи та щогли',
    unlockHint: 'Переможи у Лавових Тунелях або $3,400',
  },
  apollo_dock: {
    division: 'Місяць · Етап 08',
    hazardNote: '2× космопорт (3 кола): стартові естакади шатлів і злітна пряма',
    unlockHint: 'Переможи на Релеї або $3,800',
  },
  mare_tranquil_rev: {
    division: 'Місяць · Етап 09 · РЕВ',
    hazardNote: 'РЕВЕРС Моря Спокою (3 кола): пилова буря й сліпі стрибки',
    unlockHint: 'Переможи у Космопорті Аполлон або $4,200',
  },
  cryo_rift: {
    division: 'Місяць · Етап 10 · РЕВ',
    hazardNote: 'РЕВЕРС Кратера Шеклтон (3 кола): затемнення, туман і лід',
    unlockHint: 'Переможи у Морі Спокою (Реверс) або $4,600',
  },
  kepler_domes: {
    division: 'Місяць · Етап 11',
    hazardNote: '2× чотирилисник кратерів (3 кола): скляні колонії під золотим світлом',
    unlockHint: 'Переможи у Кратері Шеклтон (Реверс) або $5,000',
  },
  helios_ring_rev: {
    division: 'Місяць · Етап 12 · РЕВ',
    hazardNote: 'РЕВЕРС Орбітального Кільця (3 кола): нічний туман і золоті ворота',
    unlockHint: 'Переможи на Біокуполах Кеплера або $5,400',
  },
  selene_spire: {
    division: 'Місяць · Етап 13',
    hazardNote: '2× хребет термінатора (3 кола): різке світло сонця та пилова буря',
    unlockHint: 'Переможи на Кільці Геліос (Реверс) або $5,800',
  },
  he3_refinery_rev: {
    division: 'Місяць · Етап 14 · РЕВ',
    hazardNote: 'РЕВЕРС Заводу Гелію-3 (3 кола): нічний видобуток під прожекторами',
    unlockHint: 'Переможи на Хребті Селени або $6,200',
  },
  tycho_basalt_rev: {
    division: 'Місяць · Етап 15 · РЕВ',
    hazardNote: 'РЕВЕРС Лавових Тунелів (3 кола): нічна імла й гарячі тріщини',
    unlockHint: 'Переможи на Заводі Гелію-3 (Реверс) або $6,600',
  },
  gantry_orbit: {
    division: 'Місяць · Етап 16',
    hazardNote: '2× вантажний док (3 кола): космічні баржі в небі та туман',
    unlockHint: 'Переможи у Тунелях Тихо (Реверс) або $7,000',
  },
  kepler_domes_rev: {
    division: 'Місяць · Етап 17 · РЕВ',
    hazardNote: 'РЕВЕРС Біокуполів Кеплера (3 кола): густий туман і стрибки',
    unlockHint: 'Переможи в Орбітальному Доку або $7,500',
  },
  deep_relay_rev: {
    division: 'Місяць · Етап 18 · РЕВ',
    hazardNote: 'РЕВЕРС Релею (3 кола): електростатична буря та круті спуски',
    unlockHint: 'Переможи на Біокуполах (Реверс) або $8,000',
  },
  luna_citadel_boss: {
    division: 'МІСЯЧНИЙ БОС · 1v1',
    hazardNote: '4 кола на 2× 6-променевій орбітальній арені проти СЕЛЕНИ-ОМЕГИ. Забери її болід і залп ракет!',
    unlockHint: 'Переможи на Релеї (Реверс) або $9,000',
  },
  new_mojave: {
    division: 'Марс · Етап 01',
    hazardNote: '2.7× кільце вулкана: річки магми, бурові вежі й чисті широкі віражі',
    unlockHint: 'Відкрита траса',
  },
  olympus_domes: {
    division: 'Марс · Етап 02',
    hazardNote: '2.7× колонія: сяючі зелені біокуполи та герметичні тунелі',
    unlockHint: 'Переможи на Кальдері Олімп або $2,200',
  },
  marineris_rift: {
    division: 'Марс · Етап 03',
    hazardNote: '3.1× каньйон: високі багряні скелі й розломи лави',
    unlockHint: 'Переможи у Смарагдових Біокуполах або $2,800',
  },
  iron_foundry: {
    division: 'Марс · Етап 04',
    hazardNote: '3.1× промзона: плавильні цехи, димоходи й пилова буря',
    unlockHint: 'Переможи у Розломі Марінеріс або $3,400',
  },
  elevator_ring: {
    division: 'Марс · Етап 05',
    hazardNote: '3.0× півмісяць під щоглою орбітального ліфта й золотими кільцями',
    unlockHint: 'Переможи у Залізній Кузні або $4,000',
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
    division: 'Марс · Етап 06',
    hazardNote: '2.9× нічний реактор: рожева магма, туман і чисті бічні зрізки',
    unlockHint: 'Переможи на Орбітальному Ліфті або $4,600',
  },
  phobos_plains: {
    division: 'Марс · Етап 07',
    hazardNote: '3.0× швидкісний ромб через червоні столові гори у пиловій бурі',
    unlockHint: 'Переможи в Обсидіановому Ядрі або $5,200',
  },
  tharsis_frost: {
    division: 'Марс · Етап 08',
    hazardNote: '2.9× полярні шпилі сухого льоду та рожева марсіанська хуртовина',
    unlockHint: 'Переможи на Рівнинах Фобоса або $5,800',
  },
  olympus_domes_rev: {
    division: 'Марс · Етап 09 · РЕВ',
    hazardNote: 'РЕВЕРС Смарагдових Біокуполів (3 кола): зелене сяйво у нічному тумані',
    unlockHint: 'Переможи на Сухому Льоду або $6,400',
  },
  marineris_rift_rev: {
    division: 'Марс · Етап 10 · РЕВ',
    hazardNote: 'РЕВЕРС Розлому Марінеріс (3 кола): багряні скелі й пилова буря',
    unlockHint: 'Переможи на Біокуполах (Реверс) або $7,000',
  },
  emerald_corridor: {
    division: 'Марс · Етап 11',
    hazardNote: '3.1× гран-прі траса з широкими віражами вздовж зелених колоній',
    unlockHint: 'Переможи у Розломі (Реверс) або $7,600',
  },
  caldera_foundry: {
    division: 'Марс · Етап 12',
    hazardNote: '3.2× нічний марафон плавильні під вантажними кораблями на орбіті',
    unlockHint: 'Переможи на Транзиті або $8,200',
  },
  iron_foundry_rev: {
    division: 'Марс · Етап 13 · РЕВ',
    hazardNote: 'РЕВЕРС Залізної Кузні (3 кола): нічна імла й гарячі тиглі',
    unlockHint: 'Переможи у Плавильні або $8,800',
  },
  phobos_plains_rev: {
    division: 'Марс · Етап 14 · РЕВ',
    hazardNote: 'РЕВЕРС Рівнин Фобоса (3 кола): багряний місяць над столовими горами',
    unlockHint: 'Переможи у Кузні (Реверс) або $9,500',
  },
  tharsis_frost_rev: {
    division: 'Марс · Етап 15 · РЕВ',
    hazardNote: 'РЕВЕРС Тарсіса (3 кола): нічний сухий лід і туман',
    unlockHint: 'Переможи на Фобосі (Реверс) або $10,200',
  },
  ares_olympus_boss: {
    division: 'МАРСІАНСЬКИЙ БОС · 1v1',
    hazardNote: '3 кола на 3.3× арені кальдери проти ВУЛКАН-ПРАЙМА. Забери його танк і ракети!',
    unlockHint: 'Переможи на Тарсісі (Реверс) або $12,000',
  },
  kronos_citadel_gate: {
    division: 'Кронос-V · Етап 01',
    hazardNote: '4.0× CW коронний віадук крізь готичні шпилі та золоті скай-мости.',
    unlockHint: 'Відкрито зі старту',
  },
  kronos_ice_ring: {
    division: 'Кронос-V · Етап 02',
    hazardNote: '4.0× CCW швидкісна дуга вздовж блакитних кристалів кільця.',
    unlockHint: 'Переможи у Брамі Корони або $12,000',
  },
  kronos_storm_eye: {
    division: 'Кронос-V · Етап 03',
    hazardNote: '3.8× CW чаша циклону з фіолетовими блискавками й тесла-котушками.',
    unlockHint: 'Переможи на Крижаній Дузі або $13,200',
  },
  kronos_hyper_rail: {
    division: 'Кронос-V · Етап 04',
    hazardNote: '3.9× CCW золотий орбітальний прискорювач із високошвидкісним бенкінгом.',
    unlockHint: 'Переможи в Оці Виру або $14,500',
  },
  kronos_shipyard: {
    division: 'Кронос-V · Етап 05',
    hazardNote: '3.9× CW туманна орбітальна верф із завислими бірюзовими крейсерами.',
    unlockHint: 'Переможи на Гіперрейці або $15,800',
  },
  kronos_prism_spire: {
    division: 'Кронос-V · Етап 06',
    hazardNote: '4.0× CCW аметистовий шестикутник із крутими кришталевими терасами.',
    unlockHint: 'Переможи в Доку Крейсерів або $17,000',
  },
  kronos_turbine_deck: {
    division: 'Кронос-V · Етап 07',
    hazardNote: '4.1× CW трилисник біля гігантських обертових турбін у пиловій бурі.',
    unlockHint: 'Переможи на Аметистовій Призмі або $18,400',
  },
  kronos_void_arch: {
    division: 'Кронос-V · Етап 08',
    hazardNote: '3.8× CCW монументальні кільцеві брами та запаморочливий +110м спуск.',
    unlockHint: 'Переможи на Турбінах або $19,800',
  },
  kronos_sky_bridges: {
    division: 'Кронос-V · Етап 09',
    hazardNote: '4.1× CCW нічний туман і подвійні скай-мости між сяючими вежами.',
    unlockHint: 'Переможи біля Брами Порожнечі або $21,200',
  },
  kronos_frost_shard: {
    division: 'Кронос-V · Етап 10',
    hazardNote: '4.3× CW 5-пелюстковий слалом між крижаними астероїдами у хуртовині.',
    unlockHint: 'Переможи на Небесних Мостах або $22,800',
  },
  kronos_tesla_ridge: {
    division: 'Кронос-V · Етап 11',
    hazardNote: '4.1× CCW грозовий хребет із піком +108м над хмарами штормового гіганта.',
    unlockHint: 'Переможи у Хуртовині або $24,500',
  },
  kronos_golden_arc: {
    division: 'Кронос-V · Етап 12',
    hazardNote: '4.0× CW надшвидкісний овал під сяючим золотим гіперкільцем.',
    unlockHint: 'Переможи на Грозовому Хребті або $26,200',
  },
  kronos_freight_bay: {
    division: 'Кронос-V · Етап 13',
    hazardNote: '4.1× CCW широкий орбітальний порт із високими розвʼязками-естакадами.',
    unlockHint: 'Переможи на Золотій Екліптиці або $28,000',
  },
  kronos_crystal_vein: {
    division: 'Кронос-V · Етап 14',
    hazardNote: '4.3× CW нічний кварцовий каньйон у густому тумані з 4 апексами.',
    unlockHint: 'Переможи у Вантажній Траншеї або $30,000',
  },
  kronos_storm_archon: {
    division: 'КРОНОС МІНІ-БОС · 1v1',
    hazardNote: '3 кола на 5.0× арені Цитаделі Шторму проти ЕФІР-ВОРТЕКСА (золотий Havoc Titan)!',
    unlockHint: 'Переможи у Кришталевій Жилі або $34,000',
  },
  kronos_aurora_belt: {
    division: 'Кронос-V · Етап 16',
    hazardNote: '4.2× CW швидкі переходи 4→2→4 смуги під кільцями, 2 роздільні прірви й 3 крихкі мости.',
    unlockHint: 'Переможи Ефір-Вортекса або $36,000',
  },
  kronos_monolith_spire: {
    division: 'Кронос-V · Етап 17',
    hazardNote: '4.3× CCW туманний підйом (+116м) із вузькими 2-смуговими шпилями й лазерними воротами.',
    unlockHint: 'Переможи на Віадуці Аврори або $38,000',
  },
  kronos_ion_maelstrom: {
    division: 'Кронос-V · Етап 18',
    hazardNote: '4.4× CW заметіль у циклоні: 3 черговані прірви та 3 крихкі переправи.',
    unlockHint: 'Переможи на Шпилі Моноліту або $40,000',
  },
  kronos_chrono_rail: {
    division: 'Кронос-V · Етап 19',
    hazardNote: '4.3× CCW швидкісна траса з 12 бустами, що різко звужується у 2-смугові апекси.',
    unlockHint: 'Переможи в Іонному Вихрі або $42,000',
  },
  kronos_dreadnought_yard: {
    division: 'Кронос-V · Етап 20',
    hazardNote: '4.5× CW туманна верф із 3 зустрічними розвʼязками й крихкими естакадами.',
    unlockHint: 'Переможи на Хроно-Рейці або $44,000',
  },
  kronos_obsidian_prism: {
    division: 'Кронос-V · Етап 21',
    hazardNote: '4.5× CCW 7-гранний лабіринт із репульсорами, оливою та 3 зрізками.',
    unlockHint: 'Переможи на Верфі Дредноутів або $46,500',
  },
  kronos_vortex_stators: {
    division: 'Кронос-V · Етап 22',
    hazardNote: '4.5× CW іонна буря навколо статорів: 4 крихкі мости й 3 прірви.',
    unlockHint: 'Переможи у Призм-Лабіринті або $49,000',
  },
  kronos_eclipse_gate: {
    division: 'Кронос-V · Етап 23',
    hazardNote: '4.4× CCW стрімкий перепад +162м із двома повними стрибками крізь безодню.',
    unlockHint: 'Переможи біля Статорів або $52,000',
  },
  kronos_celestial_arch: {
    division: 'Кронос-V · Етап 24',
    hazardNote: '4.6× CW сонячні віадуки з 3 довгими обходами та чергованими стрибками.',
    unlockHint: 'Переможи у Коридорі Затемнення або $55,000',
  },
  kronos_cryo_comet: {
    division: 'Кронос-V · Етап 25',
    hazardNote: '4.6× CCW снігова буря, слизькі пастки й вузькі 2-смугові крижані мости.',
    unlockHint: 'Переможи у Небесній Цитаделі або $58,000',
  },
  kronos_lightning_anvil: {
    division: 'Кронос-V · Етап 26',
    hazardNote: '4.6× CW жорсткий рельєф +156м із 8 трамплінами та 6 плазмовими воротами.',
    unlockHint: 'Переможи на Крижаній Кометі або $61,500',
  },
  kronos_solar_slingshot: {
    division: 'Кронос-V · Етап 27',
    hazardNote: '4.6× CCW гіпер-овал із 14 прискорювачами та двома стрибками з обриву.',
    unlockHint: 'Переможи на Громовому Ковадлі або $65,000',
  },
  kronos_leviathan_dock: {
    division: 'Кронос-V · Етап 28',
    hazardNote: '4.8× CW вантажна траншея: 3 роздільні прірви, 4 крихкі естакади й 3 розвʼязки.',
    unlockHint: 'Переможи на Сонячній Пращі або $68,500',
  },
  kronos_starlight_vein: {
    division: 'Кронос-V · Етап 29',
    hazardNote: '4.9× CCW 6-крилий кристал з 11 кластерами вибухових бочок і 3 крихкими мостами.',
    unlockHint: 'Переможи у Доку Левіафана або $72,000',
  },
  kronos_magma_turbine: {
    division: 'Кронос-V · Етап 30',
    hazardNote: '4.8× CW піщаний шторм у реакторі: 2-смугові мости та 7 таймінгових воріт.',
    unlockHint: 'Переможи на Кварцовому Шпилі або $76,000',
  },
  kronos_nexus_abyss: {
    division: 'Кронос-V · Етап 31',
    hazardNote: '4.9× CCW туманний марафон безодні: 3 прірви, 4 крихкі настили й 3 розвʼязки.',
    unlockHint: 'Переможи у Бурштиновому Реакторі або $80,000',
  },
  kronos_imperial_crown: {
    division: 'Кронос-V · Етап 32',
    hazardNote: '5.2× CW передфінальне випробування у заметілі: різкі звуження 4→2, 4 мости й 8 воріт.',
    unlockHint: 'Переможи у Безодні Нексусу або $86,000',
  },
  kronos_omega_sovereign: {
    division: 'ФІНАЛЬНИЙ БОС · КРОНОС-V',
    hazardNote: '4 кола на 5.6× Цитаделі Суверена проти ОМЕГА-АРХОНТА (золотий Havoc Titan). Нагорода: Лазер і $120,000!',
    unlockHint: 'Переможи на Імперській Короні або $95,000',
  },
  canyon_monolith: {
    division: 'Земля · Етап 05',
    hazardNote: 'Форма «пісочний годинник»: вузькі ущелини, підйоми та різкі шпильки',
    unlockHint: 'Переможи на Крижаному Шпилі або $1,300',
  },
  pine_hollow: {
    division: 'Земля · Етап 06',
    hazardNote: 'Лісовий трилисник: густі ялинки, технічні S-повороти та трампліни',
    unlockHint: 'Переможи на Базальтових Скелях або $1,500',
  },
  mist_timberline: {
    division: 'Земля · Етап 07 · РЕВ',
    hazardNote: 'РЕВЕРС Ялинового Лісу (4 кола): стрілки, повороти й трампліни у зворотний бік + туман',
    unlockHint: 'Переможи у Ялиновому Лісі або $1,700',
  },
  saguaro_dunes: {
    division: 'Земля · Етап 08',
    hazardNote: 'Пустельний трі-овал (4 кола): гігантські кактуси й швидкісні бархани',
    unlockHint: 'Переможи у Ялиновому Лісі (Реверс) або $1,900',
  },
  red_dust_storm: {
    division: 'Земля · Етап 09 · РЕВ',
    hazardNote: 'РЕВЕРС Пустелі Кактусів (4 кола): зворотний напрямок + піщана буря',
    unlockHint: 'Переможи у Пустелі Кактусів або $2,100',
  },
  frost_pines: {
    division: 'Земля · Етап 10',
    hazardNote: 'Гірський серпантин (4 кола): перепад 50м, хуртовина й крихкі мости',
    unlockHint: 'Переможи у Пустелі (Реверс) або $2,300',
  },
  neon_metropolis: {
    division: 'Земля · Етап 11',
    hazardNote: 'Міська сітка 90° (4 кола): нічні хмарочоси, прямі проспекти й фари',
    unlockHint: 'Переможи у Засніженому Лісі або $2,500',
  },
  fog_downtown: {
    division: 'Земля · Етап 12 · РЕВ',
    hazardNote: 'РЕВЕРС Мегаполіса (5 кіл): зворотний рух містом крізь густий нічний туман',
    unlockHint: 'Переможи у Нічному Мегаполісі або $2,700',
  },
  midnight_glacier: {
    division: 'Земля · Етап 13 · РЕВ',
    hazardNote: 'РЕВЕРС Крижаного Шпилю (5 кіл): зворотний льодовик під північним сяйвом і туманом',
    unlockHint: 'Переможи у Мегаполісі (Реверс) або $3,000',
  },
  black_ridge_night: {
    division: 'Земля · Етап 14 · РЕВ',
    hazardNote: 'РЕВЕРС Базальтових Скель (5 кіл): зворотний хребет під місяцем і ліхтарями',
    unlockHint: 'Переможи на Крижаному Шпилі (Реверс) або $3,300',
  },
  terra_apex_boss: {
    division: 'ФІНАЛЬНИЙ БОС · 1v1',
    hazardNote: '5 кіл на 5-променевій арені проти КРОНОС РЕКСА. Забери його броньовик і лазер!',
    unlockHint: 'Переможи на Базальтових Скелях (Реверс) або $4,000',
  },
  aegir_ice_canyon: {
    division: 'Гласіус · Етап 01',
    hazardNote: 'Льодовий розлом із гігантськими бірюзовими кристалами, естакадами та крижаною бурею',
    unlockHint: 'Відкрита стартова траса Гласіус-VII',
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
  obsidian: 'Чорний обсидіан',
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

const HEADLIGHT_UK: Record<HeadlightId, { name: string; description: string }> = {
  halogen_oem: {
    name: 'Штатний галоген 3200K',
    description:
      'Заводські лампи 3200K (#FFF4E4) із м’яким теплим контрастом асфальту та без пересвіту дорожнього полотна.',
  },
  rally_yellow: {
    name: 'Протитуманний бурштин 3000K',
    description:
      'Ендуранс-оптика #FFB703 для густого туману, завірюхи та хмар газового гіганта — відсікає сліпучі короткохвильові відблиски.',
  },
  xenon_hid: {
    name: 'Теплий бі-ксенон 4300K',
    description:
      'Потужні газорозрядні прожектори 4300K (#FFF4E4) з далекобійним променем і збереженням текстури асфальту.',
  },
  led_pure: {
    name: 'Місячний Matrix LED 5500K',
    description:
      'Прецизійні діодні фари 5500K місячно-білого спектра (#D8E2DC) із чіткою світлотіньовою межею на нічних трасах.',
  },
  laser_xenon: {
    name: 'Плазмовий лазер 6500K',
    description:
      'Ретрофутуристична оптика #00F5D4 / #D8E2DC для максимальної дальності на гіпершвидкостях із вбудованим FPV анти-бліком.',
  },
};

export function getHeadlightInfo(id: HeadlightId, lang: Language) {
  const base = HEADLIGHT_OPTIONS.find((h) => h.id === id) ?? HEADLIGHT_OPTIONS[0];
  if (lang === 'en') return base;
  return { ...base, ...HEADLIGHT_UK[id] };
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
    name: 'Терра Прайм',
    designation: 'Стартова орбіта чемпіонату',
    description:
      'Рідна планета чемпіонату з 15 бойовими трасами: Хімічний Каньйон, Крижаний Драконіс, Іржава Ущелина, Крижаний Шпиль, Базальтові Скелі, Ялиновий Ліс, Пустеля Кактусів, Засніжений Ліс, Нічний Мегаполіс, реверс-варіації та дуель із босом на Апекс-Цитаделі.',
    atmosphere: 'N₂ / O₂ Щільна',
  },
  glacius_vii: {
    name: 'Гласіус-VII',
    designation: 'Крижаний розлом кристалів',
    description:
      'Крижана планета зі зниженою гравітацією (0.78G), розсічена гігантськими бірюзовими кристалічними каньйонами, багаторівневими естакадами та густою морозною імлою.',
    atmosphere: 'Кріо-N₂ / Крижана імла',
  },
  luna_ix: {
    name: 'Луна-IX',
    designation: 'Орбітальна цитадель кратерів',
    description:
      '19 подвоєних за довжиною місячних трас із гравітацією 0.60G: золоті біокуполи у кратерах, орбітальні кільця, шахти Гелію-3, крижані полярні озера, лавові тунелі, радіотелескопи та космопорти.',
    atmosphere: 'Вакуум · Герметично',
  },
  ares_iv: {
    name: 'Арес IV',
    designation: 'Червона кузня каньйонів',
    description:
      '16 величезних марсіанських трас (2.7×–3.3× довжини Землі) без перекриттів: вулкан Олімп, зелені біокуполи тераформування, розлом Марінеріс, залізні плавильні, орбітальний ліфт і сухий лід.',
    atmosphere: 'CO₂ Розріджена',
  },
  kronos_v: {
    name: 'Кронос-V',
    designation: 'Цитадель крижаних кілець',
    description:
      '15 величних орбітальних гіпертрас (3.8×–5.0× довжини Землі, хвиля 1 із 33): летючі готичні цитаделі, кришталеві крижані кільця, блискавичні котушки та золоті гіперрейки над штормовим гігантом.',
    atmosphere: 'Плазмовий шторм',
  },
};

export function getCareerWorldInfo(id: CareerWorldId, lang: Language) {
  const base = CAREER_WORLDS.find((w) => w.id === id) ?? CAREER_WORLDS[0];
  if (lang === 'en') return base;
  return { ...base, ...WORLD_UK[id] };
}
