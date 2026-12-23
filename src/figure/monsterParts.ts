// 妖物共用零件：彩繪五官、毛束、犄角、獸爪、念珠、妖冠。
// 五官的畫法與修士相同（亮面大眼、粗眼線、腮紅），放在一起才像同一個世界的角色。
import * as THREE from 'three';
import { limb, surface, sweep, tailProfile, tube, type P3 } from './geometry.ts';
import { cloth, gem, gold, hairMat, mesh, metal, sphere } from './materials.ts';

export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
export type Mood = 'idle' | 'hurt';
/** 曲面：方位角 a（0 為正面、正值往畫面右）、v 由上（0）到下（1） */
export type Skin = (a: number, v: number, k?: number) => THREE.Vector3;

/** 蛋形頭：cheek 讓臉頰鼓起、jaw 讓下巴收窄、box 越小越方 */
export function egg(rx: number, ry: number, rz: number, o: { cheek?: number; jaw?: number; box?: number; bump?: (a: number, v: number) => number } = {}): Skin {
  const { cheek = 0, jaw = 0, box = 1, bump } = o;
  const pw = (x: number) => Math.sign(x) * Math.abs(x) ** box;
  return (a, v, k = 1) => {
    const th = v * Math.PI;
    const y = Math.cos(th);
    const s = Math.sin(th);
    const low = Math.max(0, -y);
    const w = 1 + cheek * Math.exp(-(((y + 0.35) / 0.32) ** 2)) - jaw * low * low;
    const n = k * (1 + (bump ? bump(a, v) : 0));
    return V(pw(Math.sin(a)) * pw(s) * rx * w * n, pw(y) * ry * n, pw(Math.cos(a)) * pw(s) * rz * w * n);
  };
}

export const skinMesh = (f: Skin, m: THREE.Material, v0 = 0, v1 = 1, k = 1) => mesh(surface((u, v) => f(u * Math.PI * 2 + Math.PI, v0 + v * (v1 - v0), k), 88, 56), m);

export interface FaceOpt {
  eyeX: number;
  eyeY: number;
  r: number;
  /** 虹膜：上、中、下 */
  iris: [string, string, string];
  brow?: string;
  slit?: boolean;
  mouthY: number;
  mouth: 'fangs' | 'grin' | 'pout' | 'teeth' | 'none';
  mouthW?: number;
  blush?: string;
  /** 眼眶全黑、瞳光發亮（骷髏） */
  socket?: boolean;
  /** 先畫在五官底下的花紋 */
  under?: (g: CanvasRenderingContext2D) => void;
}

/** 畫五官的範圍（單位），中心是臉中央 */
const FACE = 90;

