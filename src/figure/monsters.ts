// 妖物造型：降妖的 8 種妖物（含頭目版本）與 6 隻秘境首領。
// 腳底在 y=0、面向 z，最後整隻轉向畫面左邊的修士。
import * as THREE from 'three';
import { buildTalisman } from './body.ts';
import { clothTexture, limb, rng, surface, sweep, tailProfile, tube, type P3 } from './geometry.ts';
import { cloth, gem, gold, mesh, metal, sphere } from './materials.ts';
import { V, bell, cord, demonCrown, ear, egg, faceOn, fur, glowMat, horn, necklace, paw, ruff, skinMesh, tuft, type FaceOpt, type Mood, type Skin } from './monsterParts.ts';

interface Ctx {
  boss: boolean;
  mood: Mood;
  /** 吃痛時手臂抬高的程度（0 或 1） */
  up: number;
}
type Iris = FaceOpt['iris'];
/** 頭目一律是赤金色的眼睛 */
const RED: Iris = ['#4a0a12', '#d8322f', '#ffb347'];

const at = <T extends THREE.Object3D>(o: T, p: P3, r: P3 = [0, 0, 0]): T => {
  o.position.set(...p);
  o.rotation.set(...r);
  return o;
};
const front = () => V(0, 0.15, 1);
const shiny = (color: string, glow = 0.12) => {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  m.emissive.set(color);
  m.emissiveIntensity = glow;
  return m;
};
const leaf = (pts: THREE.Vector3[], w: number, m: THREE.Material, n = front) => mesh(sweep(pts, w, 0.8, n, { profile: tailProfile, ridge: 0.4 }), m);

// ───── 泥靈：頂著荷葉的泥團子 ─────
function slime({ boss, mood, up }: Ctx) {
  const G = new THREE.Group();
  const body: Skin = (a, v, k = 1) => {
    // 圓滾滾的麻糬形，底部攤開一圈
    const th = v * 2.15;
    const flare = 10 * v ** 9 * (1 + 0.5 * Math.sin(a * 5 + 1));
    const r = (62 * Math.sin(th) ** 0.9 * (1 + 0.015 * Math.sin(a * 3 + 1)) + 6 * v * v + flare) * k;
    return V(Math.sin(a) * r, 40 + (Math.cos(th) > 0 ? 62 : 68) * Math.cos(th) * k, Math.cos(a) * r * 0.88);
  };
  const m = shiny(boss ? '#4fae7c' : '#86cf7c', 0.2);
  G.add(skinMesh(body, m));
  G.add(faceOn(body, { eyeX: 19, eyeY: -4, r: 9.4, iris: boss ? RED : ['#173c2c', '#3f9a5a', '#d6f59a'], brow: '#2f6b3d', mouthY: 14, mouth: boss ? 'fangs' : 'grin', mouthW: 9.5, blush: '#f0787088' }, mood, 48));
  // 小短手
  for (const s of [-1, 1]) G.add(mesh(limb([[s * 50, 34, 20], [s * 66, 32 + up * 14, 26], [s * 73, 40 + up * 26, 28]], [11, 10, 8.5]), m));
  // 泥巴
  const mud = cloth('#7a5a3a');
  for (const [a, r, k] of [[-0.9, 74, 9], [-0.3, 72, 6], [0.5, 75, 8], [1.1, 74, 10], [1.7, 70, 7]]) G.add(sphere(k, mud, [Math.sin(a) * r, 3, Math.cos(a) * r * 0.8], [1.5, 0.55, 1.2]));
  for (const [x, z] of [[-60, 42], [52, 50]]) G.add(sphere(6, m, [x, 5, z], [1.2, 0.9, 1.1]));
  if (!boss) {
    // 荷葉帽
    const L = new THREE.Group();
    const pad = (a: number, v: number, off = 0) => {
      const r = 40 * v * (1 + 0.05 * Math.sin(a * 7));
      return V(Math.sin(a) * r, 8 - 15 * v * v + 3.4 * v ** 3 * Math.sin(a * 7) + off, Math.cos(a) * r);
    };
    L.add(mesh(surface((u, v) => pad(u * Math.PI * 2, v), 120, 20), cloth('#3f9558')));
    for (let i = 0; i < 9; i++) L.add(mesh(tube([0.1, 0.4, 0.7, 0.94].map((v) => pad((i / 9) * Math.PI * 2 + 0.2, v, 0.5)), 0.8, false, 20), cloth('#7cc47c')));
    L.add(mesh(limb([[0, 7, 0], [3, 16, 0], [11, 22, 0]], [2.6, 2, 2.4]), cloth('#2f7444')));
    for (const [x, z, r] of [[-16, 18, 4], [-9, 25, 2.4], [20, 12, 3]]) L.add(sphere(r, metal('#d9f4ff', 0.1, 0.08), [x, 7, z], [1, 0.7, 1]));
    G.add(at(L, [2, 101, 2], [0.16, 0, -0.1]));
  }
  return { G, crown: [0, 95, 4] as P3, k: 1.4 };
}

