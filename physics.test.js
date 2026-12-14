import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_G,
  EARTH_ORBIT_RADIUS,
  SUN_DEFAULT_MASS,
  vec3,
  lenVec,
  scaleVec,
  computeCircularVelocity,
  balanceBarycenterMomentum,
  stepVerlet,
  computeOrbitalMetrics
} from './physics.js';

test('computeCircularVelocity returns CCW prograde tangent with exact speed', () => {
  const pos = vec3(EARTH_ORBIT_RADIUS, 0, 0);
  const vel = computeCircularVelocity(pos, vec3(0, 0, 0), SUN_DEFAULT_MASS, DEFAULT_G);
  const expected = Math.sqrt((DEFAULT_G * SUN_DEFAULT_MASS) / EARTH_ORBIT_RADIUS);

  assert.ok(Math.abs(vel.x) < 1e-12);
  assert.ok(Math.abs(vel.y) < 1e-12);
  assert.ok(Math.abs(vel.z + expected) < 1e-12, `expected -${expected}, got ${vel.z}`);
});

test('Velocity Verlet conserves circular orbit radius and energy over >1 full revolution', () => {
  const sun = {
    id: 'sun',
    isStar: true,
    pinned: false,
    mass: SUN_DEFAULT_MASS,
    radius: 6.8,
    pos: vec3(0, 0, 0),
    vel: vec3(0, 0, 0),
    acc: vec3(0, 0, 0)
  };
  const earth = {
    id: 'earth',
    isStar: false,
    pinned: false,
    mass: 0.003,
    radius: 1.05,
    pos: vec3(EARTH_ORBIT_RADIUS, 0, 0),
    vel: computeCircularVelocity(vec3(EARTH_ORBIT_RADIUS, 0, 0), sun.pos, sun.mass, DEFAULT_G),
    acc: vec3(0, 0, 0)
  };
  const bodies = [sun, earth];
  balanceBarycenterMomentum(bodies, 'sun');

  const initialMetrics = computeOrbitalMetrics(earth, sun, DEFAULT_G);
  let maxRadiusErr = 0;
  let maxEnergyDrift = 0;

  // 400 frames * 0.05s = 20s (> 1 full 17.9s revolution)
  for (let i = 0; i < 400; i++) {
    const merges = stepVerlet(bodies, 0.05, { G: DEFAULT_G, collisions: 'merge' });
    assert.equal(merges.length, 0);
    const m = computeOrbitalMetrics(earth, sun, DEFAULT_G);
    const radiusErr = Math.abs(m.dist - EARTH_ORBIT_RADIUS) / EARTH_ORBIT_RADIUS;
    const energyDrift = Math.abs(m.specificEnergy - initialMetrics.specificEnergy) / Math.abs(initialMetrics.specificEnergy);
    if (radiusErr > maxRadiusErr) maxRadiusErr = radiusErr;
    if (energyDrift > maxEnergyDrift) maxEnergyDrift = energyDrift;
  }

  assert.ok(maxRadiusErr < 0.002, `radius error ${maxRadiusErr} exceeded 0.2%`);
  assert.ok(maxEnergyDrift < 0.0005, `energy drift ${maxEnergyDrift} exceeded 0.05%`);
});

test('escape velocity yields unbound trajectory with monotonically growing distance', () => {
  const sun = {
    id: 'sun', isStar: true, pinned: true, mass: SUN_DEFAULT_MASS, radius: 6.8,
    pos: vec3(0, 0, 0), vel: vec3(0, 0, 0), acc: vec3(0, 0, 0)
  };
  const vCirc = computeCircularVelocity(vec3(EARTH_ORBIT_RADIUS, 0, 0), sun.pos, sun.mass, DEFAULT_G);
  const probe = {
    id: 'probe', isStar: false, pinned: false, mass: 0.001, radius: 0.5,
    pos: vec3(EARTH_ORBIT_RADIUS, 0, 0),
    vel: scaleVec(vCirc, Math.SQRT2 * 1.05),
    acc: vec3(0, 0, 0)
  };
  const bodies = [sun, probe];

  const m0 = computeOrbitalMetrics(probe, sun, DEFAULT_G);
  assert.equal(m0.isBound, false);
  assert.ok(m0.specificEnergy > 0);

  let prevDist = m0.dist;
  for (let i = 0; i < 160; i++) {
    stepVerlet(bodies, 0.05, { G: DEFAULT_G });
    const d = lenVec(probe.pos);
    assert.ok(d > prevDist, `expected monotonic distance increase (${d} <= ${prevDist})`);
    prevDist = d;
  }
  assert.ok(prevDist > EARTH_ORBIT_RADIUS * 1.8);
});

