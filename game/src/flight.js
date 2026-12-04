import * as THREE from '../vendor/three.module.js';
import { STAR, SYSTEMS, SITES } from './data.js';
import { directRoute, wellRoute, pathLength, pathPoint, pathTangent } from './route.js';
import { makeRibbon } from './bodies.js';

const UP = new THREE.Vector3(0, 1, 0);
const VESK = SYSTEMS.find((s) => s.id === 'vesk');

export const ROUTE_COST = { directFuel: 14, directSeconds: 38, wellExtra: 40, wellSeconds: 78 };

export class Flight {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.pos = new THREE.Vector3(opts.x ?? -240, 8, opts.z ?? 120);
    this.vel = new THREE.Vector3(0, 0, 22);
    this.heading = Math.atan2(-this.vel.x, -this.vel.z);
    this.roll = 0;
    this.throttle = 0;
    this.speed = 22;
    this.fuel = opts.fuel ?? 86;
    this.fuelMax = 100;
    this.hull = opts.hull ?? 100;
    this.countdown = opts.countdown ?? 300;
    this.shield = false;
    this.heat = 0;
    this.mode = 'manual';
    this.route = null;
    this.routeMesh = null;
    this.routeFade = 0;
    this.drift = false;
    this.scanCool = 0;
    this.nearby = null;
    this.log = [];
    this.events = [];
    this.onEvent = opts.onEvent || (() => {});
    this.relics = 0;
    this.salvage = 0;
    this.sitesFound = 0;
    this.anomalies = 0;
    this.boarded = 0;
    this.ended = false;
    this.time = 0;
  }

  setState(s) {
    this.fuel = s.fuel;
    this.hull = s.hull;
    this.countdown = s.countdown;
  }

  forward() {
    return new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
  }

  planetList() {
    return SYSTEMS;
  }

  emit(kind, text, extra = {}) {
    this.events.push({ kind, text, ...extra });
    this.onEvent(kind, text, extra);
  }

  // ------------------------------------------------------------- manual ----
  update(dt, keys) {
    if (this.ended) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.countdown = Math.max(0, this.countdown - dt);

    if (this.countdown <= 0 && !this.ended) {
      this.ended = true;
      this.emit('collapse', 'KARTHA COLLAPSED — RUN ENDED');
      return;
    }

    if (this.mode === 'route') {
      this.updateRoute(dt);
    } else {
      this.updateManual(dt, keys);
    }

    this.applyGravity(dt);
    this.applyHeat(dt);

    if (this.pos.length() > 1500) {
      this.pos.setLength(1490);
      this.vel.multiplyScalar(0.98);
    }

    this.pos.y = THREE.MathUtils.clamp(this.pos.y, 2, 60);
    this.scanCool = Math.max(0, this.scanCool - dt);
    this.updateNearby();

    if (this.routeMesh) {
      this.routeMesh.material.uniforms.uTime.value += dt;
      if (this.routeFade > 0) {
        this.routeFade = Math.max(0, this.routeFade - dt);
        this.routeMesh.material.uniforms.uOpacity.value = this.routeFade * 0.85;
        if (this.routeFade <= 0.001) {
          this.scene.remove(this.routeMesh);
          this.routeMesh.geometry.dispose();
          this.routeMesh = null;
        }
      }
    }
  }

  updateManual(dt, keys) {
    const k = keys;
    const fwd = this.forward();
    const wantThrust = (k.has('KeyW') || k.has('ArrowUp')) && this.fuel > 0;
    const brake = k.has('KeyS') || k.has('ArrowDown');
    this.drift = k.has('Space');

    this.shield = (k.has('ShiftLeft') || k.has('ShiftRight')) && this.fuel > 1;
    const turn = (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) - (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0);
    const turnRate = 1.55 * (0.55 + Math.min(1, this.speed / 70) * 0.45);
    this.heading += turn * turnRate * dt;
    this.roll += (-turn * 0.42 - this.roll) * (1 - Math.exp(-6 * dt));

    if (wantThrust) {
      const accel = 30;
      this.vel.addScaledVector(this.forward(), accel * dt);
      this.fuel = Math.max(0, this.fuel - 2.4 * dt);
      this.throttle += (1 - this.throttle) * (1 - Math.exp(-5 * dt));
    } else if (brake) {
      this.vel.multiplyScalar(Math.exp(-1.1 * dt));
      this.throttle += (0.15 - this.throttle) * (1 - Math.exp(-5 * dt));
    } else {
      this.throttle += (0 - this.throttle) * (1 - Math.exp(-4 * dt));
    }

    // flight assist swings velocity toward the nose unless drifting
    if (!this.drift) {
      const speed = this.vel.length();
      const target = this.forward().multiplyScalar(speed);
      this.vel.lerp(target, 1 - Math.exp(-0.85 * dt));
    }

    // gentle drag keeps top speed finite
    this.vel.multiplyScalar(Math.exp(-0.012 * dt));
    const sp = this.vel.length();
    if (sp > 150) this.vel.setLength(150);

    this.pos.addScaledVector(this.vel, dt);
    this.speed = this.vel.length();
    if (this.speed > 0.5) {
      const targetHeading = Math.atan2(-this.vel.x, -this.vel.z);
      if (this.drift) {
        this.heading = this.heading + Math.atan2(
          Math.sin(targetHeading - this.heading), Math.cos(targetHeading - this.heading),
        ) * (1 - Math.exp(-0.9 * dt));
      }
    }
  }

  applyGravity(dt) {
    for (const p of SYSTEMS) {
      const dx = p.x - this.pos.x;
      const dz = p.z - this.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 160000 || d2 < 1) continue;
      const d = Math.sqrt(d2);
      const mu = p.radius * p.radius * p.radius * 0.00016;
      const a = mu / Math.max(d2, 100);
      this.vel.x += (dx / d) * a * dt;
      this.vel.z += (dz / d) * a * dt;
      // keep the ship out of the planet itself
      const floor = p.radius * 1.15;
      if (d < floor) {
        const push = (floor - d) / floor;
        this.vel.x -= (dx / d) * push * 90 * dt;
        this.vel.z -= (dz / d) * push * 90 * dt;
        this.pos.x -= (dx / d) * push * 8 * dt;
        this.pos.z -= (dz / d) * push * 8 * dt;
      }
    }
  }

  applyHeat(dt) {
    const d = this.pos.length();
    let heat = 0;
    if (d < STAR.heat) {
      heat = THREE.MathUtils.clamp((STAR.heat - d) / (STAR.heat - STAR.radius), 0, 1);
    }
    this.heat += (heat - this.heat) * (1 - Math.exp(-4 * dt));
    if (heat > 0.02) {
      if (this.shield && this.fuel > 0) {
        this.fuel = Math.max(0, this.fuel - 8 * heat * dt);
        this.hull = Math.max(0, this.hull - 3.2 * heat * dt);
      } else {
        this.hull = Math.max(0, this.hull - 9 * heat * dt);
      }
    }
    if (this.hull <= 0 && !this.ended) {
      this.ended = true;
      this.emit('destroyed', 'HULL BREACH — SS KESTREL LOST');
    }
  }

  updateNearby() {
    let best = null;
    let bestD = 70;
    for (const site of SITES) {
      if (site.type === 'anomaly' || site.visited) continue;
      const d = Math.hypot(site.x - this.pos.x, site.z - this.pos.z);
      if (d < bestD) {
        bestD = d;
        best = { site, d };
      }
    }
    this.nearby = best;
  }

  // -------------------------------------------------------------- routes ----
  quoteRoute() {
    return { fuel: ROUTE_COST.directFuel, seconds: ROUTE_COST.directSeconds };
  }

  startRoute(kind) {
    if (this.mode === 'route' || this.ended) return false;
    if (kind === 'direct' && this.fuel < ROUTE_COST.directFuel) {
      this.emit('warn', 'NOT ENOUGH FUEL FOR A DIRECT BURN');
      return false;
    }

    const target = new THREE.Vector3(VESK.x, 8, VESK.z);
    const away = this.pos.clone().sub(target).setY(0).normalize();
    target.addScaledVector(away, VESK.radius * 2.4);

    const points = kind === 'direct'
      ? directRoute(this.pos, target, 70)
      : wellRoute(this.pos, target, VESK, 120);

    this.route = {
      kind, points, len: pathLength(points), t: 0,
      speed: kind === 'direct' ? 150 : 105,
    };
    this.mode = 'route';
    this.vel.multiplyScalar(0.2);

    if (kind === 'direct') {
      this.fuel = Math.max(0, this.fuel - ROUTE_COST.directFuel);
      this.countdown = Math.max(0, this.countdown - ROUTE_COST.directSeconds);
      this.emit('route', `DIRECT BURN TO VESK — ${ROUTE_COST.directFuel} FUEL`);
    } else {
      this.countdown = Math.max(0, this.countdown - ROUTE_COST.wellSeconds);
      this.emit('route', 'RIDING THE WELL — 0 FUEL, CORONA SKIMMED');
      this.emit('heat', 'HULL TAKES THE HEAT — 6%');
    }

    if (this.routeMesh) {
      this.scene.remove(this.routeMesh);
      this.routeMesh.geometry.dispose();
    }
    this.routeMesh = makeRibbon(points, { width: 0.9, color: kind === 'direct' ? 0xffb070 : 0xffd9a0, opacity: 0.85 });
    this.routeMesh.material.uniforms.uOpacity.value = 0.85;
    this.routeFade = 0;
    this.scene.add(this.routeMesh);
    return true;
  }

  updateRoute(dt) {
    const r = this.route;
    r.t += (r.speed * dt) / Math.max(1, r.len);
    const t = Math.min(1, r.t);
    const p = pathPoint(r.points, t);
    const tan = pathTangent(r.points, t);
    this.vel.copy(tan).multiplyScalar(r.speed);
    this.pos.copy(p);
    this.speed = r.speed;
    this.heading = Math.atan2(-tan.x, -tan.z);
    const side = new THREE.Vector3().crossVectors(tan, UP);
    const curve = side.x * (pathTangent(r.points, Math.min(1, t + 0.02)).x - tan.x)
      + side.z * (pathTangent(r.points, Math.min(1, t + 0.02)).z - tan.z);
    this.roll += (-curve * 26 - this.roll) * (1 - Math.exp(-5 * dt));
    this.throttle = 0.4;

    if (t >= 1) {
      this.mode = 'manual';
      this.route = null;
      this.routeFade = 1;
      this.vel.multiplyScalar(0.45);
      this.emit('arrive', 'ARRIVED — VESK WELL');
      if (this.onArrive) this.onArrive();
    }
  }

  // ------------------------------------------------------------- actions ----
  scan() {
    if (this.scanCool > 0) return;
    if (this.fuel < 2) {
      this.emit('warn', 'SCAN — 2 FUEL REQUIRED');
      return;
    }
    this.fuel = Math.max(0, this.fuel - 2);
    this.scanCool = 0.8;
    let best = null;
    let bestD = 220;
    for (const site of SITES) {
      if (site.type !== 'anomaly' || site.visited) continue;
      const d = Math.hypot(site.x - this.pos.x, site.z - this.pos.z);
      if (d < bestD) {
        bestD = d;
        best = site;
      }
    }
    if (!best) {
      this.emit('scan', 'SCAN — NOTHING BUT DUST IN RANGE');
      return;
    }
    best.visited = true;
    this.anomalies += 1;
    this.emit('anomaly', `ANOMALY — ${best.name}`, { site: best });
  }

  interact() {
    const near = this.nearby;
    if (!near) {
      this.emit('warn', 'NOTHING TO BOARD IN RANGE');
      return;
    }
    if (this.fuel < 4) {
      this.emit('warn', 'BOARDING — 4 FUEL REQUIRED');
      return;
    }
    this.fuel = Math.max(0, this.fuel - 4);
    const site = near.site;
    site.visited = true;
    this.sitesFound += 1;
    if (site.type === 'derelict') {
      this.boarded += 1;
      this.salvage += site.value;
      if (site.relic) this.relics += 1;
      this.emit('board', `${site.name} — HOLD STRIPPED +${site.value}`, { site });
    } else {
      this.salvage += site.value;
      this.emit('field', `${site.name} — +${site.value} UNITS`, { site });
    }
  }

  progress() {
    return {
      fuel: Math.round(this.fuel),
      hull: Math.round(this.hull),
      countdown: this.countdown,
      salvage: this.salvage,
      sites: `${this.sitesFound}/${SITES.filter((s) => s.type !== 'anomaly').length}`,
      relics: this.relics,
      anomalies: this.anomalies,
      boarded: this.boarded,
    };
  }
}