function paint(o: FaceOpt, mood: Mood): THREE.Texture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.setTransform(S / FACE, 0, 0, S / FACE, S / 2, S / 2);
  g.lineCap = g.lineJoin = 'round';
  const dark = '#33201f';
  o.under?.(g);
  const { eyeX: ex, eyeY: ey, r } = o;
  for (const s of [-1, 1]) {
    if (o.blush) {
      const x = s * (ex + r * 0.75);
      const y = ey + r * 1.35;
      const b = g.createRadialGradient(x, y, 0, x, y, r * 1.05);
      b.addColorStop(0, o.blush);
      b.addColorStop(1, `${o.blush.slice(0, 7)}00`);
      g.fillStyle = b;
      g.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
    }
    g.save();
    g.scale(s, 1);
    if (o.socket) {
      g.fillStyle = '#2a1c22';
      g.beginPath();
      g.ellipse(ex, ey, r * 1.18, r * 1.3, 0.15, 0, 7);
      g.fill();
    }
    if (mood === 'hurt') {
      // 吃痛：眼睛擠成 ＞＜
      g.strokeStyle = o.socket ? o.iris[2] : dark;
      g.lineWidth = r * 0.3;
      g.beginPath();
      g.moveTo(ex + r * 0.85, ey - r * 0.6);
      g.lineTo(ex - r * 0.65, ey + r * 0.05);
      g.lineTo(ex + r * 0.85, ey + r * 0.65);
      g.stroke();
    } else if (o.socket) {
      const b = g.createRadialGradient(ex - r * 0.1, ey, 0, ex - r * 0.1, ey, r * 0.95);
      b.addColorStop(0, '#ffffff');
      b.addColorStop(0.3, o.iris[2]);
      b.addColorStop(0.55, o.iris[1]);
      b.addColorStop(1, `${o.iris[0]}00`);
      g.fillStyle = b;
      g.beginPath();
      g.arc(ex - r * 0.1, ey, r * 0.95, 0, 7);
      g.fill();
    } else {
      const eye = new Path2D();
      eye.moveTo(ex - r, ey + r * 0.05);
      eye.bezierCurveTo(ex - r * 0.7, ey - r * 0.75, ex + r * 0.4, ey - r * 1.3, ex + r * 1.1, ey - r * 0.45);
      eye.bezierCurveTo(ex + r * 1.05, ey + r * 0.95, ex - r * 0.6, ey + r * 1.25, ex - r, ey + r * 0.05);
      g.fillStyle = '#fffdf6';
      g.fill(eye);
      g.save();
      g.clip(eye);
      const ir = g.createLinearGradient(0, ey - r, 0, ey + r);
      o.iris.forEach((col, i) => ir.addColorStop(i / 2, col));
      g.fillStyle = ir;
      g.beginPath();
      g.ellipse(ex, ey, r * 0.78, r * 0.95, 0, 0, 7);
      g.fill();
      g.strokeStyle = o.iris[0];
      g.lineWidth = r * 0.1;
      g.stroke();
      g.fillStyle = '#140e16';
      g.beginPath();
      g.ellipse(ex, ey, r * (o.slit ? 0.15 : 0.34), r * (o.slit ? 0.68 : 0.46), 0, 0, 7);
      g.fill();
      const sh = g.createLinearGradient(0, ey - r * 1.1, 0, ey - r * 0.1);
      sh.addColorStop(0, 'rgba(40,20,30,.65)');
      sh.addColorStop(1, 'rgba(40,20,30,0)');
      g.fillStyle = sh;
      g.fillRect(ex - r * 1.4, ey - r * 1.4, r * 2.8, r * 1.4);
      g.restore();
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(ex - s * r * 0.3, ey - r * 0.36, r * 0.25, r * 0.3, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(ex + s * r * 0.3, ey + r * 0.42, r * 0.12, 0, 7);
      g.fill();
      // 上眼線
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(ex - r * 1.12, ey + r * 0.12);
      g.bezierCurveTo(ex - r * 0.8, ey - r * 0.98, ex + r * 0.45, ey - r * 1.6, ex + r * 1.45, ey - r * 0.75);
      g.quadraticCurveTo(ex + r * 1.2, ey - r * 0.6, ex + r * 1.1, ey - r * 0.4);
      g.bezierCurveTo(ex + r * 0.4, ey - r * 1.18, ex - r * 0.6, ey - r * 0.7, ex - r * 1.12, ey + r * 0.12);
      g.fill();
    }
    if (o.brow) {
      // 倒豎的眉：內側低、外側高
      g.fillStyle = o.brow;
      const d = mood === 'hurt' ? r * 0.25 : 0;
      g.beginPath();
      g.moveTo(ex - r * 1.15, ey - r * 0.72 - d * 2);
      g.quadraticCurveTo(ex + r * 0.1, ey - r * 1.75, ex + r * 1.55, ey - r * 1.85 + d * 2);
      g.quadraticCurveTo(ex + r * 0.3, ey - r * 1.35, ex - r * 0.95, ey - r * 0.38 - d * 2);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  const my = o.mouthY;
  const w = o.mouthW ?? 8;
  const fang = (x: number, y: number, h: number, k = 1) => {
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.moveTo(x - 1.7 * k, y);
    g.quadraticCurveTo(x - 0.6, y + h * 0.7, x, y + h);
    g.quadraticCurveTo(x + 0.6, y + h * 0.7, x + 1.7 * k, y);
    g.closePath();
    g.fill();
  };
  if (o.mouth === 'none') {
    // 嘴由立體零件負責
  } else if (mood === 'hurt') {
    g.fillStyle = '#6d2027';
    g.beginPath();
    g.ellipse(0, my + 1.6, w * 0.55, w * 0.5, 0, 0, 7);
    g.fill();
    g.fillStyle = '#ee857f';
    g.beginPath();
    g.ellipse(0, my + 1.6 + w * 0.24, w * 0.32, w * 0.2, 0, 0, 7);
    g.fill();
    if (o.mouth !== 'pout') for (const s of [-1, 1]) fang(s * w * 0.28, my + 1.6 - w * 0.42, 3);
  } else if (o.mouth === 'fangs' || o.mouth === 'grin') {
    const m = new Path2D();
    m.moveTo(-w, my - 1.6);
    m.quadraticCurveTo(0, my + 1.6, w, my - 1.6);
    m.quadraticCurveTo(w * 0.62, my + w * 0.78, 0, my + w * 0.78);
    m.quadraticCurveTo(-w * 0.62, my + w * 0.78, -w, my - 1.6);
    g.fillStyle = '#6d2027';
    g.fill(m);
    g.save();
    g.clip(m);
    g.fillStyle = '#ee857f';
    g.beginPath();
    g.ellipse(0, my + w * 0.82, w * 0.5, w * 0.34, 0, 0, 7);
    g.fill();
    if (o.mouth === 'grin') {
      g.fillStyle = '#fffaf0';
      g.beginPath();
      g.moveTo(-w, my - 3);
      g.lineTo(w, my - 3);
      g.lineTo(w * 0.9, my + 0.6);
      g.quadraticCurveTo(0, my + 3, -w * 0.9, my + 0.6);
      g.fill();
    }
    g.restore();
    if (o.mouth === 'fangs') for (const s of [-1, 1]) fang(s * w * 0.58, my - 0.7, 4.6, 1.15);
  } else if (o.mouth === 'teeth') {
    g.strokeStyle = dark;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(-w, my);
    g.lineTo(w, my);
    for (let i = -3; i <= 3; i++) {
      g.moveTo((i * w) / 3.6, my - 2.6);
      g.lineTo((i * w) / 3.6, my + 2.6);
    }
    g.stroke();
  } else {
    g.strokeStyle = dark;
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-w * 0.6, my + 1.6);
    g.quadraticCurveTo(0, my - 2, w * 0.6, my + 1.6);
    g.stroke();
    fang(w * 0.3, my + 0.2, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 把五官貼在頭的正面。cy：臉中央的高度 */
export function faceOn(f: Skin, o: FaceOpt, mood: Mood, cy = 0, glow = 0): THREE.Mesh {
  const map = paint(o, mood);
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false });
  if (glow) {
    mat.emissiveMap = map;
    mat.emissive.set('#ffffff');
    mat.emissiveIntensity = glow;
  }
  const m = mesh(surface((u, v) => f((u - 0.5) * 2.5, 0.12 + v * 0.8, 1.008), 80, 64, (_u, _v, p) => [p.x / FACE + 0.5, (p.y - cy) / FACE + 0.5]), mat);
  m.castShadow = false;
  m.renderOrder = 2;
  return m;
}

/** 三種深淺的毛色，毛束輪流使用才有層次 */
export const fur = (color: string) => [hairMat(color, 1), hairMat(color, 0.86), hairMat(color, 1.12)];

/** 毛束：和修士頭髮同一種做法 */
export function tuft(G: THREE.Object3D, pts: THREE.Vector3[], w: number, th: number, m: THREE.Material, center: THREE.Vector3, ridge = 0.32) {
  G.add(mesh(sweep(pts, w, th, (p) => p.clone().sub(center).normalize(), { ridge }), m));
}

/** 一圈鬃毛：繞著 center 往外炸開 */
export function ruff(G: THREE.Object3D, center: P3, from: number, to: number, n: number, r0: number, r1: number, z: [number, number], w: number, mats: THREE.Material[], droop = 0) {
  const c = V(...center);
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / Math.max(1, n - 1);
    const d = V(Math.sin(a), Math.cos(a));
    const long = r1 * (1 + (i % 2 ? 0.1 : -0.06));
    const pt = (r: number, zz: number, k: number) => c.clone().addScaledVector(d, r).add(V(0, -droop * k, zz));
    tuft(G, [pt(r0, z[0], 0), pt(r0 + (long - r0) * 0.45, (z[0] + z[1]) / 2 + 3, 0.2), pt(long, z[1], 1)], w, w * 0.55, mats[i % 3], c.clone().add(V(0, 0, z[0] - 30)));
  }
}

/** 犄角：從頭上彎出去，帶一圈圈角紋 */
export function horn(pts: P3[], r: number, color: string, rings = 5): THREE.Group {
  const G = new THREE.Group();
  const m = metal(color, 0.1, 0.42);
  G.add(mesh(limb(pts, [r, r * 0.8, r * 0.5, r * 0.12], 40), m));
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
  const dark = metal(`#${new THREE.Color(color).multiplyScalar(0.7).getHexString()}`, 0.1, 0.5);
  for (let i = 0; i < rings; i++) {
    const t = 0.1 + i * 0.11;
    const ring = mesh(new THREE.TorusGeometry(r * (1 - t * 0.62), r * 0.13, 8, 28), dark);
    ring.position.copy(curve.getPoint(t));
    ring.quaternion.setFromUnitVectors(V(0, 0, 1), curve.getTangent(t));
    G.add(ring);
  }
  return G;
}

/** 三角獸耳：外層毛、內層淺色 */
export function ear(s: number, base: P3, tip: P3, w: number, outer: THREE.Material, inner: THREE.Material): THREE.Group {
  const G = new THREE.Group();
  const b = V(s * base[0], base[1], base[2]);
  const t = V(s * tip[0], tip[1], tip[2]);
  const mid = b.clone().lerp(t, 0.5).add(V(s * w * 0.12, 0, 0));
  const n = () => V(-s * 0.15, 0, 1);
  const shape = { profile: (k: number) => 1 - k ** 1.5 * 0.96 };
  G.add(mesh(sweep([b, mid, t], w, w * 0.36, n, shape), outer));
  const f = V(0, 0, w * 0.3);
  G.add(mesh(sweep([b.clone().lerp(t, 0.08).add(f), mid.clone().lerp(t, 0.02).add(f), b.clone().lerp(t, 0.82).add(V(0, 0, w * 0.12))], w * 0.62, w * 0.12, n, shape), inner));
  return G;
}

/** 獸爪：圓掌加三根爪尖 */
export function paw(at: P3, r: number, m: THREE.Material, claw = '#fff3df'): THREE.Group {
  const G = new THREE.Group();
  G.add(sphere(r, m, [0, r * 0.72, 0], [1.05, 0.78, 1.25]));
  const c = metal(claw, 0.05, 0.35);
  for (const i of [-1, 0, 1]) {
    G.add(sphere(r * 0.4, m, [i * r * 0.58, r * 0.46, r * 0.95], [1, 1, 1.1]));
    G.add(mesh(limb([[i * r * 0.6, r * 0.46, r * 1.2], [i * r * 0.64, r * 0.34, r * 1.48], [i * r * 0.66, r * 0.12, r * 1.6]], [r * 0.16, r * 0.12, r * 0.03], 10, 10), c));
  }
  G.position.set(...at);
  return G;
}

/** 骷髏念珠或玉珠項鍊：沿橢圓垂掛 */
export function necklace(at: P3, rx: number, rz: number, sag: number, color: string, r = 4.2): THREE.Group {
  const G = new THREE.Group();
  const n = Math.round((Math.PI * (rx + rz)) / (r * 2.1));
  const wood = metal(color, 0.05, 0.3);
  const g = gold();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = Math.max(0, Math.cos(a));
    G.add(sphere(i % 5 === 0 ? r * 1.15 : r, i % 5 === 0 ? g : wood, [Math.sin(a) * rx, -sag * f * f, Math.cos(a) * rz]));
  }
  G.position.set(...at);
  return G;
}

