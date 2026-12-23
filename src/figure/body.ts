// 身體、衣裝、法衣、佩飾、鞋、背飾。原點在腰部，y 向上、z 朝向玩家
import * as THREE from 'three';
import type { GearSlot } from '../../packages/game-core/index.ts';
import { shade, type BackId, type OutfitId } from '../components/look.ts';
import type { AvatarId } from '../state/types.ts';
import { clothTexture, flatProfile, limb, surface, sweep, tailProfile, tube, type P3, type Pattern } from './geometry.ts';
import { bead, cloth, gem, gold, mesh, metal, skinMat, sphere } from './materials.ts';
import type { Pose } from './spec.ts';

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

const PROFILE: [number, number][] = [[-3, 16], [4, 15.6], [14, 17.6], [24, 18.6], [31, 16.4], [36, 11], [39.5, 7.6], [46, 6.6]];
function torsoR(y: number) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [y1, r1] = PROFILE[i];
    const [y0, r0] = PROFILE[i - 1];
    if (y <= y1) {
      const t = Math.max(0, (y - y0) / (y1 - y0));
      const k = t * t * (3 - 2 * t);
      return r0 + (r1 - r0) * (0.5 * t + 0.5 * k);
    }
  }
  return 6.6;
}
const torso = (a: number, y: number, off = 0) => {
  const r = torsoR(y);
  return V(Math.sin(a) * (r + off), y, Math.cos(a) * (r * 0.76 + off));
};
const torsoN = (p: THREE.Vector3) => V(p.x, 0, p.z * 1.6).normalize().add(V(0, p.y > 30 ? 0.5 : 0.05, 0)).normalize();

export interface Palette {
  main: THREE.Material;
  plain: THREE.Material;
  inner: THREE.Material;
  dark: THREE.Material;
  accent: THREE.Material;
  trim: THREE.Material;
  white: THREE.Material;
  gold: THREE.Material;
  collar: THREE.Material;
}

/** 法衣決定花紋與配色；沒穿法衣時用自選衣色 */
export function palette(robe: string, robeGear?: string): Palette {
  const light = robe === '#e9e4d8';
  let base = light ? '#f6f1e8' : robe;
  let pattern: Pattern = 'cloud';
  let ink = light ? '#d8b878' : '#e8cf96';
  let ink2 = light ? '#8fc3c4' : shade(robe, 1.0);
  let accent = light ? '#86bfc6' : '#efe6d2';
  let dark = light ? '#5b4f4c' : shade(robe, 0.42);
  let collar = light ? '#5b4a40' : shade(robe, 0.5);
  if (!light) ink2 = mix(robe, '#ffffff', 0.35);
  if (robeGear === 'cloud_robe') [base, pattern, ink, ink2, accent, dark, collar] = ['#e6f4fa', 'wave', '#5ea9d4', '#a6d6ea', '#6fb7d8', '#4a6a86', '#3d6f96'];
  if (robeGear === 'star_robe') [base, pattern, ink, ink2, accent, dark, collar] = ['#3b3277', 'star', '#cbb6ff', '#8f7ce0', '#b9a3ff', '#221d4a', '#221d4a'];
  if (robeGear === 'herb_robe') [base, pattern, ink, ink2, accent, dark, collar] = ['#eef3dc', 'herb', '#4f9a63', '#93c46f', '#6fae72', '#4d5b3c', '#3f6b48'];
  if (robeGear === 'python_scale') [base, pattern, ink, ink2, accent, dark, collar] = ['#c8402c', 'scale', '#7c1d12', '#ee7a4d', '#e8b45a', '#3c1c1a', '#3c1c1a'];
  if (robeGear === 'fox_robe') [base, pattern, ink, ink2, accent, dark, collar] = ['#fbe6ea', 'fox', '#ec8fac', '#f7bfcd', '#e887a4', '#8c4a60', '#b85877'];
  return {
    main: cloth(base, clothTexture(pattern, base, ink, ink2)),
    plain: cloth(base),
    inner: cloth(mix(base, accent, 0.55)),
    dark: cloth(dark),
    accent: cloth(accent),
    trim: metal('#d2a055', 0.75, 0.42),
    white: cloth('#fbf7f0'),
    gold: gold(),
    collar: cloth(collar),
  };
}
function mix(a: string, b: string, t: number) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

