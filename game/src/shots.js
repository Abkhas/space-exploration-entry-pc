// Frozen showcase compositions for the four dossier screenshots.
// Each pose dresses the same world with a hero ship / route / derelict so the
// save state (HUD) matches across all four frames.
import * as THREE from '../vendor/three.module.js';
import { SYSTEMS, SITES } from './data.js';
import { createDerelict, makeRibbon } from './bodies.js';
import { hud } from './hud.js';

const VESK = SYSTEMS.find((s) => s.id === 'vesk');
const OSSUARY = SYSTEMS.find((s) => s.id === 'ossuary');

export const SHOT_NAMES = ['cover', 'decision', 'ledger', 'discovery'];

function v(x, y, z) {
  return new THREE.Vector3(x, y, z);
}

function baseFrame() {
  const V = v(VESK.x, 0, VESK.z);
  const toStar = V.clone().negate().normalize();
  const side = v(-toStar.z, 0, toStar.x);
  const R = VESK.radius * 2.6;
  return { V, toStar, side, R };
}

function arcPoint(f, a, radius = f.R) {
  return f.V.clone()
    .addScaledVector(f.side, Math.cos(a) * radius)
    .addScaledVector(f.toStar, Math.sin(a) * radius)
    .setY(12 + Math.cos(a) * 9);
}

function tangentAt(f, a) {
  return f.side.clone().multiplyScalar(-Math.sin(a))
    .addScaledVector(f.toStar, Math.cos(a))
    .normalize();
}

function headingFor(dir) {
  return Math.atan2(-dir.x, -dir.z);
}

function setEngines(ship, level) {
  for (const e of ship.engines) {
    e.scale.setScalar(1.5 + level * 1.7);
    e.material.opacity = 0.25 + level * 0.7;
  }
  ship.engineLight.intensity = 0.7 + level * 3.2;
}

function placeShip(ship, pos, dir, scale, roll = -0.2) {
  ship.group.visible = true;
  ship.group.position.copy(pos);
  ship.group.rotation.set(0, headingFor(dir), roll);
  ship.group.scale.setScalar(1.35 * scale);
  setEngines(ship, 0.85);
}

function addArc(scene, points, color, opacity = 0.95, width = 1.6) {
  const ribbon = makeRibbon(points, { width, color, opacity, taper: false });
  ribbon.material.uniforms.uOpacity.value = opacity;
  ribbon.material.uniforms.uTime.value = 0.4;
  scene.add(ribbon);
  return ribbon;
}

function shipLights(scene, shipPos, cameraPos, strength = 1) {
  const dir = cameraPos.clone().sub(shipPos).normalize();
  const key = new THREE.PointLight(0xffd3a6, 1.5 * strength, 300, 0);
  key.position.copy(shipPos).addScaledVector(dir, 55).setY(shipPos.y + 42);
  scene.add(key);
  // KARTHA is behind the hull: a hot rim keeps the silhouette readable
  const starward = shipPos.clone().normalize().multiplyScalar(-1);
  const rim = new THREE.PointLight(0xffa668, 1.7 * strength, 300, 0);
  rim.position.copy(shipPos).addScaledVector(starward, 80).setY(shipPos.y + 26);
  scene.add(rim);
  const fill = new THREE.PointLight(0x9dc3f0, 0.55 * strength, 280, 0);
  fill.position.copy(shipPos).addScaledVector(dir, -40).setY(shipPos.y + 14);
  scene.add(fill);
}

function vesKPose(world, camera, opts) {
  const f = baseFrame();
  const ringPoints = [];
  for (let i = 0; i <= 74; i++) {
    const a = -1.55 + (i / 74) * 2.2;
    ringPoints.push(arcPoint(f, a));
  }
  addArc(world.scene, ringPoints, opts.arcColor || 0xffc078, opts.arcOpacity ?? 0.9, opts.arcWidth || 1.3);

  const a = opts.shipAngle ?? -1.15;
  const shipPos = arcPoint(f, a);
  const dir = tangentAt(f, a).multiplyScalar(-1);
  placeShip(world.ship, shipPos, dir, opts.shipScale ?? 2.6, -0.26);

  // hot streak dragging behind the hull so the slingshot reads as motion
  if (opts.streak !== false) {
    const tail = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const p = arcPoint(f, a - 0.62 + t * 0.6);
      tail.push(p.setY(p.y + Math.sin(t * Math.PI) * 1.2));
    }
    addArc(world.scene, tail, 0xffc38a, opts.streakOpacity ?? 0.5, 0.55);
  }

  camera.position.copy(opts.cam(f, shipPos));
  camera.lookAt(opts.look(f, shipPos));
  camera.fov = opts.fov ?? 44;
  camera.updateProjectionMatrix();
  shipLights(world.scene, shipPos, camera.position);
  return { f, shipPos, shipDir: dir };
}

