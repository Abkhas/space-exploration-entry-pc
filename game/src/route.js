import * as THREE from '../vendor/three.module.js';

const UP = new THREE.Vector3(0, 1, 0);

// A direct burn: almost straight, a small graceful bow so it reads as flown.
export function directRoute(from, to, samples = 60) {
  const a = from.clone();
  const b = to.clone();
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const side = new THREE.Vector3().crossVectors(dir, UP).normalize();
  mid.add(side.multiplyScalar(len * 0.055));
  mid.y += len * 0.03;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return curve.getPoints(samples);
}

// A gravity assist: fall in toward a planet, swing around it, leave on a new heading.
export function wellRoute(from, to, planet, samples = 120) {
  const P = new THREE.Vector3(planet.x, 0, planet.z);
  const r = planet.radius * 1.62;

  const ab = to.clone().sub(from);
  const closest = new THREE.Vector3();
  const t = THREE.MathUtils.clamp(
    new THREE.Vector3().subVectors(P, from).dot(ab) / Math.max(1, ab.lengthSq()),
    0.2, 0.8,
  );
  closest.copy(from).addScaledVector(ab, t);
  const n = closest.clone().sub(P);
  if (n.lengthSq() < 1) n.set(1, 0, 0);
  n.normalize();

  const entry = P.clone().addScaledVector(n, r);
  const sweep = 2.15;
  const pts = [from.clone(), from.clone().lerp(entry, 0.55), entry.clone()];

  const arcN = 18;
  for (let i = 1; i <= arcN; i++) {
    const a = n.clone().applyAxisAngle(UP, (i / (arcN + 1)) * sweep);
    pts.push(P.clone().addScaledVector(a, r));
  }
  const exit = P.clone().addScaledVector(
    n.clone().applyAxisAngle(UP, sweep), r,
  );
  pts.push(exit);
  pts.push(exit.clone().lerp(to, 0.55));
  pts.push(to.clone());

  // resample a smooth spline to a fixed count
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
  return curve.getPoints(samples);
}

export function routeQuote(from, to) {
  const d = from.distanceTo(to);
  return {
    fuel: THREE.MathUtils.clamp(Math.round(d / 30), 6, 30),
    seconds: Math.max(12, Math.round(d / 11)),
  };
}

export function pathLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += points[i].distanceTo(points[i - 1]);
  return len;
}

export function pathPoint(points, t) {
  const n = points.length - 1;
  const x = THREE.MathUtils.clamp(t, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  return points[i].clone().lerp(points[i + 1], f);
}

export function pathTangent(points, t) {
  const p0 = pathPoint(points, Math.max(0, t - 0.01));
  const p1 = pathPoint(points, Math.min(1, t + 0.01));
  return p1.sub(p0).normalize();
}