/** 掛穗：玉珠＋流蘇 */
function tassel(color: string, at: P3, len = 14): THREE.Group {
  const G = new THREE.Group();
  const m = cloth(color);
  G.add(bead('#e8c477', [0, 0, 0], 1.5));
  G.add(sphere(2, m, [0, -2.8, 0], [1, 0.8, 1]));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    G.add(mesh(tube([V(0, -3, 0), V(Math.cos(a) * 1.5, -6, Math.sin(a) * 1.5), V(Math.cos(a) * 2, -3 - len, Math.sin(a) * 2)], 0.62, false, 10), m));
  }
  G.position.set(...at);
  return G;
}

/** 衣身：交領、腰封、腰帶結 */
function upperBody(p: Palette, outfit: OutfitId, robeGear?: string, neck = true): THREE.Group {
  const G = new THREE.Group();
  G.add(mesh(surface((u, v) => torso(u * Math.PI * 2, -3 + v * 42), 72, 40, (u, v) => [u * 3, v * 1.3]), outfit === 'warrior' ? p.plain : p.main));
  const strap = (pts: [number, number][], w: number, off: number, m: THREE.Material, th = 0.7) =>
    G.add(mesh(sweep(pts.map(([a, y]) => torso(a, y, off)), w, th, torsoN, { profile: flatProfile, seg: 40 }), m));
  // 左襟、右襟：內白外色，右襟壓左襟
  strap([[-1.5, 40], [-0.75, 37], [-0.35, 30], [0.05, 23], [0.2, 19]], 3, 0.1, p.white);
  strap([[1.5, 40], [0.75, 37], [0.35, 30], [-0.05, 23], [-0.16, 20]], 3, 0.5, p.white);
  strap([[-1.9, 39], [-1.0, 35.4], [-0.62, 28], [-0.1, 17], [0.3, 9]], 2.6, 0.7, p.collar);
  strap([[1.9, 39], [1.0, 35.4], [0.62, 28], [0.1, 17], [-0.42, 7]], 2.6, 1.3, p.collar);
  strap([[1.9, 37], [1.16, 33.4], [0.82, 26], [0.27, 15], [-0.28, 5]], 0.55, 1.6, p.trim, 0.8);
  strap([[-1.9, 37], [-1.16, 33.4], [-0.82, 26], [-0.36, 18]], 0.55, 1.1, p.trim, 0.8);
  // 頸
  if (neck) G.add(mesh(limb([[0, 34, -0.5], [0, 47, -0.5]], [6.6, 6]), skinMat()));
  // 腰封
  const belt = (y: number, h: number, off: number, m: THREE.Material) =>
    G.add(mesh(surface((u, v) => torso(u * Math.PI * 2, y + v * h, off + Math.sin(v * Math.PI) * 0.9), 72, 8), m));
  belt(-1, 9, 1.2, p.dark);
  belt(1.6, 3.6, 2.1, p.accent);
  for (const y of [-1, 8]) G.add(mesh(tube(Array.from({ length: 40 }, (_, i) => torso((i / 40) * Math.PI * 2, y, 1.6)), 0.65, true, 120), p.trim));
  // 腰前如意扣
  G.add(sphere(3.4, p.gold, [0, 3.4, 15.4], [1.25, 1, 0.45]));
  G.add(gem('#6cc7c0', [0, 3.4, 17], [2.1, 1.7, 0.9]));
  if (outfit === 'warrior') {
    // 皮革護胸帶與肩甲
    strap([[-1.25, 34], [-0.7, 27], [0, 17], [0.7, 8]], 2.3, 2, cloth('#6a4630'), 0.8);
    G.add(gem('#d9a24e', [-6.6, 24.5, 17], [2, 2, 1]));
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        G.add(mesh(new THREE.SphereGeometry(9.6 - i * 0.4, 30, 14, 0, Math.PI * 2, 0, 1.05).scale(1, 0.8, 1).rotateZ(-s * (0.5 + i * 0.34)).translate(s * (14.5 + i * 2), 28.5 - i * 3, 0), i % 2 ? p.gold : p.dark));
  } else if (outfit === 'immortal') {
    // 雲肩
    const cape = (a: number, v: number, off = 0) => {
      const s = 1 + 0.13 * Math.cos(a * 4);
      const r = 8 + v * 13 * s + off;
      return V(Math.sin(a) * r, 38.5 - v * v * 9.5 * s + off * 0.6, Math.cos(a) * r * 0.82);
    };
    G.add(mesh(surface((u, v) => cape(u * Math.PI * 2, v), 96, 14, (u, v) => [u * 3, v * 0.6]), p.inner));
    G.add(mesh(tube(Array.from({ length: 64 }, (_, i) => cape((i / 64) * Math.PI * 2, 1, 0.2)), 0.8, true, 200), p.trim));
    for (let i = -1; i <= 1; i++) {
      const q = cape(i * (Math.PI / 2), 1, 0.4);
      G.add(tassel('#7fc4c6', [q.x, q.y - 1, q.z + (i === 0 ? 1 : 0)], 5));
    }
  } else {
    // 肩上的雲紋金飾
    for (const s of [-1, 1]) {
      const curl = Array.from({ length: 20 }, (_, i) => {
        const t = i / 19;
        const R = 4.6 * (1 - t * 0.82);
        return V(s * (13 + Math.cos(t * 7 + 1) * R), 31.5 - Math.abs(Math.cos(t * 7 + 1)) * 0.8, 8.6 + Math.sin(t * 7 + 1) * R * 0.8).add(V(s * 0.8, 1.2, 1.6));
      });
      G.add(mesh(tube(curl, 0.75), p.trim));
    }
  }
  if (robeGear === 'fox_robe') {
    // 狐裘毛領
    const fur = cloth('#fffaf8');
    for (let i = 0; i < 26; i++) {
      const a = -2.7 + (i / 25) * 5.4;
      const f = Math.abs(a) < 0.5 ? 0.5 - Math.abs(a) : 0;
      const q = torso(a, 35 - f * 14, 3.4);
      G.add(sphere(4.6 + (i % 3) * 0.7, fur, [q.x, q.y, q.z], [1, 0.9, 0.9]));
    }
  }
  if (robeGear === 'python_scale') {
    // 護心鏡
    G.add(mesh(new THREE.CylinderGeometry(6.4, 7, 2, 40).rotateX(Math.PI / 2).translate(0, 20.5, 15.4), p.gold));
    G.add(sphere(4.8, metal('#f0dcae', 1, 0.15), [0, 20.5, 16.2], [1, 1, 0.3]));
  }
  return G;
}

