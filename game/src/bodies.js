import * as THREE from '../vendor/three.module.js';
import {
  planetTexture, ringTexture, nebulaTexture, glowTexture, sparkTexture,
  hullTexture, derelictTexture, labelTexture,
} from './textures.js';
import { rng } from './data.js';

const UP = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------------ sky ----
export function createSky() {
  const group = new THREE.Group();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(9000, 48, 32),
    new THREE.MeshBasicMaterial({ map: nebulaTexture(), side: THREE.BackSide, depthWrite: false }),
  );
  sky.rotation.y = 2.6;
  sky.renderOrder = -10;
  group.add(sky);

  // near dust specks for parallax
  const geo = new THREE.BufferGeometry();
  const count = 900;
  const arr = new Float32Array(count * 3);
  const skyRand = rng(7);
  for (let i = 0; i < count; i++) {
    const r = 600 + skyRand() * 3200;
    const a = skyRand() * Math.PI * 2;
    const y = (skyRand() - 0.5) * 1400;
    arr[i * 3] = Math.cos(a) * r;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = Math.sin(a) * r;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const dust = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 2.2, map: sparkTexture(), transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
      color: 0xcfd8ff,
    }),
  );
  group.add(dust);
  return { group, sky, dust };
}

// ---------------------------------------------------------- atmosphere ----
function atmosphereMaterial(color, power = 2.6, intensity = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPow: { value: power },
      uInt: { value: intensity },
    },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vW;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPow; uniform float uInt;
      varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float f = pow(1.0 - abs(dot(normalize(vN), V)), uPow);
        gl_FragColor = vec4(uColor * f * uInt, f * uInt * 0.9);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

// -------------------------------------------------------------- KARTHA ----
export function createKartha(STAR) {
  const group = new THREE.Group();
  const { map, emissiveMap } = planetTexture({
    res: 768, seed: 91, kind: 'molten', bands: 5,
    palette: ['#2a0703', '#7a1606', '#d0380c', '#ff7a1e', '#ffe0a2'],
  });

  const star = new THREE.Mesh(
    new THREE.SphereGeometry(STAR.radius, 96, 64),
    new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.5, 1.12, 0.95), toneMapped: true }),
  );
  group.add(star);

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(STAR.radius * 1.045, 64, 48),
    atmosphereMaterial('#ff6a1e', 2.0, 0.85),
  );
  group.add(shell);

  const glowTex = glowTexture('rgba(255,244,214,0.95)', 'rgba(255,120,40,0.4)');
  // layered corona billboards
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff8a3a, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
      opacity: 0.24 - i * 0.045,
    }));
    s.scale.setScalar(STAR.radius * (2.6 + i * 1.5));
    s.position.set(0, 0, 0);
    group.add(s);
  }
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd7a0, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8,
  }));
  core.scale.setScalar(STAR.radius * 2.35);
  group.add(core);

  const light = new THREE.PointLight(0xffa35f, 2.6, 0, 0);
  light.position.set(0, 0, 0);
  group.add(light);

  return { group, star, shell, light, radius: STAR.radius };
}