// ───── 蝠妖 ─────
function bat({ boss, mood, up }: Ctx, king = false) {
  const G = new THREE.Group();
  const col = king ? '#5f45a8' : boss ? '#b8506e' : '#8d70cf';
  const f = fur(col);
  const cy = 92;
  const head = egg(41, 38, 36, { cheek: 0.06 });
  const H = at(new THREE.Group(), [0, cy, 0]);
  H.add(skinMesh(head, f[0]));
  H.add(faceOn(head, {
    eyeX: 15, eyeY: -2, r: 9, iris: boss || king ? RED : ['#5a2a08', '#e09a1f', '#fff08a'], brow: boss ? '#4a1630' : '#33205e', mouthY: 12, mouth: 'fangs', mouthW: 8, blush: '#ff7f9a77',
    under: (g) => {
      const b = g.createRadialGradient(0, 14, 4, 0, 14, 25);
      const [hi, lo] = boss ? ['#ffe6e2', '#fbc4cc'] : ['#e6d8ff', '#d6c4fb'];
      b.addColorStop(0, hi);
      b.addColorStop(0.7, `${lo}cc`);
      b.addColorStop(1, `${lo}00`);
      g.fillStyle = b;
      g.fillRect(-32, -14, 64, 58);
      g.fillStyle = '#4a2b52';
      g.beginPath();
      g.ellipse(0, 6, 3.2, 2.2, 0, 0, 7);
      g.fill();
    },
  }, mood));
  for (const s of [-1, 1]) H.add(ear(s, [20, 26, 2], [40, 72, -4], 17, f[0], cloth('#f0a9bd')));
  // 頭頂與兩頰的毛
  const c = V(0, 0, -8);
  for (const [x, w] of [[-9, 6], [0, 7.5], [9, 6]]) tuft(H, [V(x * 0.6, 33, 14), V(x, 42, 18), V(x * 1.7 - 5, 46, 27)], w, 3.6, f[1], c);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) tuft(H, [V(s * 34, 4 - i * 9, 12), V(s * 44, -2 - i * 10, 14), V(s * 50, -10 - i * 9, 15)], 7, 4, f[i], c);
  G.add(H);
  // 胸毛與小腳
  ruff(G, [0, cy - 30, 0], 2.0, 4.28, 9, 4, 27, [26, 25], 7, fur('#efe6ff'));
  for (const s of [-1, 1]) G.add(at(paw([0, 0, 0], 8, f[1]), [s * 15, cy - 54, 12], [0.3, 0, 0]));
  // 翅膀：指骨撐開的翼膜，邊緣內凹
  const membrane = cloth(king ? '#8c2f55' : boss ? '#4a2348' : '#5a3f9c');
  for (const s of [-1, 1]) {
    const lift = up * -26;
    const root = V(s * 30, cy + 2, -12);
    const wrist = V(s * 58, cy + 40 + lift, -14);
    const tips = [V(s * 93, cy + 52 + lift, -8), V(s * 97, cy + 8 + lift, -2), V(s * 78, cy - 28 + lift * 0.6, 0), V(s * 34, cy - 22, -8)];
    const edge = (u: number) => {
      const x = u * 3;
      const i = Math.min(2, Math.floor(x));
      const t = x - i;
      return tips[i].clone().lerp(tips[i + 1], t).lerp(root.clone().lerp(wrist, 0.5), 0.26 * Math.sin(t * Math.PI));
    };
    const top = (u: number) => (u < 0.4 ? wrist.clone().lerp(root, u / 0.4) : root.clone());
    G.add(mesh(surface((u, v) => top(u).lerp(edge(u), v).add(V(0, 0, 7 * Math.sin(v * Math.PI) * (0.5 + 0.5 * Math.cos(u * 18)))), 72, 20), membrane));
    const bone = (a: THREE.Vector3, b: THREE.Vector3, r: number) => G.add(mesh(limb([[a.x, a.y, a.z + 2], [(a.x + b.x) / 2, (a.y + b.y) / 2 + 3, (a.z + b.z) / 2 + 4], [b.x, b.y, b.z + 2]], [r, r * 0.8, r * 0.4]), f[1]));
    bone(root, wrist, 5);
    for (const t of tips.slice(0, 3)) bone(wrist, t, 3.4);
    G.add(mesh(limb([[wrist.x, wrist.y, wrist.z], [wrist.x + s * 2, wrist.y + 9, wrist.z + 5], [wrist.x - s * 3, wrist.y + 14, wrist.z + 9]], [3, 2, 0.4]), metal('#fff0d6', 0.05, 0.35)));
  }
  if (king) G.add(necklace([0, cy - 24, 4], 29, 30, 13, '#6b2030', 4));
  else {
    G.add(at(cord(0, 30, 28, 2.4), [0, cy - 27, 2], [0.2, 0, 0]));
    G.add(bell([0, cy - 40, 33], 7));
  }
  return { G, crown: [0, cy + 36, 3] as P3, k: 1.1 };
}

// ───── 山魈：長角的山中猴怪，赤鼻藍頰 ─────
function imp({ boss, mood, up }: Ctx) {
  const G = new THREE.Group();
  const f = fur('#d9793a');
  const mane = fur(boss ? '#4a2a35' : '#f4dfba');
  G.add(mesh(limb([[0, 14, 0], [0, 36, 1], [0, 60, 0]], [24, 27, 18]), f[0]));
  G.add(sphere(19, cloth('#ffe3bb'), [0, 38, 12], [0.95, 1.1, 0.85]));
  for (const s of [-1, 1]) {
    G.add(mesh(limb([[s * 13, 24, 2], [s * 19, 16, 7], [s * 18, 8, 6]], [12, 11, 8]), f[1]));
    G.add(at(paw([0, 0, 0], 10.5, f[0]), [s * 19, 0, 8], [0, s * 0.3, 0]));
  }
  // 葉裙與藤繩
  const greens = ['#4f9a55', '#76b956', '#3c7d4a'].map((c) => cloth(c));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p = (r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r);
    G.add(leaf([p(25, 33), p(31, 22), p(35, 9 + (i % 2) * 5)], 8.5, greens[i % 3], () => p(1, 0.3)));
  }
  G.add(cord(33, 28, 28, 2.6, '#8a5a34'));
  // 尾巴
  G.add(mesh(limb([[14, 20, -20], [44, 16, -24], [58, 38, -20], [50, 56, -16]], [6, 6, 5.4, 4.4]), f[0]));
  ruff(G, [50, 58, -16], -1.2, 1.6, 5, 0, 19, [0, 0], 6, mane);

  const H = at(new THREE.Group(), [0, 96, 4]);
  const head = egg(40, 35, 35, { cheek: 0.08, jaw: 0.1 });
  H.add(skinMesh(head, f[0]));
  H.add(faceOn(head, {
    eyeX: 16, eyeY: -3, r: 9, iris: boss ? RED : ['#3b1a06', '#c8761a', '#ffe27a'], brow: '#5a2a18', mouthY: 18, mouth: 'fangs', mouthW: 10,
    under: (g) => {
      // 淺色臉面、藍頰紋、赤鼻
      g.fillStyle = '#ffdcae';
      g.beginPath();
      g.moveTo(0, -9);
      g.bezierCurveTo(10, -24, 32, -18, 30, 2);
      g.bezierCurveTo(30, 22, 15, 33, 0, 33);
      g.bezierCurveTo(-15, 33, -30, 22, -30, 2);
      g.bezierCurveTo(-32, -18, -10, -24, 0, -9);
      g.fill();
      for (const s of [-1, 1]) {
        g.fillStyle = '#4a90c4';
        g.beginPath();
        g.ellipse(s * 9.5, 10, 4.6, 8, -s * 0.35, 0, 7);
        g.fill();
        g.strokeStyle = '#a9dcf2';
        g.lineWidth = 1.1;
        for (const d of [-2, 1]) {
          g.beginPath();
          g.moveTo(s * (8.4 + d), 4.6);
          g.quadraticCurveTo(s * (10 + d), 9, s * (12 + d), 14);
          g.stroke();
        }
      }
      g.fillStyle = '#d8433c';
      g.beginPath();
      g.moveTo(-2, -4);
      g.lineTo(2, -4);
      g.quadraticCurveTo(3, 6, 5.4, 11);
      g.quadraticCurveTo(0, 15, -5.4, 11);
      g.quadraticCurveTo(-3, 6, -2, -4);
      g.fill();
    },
  }, mood));
  H.add(sphere(4.8, shiny('#dc463e'), [0, -8.6, 33.6], [1.25, 0.8, 0.8]));
  for (const s of [-1, 1]) {
    H.add(sphere(9, f[0], [s * 40, -2, 0], [0.6, 1.1, 0.8]));
    H.add(sphere(6, cloth('#ffc79a'), [s * 42, -2, 4], [0.5, 1, 0.7]));
    H.add(horn([[s * 20, 26, 6], [s * 36, 40, 6], [s * 40, 58, 6], [s * 28, 74, 8]], 8.4, boss ? '#5a3038' : '#6b4a3a'));
  }
  ruff(H, [0, 0, 0], -2.3, 2.3, 21, 31, 52, [6, 0], 9, mane, 3);
  ruff(H, [0, 2, 0], -0.75, 0.75, 7, 27, 41, [17, 21], 7.4, mane);
  G.add(H);
  // 手臂與狼牙棒
  for (const s of [-1, 1]) {
    const h: P3 = s < 0 ? [-47, 46 + up * 34, 24] : [46, 32 + up * 48, 20];
    G.add(mesh(limb([[s * 18, 54, 4], [s * 38, 46 + up * 10, 10], h], [10, 9.4, 8]), f[0]));
    G.add(sphere(10.5, f[1], h));
    if (s < 0) {
      const club = new THREE.Group();
      club.add(mesh(limb([[0, -18, 0], [0, 10, 0], [0, 36, 0], [0, 56, 0]], [4.6, 5.4, 11, 10]), cloth('#7b5230')));
      for (let i = 0; i < 12; i++) club.add(at(mesh(new THREE.ConeGeometry(2.8, 7, 10), metal('#d8dde6', 0.8, 0.3)), [Math.sin(i * 2.1) * 12, 26 + (i % 4) * 8, Math.cos(i * 2.1) * 12], [Math.cos(i * 2.1) * 1.57, 0, -Math.sin(i * 2.1) * 1.57]));
      club.add(cord(4, 6.6, 6.6, 2));
      G.add(at(club, h, [0.25, 0, 0.42]));
    }
  }
  if (boss) G.add(necklace([0, 66, 4], 26, 26, 14, '#efe2c4', 5));
  return { G, crown: [0, 133, 16] as P3, k: 1 };
}