/** 袖子：窄肩寬口，袖口金邊，露出白色內袖 */
function sleeve(p: Palette, outfit: OutfitId, pts: P3[], wide: number): THREE.Group {
  const G = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => V(...q)), false, 'centripetal');
  const w = outfit === 'warrior' ? 0.62 : outfit === 'immortal' ? 1.35 : 1;
  const rad = (t: number) => 7.6 + (wide * w - 7.6) * t ** 1.6;
  const at = (a: number, t: number, off = 0) => {
    const c = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    // 袖口往下垂
    const down = V(0, -1, 0);
    down.addScaledVector(tan, -down.dot(tan)).normalize();
    const side = new THREE.Vector3().crossVectors(tan, down).normalize();
    const r = rad(t) + off;
    const d = Math.cos(a);
    const drop = d > 0 ? 1 + 0.5 * t * w : 1 - 0.1 * t;
    const fold = 1 + 0.045 * Math.sin(a * 5 + t * 5) * t;
    return c.addScaledVector(down, d * r * drop * fold).addScaledVector(side, Math.sin(a) * r * 0.8 * fold).addScaledVector(tan, d > 0 ? d * t ** 3 * 2.2 * w : 0);
  };
  G.add(mesh(surface((u, v) => at(u * Math.PI * 2, v), 48, 30, (u, v) => [u * 1.4, v * 0.9]), outfit === 'warrior' ? p.plain : p.main));
  G.add(sphere(7.7, outfit === 'warrior' ? p.plain : p.main, pts[0]));
  const ringAt = (t: number, off: number, r: number, m: THREE.Material) =>
    G.add(mesh(tube(Array.from({ length: 36 }, (_, i) => at((i / 36) * Math.PI * 2, t, off)), r, true, 100), m));
  if (outfit === 'warrior') {
    // 護腕
    G.add(mesh(surface((u, v) => at(u * Math.PI * 2, 0.62 + v * 0.4, 0.9), 40, 6), cloth('#6a4630')));
    ringAt(0.64, 1.1, 0.8, p.trim);
    ringAt(0.82, 1.1, 0.6, p.trim);
    ringAt(1, 1.1, 0.9, p.trim);
  } else {
    G.add(mesh(surface((u, v) => at(u * Math.PI * 2, 0.86 + v * 0.14, 0.45), 48, 5), p.collar));
    ringAt(0.86, 0.6, 0.6, p.trim);
    ringAt(1, 0.4, 0.85, p.trim);
    G.add(mesh(surface((u, v) => at(u * Math.PI * 2, 0.75 + v * 0.27, -2.8), 40, 8), p.white));
  }
  return G;
}

