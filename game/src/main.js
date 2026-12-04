// HELIOFALL — bootstrap, gameplay loop, input, and the frozen screenshot mode.
import * as THREE from '../vendor/three.module.js';
import { createRenderer, createWorld, setSize } from './scene.js';
import { Flight } from './flight.js';
import { Trail } from './bodies.js';
import { hud } from './hud.js';
import { START, clock } from './data.js';
import { composeShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const canvas = document.getElementById('scene');
const renderer = createRenderer(canvas);
const world = createWorld({ showcase: !!shot });
world.renderer = renderer;

function resize() {
  setSize(renderer, world.camera, window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
}
resize();
window.addEventListener('resize', resize);

function draw() {
  renderer.render(world.scene, world.camera);
}

// ---------------------------------------------------------------- screenshots
if (shot) {
  composeShot(world, shot);
  draw();
  document.fonts.ready.then(() => {
    requestAnimationFrame(() => {
      draw();
      requestAnimationFrame(() => {
        draw();
        window.__ready = true;
      });
    });
  });
} else {
  startGame();
}

// ---------------------------------------------------------------------- game
function startGame() {
  hud.init();
  hud.bootDone();

  const shipTime0 = 4 * 60 + 12; // 04:12
  const state = {
    ...START,
    countdownMax: START.countdown,
  };
  let elapsed = 0;
  let boarding = null;
  let bannerTimer = 0;
  let ledgerOpen = false;
  let decisionOpen = false;
  let ended = false;

  const flight = new Flight(world.scene, {
    x: -470, z: 150, fuel: START.fuel, hull: START.hull, countdown: START.countdown,
  });
  flight.relics = 0;
  flight.salvage = 0;
  flight.sitesFound = 0;
  flight.anomalies = 0;
  flight.boarded = 0;

  // face VESK so the first frame has a destination, not empty sky
  const vesk = world.planets.get('vesk').group.position;
  flight.heading = Math.atan2(-(vesk.x - flight.pos.x), -(vesk.z - flight.pos.z));
  flight.vel.set(-Math.sin(flight.heading), 0, -Math.cos(flight.heading)).multiplyScalar(22);

  const camGoal = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const idleKeys = new Set();

  // camera-mounted key light so the hull reads against the star's glare
  const keyLight = new THREE.PointLight(0xffe6cf, 1.7, 700, 0);
  keyLight.position.set(18, 26, 8);
  world.camera.add(keyLight);
  world.scene.add(world.camera);

  const camPlace = () => {
    const f = flight.forward();
    camGoal.copy(flight.pos).addScaledVector(f, -64).add(new THREE.Vector3(-f.z, 0, f.x).multiplyScalar(15));
    camGoal.y = flight.pos.y + 18;
    world.camera.position.copy(camGoal);
    camLook.copy(flight.pos).addScaledVector(f, 120);
    camLook.y = flight.pos.y + 2;
    world.camera.lookAt(camLook);
  };
  camPlace();

  world.ship.group.visible = true;
  const trail = new Trail(world.scene, { max: 90, width: 0.5, color: 0xffa860, opacity: 0.5 });
  let trailClock = 0;

  const keys = new Set();
  const now = () => clock(shipTime0 + elapsed);

  hud.setLog([
    { t: '04:12', k: 'RUN', v: 'SS KESTREL UNDERWAY — KARTHA REACH', relic: false },
    { t: '04:12', k: 'CLOCK', v: 'KARTHA COLLAPSE IN 05:00 — BURN OR RIDE', relic: false },
    { t: '04:12', k: 'ROUTE', v: 'TAB — PLOT A COURSE · W/S THRUST · A/D TURN', relic: false },
  ]);

  function pushLog(kind, text, relic = false) {
    hud.pushLog({ t: now(), k: kind, lv: text, v: text, relic });
  }

  function syncState() {
    state.fuel = flight.fuel;
    state.hull = flight.hull;
    state.countdown = flight.countdown;
    state.salvage = flight.salvage;
    state.sitesFound = flight.sitesFound + flight.anomalies;
    state.relics = flight.relics;
    state.day = 3;
    state.shipTime = now();
    state.score = Math.round(flight.salvage * 10 + flight.relics * 2400 + flight.boarded * 300);
    state.derelictsBoarded = flight.boarded;
    hud.tick(state, state.shipTime);
    hud.setSalvage(flight.salvage, flight.sitesFound + flight.anomalies, flight.relics, state.score);
    hud.setShield(flight.shield, flight.fuel);
    hud.setMapShip(flight.pos);
  }

  flight.onEvent = (kind, text, extra) => {
    if (kind === 'board') {
      const site = extra.site;
      boarding = site;
      const title = document.querySelector('#boarding .ph span');
      const tag = document.querySelector('#boarding .ph .tag');
      const list = document.querySelector('#boarding .loot');
      if (title) title.textContent = `BOARDING · ${site.name}`;
      if (tag) tag.textContent = site.relic ? 'RELIC ABOARD' : 'HOLD BREACHED';
      if (list) {
        list.innerHTML = `<li class="done"><span class="lk">HOLD</span><span class="lv">+${site.value} SALVAGE — STRIPPED TO THE RIBS</span></li>`
          + (site.relic ? `<li class="done relic"><span class="lk">RELIC</span><span class="lv">${site.relic} — RECOVERED</span></li>` : '');
      }
      hud.showBoarding(true);
      pushLog('HOLD', `${site.name} — +${site.value}`, !!site.relic);
      if (site.relic) {
        const kicker = document.querySelector('#banner .banner-kicker');
        const titleEl = document.querySelector('#banner .banner-title b');
        if (kicker) kicker.textContent = `DERELICT · ${site.name} · ${site.system.toUpperCase()}`;
        if (titleEl) titleEl.textContent = site.relic;
        hud.showBanner(true);
        bannerTimer = 6;
      }
      return;
    }
    if (kind === 'destroyed' || kind === 'collapse') {
      ended = true;
      const kicker = document.querySelector('#banner .banner-kicker');
      const titleEl = document.querySelector('#banner .banner-title b');
      const sub = document.querySelector('#banner .banner-sub');
      if (kicker) kicker.textContent = 'RUN ENDED';
      if (titleEl) titleEl.textContent = kind === 'collapse' ? 'KARTHA FELL' : 'HULL BREACH';
      if (sub) sub.textContent = 'PRESS R TO START A NEW RUN';
      hud.showBanner(true);
      bannerTimer = 0;
    }
    if (kind === 'warn') pushLog('WARN', text);
    if (kind === 'route') pushLog('ROUTE', text);
    if (kind === 'heat') pushLog('HEAT', text);
    if (kind === 'arrive') pushLog('ARRIVE', text);
    if (kind === 'anomaly') pushLog('ANOMALY', text);
    if (kind === 'field') pushLog('FIELD', text);
    if (kind === 'scan') pushLog('SCAN', text);
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const code = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);

    if (code === 'KeyL') {
      ledgerOpen = !ledgerOpen;
      hud.showLedger(ledgerOpen);
      return;
    }
    if (code === 'Escape') {
      ledgerOpen = false;
      decisionOpen = false;
      hud.showLedger(false);
      hud.showDecision(false);
      return;
    }
    if (ended) {
      if (code === 'KeyR') location.reload();
      return;
    }
    if (code === 'Tab') {
      e.preventDefault();
      decisionOpen = !decisionOpen && !boarding;
      hud.showDecision(decisionOpen);
      return;
    }
    if (boarding) {
      if (code === 'KeyF') {
        hud.showBoarding(false);
        pushLog('CAST OFF', `${boarding.name} — UNDERWAY`);
        boarding = null;
      }
      return;
    }
    if (decisionOpen && (code === 'Digit1' || code === 'Numpad1')) {
      if (flight.startRoute('direct')) {
        decisionOpen = false;
        hud.showDecision(false);
      }
      return;
    }
    if (decisionOpen && (code === 'Digit2' || code === 'Numpad2')) {
      if (flight.startRoute('well')) {
        decisionOpen = false;
        hud.showDecision(false);
      }
      return;
    }
    if (code === 'KeyE') flight.scan();
    if (code === 'KeyF' && flight.nearby) flight.interact();
  });

  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  let last = performance.now();
  function loop(t) {
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;

    if (!ledgerOpen && !decisionOpen) {
      flight.update(dt, boarding ? idleKeys : keys);
      elapsed += dt;
    }
    if (boarding && bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) hud.showBanner(false);
    }

    // ship transform + engines
    world.ship.group.position.copy(flight.pos);
    world.ship.group.rotation.set(0, flight.heading, flight.roll);
    for (const e of world.ship.engines) {
      e.scale.setScalar(1.5 + flight.throttle * 1.9);
      e.material.opacity = 0.2 + flight.throttle * 0.8;
    }
    world.ship.engineLight.intensity = 0.6 + flight.throttle * 3;
    world.ship.glassMat.emissiveIntensity = flight.shield ? 1.4 : 0.25;

    trailClock += dt;
    if (trailClock > 0.07) {
      trailClock = 0;
      trail.push(flight.pos.clone().add(new THREE.Vector3(0, -0.4, 0)));
    }

    // marker beacon pulse
    const pulse = 0.7 + Math.sin(performance.now() * 0.002) * 0.25;
    for (const m of world.markers) {
      if (m.userData.lights) {
        for (const l of m.userData.lights) l.material.opacity = 0.45 + pulse * 0.45;
      }
      if (m.userData.ring) m.userData.ring.rotation.z += dt * 0.4;
    }
    world.star.group.rotation.y += dt * 0.008;

    // chase camera: sit behind the nose, high enough to read the route ahead
    const fwd = flight.forward();
    camGoal.copy(flight.pos).addScaledVector(fwd, -64).add(new THREE.Vector3(-fwd.z, 0, fwd.x).multiplyScalar(15));
    camGoal.y = flight.pos.y + 18;
    world.camera.position.lerp(camGoal, 1 - Math.exp(-7 * dt));
    camLook.copy(flight.pos).addScaledVector(fwd, 120);
    camLook.y = flight.pos.y + 2;
    world.camera.lookAt(camLook);

    syncState();
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);


}