// ───── 骨兵：古戰場的小兵魂 ─────
function skeleton({ boss, mood, up }: Ctx) {
  const G = new THREE.Group();
  const bone = metal('#f6eedb', 0, 0.5);
  const iron = metal(boss ? '#7c2430' : '#5b6577', 0.55, 0.42);
  const red = cloth('#b9303c');
  const joint = (p: P3, r: number) => G.add(sphere(r, bone, p));
  for (const s of [-1, 1]) {
    G.add(mesh(limb([[s * 11, 32, 0], [s * 14, 20, 4], [s * 14, 8, 2]], [5, 4, 4.4]), bone));
    joint([s * 14, 20, 5], 6);
    G.add(sphere(9, iron, [s * 15, 5, 7], [0.95, 0.62, 1.5]));
  }
  // 鱗甲衣與戰裙
  const scale = clothTexture('scale', boss ? '#5a1a24' : '#46505f', '#d2a055', boss ? '#a83c48' : '#8b98ac');
  scale.repeat.set(3, 1);
  const armor = new THREE.MeshStandardMaterial({ map: scale, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
  G.add(mesh(surface((u, v) => {
    const a = u * Math.PI * 2;
    const r = 15 + 9 * Math.sin(v * 1.9 + 0.35) + 9 * Math.max(0, v - 0.62);
    return V(Math.sin(a) * r, 70 - v * 47, Math.cos(a) * r * 0.86);
  }, 72, 30), armor));
  G.add(cord(40, 24.6, 21.4, 2.8));
  G.add(sphere(6.4, gold(), [0, 40, 22], [1.1, 1, 0.5]));
  G.add(gem('#d5465a', [0, 40, 25], [2.6, 2.6, 1.4]));
  // 殘破紅巾
  G.add(at(cord(0, 17, 16, 5), [0, 69, 0], [0.1, 0, 0]));
  for (const [x, y] of [[36, 40], [44, 56]]) G.add(mesh(sweep([V(10, 68, -14), V(26, 66, -20), V(x + 10, y + 6, -22), V(x + 18, y - 10, -18)], 7, 1, () => V(0.1, 0.3, 1), { profile: (t) => 0.7 + 0.4 * Math.sin(t * 9) }), red));

  const H = at(new THREE.Group(), [0, 105, 2]);
  const head = egg(37, 35, 34, { cheek: 0.03, jaw: 0.26 });
  H.add(skinMesh(head, bone));
  H.add(faceOn(head, {
    eyeX: 14, eyeY: 1, r: 9.4, iris: boss ? ['#a01020', '#ff4a35', '#ffd08a'] : ['#1b6f94', '#46c9ef', '#d8fbff'], mouthY: 24, mouth: 'teeth', mouthW: 10, socket: true, blush: '#c9a07a55',
    under: (g) => {
      g.fillStyle = '#2a1c22';
      g.beginPath();
      g.moveTo(0, 9);
      g.quadraticCurveTo(-4.4, 14.6, -2.4, 15.6);
      g.quadraticCurveTo(0, 14.4, 2.4, 15.6);
      g.quadraticCurveTo(4.4, 14.6, 0, 9);
      g.fill();
      g.strokeStyle = '#a08b6c';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(22, -14);
      g.lineTo(19, -9);
      g.lineTo(23, -7);
      g.stroke();
    },
  }, mood, 0, 0.35));
  if (!boss) {
    // 戰盔：鎏金盔沿、護頸、紅纓
    H.add(skinMesh(egg(41, 40, 39), iron, 0, 0.42));
    H.add(mesh(new THREE.TorusGeometry(40, 2.6, 12, 80).rotateX(Math.PI / 2).scale(1, 1, 0.95).translate(0, 10, 0), gold()));
    H.add(mesh(sweep([V(0, 39, 8), V(0, 28, 30), V(0, 13, 38)], 4, 2, () => V(0, 0.5, 1), { profile: tailProfile }), gold()));
    H.add(gem('#d5465a', [0, 19, 40], [3.6, 4.4, 2]));
    for (const s of [-1, 1]) H.add(mesh(surface((u, v) => {
      const a = s * (1.25 + u * 1.5);
      return V(Math.sin(a) * (40 + v * 7), 10 - v * 24, Math.cos(a) * (38 + v * 7));
    }, 24, 10, (u, v) => [u, v * 0.7]), armor));
    H.add(mesh(limb([[0, 38, 0], [0, 48, 0], [0, 56, 0]], [5, 2.6, 1.6]), gold()));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      tuft(H, [V(0, 54, 0), V(Math.sin(a) * 9 + 6, 62, Math.cos(a) * 9), V(Math.sin(a) * 13 + 20, 48, Math.cos(a) * 13 - 6)], 5, 3, red, V(6, 40, 0));
    }
  }
  G.add(H);
  // 手臂、肩甲、大刀
  for (const s of [-1, 1]) {
    const h: P3 = s < 0 ? [-46, 42 + up * 30, 24] : [42, 34 + up * 44, 18];
    G.add(mesh(limb([[s * 20, 63, 2], [s * 37, 50 + up * 8, 6], h], [4.6, 4.2, 4]), bone));
    joint([s * 37, 50 + up * 8, 6], 5.6);
    G.add(sphere(8.6, bone, h, [1, 0.9, 1]));
    for (let i = 0; i < 2; i++) G.add(mesh(new THREE.SphereGeometry(13 - i, 30, 14, 0, Math.PI * 2, 0, 1.2).scale(1, 0.8, 1).rotateZ(-s * (0.5 + i * 0.4)).translate(s * (21 + i * 3), 62 - i * 5, 0), i ? gold() : iron));
    if (s < 0) {
      const K = new THREE.Group();
      K.add(mesh(limb([[0, -16, 0], [0, 0, 0], [0, 14, 0]], [3, 3, 3]), cloth('#6a2a2a')));
      K.add(mesh(new THREE.TorusGeometry(5, 1.6, 10, 28).translate(0, -20, 0), gold()));
      K.add(sphere(9, gold(), [0, 15, 0], [1.1, 0.35, 0.8]));
      K.add(mesh(sweep([V(0, 14, 0), V(1, 36, 0), V(-2, 58, 0), V(-14, 80, 0)], 9.5, 1.7, () => V(0, 0, 1), { profile: (t) => (0.72 + 0.42 * t) * Math.min(1, (1 - t) * 5 + 0.05) }), metal('#cdd6df', 0.85, 0.28)));
      G.add(at(K, h, [0.15, 0.2, 0.35]));
    }
  }
  if (boss) G.add(necklace([0, 68, 2], 23, 21, 14, '#efe2c4', 4.6));
  return { G, crown: [0, 129, 3] as P3, k: 1.45 };
}

// ───── 老樹精：苔鬚老翁 ─────
function treant({ boss, mood, up }: Ctx) {
  const G = new THREE.Group();
  const bark = cloth(boss ? '#6b4a3c' : '#a0754a');
  const bark2 = cloth(boss ? '#543629' : '#80592f');
  const trunk: Skin = (a, v, k = 1) => {
    const r = (31 + 5 * Math.sin(v * Math.PI) + 26 * Math.max(0, v - 0.8) ** 1.3 * (2.4 + 1.6 * Math.cos(a * 5 + 0.6))) * (1 + 0.028 * Math.cos(a * 13 + Math.sin(v * 7) * 1.4)) * k;
    return V(Math.sin(a) * r, 104 - v * 102, Math.cos(a) * r * 0.92);
  };
  G.add(skinMesh(trunk, bark));
  G.add(faceOn((a, v, k) => trunk(a, v, (k ?? 1) + 0.012), { eyeX: 14.5, eyeY: -5, r: 8.6, iris: boss ? RED : ['#2f3a10', '#8aa832', '#f3f59a'], mouthY: 14, mouth: boss ? 'fangs' : 'pout', mouthW: 9, blush: '#e8703f77' }, mood, 62));
  // 樹根腳
  for (const [a, l] of [[-0.9, 26], [0.1, 22], [1.0, 27], [2.2, 24], [4.1, 24]]) G.add(mesh(limb([[Math.sin(a) * 26, 14, Math.cos(a) * 24], [Math.sin(a) * 42, 6, Math.cos(a) * 38], [Math.sin(a) * (40 + l), 3, Math.cos(a) * (32 + l * 0.8)]], [11, 7.5, 2]), bark2));
  // 樹瘤鼻、苔眉、苔鬚
  G.add(sphere(5.6, bark2, [0, 57, 36], [1.05, 0.9, 1.05]));
  const moss = fur(boss ? '#7a8f6a' : '#8fbf5a');
  const c = V(0, 60, -10);
  for (const s of [-1, 1]) {
    tuft(G, [V(s * 7, 73, 34), V(s * 18, 80, 32), V(s * 33, 77 - up * 6, 24)], 5, 3.4, moss[0], c);
    tuft(G, [V(s * 3, 52, 36), V(s * 14, 48, 37), V(s * 27, 36, 36)], 5.4, 3.4, moss[1], c);
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 7;
    tuft(G, [V(x, 41 + Math.abs(i - 3), 34 - Math.abs(i - 3)), V(x * 1.05, 28, 40 - Math.abs(i - 3)), V(x * 0.7, 9 + Math.abs(i - 3) * 4, 42)], 6.4, 4, moss[i % 3], c);
  }
  // 樹枝手
  for (const s of [-1, 1]) {
    const e: P3 = [s * 58, 62 + up * 20, 12];
    const h: P3 = [s * 74, 80 + up * 22, 16];
    G.add(mesh(limb([[s * 28, 60, 2], e, h], [9, 7, 5]), bark));
    for (const [dx, dy] of [[12, 6], [5, 15], [-6, 14]]) G.add(mesh(limb([h, [h[0] + s * dx * 0.6, h[1] + dy * 0.7, 18], [h[0] + s * dx, h[1] + dy, 20]], [3.8, 2.8, 1]), bark2));
    G.add(leaf([V(e[0], e[1] + 4, 14), V(e[0] + s * 4, e[1] + 14, 18), V(e[0] + s * 12, e[1] + 20, 16)], 5, cloth('#6fae4c')));
  }
  // 樹冠：一朵朵雲狀葉團，外層貼滿葉片
  const tone = boss ? ['#a8433a', '#c9603c', '#86303a'] : ['#4f9a48', '#74b84e', '#3b7f45'];
  const mats = tone.map((t) => cloth(t));
  const r = rng(11);
  for (const [x, y, z, k] of [[0, 126, -4, 34], [-34, 114, 0, 25], [35, 113, -2, 26], [-15, 118, 21, 21], [19, 120, 19, 22], [0, 142, 0, 24]]) {
    G.add(sphere(k * 0.94, mats[2], [x, y, z], [1.05, 0.84, 1]));
    for (let i = 0; i < 38; i++) {
      const el = Math.asin(1 - 1.5 * r());
      const a = r() * Math.PI * 2;
      const d = V(Math.cos(el) * Math.sin(a) * 1.05, Math.sin(el) * 0.84, Math.cos(el) * Math.cos(a));
      if (d.z < -0.35) continue;
      const p = V(x, y, z).addScaledVector(d, k * 0.86);
      const tip = p.clone().addScaledVector(d, k * 0.3).add(V((r() - 0.5) * 12, -9, 0));
      G.add(mesh(sweep([p, p.clone().lerp(tip, 0.5).addScaledVector(d, 3), tip], 5.6, 1, () => d, { profile: tailProfile, seg: 8, ring: 8 }), mats[i % 3 === 2 ? 2 : i % 3]));
    }
  }
  // 香菇與祈福紅繩、木牌
  for (const [x, y, z, k] of [[33, 40, 16, 7], [38, 30, 12, 5]]) {
    G.add(sphere(k * 0.5, cloth('#fff1dc'), [x, y - 2, z], [1, 1.4, 1]));
    G.add(mesh(new THREE.SphereGeometry(k, 28, 14, 0, Math.PI * 2, 0, 1.7).translate(x, y, z), cloth('#d9533f')));
  }
  if (!boss) {
    for (const [x, len] of [[-31, 15], [32, 11]]) {
      G.add(mesh(tube([V(x, 100, 24), V(x, 100 - len, 27)], 0.9, false, 10), cloth('#c8374a')));
      G.add(mesh(new THREE.BoxGeometry(11, 15, 2.4, 2, 2, 2).translate(x, 93 - len, 27), cloth('#d9a866')));
      G.add(gem('#c8374a', [x, 93 - len, 28.4], [2.6, 2.6, 0.8]));
    }
  }
  return { G, crown: [0, 158, 4] as P3, k: 1.25 };
}

// ───── 鬼火：提燈籠的幽藍火靈 ─────
function wisp({ boss, mood, up }: Ctx) {
  const G = new THREE.Group();
  const pal = boss ? ['#ff8a5c', '#e0452f', '#ffd08a'] : ['#7fd6ff', '#3d8fe0', '#d2f6ff'];
  const mats = [glowMat(pal[0], pal[0], 0.35), glowMat(pal[1], pal[1], 0.35), glowMat(pal[2], pal[2], 0.3)];
  const cy = 84;
  const head = egg(37, 35, 33, { cheek: 0.06 });
  const H = at(new THREE.Group(), [0, cy, 4]);
  H.add(skinMesh(head, glowMat(boss ? '#ffe2c4' : '#e4f8ff', boss ? '#ff9a5c' : '#8fd6ff', 0.28)));
  H.add(faceOn(head, { eyeX: 15, eyeY: 0, r: 9.2, iris: boss ? RED : ['#122a66', '#3a7be0', '#a8f0ff'], brow: boss ? '#a03020' : '#2f66b8', mouthY: 16, mouth: boss ? 'fangs' : 'grin', mouthW: 7.5, blush: '#ff8fae88' }, mood));
  // 火焰髮：往上竄、尖端微彎
  const c = V(0, 0, -6);
  for (let ring = 0; ring < 3; ring++) {
    const n = [11, 9, 7][ring];
    for (let i = 0; i < n; i++) {
      const a = -1.75 + (3.5 * i) / (n - 1);
      const x = Math.sin(a);
      const y = Math.cos(a);
      const z = [-14, 2, 15][ring];
      const h = [66, 50, 32][ring] * (0.62 + 0.42 * Math.max(0, y)) + (i % 2) * 8;
      const r0 = [35, 34, 29][ring];
      tuft(H, [V(x * r0, y * r0 * 0.95, z), V(x * (r0 + 11), y * r0 + h * 0.36, z), V(x * (r0 + 3), y * r0 + h * 0.72, z + 1), V(x * r0 * 0.85 + 9, y * r0 + h, z + 2)], [13, 11, 8.6][ring], 5.6, mats[[1, 0, 2][ring]], c, 0.16);
    }
  }
  G.add(H);
  // 火焰身體與尾巴
  G.add(mesh(limb([[0, 58, 2], [0, 42, 3], [8, 24, 0], [28, 11, -4], [44, 16, -6]], [21, 21, 14, 7, 1.5]), mats[0]));
  for (const [x, w] of [[-13, 9], [0, 10], [13, 9]]) tuft(G, [V(x, 54, 19), V(x * 1.2, 38, 24), V(x * 0.7 + 7, 18, 14)], w, 4, mats[x ? 1 : 2], V(0, 40, -10), 0.16);
  for (const s of [-1, 1]) {
    const h: P3 = s < 0 ? [-44, 52 + up * 22, 24] : [42, 48 + up * 28, 18];
    G.add(mesh(limb([[s * 17, 52, 6], [s * 31, 46 + up * 8, 14], h], [8, 7.4, 8]), mats[0]));
    G.add(sphere(9.4, mats[2], h));
    if (s > 0) continue;
    // 白紙燈籠
    const L = new THREE.Group();
    L.add(mesh(limb([[12, -3, 0], [0, 4, 4], [-18, 11, 6]], [2.2, 2, 1.6]), cloth('#5b3a2a')));
    L.add(mesh(tube([V(-17, 10, 6), V(-17, 1, 6)], 0.8, false, 6), cloth('#c8374a')));
    const B = at(new THREE.Group(), [-17, -15, 6]);
    B.add(mesh(surface((u, v) => {
      const a = u * Math.PI * 2;
      const r = 7 + 8.5 * Math.sin(v * Math.PI) + 0.7 * Math.cos(v * 40);
      return V(Math.sin(a) * r, 13 - v * 26, Math.cos(a) * r);
    }, 48, 60), glowMat('#fff3d2', '#ffb347', 0.6)));
    for (const y of [-13, 13]) B.add(mesh(new THREE.CylinderGeometry(8, 8, 3, 32).translate(0, y, 0), gold()));
    for (let i = 0; i < 5; i++) B.add(mesh(tube([V((i - 2) * 1.6, -14, 0), V((i - 2) * 2.2, -28, 0)], 1, false, 8), cloth('#c8374a')));
    L.add(B);
    G.add(at(L, h));
  }
  // 額側的鎮魂符
  if (!boss) {
    const t = buildTalisman();
    t.scale.setScalar(0.72);
    G.add(at(t, [25, cy + 25, 33], [-0.35, 0.55, -0.35]));
  }
  for (const [x, y, k] of [[-62, 118, 5], [64, 104, 6], [58, 134, 3.6]]) G.add(mesh(limb([[x, y - k, 0], [x, y, 0], [x + 2, y + k * 2.4, 0]], [k * 0.8, k, 0.4]), mats[2]));
  return { G, crown: [0, cy + 34, 12] as P3, k: 1.2 };
}

// ───── 石魔：長苔的山石，胸口嵌著靈石 ─────
function golem({ boss, mood, up }: Ctx) {
  const G = new THREE.Group();
  const stone = cloth(boss ? '#6f6473' : '#a9adb6');
  const stone2 = cloth(boss ? '#574c5e' : '#8b909c');
  const rock = (r: P3, seed: number, m: THREE.Material, p: P3, rot: P3 = [0, 0, 0]) => {
    const f = egg(r[0], r[1], r[2], { box: 0.62, bump: (a, v) => (0.045 * Math.sin(a * 2 + seed) + 0.035 * Math.sin(a * 5 + seed * 2 + v * 6)) * Math.sin(v * Math.PI) + 0.03 * Math.sin(v * 9 + seed) });
    const o = skinMesh(f, m);
    G.add(at(o, p, rot));
    return f;
  };
  const moss = fur(boss ? '#8f3f3a' : '#7db455');
  for (const s of [-1, 1]) rock([19, 17, 21], s + 2, stone2, [s * 23, 15, 5], [0, s * 0.3, 0]);
  rock([41, 31, 31], 5, stone, [0, 52, 0]);
  // 胸口靈石
  const amber = glowMat(boss ? '#ff5a3c' : '#ffc94d', boss ? '#ff2a1a' : '#ff9a1c', 0.7);
  G.add(at(mesh(new THREE.TorusGeometry(10, 2.4, 12, 40), gold()), [0, 47, 32]));
  G.add(sphere(8.6, amber, [0, 47, 32], [1, 1, 0.5]));
  // 注連繩與紙符
  G.add(at(cord(0, 42, 33, 4.2, '#e4cd9a'), [0, 66, 0], [0.12, 0, 0]));
  const H = at(new THREE.Group(), [0, 104, 6]);
  const head = egg(39, 31, 32, { box: 0.66, bump: (a, v) => 0.04 * Math.sin(a * 3 + 1) * Math.sin(v * Math.PI) + 0.025 * Math.sin(v * 8) });
  H.add(skinMesh(head, stone));
  H.add(faceOn(head, {
    eyeX: 16, eyeY: 1, r: 8.8, iris: boss ? RED : ['#6a2f06', '#f0981c', '#fff0a0'], brow: '#4a4e5a', mouthY: 18, mouth: 'teeth', mouthW: 9, blush: '#d98a6a55',
    under: (g) => {
      g.strokeStyle = '#5f6470';
      g.lineWidth = 1;
      for (const l of [[-30, -16, -24, -10, -27, -4], [27, 14, 22, 19, 25, 26], [2, -29, 5, -22, 1, -17]]) {
        g.beginPath();
        g.moveTo(l[0], l[1]);
        g.lineTo(l[2], l[3]);
        g.lineTo(l[4], l[5]);
        g.stroke();
      }
    },
  }, mood));
  // 頭頂苔蘚與小花
  H.add(skinMesh(head, moss[0], 0, 0.27, 1.045));
  for (let i = 0; i < 15; i++) {
    const a = -1.9 + (i / 14) * 3.8;
    const p = head(a, 0.25, 1.03);
    tuft(H, [head(a, 0.16, 1.06), p, head(a, 0.33 + (i % 3) * 0.03, 1.08)], 7, 3, moss[i % 3], V(0, -10, 0));
  }
  if (!boss) {
    H.add(mesh(limb([[18, 30, 4], [20, 41, 5], [25, 49, 6]], [1.6, 1.4, 1.2]), cloth('#4f8a45')));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      H.add(sphere(4, cloth('#f6b7cb'), [25 + Math.sin(a) * 5, 51 + Math.cos(a) * 5, 8], [1, 1, 0.5]));
    }
    H.add(sphere(2.8, gold(), [25, 51, 10]));
  }
  G.add(H);
  for (const s of [-1, 1]) {
    rock([17, 15, 17], s + 7, stone2, [s * 48, 66 + up * 8, 2]);
    rock([12, 13, 12], s + 9, stone, [s * 58, 46 + up * 26, 10]);
    rock([19, 17, 19], s + 11, stone2, [s * 63, 24 + up * 52, 18], [0, 0, s * 0.2]);
    ruff(G, [s * 48, 74 + up * 8, 2], -1.3, 1.3, 6, 6, 17, [10, 14], 6, moss, 6);
  }
  if (!boss)
    for (const x of [-22, 22]) {
      const t = buildTalisman();
      t.scale.setScalar(0.68);
      G.add(at(t, [x, 50, 33], [0.05, x * 0.012, x * 0.004]));
    }
  else G.add(necklace([0, 72, 4], 34, 30, 12, '#2f2a3a', 5));
  return { G, crown: [0, 132, 6] as P3, k: 1.45 };
}