/** 手：小圓掌與四指 */
function hand(at: P3, rot: P3, fist = false): THREE.Group {
  const G = new THREE.Group();
  const s = skinMat();
  G.add(sphere(4.4, s, [0, 0, 0], [1, 0.72, 1.1]));
  for (let i = 0; i < 4; i++) {
    const x = -3 + i * 2;
    G.add(mesh(fist ? limb([[x, 0.6, 3], [x, 0.4, 6], [x, -3, 5.4], [x, -3.6, 2.4]], [1.4, 1.5, 1.4, 1.2], 14, 12) : limb([[x, 0, 3], [x * 0.95, 0.2, 6], [x * 0.85, -0.4, 9]], [1.45, 1.4, 1.1], 12, 12), s));
  }
  G.add(mesh(limb([[-3.6, 0, 0], [-5, 0.6, 3], [-3.8, 0.8, 5.6]], [1.5, 1.5, 1.2], 12, 12), s));
  G.position.set(...at);
  G.rotation.set(...rot);
  return G;
}

function shoe(kind: string | undefined, p: Palette): THREE.Group {
  const G = new THREE.Group();
  const cloud = kind === 'cloud_boots';
  const flame = kind === 'flame_boots';
  const m = cloud ? cloth('#eef8ff') : flame ? cloth('#b93422') : cloth('#f4efe6');
  const t = cloud ? metal('#7fc3e6', 0.5, 0.3) : p.trim;
  G.add(mesh(limb([[0, 4.6, -6], [0, 4.4, 1], [0, 4.2, 8], [0, 5.6, 13.6]], [4.6, 5.4, 5, 2.6]), m));
  G.add(mesh(limb([[0, 1, -2.4], [0, 15, -3]], [5.4, 6]), m));
  G.add(mesh(limb([[0, 0.4, -6], [0, 0.4, 2], [0, 1.6, 11]], [3.8, 4.8, 3]), cloud ? cloth('#9fd2ee') : cloth('#3a2d2b')));
  G.add(mesh(new THREE.TorusGeometry(6, 0.9, 10, 36).rotateX(Math.PI / 2).translate(0, 13.6, -3), t));
  G.add(mesh(sweep([V(0, 9, 3.6), V(0, 8, 8), V(0, 7.6, 12)], 1, 0.7, () => V(0, 1, 0.3), { profile: tailProfile }), t));
  if (cloud || flame)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        G.add(cloud
          ? sphere(3 - i * 0.6, cloth('#ffffff'), [s * (5.4 + i * 1.4), 5 + i * 2.6, -4 - i * 2.6])
          : mesh(sweep([V(s * 5, 4 + i * 3, -2), V(s * 8, 8 + i * 3, -6), V(s * 8, 14 + i * 3, -9)], 2.4, 1, () => V(s, 0, 0.3), { profile: tailProfile }), metal(i % 2 ? '#ffd257' : '#f28b30', 0.2, 0.4)));
  return G;
}

function waistGear(id: string, x: number, z: number): THREE.Group {
  const G = new THREE.Group();
  G.add(mesh(tube([V(0, 4, 0), V(0, -4, 1)], 0.6, false, 6), cloth('#b8433f')));
  if (id === 'warm_jade') {
    const jade = metal('#7fd6b4', 0.1, 0.15);
    jade.emissive.set('#5fcf9f');
    jade.emissiveIntensity = 0.15;
    G.add(mesh(new THREE.TorusGeometry(4.6, 2, 14, 40).scale(1, 1, 0.6).translate(0, -10, 1.6), jade));
    G.add(tassel('#c8374a', [0, -17.4, 1.6], 9));
  } else if (id === 'cosmos_bag') {
    const m = cloth('#8d4a37', clothTexture('cloud', '#8d4a37', '#e9c878', '#c98a4b'));
    G.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve([[0.01, -19], [6, -18.4], [8.6, -13], [7, -7], [3, -4.4], [4.8, -1], [4, 0]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(40), 40), m));
    G.add(mesh(new THREE.TorusGeometry(3.4, 1.1, 10, 30).rotateX(Math.PI / 2).translate(0, -4.4, 0), gold()));
    G.add(tassel('#e0b050', [0, -6, 8], 5));
  } else {
    // 夜明符
    const S = document.createElement('canvas');
    S.width = 128;
    S.height = 224;
    const g = S.getContext('2d')!;
    g.fillStyle = '#f7e7a9';
    g.fillRect(0, 0, 128, 224);
    g.strokeStyle = '#7b4fc0';
    g.lineWidth = 6;
    g.strokeRect(9, 9, 110, 206);
    drawRune(g, 64, 112, 1.05, '#7b3fb8');
    const t = new THREE.CanvasTexture(S);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#b69bff', emissiveIntensity: 0.12 });
    G.add(mesh(new THREE.BoxGeometry(9.6, 16.8, 0.8).translate(0, -12, 1.8), m));
    G.add(bead('#b9a3ff', [0, -3, 1.6], 1.8));
    G.add(tassel('#8e6bd8', [0, -21.6, 1.8], 6));
  }
  G.position.set(x, 0, z);
  return G;
}