/** 頭目的妖冠：鎏金獸角冠，正中一顆血玉 */
export function demonCrown(at: P3, k: number, tilt = 0.12): THREE.Group {
  const G = new THREE.Group();
  const m = gold();
  G.add(mesh(new THREE.TorusGeometry(15, 2.3, 12, 56).rotateX(Math.PI / 2), m));
  G.add(mesh(new THREE.TorusGeometry(15.4, 1, 10, 56).rotateX(Math.PI / 2).translate(0, 4.4, 0), m));
  const n = () => V(0, 0, 1);
  for (const [a, h] of [[0, 27], [-0.62, 20], [0.62, 20], [-1.25, 14], [1.25, 14]] as [number, number][]) {
    const p = (r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r);
    G.add(mesh(sweep([p(15, 1), p(17.5, h * 0.45), p(15.5, h)], 5, 1.7, a ? () => p(1, 0) : n, { profile: tailProfile }), m));
    if (Math.abs(a) < 1) G.add(gem(a ? '#3fb99a' : '#d5263c', [Math.sin(a) * 18.4, a ? 7 : 9, Math.cos(a) * 18.4], a ? [2, 2.6, 1.6] : [3.4, 4.4, 2.4]));
  }
  for (const s of [-1, 1]) G.add(mesh(limb([[s * 14, 1, 2], [s * 25, 4, 3], [s * 29, 15, 2], [s * 24, 26, 0]], [3, 3, 2, 0.4]), m));
  // 冠帶垂珠
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) G.add(sphere(1.7, metal(i % 2 ? '#f3e7c8' : '#d5465a', 0.05, 0.25), [s * 18, -4 - i * 3.8, 7]));
  G.position.set(...at);
  G.rotation.x = tilt;
  G.scale.setScalar(k);
  return G;
}

/** 火焰狀毛束的發光材質 */
export function glowMat(color: string, glow: string, k = 0.55) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, side: THREE.DoubleSide });
  m.emissive.set(glow);
  m.emissiveIntensity = k;
  return m;
}

/** 紅布條：綁在脖子或樹幹上 */
export const cord = (y: number, rx: number, rz: number, r: number, color = '#c8374a') =>
  mesh(tube(Array.from({ length: 40 }, (_, i) => V(Math.sin((i / 40) * Math.PI * 2) * rx, y, Math.cos((i / 40) * Math.PI * 2) * rz)), r, true, 120), cloth(color));

/** 金鈴鐺 */
export function bell(at: P3, r: number): THREE.Group {
  const G = new THREE.Group();
  G.add(sphere(r, gold(), [0, 0, 0]));
  G.add(mesh(new THREE.TorusGeometry(r * 1.02, r * 0.14, 8, 36).rotateX(Math.PI / 2), gold()));
  G.add(sphere(r * 0.26, metal('#3a2418', 0, 0.6), [0, -r * 0.5, r * 0.82]));
  G.position.set(...at);
  return G;
}