// -------------------------------------------------------------- planets ----
export function createPlanet(spec) {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);

  const { map, emissiveMap } = planetTexture({
    res: spec.kind === 'gas' || spec.kind === 'deep' ? 768 : 512,
    seed: spec.dist + spec.angle,
    palette: spec.palette,
    kind: spec.kind,
    bands: 5 + (spec.dist % 5),
  });

  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: spec.kind === 'gas' || spec.kind === 'deep' ? 0.15 : 0.5,
    roughness: spec.kind === 'ice' ? 0.65 : 0.94,
    metalness: 0.03,
    emissiveMap: emissiveMap || null,
    emissive: emissiveMap ? new THREE.Color(0xff5a18) : new THREE.Color(0x000000),
    emissiveIntensity: emissiveMap ? 1.4 : 0,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 96, 64), mat);
  mesh.rotation.y = spec.angle * 0.3;
  mesh.rotation.z = (spec.angle % 23) * 0.004;
  group.add(mesh);

  // thin atmosphere rim
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(spec.radius * 1.035, 48, 32),
    atmosphereMaterial(
      (spec.palette && spec.palette[3]) || '#9cc6d6',
      spec.kind === 'ice' || spec.kind === 'deep' ? 2.2 : 3.0,
      spec.kind === 'ice' ? 0.75 : 0.45,
    ),
  );
  group.add(atmo);

  if (spec.ring) {
    const inner = spec.radius * 1.42;
    const outer = spec.radius * 2.5;
    const ringGeo = new THREE.RingGeometry(inner, outer, 192, 2);
    const pos = ringGeo.attributes.position;
    const uv = ringGeo.attributes.uv;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const r = v.length();
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    uv.needsUpdate = true;
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        map: ringTexture({ seed: spec.dist, palette: spec.palette }),
        transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.92,
      }),
    );
    ring.rotation.x = -Math.PI / 2 + (spec.id === 'ossuary' ? 0.55 : spec.id === 'farwell' ? 0.32 : 0.42);
    ring.rotation.z = spec.angle * 0.01;
    group.add(ring);
    group.userData.ring = ring;
  }

  if (spec.moon) {
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(spec.radius * 0.19, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0x9a8c7a, roughness: 1, bumpMap: map, bumpScale: 0.1 }),
    );
    moon.position.set(spec.radius * 2.9, spec.radius * 0.4, spec.radius * 1.4);
    group.add(moon);
    group.userData.moon = moon;
  }

  return { group, mesh, radius: spec.radius, spec };
}

// ---------------------------------------------------------------- ship ----
export function createShip() {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    map: hullTexture({}, 4), roughness: 0.62, metalness: 0.35,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x35302a, roughness: 0.7, metalness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xb8631f, roughness: 0.55, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x17323c, roughness: 0.08, metalness: 0.95,
    emissive: 0x1d5560, emissiveIntensity: 0.55,
  });

  // hull profile, nose toward -z
  const shape = new THREE.Shape();
  shape.moveTo(-2.4, -0.3);
  shape.lineTo(-2.25, 0.34);
  shape.lineTo(-0.6, 0.52);
  shape.lineTo(1.35, 0.46);
  shape.lineTo(2.3, 0.16);
  shape.lineTo(2.42, -0.06);
  shape.lineTo(0.5, -0.46);
  shape.lineTo(-1.5, -0.5);
  shape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.45, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.06, bevelSegments: 2, steps: 1,
  });
  hullGeo.center();
  hullGeo.rotateY(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  group.add(hull);

  // spine / dorsal
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 2.7), darkMat);
  spine.position.set(0, 0.36, 0.15);
  group.add(spine);

  // cockpit
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), glassMat);
  cockpit.scale.set(0.78, 0.52, 1.55);
  cockpit.position.set(0, 0.3, -1.02);
  group.add(cockpit);

  // wings
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.09, 1.35), hullMat);
    wing.position.set(side * 1.72, -0.14, 0.36);
    wing.rotation.y = side * 0.34;
    wing.rotation.z = side * -0.06;
    group.add(wing);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.035, 0.28), accentMat);
    stripe.position.set(side * 1.78, -0.07, 0.1);
    stripe.rotation.y = side * 0.34;
    group.add(stripe);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.9), darkMat);
    fin.position.set(side * 3.05, 0.1, 0.72);
    fin.rotation.z = side * 0.18;
    group.add(fin);

    // engine nacelle
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.9, 16), darkMat);
    nac.rotation.x = Math.PI / 2;
    nac.position.set(side * 1.18, 0.02, 1.32);
    group.add(nac);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.18, 16), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(side * 1.18, 0.02, 1.9);
    group.add(collar);

    // landing skid
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 8), darkMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(side * 1.5, -0.5, 0.3);
    group.add(skid);
  }

  // fuel tanks
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.4, 12), hullMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(side * 0.62, 0.24, 1.1);
    group.add(tank);
  }

  // antenna
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), darkMat);
  ant.position.set(-0.28, 0.9, 0.9);
  ant.rotation.z = 0.22;
  group.add(ant);

  // greebles
  const greeble = new THREE.BoxGeometry(0.22, 0.14, 0.5);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(greeble, darkMat);
    m.position.set((i % 2 ? 1 : -1) * (0.5 + (i % 3) * 0.28), 0.12, -0.6 + i * 0.32);
    group.add(m);
  }

  // engines
  const engineTex = glowTexture('rgba(255,252,238,1)', 'rgba(255,150,70,0.55)');
  const engines = [];
  for (const side of [-1, 1]) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.29, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe1b0, transparent: true, opacity: 0.95 }),
    );
    disc.position.set(side * 1.18, 0.02, 2.27);
    disc.rotation.y = Math.PI;
    group.add(disc);

    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: engineTex, color: 0xffb070, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9,
    }));
    spr.scale.setScalar(2.3);
    spr.position.set(side * 1.18, 0.02, 2.45);
    group.add(spr);
    engines.push(spr);
  }

  const engineLight = new THREE.PointLight(0xff9a4a, 2.2, 26, 2);
  engineLight.position.set(0, 0.1, 2.2);
  group.add(engineLight);

  // painted name on the flank
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.24),
    new THREE.MeshBasicMaterial({
      map: labelTexture('KESTREL', { width: 512, height: 80, font: '700 46px "Bahnschrift",sans-serif', color: 'rgba(34,28,22,0.85)' }),
      transparent: true, depthWrite: false,
    }),
  );
  decal.position.set(0.74, 0.1, 0.5);
  decal.rotation.y = Math.PI / 2;
  group.add(decal);

  group.scale.setScalar(1.35);
  return { group, engines, engineLight, glassMat };
}