/** 符文筆畫（原創的裝飾線條） */
function drawRune(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = color;
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-26, -74);
  g.lineTo(26, -74);
  g.moveTo(0, -84);
  g.bezierCurveTo(-34, -50, 34, -44, 0, -22);
  g.bezierCurveTo(-36, -4, 36, 6, 0, 28);
  g.bezierCurveTo(-26, 44, 22, 56, 2, 80);
  g.moveTo(-30, 2);
  g.lineTo(30, -6);
  g.stroke();
  g.beginPath();
  g.arc(0, -48, 8, 0, 7);
  g.stroke();
  g.restore();
}

/** 古劍：鏤空劍格、纏繩劍柄、劍穗；sheath 為劍鞘 */
export function buildSword(sheath: boolean): THREE.Group {
  const G = new THREE.Group();
  const au = gold();
  if (sheath) {
    G.add(mesh(new THREE.CylinderGeometry(3.6, 3, 74, 30).scale(1, 1, 0.55).translate(0, -40, 0), metal('#4a3a38', 0.3, 0.45)));
    for (const [y, h] of [[-7, 7], [-30, 5], [-73, 9]]) G.add(mesh(new THREE.CylinderGeometry(4.3, 4.1, h, 30).scale(1, 1, 0.62).translate(0, y, 0), au));
    G.add(sphere(3.6, au, [0, -78, 0], [1, 0.8, 0.6]));
  } else {
    const steel = metal('#e4eef4', 1, 0.16);
    const s = new THREE.Shape();
    s.moveTo(-3, 0);
    s.lineTo(-2.5, -56);
    s.lineTo(0, -66);
    s.lineTo(2.5, -56);
    s.lineTo(3, 0);
    G.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.8, bevelSegments: 2 }).translate(0, 0, -0.15), steel));
    G.add(mesh(limb([[0, -2, 1.1], [0, -50, 1.1]], [0.6, 0.35], 10, 8), metal('#8fd8d0', 0.3, 0.2)));
  }
  // 劍格：兩側雲頭
  G.add(sphere(4.4, au, [0, 1.6, 0], [1.2, 0.75, 0.8]));
  for (const x of [-1, 1]) {
    const curl = Array.from({ length: 20 }, (_, i) => {
      const t = i / 19;
      const R = 4.6 * (1 - t * 0.8);
      return V(x * (7 + Math.cos(t * 7 + 3) * R), 1.4 + Math.sin(t * 7 + 3) * R, 0);
    });
    G.add(mesh(tube(curl, 1.15), au));
  }
  G.add(gem('#62c9c4', [0, 1.6, 3.2], [2, 2, 1.2]));
  G.add(mesh(new THREE.CylinderGeometry(1.9, 2.1, 17, 20).translate(0, 12, 0), cloth('#3d2f33')));
  for (let i = 0; i < 6; i++) G.add(mesh(new THREE.TorusGeometry(2.15, 0.42, 8, 20).rotateX(Math.PI / 2 + 0.25).translate(0, 6 + i * 2.5, 0), au));
  G.add(sphere(3.3, au, [0, 22, 0], [1, 0.85, 0.85]));
  G.add(mesh(new THREE.TorusGeometry(2, 0.6, 8, 20).translate(0, 25.6, 0), au));
  return G;
}