interface SnakeOpt {
  base: string;
  ink: string;
  light: string;
  belly: string;
  iris: Iris;
  kind: 'jade' | 'fire' | 'dragon';
}

// ───── 蛇、蟒、蛟：盤身昂首 ─────
function snake({ boss, mood, up }: Ctx, o: SnakeOpt) {
  const G = new THREE.Group();
  const skin = (ru: number, rv: number) => {
    const t = clothTexture('scale', o.base, o.ink, o.light);
    t.repeat.set(ru, rv);
    return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.35, side: THREE.DoubleSide });
  };
  // 盤繞的身體，一圈比一圈小
  const coil: P3[] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const a = 2.5 + t * Math.PI * 4;
    const r = 52 - t * 26;
    coil.push([Math.sin(a) * r * 1.12, 15 + t * 30, Math.cos(a) * r * 0.8]);
  }
  G.add(mesh(limb(coil, [15, 16, 16.5, 16, 15], 160, 28), skin(1.6, 12)));
  // 尾巴尖從右側翹起
  G.add(mesh(limb([coil[0], [70, 14, -20], [82, 26, -4], [76, 46, 4]], [15, 11, 6, 1.4], 40), skin(1.4, 4)));
  // 昂起的頸
  const neck: P3[] = [coil[26], [14, 52, 4], [4, 72, -4], [0, 92, 2], [0, 106, 4]];
  G.add(mesh(limb(neck, [15, 16.5, 17, 16, 15], 60, 30), skin(1.6, 4)));
  const belly = cloth(o.belly);
  const curve = new THREE.CatmullRomCurve3(neck.map((p) => V(...p)), false, 'centripetal');
  for (let i = 0; i < 9; i++) {
    const p = curve.getPoint(0.3 + i * 0.075);
    G.add(sphere(10.5, belly, [p.x, p.y, p.z + 9.4], [1.12, 0.42, 0.9]));
  }

  const H = at(new THREE.Group(), [0, 121, 8]);
  const dragon = o.kind === 'dragon';
  const head = egg(40, 31, 36, { cheek: 0.1 });
  H.add(skinMesh(head, skin(5, 3)));
  H.add(faceOn(head, {
    eyeX: 18, eyeY: -3, r: 9.6, iris: boss ? RED : o.iris, slit: true, brow: o.ink, mouthY: 13, mouth: dragon ? 'none' : 'fangs', mouthW: 12, blush: '#ff8a8a88',
    under: (g) => {
      const b = g.createLinearGradient(0, 4, 0, 16);
      b.addColorStop(0, `${o.belly}00`);
      b.addColorStop(1, o.belly);
      g.fillStyle = b;
      g.beginPath();
      g.ellipse(0, 18, 34, 15, 0, 0, 7);
      g.fill();
      if (!dragon) {
        g.fillStyle = o.ink;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(s * 3, 6, 1, 1.5, s * 0.4, 0, 7);
          g.fill();
        }
      }
    },
  }, mood));
  if (o.kind === 'jade') {
    // 頰鰭、玉簪與牡丹
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) H.add(leaf([V(s * 36, 4 - i * 7, -2), V(s * 47, 8 - i * 9, -2), V(s * 58, 13 - i * 13, -4)], 6.5, cloth(boss ? (i % 2 ? '#f2cf7a' : '#c8863a') : i % 2 ? '#a4ecc9' : '#2f9a78')));
    if (!boss) {
      const F = at(new THREE.Group(), [25, 26, 18], [0.5, 0.5, -0.4]);
      for (const [n, r, k, col] of [[7, 9, 6.4, '#ef7f9f'], [5, 5, 5, '#f9b4c5']] as [number, number, number, string][])
        for (let i = 0; i < n; i++) F.add(sphere(k, cloth(col), [Math.sin((i / n) * 6.283) * r, Math.cos((i / n) * 6.283) * r, r < 6 ? 3 : 0], [1, 1, 0.55]));
      F.add(sphere(3, gold(), [0, 0, 7]));
      H.add(F);
      for (let i = 0; i < 4; i++) H.add(sphere(2, metal(i % 2 ? '#f3e7c8' : '#d5465a', 0.05, 0.25), [38, 13 - i * 4.4, 17]));
    }
  } else if (o.kind === 'fire') {
    // 火焰背鬃與短角
    const flame = [glowMat('#ff9a3c', '#ff5a1c', 0.4), glowMat('#ffd05a', '#ff9a1c', 0.4), glowMat('#f0562c', '#d8301c', 0.35)];
    ruff(H, [0, 2, 0], -1.35, 1.35, 11, 27, 54, [2, -6], 9.5, flame);
    ruff(H, [0, 4, 0], -0.6, 0.6, 5, 24, 41, [16, 14], 7, flame);
    for (const s of [-1, 1]) H.add(horn([[s * 24, 20, 8], [s * 37, 28, 6], [s * 46, 41, 4], [s * 42, 54, 4]], 6.4, '#3c2020'));
  } else {
    // 龍吻、龍鬚、鹿角、鬃毛
    const snout = egg(22, 14, 21, { box: 0.85 });
    H.add(at(skinMesh(snout, skin(3, 2)), [0, -13, 27]));
    H.add(at(skinMesh(egg(18, 7, 17), belly), [0, -24, 25]));
    H.add(sphere(5, cloth(o.light), [-8, -5, 45], [1, 0.8, 0.9]));
    H.add(sphere(5, cloth(o.light), [8, -5, 45], [1, 0.8, 0.9]));
    for (const s of [-1, 1]) {
      H.add(mesh(limb([[s * 13, -15, 42], [s * 13.6, -20, 44], [s * 13, -25, 44]], [2.8, 2, 0.4]), metal('#fff6e4', 0, 0.35)));
      H.add(mesh(limb([[s * 16, -8, 44], [s * 38, -2 + up * 10, 50], [s * 56, -16, 44], [s * 72, -4, 38]], [2.2, 1.8, 1.4, 0.5]), gold()));
      const ant = cloth('#e8c98a');
      H.add(mesh(limb([[s * 15, 24, 4], [s * 23, 42, 0], [s * 21, 58, -2], [s * 30, 74, -2]], [5, 4, 3, 0.8]), ant));
      H.add(mesh(limb([[s * 23, 43, 0], [s * 35, 49, 2], [s * 43, 60, 2]], [3.2, 2.4, 0.6]), ant));
    }
    const mane = fur('#cfe6ee');
    ruff(H, [0, 0, 0], 1.0, 2.5, 7, 32, 58, [-4, -8], 9, mane, 4);
    ruff(H, [0, 0, 0], -2.5, -1.0, 7, 32, 58, [-4, -8], 9, mane, 4);
    ruff(H, [0, 6, 0], -0.5, 0.5, 4, 24, 42, [6, 2], 8, mane);
    // 前爪捧著寶珠
    G.add(mesh(limb([[2, 78, 0], [-26, 70, 14], [-40, 60 + up * 12, 34]], [10, 8, 6.4]), skin(1, 1.5)));
    const pearl = glowMat('#c8f2ff', '#6fc8f0', 0.5);
    G.add(sphere(11, pearl, [-44, 72 + up * 12, 40]));
    for (const a of [-0.8, 0, 0.8]) G.add(mesh(limb([[-40, 60 + up * 12, 34], [-44 + Math.sin(a) * 13, 64 + up * 12, 46], [-44 + Math.sin(a) * 9, 74 + up * 12, 51]], [3.6, 2.8, 0.6]), belly));
  }
  // 信子
  if (!dragon && mood === 'idle') {
    const red = cloth('#e0344e');
    H.add(mesh(limb([[0, -15, 34], [0, -20, 42], [0, -25, 47]], [1.8, 1.6, 1.5]), red));
    for (const s of [-1, 1]) H.add(mesh(limb([[0, -25, 47], [s * 3, -29, 49], [s * 6, -30, 52]], [1.5, 1.1, 0.4]), red));
  }
  G.add(H);
  if (boss) G.add(necklace([0, 92, 2], 21, 20, 12, '#5a2030', 4.4));
  return { G, crown: [0, 143, 9] as P3, k: 1.4 };
}

