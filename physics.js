// Pure ES module N-body Newtonian gravity engine & 3D vector math utilities.
// Zero external dependencies so both index.html (browser) and physics.test.js (Node) import it directly.

export const DEFAULT_G = 1.7;
export const DEFAULT_SOFTENING = 0.35;
export const MAX_SUBSTEP = 0.008;
export const MAX_SUBSTEPS_PER_FRAME = 120;
export const EARTH_ORBIT_RADIUS = 24;
export const SUN_DEFAULT_MASS = 1000;
export const EARTH_SPEED_SIM = Math.sqrt((DEFAULT_G * SUN_DEFAULT_MASS) / EARTH_ORBIT_RADIUS);
export const EARTH_SPEED_KMS = 29.78;

/* ------------------------------------------------------------------ *
 * 3D VECTOR MATH HELPERS
 * ------------------------------------------------------------------ */
export function vec3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

export function addVec(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subVec(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scaleVec(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dotVec(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function crossVec(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

export function lenSqVec(v) {
  return v.x * v.x + v.y * v.y + v.z * v.z;
}

export function lenVec(v) {
  return Math.sqrt(lenSqVec(v));
}

export function normVec(v) {
  const len = lenVec(v);
  return len > 1e-12 ? { x: v.x / len, y: v.y / len, z: v.z / len } : { x: 0, y: 0, z: 0 };
}

/* ------------------------------------------------------------------ *
 * PAIRWISE NEWTONIAN GRAVITY (SYMMETRIC FOR EXACT MOMENTUM BALANCE)
 * ------------------------------------------------------------------ */
export function computeAccelerations(bodies, G = DEFAULT_G, softening = DEFAULT_SOFTENING) {
  const n = bodies.length;
  for (let i = 0; i < n; i++) {
    bodies[i].acc = { x: 0, y: 0, z: 0 };
  }
  if (G === 0 || n < 2) return;

  const epsSq = softening * softening;
  for (let i = 0; i < n; i++) {
    const bi = bodies[i];
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j];
      const dx = bj.pos.x - bi.pos.x;
      const dy = bj.pos.y - bi.pos.y;
      const dz = bj.pos.z - bi.pos.z;
      const distSq = dx * dx + dy * dy + dz * dz + epsSq;
      if (distSq <= 0) continue;

      const invDist3 = 1 / (distSq * Math.sqrt(distSq));
      const factor = G * invDist3;

      if (!bi.pinned) {
        const fi = factor * bj.mass;
        bi.acc.x += dx * fi;
        bi.acc.y += dy * fi;
        bi.acc.z += dz * fi;
      }
      if (!bj.pinned) {
        const fj = factor * bi.mass;
        bj.acc.x -= dx * fj;
        bj.acc.y -= dy * fj;
        bj.acc.z -= dz * fj;
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * INELASTIC MOMENTUM-CONSERVING COLLISION MERGE
 * ------------------------------------------------------------------ */
export function resolveCollisions(bodies) {
  const merges = [];
  let merged = true;

  while (merged) {
    merged = false;
    for (let i = 0; i < bodies.length && !merged; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length && !merged; j++) {
        const b = bodies[j];
        const minDist = ((a.radius || 0) + (b.radius || 0)) * 0.9;
        if (minDist <= 0) continue;

        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const dz = b.pos.z - a.pos.z;
        if (dx * dx + dy * dy + dz * dz < minDist * minDist) {
          let survivorIdx = i;
          let absorbedIdx = j;

          if (b.pinned && !a.pinned) {
            survivorIdx = j;
            absorbedIdx = i;
          } else if (a.pinned && !b.pinned) {
            survivorIdx = i;
            absorbedIdx = j;
          } else if (b.isStar && !a.isStar) {
            survivorIdx = j;
            absorbedIdx = i;
          } else if (a.isStar && !b.isStar) {
            survivorIdx = i;
            absorbedIdx = j;
          } else if (b.mass > a.mass) {
            survivorIdx = j;
            absorbedIdx = i;
          }

          const s = bodies[survivorIdx];
          const abs = bodies[absorbedIdx];
          const totalMass = s.mass + abs.mass;

          if (!s.pinned && totalMass > 0) {
            s.pos.x = (s.pos.x * s.mass + abs.pos.x * abs.mass) / totalMass;
            s.pos.y = (s.pos.y * s.mass + abs.pos.y * abs.mass) / totalMass;
            s.pos.z = (s.pos.z * s.mass + abs.pos.z * abs.mass) / totalMass;
            s.vel.x = (s.vel.x * s.mass + abs.vel.x * abs.mass) / totalMass;
            s.vel.y = (s.vel.y * s.mass + abs.vel.y * abs.mass) / totalMass;
            s.vel.z = (s.vel.z * s.mass + abs.vel.z * abs.mass) / totalMass;
          }

          s.mass = totalMass;
          s.radius = Math.min(14, Math.cbrt((s.radius || 0) ** 3 + (abs.radius || 0) ** 3));
          bodies.splice(absorbedIdx, 1);
          merges.push({ survivorId: s.id, absorbedId: abs.id });
          merged = true;
        }
      }
    }
  }

  return merges;
}

/* ------------------------------------------------------------------ *
 * SYMPLECTIC VELOCITY VERLET INTEGRATOR WITH FIXED SUB-STEPPING
 * ------------------------------------------------------------------ */
export function stepVerlet(bodies, dt, options = {}) {
  const {
    G = DEFAULT_G,
    softening = DEFAULT_SOFTENING,
    collisions = 'merge',
    maxSubstep = MAX_SUBSTEP
  } = options;

  if (bodies.length === 0) return [];

  if (dt <= 0) {
    computeAccelerations(bodies, G, softening);
    return [];
  }

  const steps = Math.min(MAX_SUBSTEPS_PER_FRAME, Math.max(1, Math.ceil(dt / maxSubstep)));
  const h = dt / steps;
  const halfH = 0.5 * h;
  const halfH2 = 0.5 * h * h;

  computeAccelerations(bodies, G, softening);

  const allMerges = [];
  for (let s = 0; s < steps; s++) {
    const n = bodies.length;
    const oldAcc = new Array(n);

    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.pinned) {
        b.vel.x = 0;
        b.vel.y = 0;
        b.vel.z = 0;
        b.acc.x = 0;
        b.acc.y = 0;
        b.acc.z = 0;
        oldAcc[i] = { x: 0, y: 0, z: 0 };
      } else {
        oldAcc[i] = { x: b.acc.x, y: b.acc.y, z: b.acc.z };
        b.pos.x += b.vel.x * h + b.acc.x * halfH2;
        b.pos.y += b.vel.y * h + b.acc.y * halfH2;
        b.pos.z += b.vel.z * h + b.acc.z * halfH2;
      }
    }

    computeAccelerations(bodies, G, softening);

    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (!b.pinned) {
        b.vel.x += (oldAcc[i].x + b.acc.x) * halfH;
        b.vel.y += (oldAcc[i].y + b.acc.y) * halfH;
        b.vel.z += (oldAcc[i].z + b.acc.z) * halfH;
      }
    }

    if (collisions === 'merge') {
      const merges = resolveCollisions(bodies);
      if (merges.length > 0) {
        allMerges.push(...merges);
        computeAccelerations(bodies, G, softening);
      }
    }
  }

  return allMerges;
}

/* ------------------------------------------------------------------ *
 * ORBITAL VELOCITY, BARYCENTER BALANCE & TELEMETRY METRICS
 * ------------------------------------------------------------------ */
export function computeCircularVelocity(
  pos,
  primaryPos,
  primaryMass,
  G = DEFAULT_G,
  up = { x: 0, y: 1, z: 0 }
) {
  const rVec = subVec(pos, primaryPos);
  const r = lenVec(rVec);
  if (r < 1e-6 || primaryMass <= 0 || G <= 0) return vec3(0, 0, 0);

  // In right-handed +Y up space, up x (+X) = -Z (CCW prograde viewed from +Y)
  let tangent = crossVec(up, rVec);
  if (lenSqVec(tangent) < 1e-8) {
    tangent = crossVec({ x: 1, y: 0, z: 0 }, rVec);
  }
  const speed = Math.sqrt((G * primaryMass) / r);
  return scaleVec(normVec(tangent), speed);
}

export function balanceBarycenterMomentum(bodies, primaryId) {
  const primary = bodies.find((b) => b.id === primaryId);
  if (!primary || primary.pinned || primary.mass <= 0) return;

  let px = 0;
  let py = 0;
  let pz = 0;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b === primary) continue;
    px += b.mass * b.vel.x;
    py += b.mass * b.vel.y;
    pz += b.mass * b.vel.z;
  }

  primary.vel.x = -px / primary.mass;
  primary.vel.y = -py / primary.mass;
  primary.vel.z = -pz / primary.mass;
}

export function computeOrbitalMetrics(body, primary, G = DEFAULT_G) {
  const speed = lenVec(body.vel);
  const speedKmS = speed * (EARTH_SPEED_KMS / EARTH_SPEED_SIM);
  const accelMag = body.acc ? lenVec(body.acc) : 0;

  if (!primary || primary === body) {
    return {
      speed,
      speedKmS,
      accelMag,
      dist: 0,
      distAU: 0,
      relSpeed: 0,
      escapeSpeed: 0,
      specificEnergy: 0,
      isBound: true,
      semiMajorAxis: 0,
      eccentricity: 0
    };
  }

  const rVec = subVec(body.pos, primary.pos);
  const dist = lenVec(rVec);
  const distAU = dist / EARTH_ORBIT_RADIUS;
  const vRel = subVec(body.vel, primary.vel);
  const relSpeed = lenVec(vRel);
  const mu = G * primary.mass;

  const escapeSpeed = mu > 0 && dist > 1e-6 ? Math.sqrt((2 * mu) / dist) : 0;
  const specificEnergy = 0.5 * relSpeed * relSpeed - (dist > 1e-6 ? mu / dist : 0);
  const isBound = mu > 0 && specificEnergy < 0;
  const semiMajorAxis = isBound ? -mu / (2 * specificEnergy) : Infinity;

  let eccentricity = Infinity;
  if (mu > 0 && dist > 1e-6) {
    const h = crossVec(rVec, vRel);
    const eVec = subVec(
      scaleVec(crossVec(vRel, h), 1 / mu),
      scaleVec(rVec, 1 / dist)
    );
    eccentricity = lenVec(eVec);
  }

  return {
    speed,
    speedKmS,
    accelMag,
    dist,
    distAU,
    relSpeed,
    escapeSpeed,
    specificEnergy,
    isBound,
    semiMajorAxis,
    eccentricity
  };
}