function backItem(id: BackId, pose: Pose): THREE.Group {
  const G = new THREE.Group();
  if (id === 'sword') {
    const s = buildSword(true);
    s.scale.setScalar(1.12);
    const t = tassel('#4fb3c4', [0, 27, 1.4], 16);
    s.add(t);
    s.position.set(-27, 34, -17);
    s.rotation.set(-0.08, 0, 0.82);
    t.rotation.z = -0.82;
    G.add(s);
    G.add(mesh(sweep([V(-15, 32, -8), V(-13, 33.5, 6), V(-5, 25, 15.6), V(8, 13, 15.6), V(16, 6, 6)], 1.7, 0.8, torsoN, { profile: flatProfile }), cloth('#6b9fae')));
  }
  if (id === 'umbrella') {
    const U = new THREE.Group();
    const n = 16;
    const paper = clothTexture('fox', '#f5e4d0', '#d86a6a', '#ec9d90');
    U.add(mesh(surface((u, v) => {
      const a = u * Math.PI * 2;
      const rib = Math.abs(Math.cos((a * n) / 2)) * 0.05;
      const r = v * 58 * (1 - rib * v + 0.02);
      return V(Math.sin(a) * r, 20 - v ** 1.7 * 23 - rib * 10 * v, Math.cos(a) * r);
    }, 160, 20, (u, v) => [0.5 + Math.sin(u * Math.PI * 2) * v * 0.9, 0.5 + Math.cos(u * Math.PI * 2) * v * 0.9]), cloth('#fff', paper)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      const q = (v: number) => V(Math.sin(a) * v * 57, 19 - v ** 1.7 * 23.6, Math.cos(a) * v * 57);
      U.add(mesh(tube([q(0.05), q(0.35), q(0.7), q(1)], 0.6, false, 20), cloth('#a4532f')));
    }
    U.add(mesh(new THREE.TorusGeometry(57, 1, 8, 120).rotateX(Math.PI / 2).translate(0, -2.6, 0), cloth('#c8483f')));
    U.add(mesh(new THREE.CylinderGeometry(1.5, 1.5, 96, 14).translate(0, -20, 0), cloth('#6b3f2a')));
    U.add(sphere(3, gold(), [0, 24, 0]));
    U.add(tassel('#c8374a', [0, -68, 0], 12));
    // 斜倚在背後，傘面像一輪花月襯在頭後
    U.scale.setScalar(pose === 'sit' ? 1 : 0.95);
    U.position.set(20, 58, -34);
    U.rotation.set(1.05, 0, -0.42);
    G.add(U);
  }
  if (id === 'ribbon') {
    const m = cloth('#a9dce0', clothTexture('wave', '#b5e2e4', '#ffffff', '#8accd2'));
    m.transparent = true;
    m.opacity = 0.93;
    // 從兩臂向後飄起，在頭後成弧
    const arc = [V(-36, 2, 14), V(-47, 12, 2), V(-58, 40, -18), V(-46, 82, -30), V(0, 108, -34), V(46, 82, -30), V(58, 40, -18), V(47, 12, 2), V(36, 2, 14)];
    G.add(mesh(sweep(arc, 5.4, 0.5, (q) => V(q.x, q.y - 40, 26).normalize(), { profile: (t) => 0.8 + 0.25 * Math.sin(t * 19), thickProfile: flatProfile, seg: 90 }), m));
    for (const s of [-1, 1])
      G.add(mesh(sweep([V(s * 36, 2, 14), V(s * 45, -8, 16), V(s * 54, -14, 10), V(s * 62, -6, 4), V(s * 74, -12, 2)], 5.4, 0.5, () => V(0, 0.5, 1), { profile: (t) => 0.85 + 0.2 * Math.sin(t * 9), thickProfile: flatProfile, seg: 50 }), m));
  }
  return G;
}

/** 持兵器的右臂（單獨一層，出招時旋轉） */
export function buildArm(p: Palette, outfit: OutfitId, avatar: AvatarId): THREE.Group {
  const G = new THREE.Group();
  G.add(sleeve(p, outfit, [[14, 30, 1], [27, 24, 9], [38, 13, 16]], 11));
  G.add(hand([43, 9.6, 19], [0.35, 0.9, 0.2], true));
  if (avatar === 'talisman') {
    const t = buildTalisman();
    t.position.set(46, 24, 23);
    t.rotation.set(0, 0.1, -0.25);
    t.scale.setScalar(1.15);
    G.add(t);
  } else {
    const s = buildSword(false);
    s.scale.setScalar(1.02);
    s.position.set(45.5, 22, 23);
    s.rotation.set(0.12, 0.15, Math.PI - 0.2);
    G.add(s);
    G.add(tassel('#4fb3c4', [43, -5.6, 23], 13));
  }
  return G;
}

export function buildTalisman(): THREE.Group {
  const G = new THREE.Group();
  const S = document.createElement('canvas');
  S.width = 128;
  S.height = 256;
  const g = S.getContext('2d')!;
  g.fillStyle = '#f4d679';
  g.fillRect(0, 0, 128, 256);
  g.strokeStyle = '#c0392b';
  g.lineWidth = 5;
  g.strokeRect(9, 9, 110, 238);
  drawRune(g, 64, 128, 1.2, '#c0392b');
  const t = new THREE.CanvasTexture(S);
  t.colorSpace = THREE.SRGBColorSpace;
  const bend = surface((u, v) => V((u - 0.5) * 17, (0.5 - v) * 34, Math.sin(v * 3 + 0.4) * 2 + Math.cos((u - 0.5) * 2)), 12, 24);
  G.add(mesh(bend, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, side: THREE.DoubleSide, emissive: '#ffb84a', emissiveIntensity: 0.12 })));
  return G;
}