function clearShotHud() {
  hud.bootDone();
  hud.showBanner(false);
  hud.showBoarding(false);
  hud.showLedger(false);
  hud.showDecision(false);
  hud.show('logbox', true);
}

export function composeShot(world, name) {
  hud.init();
  clearShotHud();
  document.body.classList.add('still');
  const { camera, scene } = world;

  if (name === 'cover') {
    vesKPose(world, camera, {
      shipAngle: -0.35,
      shipScale: 5.6,
      cam: (f) => f.V.clone().addScaledVector(f.toStar, -278).addScaledVector(f.side, 104).setY(108),
      look: (f) => f.V.clone().addScaledVector(f.toStar, 42).addScaledVector(f.side, 12).setY(34),
      arcWidth: 2.1,
      arcOpacity: 1,
    });
    // soft camera-side light so VESK's banding reads against KARTHA's glare
    const f = baseFrame();
    const planetFill = new THREE.PointLight(0xd0dfef, 0.9, 900, 0);
    planetFill.position.copy(f.V).addScaledVector(f.toStar, -260).setY(240);
    scene.add(planetFill);
    return;
  }

  if (name === 'decision') {
    vesKPose(world, camera, {
      shipAngle: -0.38,
      shipScale: 4.6,
      cam: (f) => f.V.clone().addScaledVector(f.toStar, -175).addScaledVector(f.side, 235).setY(86),
      look: (f) => f.V.clone().addScaledVector(f.toStar, 90).addScaledVector(f.side, 40).setY(24),
      arcWidth: 1.9,
      arcOpacity: 1,
      arcColor: 0xffd6a0,
    });
    // arc running under the ship, brighter near the coron
    hud.showDecision(true);
    return;
  }

  if (name === 'ledger') {
    hud.showLedger(true);
    vesKPose(world, camera, {
      shipAngle: 0.2,
      shipScale: 2.2,
      cam: (f) => f.V.clone().addScaledVector(f.toStar, 155).addScaledVector(f.side, 260).setY(210),
      look: (f) => f.V.clone(),
      arcWidth: 1.2,
      arcOpacity: 0.55,
    });
    return;
  }

  // ---- discovery: boarding SS MORDANT WAKE at OSSUARY ---------------------
  const site = SITES.find((s) => s.name === 'SS MORDANT WAKE') || SITES.find((s) => s.relic === 'THE HELIO CHART');
  const hulkPos = new THREE.Vector3(site.x, 0, site.z);
  const out = hulkPos.clone().sub(v(OSSUARY.x, 0, OSSUARY.z)).normalize();
  const perp = v(-out.z, 0, out.x);

  const hulk = createDerelict(7, 1.15, false);
  hulk.group.position.copy(hulkPos);
  hulk.group.rotation.set(0, headingFor(out.clone().multiplyScalar(-1)) + 0.55, 0.05);
  scene.add(hulk.group);
  const marker = world.markersById.get(site.id);
  if (marker) marker.visible = false;

  const shipPos = hulkPos.clone().addScaledVector(out, 32).addScaledVector(perp, 9).setY(4);
  const faceDir = hulkPos.clone().sub(shipPos).setY(0).normalize();
  placeShip(world.ship, shipPos, faceDir, 2.4, 0.12);

  // warm work-light between the ships + cool fill from the camera side
  const warm = new THREE.PointLight(0xffa262, 2.1, 240, 0);
  warm.position.copy(hulkPos).addScaledVector(out, 34).addScaledVector(perp, 16).setY(16);
  scene.add(warm);
  const fill = new THREE.PointLight(0xc3dbf2, 1.35, 460, 0);
  fill.position.copy(hulkPos).addScaledVector(out, 110).addScaledVector(perp, 30).setY(48);
  scene.add(fill);
  const rim = new THREE.PointLight(0xffd0a0, 1.1, 320, 0);
  rim.position.copy(hulkPos).addScaledVector(out, -40).addScaledVector(perp, -22).setY(34);
  scene.add(rim);

  camera.position.copy(hulkPos).addScaledVector(out, 80).addScaledVector(perp, 44).setY(29);
  camera.lookAt(hulkPos.clone().addScaledVector(perp, 8).setY(3));
  camera.fov = 42;
  camera.updateProjectionMatrix();

  hud.showBoarding(true);
  hud.showBanner(true);
}