// ------------------------------------------------------------ derelict ----
export function createDerelict(seed = 1, scale = 1, lite = false) {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({
    map: derelictTexture(seed), roughness: 0.78, metalness: 0.55, color: 0xd2c4b0,
  });
  const darker = new THREE.MeshStandardMaterial({ color: 0x332c26, roughness: 0.9, metalness: 0.4 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x8a4a24, roughness: 0.85, metalness: 0.35 });

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.9, 26, 12, 1, true), dark);
  spine.rotation.x = Math.PI / 2;
  group.add(spine);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.8, 5.4, 12), darker);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -15.2;
  group.add(nose);

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.2 + i * 0.15, 0.5, 8, 30, Math.PI * (1.3 + (i % 2) * 0.35)),
      i === 2 ? rust : dark,
    );
    ring.position.z = -9 + i * 6.2;
    ring.rotation.z = i * 1.7;
    group.add(ring);
  }

  // torn hull shells
  for (let i = 0; i < (lite ? 3 : 5); i++) {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.2, 7.2, 18, 1, true, i * 1.1, 1.25),
      dark,
    );
    shell.rotation.x = Math.PI / 2;
    shell.position.z = -10 + i * 5.2;
    shell.rotation.y = i * 0.9;
    group.add(shell);
  }

  // cargo pods
  for (let i = 0; i < (lite ? 2 : 4); i++) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.4, 5.2), dark);
    pod.position.set((i % 2 ? 1 : -1) * 5.4, (i % 3 - 1) * 1.2, -7 + i * 5.4);
    pod.rotation.set(0.1 * i, i * 0.4, 0.15 * (i - 1));
    group.add(pod);
  }

  // exposed ribs
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 8.4, 0.5), darker);
    rib.position.set(0, 0, -12 + i * 4.1);
    rib.rotation.z = Math.PI / 2;
    rib.rotation.x = 0.2;
    group.add(rib);
  }

  // broken plates
  for (let i = 0; i < (lite ? 4 : 9); i++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 2.8), rust);
    const a = (i / 9) * Math.PI * 2;
    plate.position.set(Math.cos(a) * 6.2, Math.sin(a) * 5.4, -8 + (i % 4) * 6.4);
    plate.rotation.set(a, a * 0.7, a * 1.3);
    group.add(plate);
  }

  // name plate
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 1.7),
    new THREE.MeshBasicMaterial({
      map: labelTexture('MORDANT WAKE', { width: 1024, height: 128, font: '700 68px "Bahnschrift",sans-serif', spacing: '14px', color: 'rgba(214,190,150,0.55)' }),
      transparent: true, depthWrite: false, opacity: 0.9,
    }),
  );
  plate.position.set(2.9, 3.4, -3.4);
  plate.rotation.y = Math.PI / 2.2;
  plate.rotation.z = 0.04;
  group.add(plate);

  // emergency lights
  const glowTex = sparkTexture();
  const lights = [];
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff4c1e, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85,
    }));
    const a = (i / 7) * Math.PI * 2;
    s.position.set(Math.cos(a) * 4.8, Math.sin(a) * 4.2, -11 + (i % 5) * 5.1);
    s.scale.setScalar(1.1);
    group.add(s);
    lights.push(s);
  }

  // drifting debris
  const debrisRand = rng(seed * 31 + 17);
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x37322c, roughness: 0.9, metalness: 0.4 });
  for (let i = 0; i < (lite ? 6 : 22); i++) {
    const g = new THREE.DodecahedronGeometry(0.25 + debrisRand() * 0.7);
    const m = new THREE.Mesh(g, debrisMat);
    const a = debrisRand() * Math.PI * 2;
    const r = 8 + debrisRand() * 12;
    m.position.set(Math.cos(a) * r, (debrisRand() - 0.5) * 9, -14 + debrisRand() * 28);
    m.rotation.set(debrisRand() * 3, debrisRand() * 3, debrisRand() * 3);
    group.add(m);
  }

  group.scale.setScalar(scale);
  return { group, lights };
}

