import { CinematicDirector } from './cinematic';

export type ThreatEventType =
  | 'combat_heli_barrage'
  | 'police_heli_pursuit'
  | 'artillery_strike'
  | 'kamikaze_drone'
  | 'roadblock_ambush';

export type ThreatAttackMode = 'heavy_missile' | 'cluster_scatter';

export interface ThreatDirectorCallbacks {
  spawnCombatHeli?: (attackMode: ThreatAttackMode) => void;
  spawnPoliceHeli?: (attackMode: ThreatAttackMode) => void;
  spawnArtilleryLauncher?: (attackMode: ThreatAttackMode) => void;
  spawnDrone?: () => void;
  spawnRoadblock?: () => void;
}

const THREAT_EVENTS: ThreatEventType[] = [
  'combat_heli_barrage',
  'police_heli_pursuit',
  'artillery_strike',
  'kamikaze_drone',
  'roadblock_ambush',
];

export class ThreatDirector {
  public cooldown = 12.0;
  public activeThreatType: ThreatEventType | null = null;

  private cinematic: CinematicDirector;
  private callbacks: ThreatDirectorCallbacks;
  private lastEvent: ThreatEventType | null = null;
  private lastAttackMode: ThreatAttackMode = 'cluster_scatter';

  constructor(cinematic: CinematicDirector, callbacks: ThreatDirectorCallbacks) {
    this.cinematic = cinematic;
    this.callbacks = callbacks;
  }

  public reset(): void {
    this.cooldown = 12.0;
    this.activeThreatType = null;
    this.lastEvent = null;
  }

  public update(dt: number, canTrigger: boolean): void {
    if (this.cinematic.isActive || !canTrigger) return;

    this.cooldown -= dt;
    if (this.cooldown <= 0) {
      this.triggerRandomEvent();
      this.cooldown = 18.0 + Math.random() * 10.0;
    }
  }

  public triggerRandomEvent(): void {
    const pool = this.lastEvent
      ? THREAT_EVENTS.filter((e) => e !== this.lastEvent)
      : THREAT_EVENTS;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.lastEvent = chosen;
    this.activeThreatType = chosen;

    const nextMode: ThreatAttackMode =
      this.lastAttackMode === 'heavy_missile' ? 'cluster_scatter' : 'heavy_missile';
    this.lastAttackMode = nextMode;

    if (chosen === 'combat_heli_barrage') {
      this.callbacks.spawnCombatHeli?.(nextMode);
    } else if (chosen === 'police_heli_pursuit') {
      this.callbacks.spawnPoliceHeli?.(nextMode);
    } else if (chosen === 'artillery_strike') {
      this.callbacks.spawnArtilleryLauncher?.(nextMode);
    } else if (chosen === 'kamikaze_drone') {
      this.callbacks.spawnDrone?.();
    } else if (chosen === 'roadblock_ambush') {
      this.callbacks.spawnRoadblock?.();
    }
  }
}