export function buildBody(o: { pose: Pose; robe: string; outfit: OutfitId; back: BackId; gear: Partial<Record<GearSlot, string>>; mannequin?: boolean }): THREE.Group {
  const G = new THREE.Group();
  const p = palette(o.robe, o.gear.robe);
  const { outfit, pose } = o;
  G.add(upperBody(p, outfit, o.gear.robe, !o.mannequin));
  if (o.back !== 'none') G.add(backItem(o.back, pose));

  if (pose === 'sit') {
    for (const s of [-1, 1]) {
      const pts: P3[] = outfit === 'warrior' ? [[s * 15, 30, 0], [s * 27, 15, 5], [s * 21, 1, 17], [s * 9, -5, 23]] : [[s * 14.5, 30, 0], [s * 28, 15, 5], [s * 25, 2, 15], [s * 13, -3, 22]];
      G.add(sleeve(p, outfit, pts, 11.5));
    }
    // 結印的手：疊放在丹田前
    G.add(hand([-5.6, -4.6, 28.5], [0.05, 1.35, 0.1]));
    G.add(hand([5.6, -2.6, 29.5], [0.05, -1.35, -0.1]));
    // 盤腿
    for (const s of [-1, 1]) {
      const z = s > 0 ? 3 : 0;
      G.add(mesh(limb([[s * 8, -10, 0], [s * 28, -14, 8], [s * 39, -19, 15]], [12, 12.4, 10.5]), p.dark));
      G.add(mesh(limb([[s * 39, -19, 15], [s * 24, -20, 25 + z], [s * 4, -20.5, 28 + z]], [10.4, 9, 6.6]), p.dark));
      const f = shoe(o.gear.feet, p);
      f.scale.setScalar(0.82);
      f.position.set(s * 14, -25.5, 30 + z);
      f.rotation.set(0.05, s * 0.75, 0);
      G.add(f);
    }
    // 衣襬：從腰部向後鋪開，前面分衩
    const hem = (a: number, v: number, off = 0) => {
      const q = v * (Math.PI / 2);
      const side = Math.abs(Math.sin(a));
      const rx = 16.5 + (30 + side * 6) * Math.sin(q);
      const rz = 13 + (Math.cos(a) > 0 ? 24 : 20) * Math.sin(q);
      const fold = Math.sin(a * 11) * 1.5 * v * v;
      return V(Math.sin(a) * (rx + fold + off), 1 - (1 - Math.cos(q)) * 27 + off * 0.4 + (side > 0.5 ? 1.5 * v : 0), Math.cos(a) * (rz + fold + off));
    };
    const op = 0.98;
    const ang = (u: number) => op + u * (Math.PI * 2 - op * 2);
    G.add(mesh(surface((u, v) => hem(ang(u), v), 180, 36, (u, v) => [u * 4, v * 1.3]), p.main));
    G.add(mesh(tube([...Array.from({ length: 12 }, (_, i) => hem(op, i / 12, 0.2)), ...Array.from({ length: 90 }, (_, i) => hem(ang(i / 89), 1, 0.2)), ...Array.from({ length: 12 }, (_, i) => hem(-op, 1 - (i + 1) / 12, 0.2))], 1, false, 420), p.trim));
    // 前垂的蔽膝
    const flap = (x: number, v: number, off = 0) => {
      const w = 7 + v * 3.5;
      const y = v < 0.62 ? -5 - v * 12 : -12.4 - (v - 0.62) * 42;
      return V(x * w, y, 14.5 + Math.min(v / 0.62, 1) * 23 + off + Math.cos(x * 1.2) * 1.4);
    };
    G.add(mesh(surface((u, v) => flap(u * 2 - 1, v), 16, 40, (u, v) => [u * 0.7, v * 1.2]), p.inner));
    G.add(mesh(tube([...Array.from({ length: 14 }, (_, i) => flap(-1, i / 14, 0.2)), ...Array.from({ length: 9 }, (_, i) => flap(-1 + i / 4, 1, 0.2)), ...Array.from({ length: 14 }, (_, i) => flap(1, 1 - (i + 1) / 14, 0.2))], 0.75, false, 160), p.trim));
    if (o.gear.waist) {
      // 坐姿時佩飾垂在膝前
      const w = waistGear(o.gear.waist, 27, 38);
      w.position.y = -5;
      w.scale.setScalar(0.92);
      G.add(w);
    }
  } else {
    if (!o.mannequin) {
      for (const s of [-1, 1]) {
        G.add(mesh(limb([[s * 7, -8, 0], [s * 11, -24, 1], [s * 12, -39, 1], [s * 11.5, -46, 0]], [10, 12, 10, 6]), p.dark));
        const f = shoe(o.gear.feet, p);
        f.position.set(s * 11.5, -57, 1);
        f.rotation.y = s * 0.32;
        G.add(f);
      }
      G.add(sleeve(p, outfit, [[-14, 30, 1], [-24, 18, 6], [-27, 6, 14]], 11));
      G.add(hand([-28, 0.6, 18], [0.9, 0.35, 0]));
    } else for (const s of [-1, 1]) G.add(sleeve(p, outfit, [[s * 14, 30, 0], [s * 28, 17, 2], [s * 37, 3, 4]], 11.5));
    const len = outfit === 'warrior' ? 22 : outfit === 'immortal' ? 45 : 36;
    const skirt = (a: number, v: number, off = 0) => {
      const r = 16.4 + (outfit === 'warrior' ? 10 : 17) * v ** 0.8;
      const fold = Math.sin(a * 9) * 1.5 * v;
      const sway = pose === 'fight' ? -5 * v * v : 0;
      return V(Math.sin(a) * (r + fold + off) + sway, 0 - v * len + Math.cos(a * 2) * v * 1.5, Math.cos(a) * (r * 0.8 + fold + off));
    };
    // 內層百褶
    G.add(mesh(surface((u, v) => {
      const a = u * Math.PI * 2;
      const q = skirt(a, v * 0.94, -2.4);
      const k = 1 + Math.sin(a * 26) * 0.03 * v;
      return V(q.x * k, q.y, q.z * k);
    }, 260, 20), p.inner));
    const op = 0.42;
    const ang = (u: number) => op + u * (Math.PI * 2 - op * 2);
    G.add(mesh(surface((u, v) => skirt(ang(u), v), 180, 30, (u, v) => [u * 4, v * 1.2]), p.main));
    G.add(mesh(tube([...Array.from({ length: 10 }, (_, i) => skirt(op, i / 10, 0.2)), ...Array.from({ length: 90 }, (_, i) => skirt(ang(i / 89), 1, 0.2)), ...Array.from({ length: 10 }, (_, i) => skirt(-op, 1 - (i + 1) / 10, 0.2))], 0.95, false, 420), p.trim));
    // 腰帶垂結
    for (const [x, l, r] of [[-2.4, 24, -0.08], [2.8, 28, 0.1]])
      G.add(mesh(sweep([V(x * 0.4, 2, 17), V(x, -10, 21), V(x + r * 40, -l, 24)], 2.6, 0.7, () => V(0, 0.2, 1), { profile: (t) => 0.7 + 0.5 * t }), p.accent));
    if (o.gear.waist && !o.mannequin) G.add(waistGear(o.gear.waist, 13, 18));
  }
  // 腰帶花結
  if (!o.gear.waist || pose === 'fight')
    for (const s of [-1, 1]) G.add(mesh(sweep([V(0, 1, 17), V(s * 5, 4, 18.4), V(s * 8.4, 0.6, 17.6), V(s * 4, -2.4, 18), V(0, 0.4, 17.6)], 1.7, 0.8, () => V(0, 0.2, 1), { profile: flatProfile }), p.accent));
  return G;
}

/** 坐墊：織錦蒲團 */
export function buildCushion(): THREE.Group {
  const G = new THREE.Group();
  const red = cloth('#9a3b34', clothTexture('cloud', '#9c3f36', '#e3b767', '#c9705a'));
  G.add(mesh(new THREE.LatheGeometry(Array.from({ length: 30 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 29) * Math.PI;
    return new THREE.Vector2(Math.max(0.01, 46 + Math.cos(a) * 8) * (i === 0 || i === 29 ? 0 : 1), Math.sin(a) * 6.4);
  }), 80).scale(1, 1, 0.8), red));
  for (const y of [-3.6, 3.6]) G.add(mesh(new THREE.TorusGeometry(52.4, 0.9, 8, 120).rotateX(Math.PI / 2).scale(1, 1, 0.8).translate(0, y, 0), gold()));
  return G;
}

export { backItem as buildBack, shoe as buildShoe, waistGear as buildWaist, tassel };