// --------------------------------------------------------- site marker ----
export function createSiteMarker(site) {
  const rockRand = rng(site.index * 37 + 11);
  const group = new THREE.Group();
  group.position.set(site.x, site.y || 0, site.z);
  const visible = !site.visited;
  const glowTex = sparkTexture();

  if (site.type === 'field') {
    const rockMat = new THREE.MeshStandardMaterial({
      color: site.visited ? 0x3b342c : 0x6b5c49, roughness: 1, metalness: 0.1,
    });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.DodecahedronGeometry(0.5 + rockRand() * 1.3);
      const m = new THREE.Mesh(g, rockMat);
      m.position.set((rockRand() - 0.5) * 7, (rockRand() - 0.5) * 3, (rockRand() - 0.5) * 7);
      m.rotation.set(rockRand() * 3, rockRand() * 3, rockRand() * 3);
      group.add(m);
    }
    const beacon = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.05, 6, 40),
      new THREE.MeshBasicMaterial({ color: site.visited ? 0x5c4a36 : 0xffc07a, transparent: true, opacity: site.visited ? 0.25 : 0.7 }),
    );
    beacon.rotation.x = Math.PI / 2;
    group.add(beacon);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: site.visited ? 0x8a6a45 : 0xffc478, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: site.visited ? 0.25 : 0.8,
    }));
    spr.scale.setScalar(site.visited ? 2.4 : 4.6);
    group.add(spr);
  } else if (site.type === 'derelict') {
    const { group: hulk, lights } = createDerelict(site.scale * 10, 0.32, true);
    hulk.rotation.set(0, site.spin, 0.2);
    hulk.rotation.z = 0.12;
    group.add(hulk);
    group.userData.lights = lights;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff5a2a, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55,
    }));
    spr.scale.setScalar(4);
    spr.position.y = 2;
    group.add(spr);
  } else {
    // anomaly: slow glowing lens
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(5.5, 0.16, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0x8fd7d0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    ring.rotation.x = Math.PI / 2.2;
    group.add(ring);
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.5, 1),
      new THREE.MeshBasicMaterial({ color: 0xd8fff6, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    group.add(core);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0x7fd0c8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5,
    }));
    spr.scale.setScalar(11);
    group.add(spr);
    group.userData.ring = ring;
    group.userData.core = core;
  }
  group.userData.site = site;
  group.userData.visibleSite = visible;
  return group;
}

