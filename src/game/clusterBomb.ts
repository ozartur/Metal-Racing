import * as THREE from 'three';

export interface ClusterGroundSample {
  y: number;
  bankAngle: number;
  tx: number;
  ty: number;
  tz: number;
}

export interface ClusterCarProxy {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  airborne: boolean;
  respawnTimer: number;
  shieldTimer: number;
}

export interface ClusterBombCallbacks {
  sampleGround: (x: number, z: number) => ClusterGroundSample;
  onCountdownStart?: (pos: THREE.Vector3, ownerId: string) => void;
  onMainExplosion?: (pos: THREE.Vector3, ownerId: string) => void;
  onSubExplosion?: (pos: THREE.Vector3, ownerId: string) => void;
  applyDamage?: (
    car: ClusterCarProxy,
    damage: number,
    impulseX: number,
    impulseZ: number,
    heavyLaunch: boolean,
    ownerId: string,
  ) => void;
  shouldProximityDetonate?: (x: number, z: number, radius: number, ownerId: string) => boolean;
}

export interface ClusterBombAlert {
  timer: number;
  dist: number;
  worldX: number;
  worldZ: number;
}

interface ActiveClusterBomb {
  mesh: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  outerRingMesh: THREE.Mesh;
  outerRingMat: THREE.MeshBasicMaterial;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vy: number;
  groundY: number;
  landed: boolean;
  timer: number;
  maxTime: number;
  centerDamage: number;
  centerRadius: number;
  subCount: number;
  subDamage: number;
  subExplosionRadius: number;
  spreadRadius: number;
}

interface ClusterSubmunition {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  tracerLine: THREE.Line;
  tracerMat: THREE.LineBasicMaterial;
  tracerPositions: Float32Array;
  history: THREE.Vector3[];
  velocity: THREE.Vector3;
  ownerId: string;
  damage: number;
  radius: number;
}

const TRACER_POINTS = 7;

export class ClusterBombSystem {
  private scene: THREE.Scene;
  private callbacks: ClusterBombCallbacks;
  private activeBombs: ActiveClusterBomb[] = [];
  private submunitions: ClusterSubmunition[] = [];

  private bombGeo = new THREE.OctahedronGeometry(0.55, 1);
  private innerRingGeo = new THREE.RingGeometry(0.75, 1.05, 28);
  private outerRingGeo = new THREE.RingGeometry(3.35, 3.65, 32);
  private shrapnelGeo = new THREE.DodecahedronGeometry(0.26, 0);

  constructor(scene: THREE.Scene, callbacks: ClusterBombCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;
    this.innerRingGeo.rotateX(-Math.PI / 2);
    this.outerRingGeo.rotateX(-Math.PI / 2);
  }