/** 分趾的牛蹄 */
function hoof(r: number): THREE.Group {
  const G = new THREE.Group();
  const m = metal('#3c302e', 0.05, 0.45);
  for (const s of [-1, 1]) G.add(at(mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.72, r * 1.1, 28), m), [s * r * 0.48, r * 0.55, r * 0.25], [0, 0, 0]));
  return G;
}

interface BeastOpt {
  kind: 'wolf' | 'ox' | 'fox';
  coat: string;
  light: string;
  mane: string;
  iris: Iris;
}

// ───── 走獸：蹲坐昂首的狼、兕、狐 ─────
function beast({ mood, up }: Ctx, o: BeastOpt) {
  const G = new THREE.Group();
  const f = fur(o.coat);
  const light = fur(o.light);
  const mane = fur(o.mane);
  const wide = o.kind === 'ox' ? 1.25 : 1;
  const foot = (r: number, m: THREE.Material) => (o.kind === 'ox' ? hoof(r) : paw([0, 0, 0], r, m));
  G.add(mesh(limb([[0, 22, -14], [0, 40, -8], [0, 72, 0]], [30 * wide, 29 * wide, 19 * wide]), f[0]));
  for (const s of [-1, 1]) {
    G.add(sphere(20, f[1], [s * 26 * wide, 21, -4], [0.85, 1.05, 1.15]));
    G.add(at(foot(10, f[0]), [s * 31 * wide, 0, 14], [0, s * 0.35, 0]));
    G.add(mesh(limb([[s * 13 * wide, 56, 12], [s * 14 * wide, 32, 20], [s * 14 * wide, 9 + up * 10, 22]], [12, 9, 8]), f[0]));
    G.add(at(foot(10.5, light[0]), [s * 14 * wide, up * 9, 24]));
  }
  // 胸前鬃毛
  for (const [y, r, n] of [[60, 27, 9], [72, 25, 9]]) ruff(G, [0, y, 0], 1.9, 4.38, n, 3, r * wide, [y > 65 ? 25 : 22, 24], 8.4, o.kind === 'ox' ? mane : light, 2);

  const H = at(new THREE.Group(), [0, 104, 8]);
  const head = egg(40, 34, 34, { cheek: 0.1, jaw: 0.14 });
  H.add(skinMesh(head, f[0]));
  const fox = o.kind === 'fox';
  H.add(faceOn(head, {
    eyeX: 17, eyeY: -2, r: 9, iris: o.iris, slit: o.kind !== 'ox', brow: fox ? '#c83a5a' : o.kind === 'ox' ? '#5a3a10' : '#3f6f9a', mouthY: 17, mouth: 'none', blush: '#ff8a9a77',
    under: (g) => {
      g.fillStyle = o.light;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * 13, 18, 20, 15, s * 0.3, 0, 7);
        g.fill();
      }
      if (fox) {
        // 額間花鈿與眼尾紅妝
        g.fillStyle = '#d83a56';
        for (const a of [-0.6, 0, 0.6]) {
          g.save();
          g.translate(0, -15);
          g.rotate(a);
          g.beginPath();
          g.ellipse(0, -5, 1.8, 5, 0, 0, 7);
          g.fill();
          g.restore();
        }
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(s * 27, -6);
          g.quadraticCurveTo(s * 34, -9, s * 37, -15);
          g.quadraticCurveTo(s * 35, -4, s * 27, -1);
          g.fill();
        }
      }
    },
  }, mood));
  // 口鼻
  const muzzle = o.kind === 'ox' ? egg(24, 15, 17, { box: 0.85 }) : egg(15, 11, 17);
  H.add(at(skinMesh(muzzle, light[0]), [0, -13, 28]));
  const ink = metal('#33222a', 0, 0.25);
  if (o.kind === 'ox') {
    for (const s of [-1, 1]) H.add(sphere(3.6, ink, [s * 9, -9, 43], [0.9, 1.1, 0.5]));
    H.add(at(mesh(new THREE.TorusGeometry(7, 1.7, 12, 40), gold()), [0, -19, 45], [0.2, 0, 0]));
  } else {
    H.add(sphere(4.6, ink, [0, -7, 44], [1.25, 0.85, 0.8]));
    H.add(mesh(sweep([V(-9, -17, 41), V(-4, -20, 44), V(0, -16.5, 45.6), V(4, -20, 44), V(9, -17, 41)], 0.9, 0.7, front, { profile: () => 1 }), ink));
    for (const s of [-1, 1]) H.add(mesh(limb([[s * 6.6, -19, 42], [s * 6.8, -23, 43], [s * 6.4, -27, 42.6]], [2.2, 1.6, 0.3]), metal('#fffaf0', 0, 0.35)));
    if (mood === 'hurt') H.add(sphere(5, cloth('#8a2a36'), [0, -23, 39], [1, 0.9, 0.7]));
  }
  if (o.kind === 'ox') {
    // 帶雷的彎角、垂耳
    for (const s of [-1, 1]) {
      H.add(horn([[s * 26, 20, 4], [s * 52, 24, 8], [s * 66, 42, 12], [s * 54, 64, 16]], 11, '#4a4a5c'));
      H.add(mesh(limb([[s * 36, 8, -2], [s * 50, 4, 0], [s * 58, -7, 3]], [7, 8, 2.4]), f[1]));
      const bolt = glowMat('#fff2a0', '#ffc41c', 0.9);
      // 折線閃電：每段各一根，轉角才會銳利
      const zig: P3[] = [[s * 56, 64, 18], [s * 68, 74, 18], [s * 61, 79, 18], [s * 76, 94, 18]];
      for (let i = 0; i < 3; i++) H.add(mesh(limb([zig[i], zig[i + 1]], [2.6 - i * 0.6, i === 2 ? 0.3 : 2 - i * 0.6], 8, 10), bolt));
    }
    // 鼻上獨角
    H.add(horn([[0, 24, 26], [0, 38, 34], [0, 52, 34], [0, 63, 27]], 7.4, '#e9b93c', 4));
    ruff(H, [0, 4, 0], -0.9, 0.9, 9, 26, 43, [14, 12], 8.5, mane);
  } else {
    for (const s of [-1, 1]) H.add(ear(s, [21, 24, 0], [fox ? 38 : 32, fox ? 66 : 60, -2], fox ? 16 : 14.5, f[0], cloth(fox ? '#f7a3b5' : '#bfe2f5')));
    ruff(H, [0, 0, 0], 1.25, 2.35, 5, 34, 56, [6, 2], 9.5, light, 4);
    ruff(H, [0, 0, 0], -2.35, -1.25, 5, 34, 56, [6, 2], 9.5, light, 4);
    ruff(H, [0, 4, 0], -0.42, 0.42, 4, 26, 42, [18, 20], 7, mane);
  }
  G.add(H);
  // 尾巴
  if (fox) {
    for (let i = 0; i < 7; i++) {
      const a = -1.25 + (i / 6) * 2.5;
      const x = Math.sin(a);
      const y = Math.cos(a);
      const T = new THREE.Group();
      const z = -34 - (i % 2) * 6;
      T.add(mesh(limb([[x * 12, 26, -28], [x * 46, 42 + y * 26, z], [x * 74, 62 + y * 62, z], [x * 66 + x * 8, 88 + y * 72, z + 4]], [5, 13, 15, 4]), f[i % 3]));
      T.add(mesh(limb([[x * 76, 66 + y * 64, z + 1], [x * 73, 82 + y * 70, z + 3], [x * 70, 98 + y * 76, z + 5]], [13.6, 11.6, 1]), light[0]));
      G.add(T);
    }
    G.add(at(cord(0, 21, 20, 2.6), [0, 76, 3], [0.15, 0, 0]));
    G.add(bell([0, 68, 29], 6.4));
  } else if (o.kind === 'wolf') {
    G.add(mesh(limb([[16, 18, -30], [52, 20, -30], [70, 48, -24], [62, 78, -20]], [8, 15, 16, 3]), f[0]));
    ruff(G, [64, 66, -20], -1.4, 1.2, 6, 2, 25, [2, 2], 9, light);
    // 肩上冰晶
    const ice = metal('#c8ecfb', 0.05, 0.1);
    ice.emissive.set('#5ab4e6');
    ice.emissiveIntensity = 0.25;
    for (const s of [-1, 1]) for (const [dx, h, r] of [[0, 26, 0.35], [8, 19, 0.75], [-7, 17, 0.05]]) G.add(at(mesh(new THREE.ConeGeometry(4.6, h, 6).translate(0, h / 2, 0), ice), [s * (24 + dx), 64 - dx * 0.5, 2], [0, 0, -s * r]));
    G.add(necklace([0, 76, 3], 22, 21, 12, '#4f86b0', 4));
  } else {
    G.add(mesh(limb([[20, 20, -34], [58, 24, -30], [72, 44, -24], [70, 58, -20]], [6, 5, 4, 3]), f[1]));
    ruff(G, [70, 60, -20], -1.2, 1.2, 5, 0, 20, [0, 0], 7, mane);
    G.add(necklace([0, 76, 4], 27, 25, 13, '#7a2f24', 4.8));
  }
  return { G, crown: [0, 134, 8] as P3, k: 1 };
}

