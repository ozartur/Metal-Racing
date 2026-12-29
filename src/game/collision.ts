export interface ObbContact2D {
  overlap: number;
  /** Unit normal pointing from box A toward box B */
  nx: number;
  nz: number;
  contactX: number;
  contactZ: number;
}

export interface VehicleObbDims {
  halfLen: number;
  halfW: number;
}

const DEFAULT_DIMS: VehicleObbDims = { halfLen: 2.68, halfW: 1.22 };

const CAR_OBB_DIMS: Record<string, VehicleObbDims> = {
  marauder: { halfLen: 2.62, halfW: 1.22 },
  dirt_devil: { halfLen: 2.65, halfW: 1.26 },
  havoc_titan: { halfLen: 2.86, halfW: 1.32 },
  selene_cyber: { halfLen: 3.10, halfW: 1.28 },
  battle_trak: { halfLen: 3.05, halfW: 1.42 },
  air_blade: { halfLen: 3.35, halfW: 1.62 },
  omega_archon: { halfLen: 3.15, halfW: 1.54 },
  police_interceptor: { halfLen: 3.27, halfW: 1.44 },
  spec_police_car: { halfLen: 3.27, halfW: 1.44 },
};

/** Tight visual-footprint half-extents for solid vehicle-to-vehicle OBB collisions. */
export function getVehicleObbHalfExtents(carId: string | undefined): VehicleObbDims {
  if (!carId) return DEFAULT_DIMS;
  return CAR_OBB_DIMS[carId] ?? DEFAULT_DIMS;
}

/**
 * Zero-allocation 2D Separating Axis Theorem (SAT) overlap test between two oriented vehicle boxes.
 * Writes the Minimum Translation Vector (pointing from A toward B) and exact contact point into `out`.
 */
export function testObbOverlap2D(
  ax: number,
  az: number,
  aHeading: number,
  aHalfLen: number,
  aHalfW: number,
  bx: number,
  bz: number,
  bHeading: number,
  bHalfLen: number,
  bHalfW: number,
  out: ObbContact2D,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;

  // Fast broadphase circle reject
  const maxR = aHalfLen + aHalfW + bHalfLen + bHalfW;
  if (dx * dx + dz * dz > maxR * maxR) return false;

  const afx = Math.sin(aHeading);
  const afz = Math.cos(aHeading);
  const arx = afz;
  const arz = -afx;

  const bfx = Math.sin(bHeading);
  const bfz = Math.cos(bHeading);
  const brx = bfz;
  const brz = -bfx;

  let minOverlap = Infinity;
  let bestX = 0;
  let bestZ = 1;

  // Test the 4 face normals: A fwd, A right, B fwd, B right
  for (let axisIdx = 0; axisIdx < 4; axisIdx++) {
    let ux = 0;
    let uz = 0;
    if (axisIdx === 0) {
      ux = afx;
      uz = afz;
    } else if (axisIdx === 1) {
      ux = arx;
      uz = arz;
    } else if (axisIdx === 2) {
      ux = bfx;
      uz = bfz;
    } else {
      ux = brx;
      uz = brz;
    }

    const rA = Math.abs(ux * afx + uz * afz) * aHalfLen + Math.abs(ux * arx + uz * arz) * aHalfW;
    const rB = Math.abs(ux * bfx + uz * bfz) * bHalfLen + Math.abs(ux * brx + uz * brz) * bHalfW;
    const dProj = dx * ux + dz * uz;
    const overlap = rA + rB - Math.abs(dProj);

    if (overlap <= 0) return false;

    if (overlap < minOverlap) {
      minOverlap = overlap;
      if (dProj >= 0) {
        bestX = ux;
        bestZ = uz;
      } else {
        bestX = -ux;
        bestZ = -uz;
      }
    }
  }

  // Exact contact midpoint between A's facing surface and B's facing surface along MTV
  const extA = Math.abs(bestX * afx + bestZ * afz) * aHalfLen + Math.abs(bestX * arx + bestZ * arz) * aHalfW;
  const extB = Math.abs(bestX * bfx + bestZ * bfz) * bHalfLen + Math.abs(bestX * brx + bestZ * brz) * bHalfW;

  out.overlap = minOverlap;
  out.nx = bestX;
  out.nz = bestZ;
  out.contactX = (ax + bestX * extA + (bx - bestX * extB)) * 0.5;
  out.contactZ = (az + bestZ * extA + (bz - bestZ * extB)) * 0.5;
  return true;
}