  public spawnClusterBomb(
    x: number,
    startY: number,
    z: number,
    ownerId: string,
  ): void {
    const ground = this.callbacks.sampleGround(x, z);
    const landed = startY <= ground.y + 0.25;
    const y = landed ? ground.y : startY;

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.order = 'YXZ';
    group.rotation.y = Math.atan2(ground.tx, ground.tz);
    group.rotation.x = -Math.asin(THREE.MathUtils.clamp(ground.ty, -0.55, 0.55));
    group.rotation.z = -ground.bankAngle;

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.85,
      roughness: 0.25,
      emissive: 0xff1a00,
      emissiveIntensity: 0.4,
    });
    const coreMesh = new THREE.Mesh(this.bombGeo, coreMat);
    coreMesh.position.y = 0.52;
    group.add(coreMesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff3300,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(this.innerRingGeo, ringMat);
    ringMesh.position.y = 0.08;
    group.add(ringMesh);

    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const outerRingMesh = new THREE.Mesh(this.outerRingGeo, outerRingMat);
    outerRingMesh.position.y = 0.07;
    group.add(outerRingMesh);

    this.scene.add(group);

    this.callbacks.onCountdownStart?.(new THREE.Vector3(x, ground.y + 0.45, z), ownerId);

    this.activeBombs.push({
      mesh: group,
      coreMesh,
      coreMat,
      ringMesh,
      ringMat,
      outerRingMesh,
      outerRingMat,
      ownerId,
      x,
      y,
      z,
      vy: 0,
      groundY: ground.y,
      landed,
      timer: 5.0,
      maxTime: 5.0,
      centerDamage: 85,
      centerRadius: 6.4,
      subCount: 7,
      subDamage: 28,
      subExplosionRadius: 5.8,
      spreadRadius: 11.5,
    });
  }

  public update(dt: number, cars: ClusterCarProxy[]): void {
    // Phase 1: Armed 5s Countdown Bombs
    for (let i = this.activeBombs.length - 1; i >= 0; i--) {
      const bomb = this.activeBombs[i];
      bomb.timer -= dt;

      if (!bomb.landed) {
        bomb.vy -= 34 * dt;
        bomb.y += bomb.vy * dt;
        if (bomb.y <= bomb.groundY) {
          bomb.y = bomb.groundY;
          bomb.vy = 0;
          bomb.landed = true;
        }
        bomb.mesh.position.y = bomb.y;
      }

      const progress = 1 - Math.max(0, bomb.timer / bomb.maxTime);
      const urgent = bomb.timer <= 1.5;

      // Spin faster in the final 1.5s
      bomb.coreMesh.rotation.y += dt * (urgent ? 11.0 : 4.2);

      // Escalate blink frequency smoothly from 4 Hz up to 32 Hz
      const blinkFreq = 4 + Math.pow(progress, 2) * 28;
      const pulse = (Math.sin(progress * blinkFreq * Math.PI) + 1) * 0.5;

      bomb.coreMat.emissiveIntensity = 0.25 + pulse * (urgent ? 4.4 : 3.2);
      bomb.ringMat.opacity = 0.28 + pulse * 0.68;
      const scale = 1.0 + pulse * (urgent ? 0.52 : 0.35);
      bomb.ringMesh.scale.set(scale, scale, 1);

      bomb.outerRingMat.opacity = 0.16 + pulse * (urgent ? 0.52 : 0.28);
      const outerScale = 0.94 + pulse * 0.12;
      bomb.outerRingMesh.scale.set(outerScale, outerScale, 1);

      const armed = bomb.maxTime - bomb.timer >= 0.16;
      let proxTriggered = false;
      if (armed && bomb.landed) {
        for (const car of cars) {
          if (car.id === bomb.ownerId || car.respawnTimer > 0 || car.shieldTimer > 0) continue;
          if (Math.hypot(car.x - bomb.x, car.z - bomb.z) <= bomb.centerRadius) {
            proxTriggered = true;
            break;
          }
        }
        if (
          !proxTriggered &&
          this.callbacks.shouldProximityDetonate?.(bomb.x, bomb.z, bomb.centerRadius, bomb.ownerId)
        ) {
          proxTriggered = true;
        }
      }

      if (bomb.timer <= 0 || proxTriggered) {
        this.detonateMain(bomb, cars);
        this.removeBomb(i);
      }
    }

    // Phase 2 & 3: Flying Shrapnel Submunitions + Glowing Tracers -> Ground Impact Blasts
    const gravity = -26.0;
    for (let i = this.submunitions.length - 1; i >= 0; i--) {
      const sub = this.submunitions[i];
      sub.velocity.y += gravity * dt;
      sub.mesh.position.addScaledVector(sub.velocity, dt);
      sub.mesh.rotation.x += dt * 12;
      sub.mesh.rotation.z += dt * 10;

      // Update glowing tracer trail points
      sub.history.unshift(sub.mesh.position.clone());
      if (sub.history.length > TRACER_POINTS) {
        sub.history.pop();
      }
      for (let p = 0; p < TRACER_POINTS; p++) {
        const pt = sub.history[Math.min(p, sub.history.length - 1)];
        sub.tracerPositions[p * 3] = pt.x;
        sub.tracerPositions[p * 3 + 1] = pt.y;
        sub.tracerPositions[p * 3 + 2] = pt.z;
      }
      const posAttr = sub.tracerLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.needsUpdate = true;

      const ground = this.callbacks.sampleGround(sub.mesh.position.x, sub.mesh.position.z);
      if (sub.mesh.position.y <= ground.y + 0.24) {
        this.detonateSubmunition(sub, ground.y + 0.2, cars);
        this.removeSubmunition(i);
      }
    }
  }

  public getNearestDanger(x: number, z: number, maxRange = 18): ClusterBombAlert | null {
    let best: ClusterBombAlert | null = null;
    let bestScore = Infinity;

    for (const bomb of this.activeBombs) {
      const dist = Math.hypot(bomb.x - x, bomb.z - z);
      if (dist > maxRange) continue;
      // Prioritize bombs that are close AND about to detonate
      const score = dist + bomb.timer * 1.4;
      if (score < bestScore) {
        bestScore = score;
        best = {
          timer: Math.max(0, bomb.timer),
          dist,
          worldX: bomb.x,
          worldZ: bomb.z,
        };
      }
    }
    return best;
  }

  public clear(): void {
    for (let i = this.activeBombs.length - 1; i >= 0; i--) {
      this.removeBomb(i);
    }
    for (let i = this.submunitions.length - 1; i >= 0; i--) {
      this.removeSubmunition(i);
    }
  }

  public dispose(): void {
    this.clear();
    this.bombGeo.dispose();
    this.innerRingGeo.dispose();
    this.outerRingGeo.dispose();
    this.shrapnelGeo.dispose();
  }

  private detonateMain(bomb: ActiveClusterBomb, cars: ClusterCarProxy[]): void {
    const origin = new THREE.Vector3(bomb.x, bomb.y + 0.45, bomb.z);
    this.callbacks.onMainExplosion?.(origin, bomb.ownerId);

    this.damageCarsInRadius(origin, bomb.centerRadius, bomb.centerDamage, 20.0, true, bomb.ownerId, cars);

    for (let j = 0; j < bomb.subCount; j++) {
      const angle = (j / bomb.subCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const distance = bomb.spreadRadius * (0.55 + Math.random() * 0.45);
      const flightTime = 0.45 + Math.random() * 0.27;

      const vx = (Math.cos(angle) * distance) / flightTime;
      const vz = (Math.sin(angle) * distance) / flightTime;
      const vy = 0.5 * 26.0 * flightTime;

      const mat = new THREE.MeshStandardMaterial({
        color: 0xff7700,
        emissive: 0xff3300,
        emissiveIntensity: 2.2,
      });
      const mesh = new THREE.Mesh(this.shrapnelGeo, mat);
      mesh.position.set(origin.x, origin.y + 0.25, origin.z);
      this.scene.add(mesh);

      const tracerPositions = new Float32Array(TRACER_POINTS * 3);
      for (let p = 0; p < TRACER_POINTS; p++) {
        tracerPositions[p * 3] = mesh.position.x;
        tracerPositions[p * 3 + 1] = mesh.position.y;
        tracerPositions[p * 3 + 2] = mesh.position.z;
      }
      const tracerGeo = new THREE.BufferGeometry();
      tracerGeo.setAttribute('position', new THREE.BufferAttribute(tracerPositions, 3));
      const tracerMat = new THREE.LineBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.9,
      });
      const tracerLine = new THREE.Line(tracerGeo, tracerMat);
      this.scene.add(tracerLine);

      this.submunitions.push({
        mesh,
        mat,
        tracerLine,
        tracerMat,
        tracerPositions,
        history: [mesh.position.clone()],
        velocity: new THREE.Vector3(vx, vy, vz),
        ownerId: bomb.ownerId,
        damage: bomb.subDamage,
        radius: bomb.subExplosionRadius,
      });
    }
  }

  private detonateSubmunition(sub: ClusterSubmunition, impactY: number, cars: ClusterCarProxy[]): void {
    const pos = new THREE.Vector3(sub.mesh.position.x, impactY, sub.mesh.position.z);
    this.callbacks.onSubExplosion?.(pos, sub.ownerId);
    this.damageCarsInRadius(pos, sub.radius, sub.damage, 12.0, true, sub.ownerId, cars);
  }

  private damageCarsInRadius(
    center: THREE.Vector3,
    maxRadius: number,
    maxDamage: number,
    knockbackForce: number,
    heavyLaunch: boolean,
    ownerId: string,
    cars: ClusterCarProxy[],
  ): void {
    if (!this.callbacks.applyDamage) return;

    for (const car of cars) {
      if (car.respawnTimer > 0 || car.shieldTimer > 0) continue;
      const dx = car.x - center.x;
      const dz = car.z - center.z;
      const dy = car.y - center.y;
      const dist = Math.hypot(dx, dz, dy * 0.6);

      if (dist <= maxRadius) {
        const falloff = 1 - (dist / maxRadius) * 0.6;
        const finalDamage = Math.round(maxDamage * falloff);
        const horizLen = Math.hypot(dx, dz);
        const nx = horizLen > 0.001 ? dx / horizLen : (Math.random() - 0.5);
        const nz = horizLen > 0.001 ? dz / horizLen : 1;
        const normLen = Math.hypot(nx, nz) || 1;
        const push = knockbackForce * falloff;

        this.callbacks.applyDamage(
          car,
          finalDamage,
          (nx / normLen) * push,
          (nz / normLen) * push,
          heavyLaunch,
          ownerId,
        );
      }
    }
  }

  private removeBomb(index: number): void {
    const bomb = this.activeBombs[index];
    this.scene.remove(bomb.mesh);
    bomb.coreMat.dispose();
    bomb.ringMat.dispose();
    bomb.outerRingMat.dispose();
    this.activeBombs.splice(index, 1);
  }

  private removeSubmunition(index: number): void {
    const sub = this.submunitions[index];
    this.scene.remove(sub.mesh);
    this.scene.remove(sub.tracerLine);
    sub.mat.dispose();
    sub.tracerLine.geometry.dispose();
    sub.tracerMat.dispose();
    this.submunitions.splice(index, 1);
  }
}