const BUILD: Record<string, (c: Ctx) => { G: THREE.Group; crown: P3; k: number }> = {
  mud_slime: slime,
  cave_bat: (c) => bat(c),
  mountain_imp: imp,
  bone_soldier: skeleton,
  old_treant: treant,
  ghost_fire: wisp,
  rock_golem: golem,
  green_serpent: (c) => snake(c, { base: c.boss ? '#1f7f86' : '#3fae86', ink: c.boss ? '#0c3a46' : '#1c6b52', light: c.boss ? '#74dccb' : '#8fe3b8', belly: '#f4f0c8', iris: ['#4a3a06', '#d8a81c', '#fff6a0'], kind: 'jade' }),
  // 秘境首領
  red_python: (c) => snake(c, { base: '#cf3f2a', ink: '#6e1812', light: '#f58a50', belly: '#ffe0a4', iris: ['#4a1a06', '#f0a01c', '#fff29a'], kind: 'fire' }),
  bat_king: (c) => bat(c, true),
  frost_wolf: (c) => beast(c, { kind: 'wolf', coat: '#8fb9dc', light: '#f2f9ff', mane: '#5c8fc0', iris: ['#0f3a6a', '#2f9ae0', '#c8f6ff'] }),
  thunder_ox: (c) => beast(c, { kind: 'ox', coat: '#8a6248', light: '#f0d4a8', mane: '#e8b23c', iris: ['#5a2a04', '#f0a81c', '#fff6a0'] }),
  fox_demon: (c) => beast(c, { kind: 'fox', coat: '#f4a0b4', light: '#fff6f4', mane: '#fbd0da', iris: ['#5a0f3a', '#d8408a', '#ffc4dc'] }),
  ink_dragon: (c) => snake(c, { base: '#3a6c8c', ink: '#16324a', light: '#7fb8d0', belly: '#dcecec', iris: ['#4a3a06', '#e8b01c', '#fff6a0'], kind: 'dragon' }),
};

export const MONSTER_IDS = Object.keys(BUILD);

export function buildMonster(id: string, boss: boolean, mood: Mood): THREE.Group {
  const { G, crown, k } = (BUILD[id] ?? slime)({ boss, mood, up: mood === 'hurt' ? 1 : 0 });
  if (boss) G.add(demonCrown(crown, k));
  if (id === 'bat_king') G.add(demonCrown(crown, k));
  // 轉向修士；受擊時身體壓扁、往後仰
  const turn = new THREE.Group();
  G.rotation.y = -0.42;
  turn.add(G);
  if (mood === 'hurt') {
    turn.scale.set(1.04, 0.93, 1.04);
    turn.rotation.z = -0.13;
    turn.position.x = -4;
  }
  return turn;
}
