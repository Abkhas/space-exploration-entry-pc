import * as THREE from '../vendor/three.module.js';
import { STAR, SYSTEMS, SITES, SHOWCASE_VISITED } from './data.js';
import { createSky, createKartha, createPlanet, createShip, createSiteMarker } from './bodies.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.setClearColor(0x05060b, 1);
  renderer.shadowMap.enabled = false;
  return renderer;
}

export function createWorld(opts = {}) {
  const showcase = !!opts.showcase;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06070d, 0.00028);

  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 1, 14000);
  camera.position.set(0, 320, 640);

  const ambient = new THREE.AmbientLight(0x2b3a54, 0.55);
  scene.add(ambient);

  // cool fill from above so hull silhouettes stay readable against the dark
  const rim = new THREE.DirectionalLight(0xa8c6e6, 0.6);
  rim.position.set(-600, 900, 400);
  scene.add(rim);

  const sky = createSky();
  scene.add(sky.group);

  const star = createKartha(STAR);
  scene.add(star.group);

  const planets = new Map();
  for (const spec of SYSTEMS) {
    const p = createPlanet(spec);
    planets.set(spec.id, p);
    scene.add(p.group);
  }

  const markers = [];
  const markersById = new Map();
  for (const site of SITES) {
    site.visited = showcase && SHOWCASE_VISITED.has(site.id);
    site.boarded = site.visited && site.type === 'derelict';
    const m = createSiteMarker(site);
    markers.push(m);
    markersById.set(site.id, m);
    scene.add(m);
  }

  const ship = createShip();
  ship.group.visible = false;
  scene.add(ship.group);

  const trail = new THREE.Group();
  scene.add(trail);

  return {
    scene, camera, renderer: null, sky, star, planets, markers, markersById, ship, trail,
    sunLight: star.light, rim,
  };
}

export function setSize(renderer, camera, w, h) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

// damped approach used by the still camera and by gameplay easing
export function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function dampV3(v, target, lambda, dt) {
  v.x = damp(v.x, target.x, lambda, dt);
  v.y = damp(v.y, target.y, lambda, dt);
  v.z = damp(v.z, target.z, lambda, dt);
  return v;
}