// --------------------------------------------------------------- ribbon ----
export function makeRibbon(points, opts = {}) {
  const width = opts.width || 0.55;
  const color = opts.color || 0xffb06a;
  const opacity = opts.opacity ?? 0.9;
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const tmpT = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    tmpT.subVectors(pNext, pPrev).normalize();
    tmpS.crossVectors(tmpT, UP);
    if (tmpS.lengthSq() < 0.0001) tmpS.set(1, 0, 0);
    tmpS.normalize().multiplyScalar(width * 0.5 * (opts.taper === false ? 1 : Math.sin((i / (n - 1)) * Math.PI) * 0.85 + 0.15));
    positions[i * 6] = p.x + tmpS.x;
    positions[i * 6 + 1] = p.y + tmpS.y;
    positions[i * 6 + 2] = p.z + tmpS.z;
    positions[i * 6 + 3] = p.x - tmpS.x;
    positions[i * 6 + 4] = p.y - tmpS.y;
    positions[i * 6 + 5] = p.z - tmpS.z;
    uvs[i * 4] = i / (n - 1);
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = i / (n - 1);
    uvs[i * 4 + 3] = 1;
  }
  const indices = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
      varying vec2 vUv;
      void main(){
        float edge = smoothstep(0.0,0.22,vUv.y) * smoothstep(1.0,0.78,vUv.y);
        float head = smoothstep(0.0,0.3,vUv.x) * smoothstep(1.0,0.7,vUv.x);
        float pulse = 0.72 + 0.28 * sin(vUv.x * 46.0 - uTime * 3.2);
        gl_FragColor = vec4(uColor * (1.0 + pulse * 0.35), edge * head * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

// ----------------------------------------------------------- live trail ----
export class Trail {
  constructor(scene, opts = {}) {
    this.max = opts.max || 80;
    this.width = opts.width || 0.42;
    this.points = [];
    this.scene = scene;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.max * 2 * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.max * 2 * 2), 2));
    const idx = [];
    for (let i = 0; i < this.max - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(idx);
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(opts.color || 0xffa860) },
        uOpacity: { value: opts.opacity ?? 0.55 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
        void main(){
          float edge = smoothstep(0.0,0.3,vUv.y)*smoothstep(1.0,0.7,vUv.y);
          float fade = smoothstep(0.0,1.0,vUv.x);
          gl_FragColor = vec4(uColor, edge*fade*uOpacity);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  push(v) {
    this.points.push(v.clone());
    if (this.points.length > this.max) this.points.shift();
    this.rebuild();
  }

  clear() {
    this.points.length = 0;
    this.geo.setDrawRange(0, 0);
  }

  rebuild() {
    const pts = this.points;
    const n = pts.length;
    if (n < 2) {
      this.geo.setDrawRange(0, 0);
      return;
    }
    const pos = this.geo.attributes.position;
    const uv = this.geo.attributes.uv;
    const t = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      t.subVectors(b, a).normalize();
      s.crossVectors(t, UP);
      if (s.lengthSq() < 0.0001) s.set(1, 0, 0);
      const fade = i / (n - 1);
      s.normalize().multiplyScalar(this.width * 0.5 * (0.25 + fade * 0.75));
      pos.setXYZ(i * 2, p.x + s.x, p.y + s.y, p.z + s.z);
      pos.setXYZ(i * 2 + 1, p.x - s.x, p.y - s.y, p.z - s.z);
      uv.setXY(i * 2, fade, 0);
      uv.setXY(i * 2 + 1, fade, 1);
    }
    pos.needsUpdate = true;
    uv.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * 6);
  }
}