test('doubling central mass pulls circular orbit into tighter ellipse', () => {
  const sun = {
    id: 'sun', isStar: true, pinned: true, mass: SUN_DEFAULT_MASS, radius: 6.8,
    pos: vec3(0, 0, 0), vel: vec3(0, 0, 0), acc: vec3(0, 0, 0)
  };
  const planet = {
    id: 'planet', isStar: false, pinned: false, mass: 0.003, radius: 1.0,
    pos: vec3(EARTH_ORBIT_RADIUS, 0, 0),
    vel: computeCircularVelocity(vec3(EARTH_ORBIT_RADIUS, 0, 0), sun.pos, sun.mass, DEFAULT_G),
    acc: vec3(0, 0, 0)
  };
  const bodies = [sun, planet];

  // Double central star mass live
  sun.mass = SUN_DEFAULT_MASS * 2;
  const m = computeOrbitalMetrics(planet, sun, DEFAULT_G);
  assert.equal(m.isBound, true);
  assert.ok(Math.abs(m.eccentricity - 0.5) < 0.01, `expected e ≈ 0.5, got ${m.eccentricity}`);

  for (let i = 0; i < 60; i++) {
    stepVerlet(bodies, 0.05, { G: DEFAULT_G });
  }
  const distAfter = lenVec(planet.pos);
  assert.ok(distAfter < EARTH_ORBIT_RADIUS * 0.85, `expected inward pull, dist=${distAfter}`);
});

test('zero gravity produces straight-line inertial motion', () => {
  const a = {
    id: 'a', isStar: false, pinned: false, mass: 500, radius: 2,
    pos: vec3(0, 0, 0), vel: vec3(0, 0, 0), acc: vec3(0, 0, 0)
  };
  const b = {
    id: 'b', isStar: false, pinned: false, mass: 1, radius: 1,
    pos: vec3(10, 2, -3), vel: vec3(4, -1, 2), acc: vec3(0, 0, 0)
  };
  stepVerlet([a, b], 2.0, { G: 0, collisions: 'pass' });

  assert.ok(Math.abs(b.pos.x - 18) < 1e-9);
  assert.ok(Math.abs(b.pos.y - 0) < 1e-9);
  assert.ok(Math.abs(b.pos.z - 1) < 1e-9);
});

test('inelastic collision merge conserves total mass and linear momentum', () => {
  const heavy = {
    id: 'heavy', isStar: false, pinned: false, mass: 10, radius: 2.0,
    pos: vec3(0, 0, 0), vel: vec3(3, 1, -2), acc: vec3(0, 0, 0)
  };
  const light = {
    id: 'light', isStar: false, pinned: false, mass: 2, radius: 1.0,
    pos: vec3(2.0, 0, 0), vel: vec3(-6, 4, 4), acc: vec3(0, 0, 0)
  };
  const bodies = [heavy, light];

  const px0 = heavy.mass * heavy.vel.x + light.mass * light.vel.x;
  const py0 = heavy.mass * heavy.vel.y + light.mass * light.vel.y;
  const pz0 = heavy.mass * heavy.vel.z + light.mass * light.vel.z;

  const merges = stepVerlet(bodies, 0.01, { G: DEFAULT_G, collisions: 'merge' });

  assert.equal(merges.length, 1);
  assert.deepEqual(merges[0], { survivorId: 'heavy', absorbedId: 'light' });
  assert.equal(bodies.length, 1);
  assert.equal(bodies[0].mass, 12);

  const s = bodies[0];
  assert.ok(Math.abs(s.mass * s.vel.x - px0) < 1e-6);
  assert.ok(Math.abs(s.mass * s.vel.y - py0) < 1e-6);
  assert.ok(Math.abs(s.mass * s.vel.z - pz0) < 1e-6);
});

test('pinned body remains fixed while accelerating unpinned body toward it', () => {
  const anchor = {
    id: 'anchor', isStar: true, pinned: true, mass: 1000, radius: 3,
    pos: vec3(0, 0, 0), vel: vec3(5, 5, 5), acc: vec3(0, 0, 0)
  };
  const rock = {
    id: 'rock', isStar: false, pinned: false, mass: 1, radius: 0.5,
    pos: vec3(20, 0, 0), vel: vec3(0, 0, 0), acc: vec3(0, 0, 0)
  };
  const bodies = [anchor, rock];

  stepVerlet(bodies, 0.5, { G: DEFAULT_G, collisions: 'pass' });

  assert.deepEqual(anchor.pos, vec3(0, 0, 0));
  assert.deepEqual(anchor.vel, vec3(0, 0, 0));
  assert.ok(rock.pos.x < 20, `expected rock to fall inward, got x=${rock.pos.x}`);
  assert.ok(rock.vel.x < 0, `expected negative vx, got ${rock.vel.x}`);
});
