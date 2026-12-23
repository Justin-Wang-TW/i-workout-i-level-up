// 頭、五官、髮型、頭飾
import * as THREE from 'three';
import { shade, type FaceId, type HairStyle, type OrnamentId } from '../components/look.ts';
import { sweep, surface, tube, limb, rng, tailProfile, flatProfile, type P3 } from './geometry.ts';
import { cloth, gem, gold, hairMat, mesh, metal, skinMat, bead, sphere } from './materials.ts';

/** 頭骨：圓潤、下巴略收、兩頰飽滿 */
export function headR(d: THREE.Vector3): THREE.Vector3 {
  const t = Math.max(0, -d.y);
  const cheek = Math.exp(-(((d.y + 0.38) / 0.28) ** 2)) * Math.max(0, d.z) * 0.06;
  const nose = Math.exp(-((d.x / 0.05) ** 2) - ((d.y + 0.3) / 0.045) ** 2) * (d.z > 0 ? 1.5 : 0);
  return new THREE.Vector3(d.x * 35.5 * (1 - 0.17 * t * t + cheek), d.y * 35.5, d.z * 34 * (1 + cheek * 0.6 - 0.05 * t) + nose);
}
export function surf(az: number, el: number, k = 1): THREE.Vector3 {
  const d = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  return headR(d).multiplyScalar(k);
}

function paintFace(face: FaceId, brow: string, mark: boolean): THREE.Texture {
  const W = 1280;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const k = W / 64; // 每單位像素；畫布中心是臉中央
  g.setTransform(k, 0, 0, k, W / 2, H / 2);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const dark = '#3a2622';
  for (const s of [-1, 1]) {
    // 腮紅
    g.save();
    g.translate(s * 19.5, 9);
    g.scale(1, 0.62);
    const bl = g.createRadialGradient(0, 0, 0, 0, 0, 9);
    bl.addColorStop(0, 'rgba(240,110,105,.5)');
    bl.addColorStop(1, 'rgba(240,120,110,0)');
    g.fillStyle = bl;
    g.fillRect(-10, -10, 20, 20);
    g.restore();
    g.save();
    g.scale(s, 1);
    // 眉：中間粗、尾端細
    g.fillStyle = brow;
    g.globalAlpha = 0.9;
    g.beginPath();
    if (face === 'bright') {
      g.moveTo(6.5, -10.2);
      g.quadraticCurveTo(14, -14.6, 22, -13.4);
      g.quadraticCurveTo(14, -12.6, 6.8, -8.4);
    } else {
      g.moveTo(6.5, -9.4);
      g.quadraticCurveTo(13.5, -13, 21.5, -10);
      g.quadraticCurveTo(13.5, -11, 6.6, -7.6);
    }
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    // 眼睛整體放大一點，更接近 Q 版比例
    g.translate(13.4, 2.4);
    g.scale(1.14, 1.14);
    g.translate(-13.4, -2.4);
    if (face === 'bright') {
      const ex = 13.4;
      const ey = 2.2;
      const eye = new Path2D();
      eye.moveTo(ex - 6.4, ey + 0.6);
      eye.bezierCurveTo(ex - 5.6, ey - 6.6, ex + 3.6, ey - 7.6, ex + 7, ey - 1.6);
      eye.bezierCurveTo(ex + 6, ey + 5.2, ex - 4, ey + 7.4, ex - 6.4, ey + 0.6);
      g.fillStyle = '#fffdfa';
      g.fill(eye);
      g.save();
      g.clip(eye);
      const ir = g.createLinearGradient(0, ey - 6, 0, ey + 6);
      ir.addColorStop(0, '#22384d');
      ir.addColorStop(0.5, '#4f7f9c');
      ir.addColorStop(1, '#a9dbe6');
      g.fillStyle = ir;
      g.beginPath();
      g.ellipse(ex, ey - 0.2, 5, 6, 0, 0, 7);
      g.fill();
      g.strokeStyle = '#1c2a3a';
      g.lineWidth = 0.6;
      g.stroke();
      g.fillStyle = '#101722';
      g.beginPath();
      g.ellipse(ex, ey - 0.4, 2.2, 2.9, 0, 0, 7);
      g.fill();
      const sh = g.createLinearGradient(0, ey - 7, 0, ey - 1);
      sh.addColorStop(0, 'rgba(40,25,35,.6)');
      sh.addColorStop(1, 'rgba(40,25,35,0)');
      g.fillStyle = sh;
      g.fillRect(ex - 9, ey - 8, 18, 8);
      g.restore();
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(ex - s * 1.9, ey - 2.6, 1.5, 1.8, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(ex + s * 1.9, ey + 2.4, 0.75, 0, 7);
      g.fill();
      // 上睫毛
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(ex - 6.9, ey + 0.7);
      g.bezierCurveTo(ex - 6, ey - 8, ex + 4, ey - 9.2, ex + 9.2, ey - 3.6);
      g.quadraticCurveTo(ex + 8, ey - 2.6, ex + 7, ey - 1.4);
      g.bezierCurveTo(ex + 3.6, ey - 7.2, ex - 4.8, ey - 6.4, ex - 6.9, ey + 0.7);
      g.fill();
      g.strokeStyle = 'rgba(110,60,50,.55)';
      g.lineWidth = 0.45;
      g.beginPath();
      g.moveTo(ex - 3, ey + 5.3);
      g.quadraticCurveTo(ex + 2, ey + 6.2, ex + 5.6, ey + 2.6);
      g.stroke();
      g.beginPath();
      g.moveTo(ex - 4.6, ey - 7.6);
      g.quadraticCurveTo(ex + 1, ey - 10.2, ex + 6.4, ey - 7.2);
      g.stroke();
    } else {
      // 閉眼：弧線加睫毛
      const up = face === 'smile';
      const y = up ? 4 : 2.6;
      const q = up ? -4.6 : 9.6;
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(7, y);
      g.quadraticCurveTo(13.4, q, 21, y - 0.6);
      g.quadraticCurveTo(13.6, q + (up ? 2.4 : 1.9), 7, y);
      g.fill();
      g.strokeStyle = dark;
      g.lineWidth = 0.7;
      const l: [number, number, number, number][] = up ? [[20.6, y - 0.6, 22.8, y + 0.4]] : [[19.4, y + 1, 21.8, y + 2.2], [17, y + 2.5, 18.8, y + 4.2], [14, y + 3.4, 14.8, y + 5.2]];
      for (const [a, b, d, e] of l) {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(d, e);
        g.stroke();
      }
    }
    g.restore();
  }
  // 嘴
  if (face === 'smile') {
    g.fillStyle = '#a63f3f';
    g.beginPath();
    g.moveTo(-3.8, 14);
    g.quadraticCurveTo(0, 15, 3.8, 14);
    g.quadraticCurveTo(2.6, 18.8, 0, 18.8);
    g.quadraticCurveTo(-2.6, 18.8, -3.8, 14);
    g.fill();
    g.fillStyle = '#f08a84';
    g.beginPath();
    g.ellipse(0, 17.8, 1.7, 0.9, 0, 0, 7);
    g.fill();
  } else {
    g.fillStyle = 'rgba(222,128,116,.55)';
    g.beginPath();
    g.moveTo(-2.9, 15);
    g.quadraticCurveTo(-1, 14, 0, 14.6);
    g.quadraticCurveTo(1, 14, 2.9, 15);
    g.quadraticCurveTo(0, 17.8, -2.9, 15);
    g.fill();
    g.strokeStyle = 'rgba(150,72,64,.8)';
    g.lineWidth = 0.55;
    g.beginPath();
    g.moveTo(-3.2, 14.9);
    g.quadraticCurveTo(0, 16, 3.2, 14.9);
    g.stroke();
  }
  if (mark) {
    g.fillStyle = '#cf3348';
    for (const r of [-0.55, 0, 0.55]) {
      g.save();
      g.translate(0, -12);
      g.rotate(r);
      g.beginPath();
      g.moveTo(0, 1);
      g.quadraticCurveTo(-1.6, -2.6, 0, -6);
      g.quadraticCurveTo(1.6, -2.6, 0, 1);
      g.fill();
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildHead(o: { hair: HairStyle; hairColor: string; face: FaceId; ornament: OrnamentId; crown?: string }): THREE.Group {
  const G = new THREE.Group();
  const skin = skinMat();
  G.add(mesh(surface((u, v) => {
    const el = Math.PI / 2 - v * Math.PI;
    return surf(u * Math.PI * 2 + Math.PI, el);
  }, 160, 120), skin));
  // 臉部彩繪：貼在頭骨表面上
  const brow = o.hairColor === '#c9ccd6' ? '#a08874' : shade(o.hairColor, 0.9);
  const decal = new THREE.MeshStandardMaterial({ map: paintFace(o.face, brow, o.ornament === 'mark'), transparent: true, roughness: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const fm = mesh(surface((u, v) => surf((u - 0.5) * 2, 0.62 - v * 1.4, 1.004), 60, 50, (_u, _v, p) => [p.x / 64 + 0.5, (p.y + 5) / 51.2 + 0.5]), decal);
  fm.castShadow = false;
  fm.renderOrder = 2;
  G.add(fm);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.add(sphere(6.2, skin, [0, 0, 0], [0.5, 1.15, 0.85]));
    ear.add(sphere(3.6, new THREE.MeshStandardMaterial({ color: '#eaa58c', roughness: 0.7 }), [s * 1.6, 0.4, 1.6], [0.5, 1.15, 0.8]));
    ear.position.set(s * 34.6, -7, -1);
    ear.rotation.y = s * 0.45;
    G.add(ear);
  }
  G.add(buildHair(o.hair, o.hairColor));
  const top = o.hair === 'bun' || o.hair === 'ponytail' ? 'bun' : 'flat';
  // 戴上法寶頭冠時，頭冠取代造型頭飾（花鈿除外）
  if (o.crown) G.add(buildCrown(o.crown, top));
  else G.add(buildOrnament(o.ornament, top));
  return G;
}

const outward = (p: THREE.Vector3) => p.clone().normalize();

function buildHair(style: HairStyle, color: string): THREE.Group {
  const G = new THREE.Group();
  const mats = [hairMat(color, 1), hairMat(color, 0.9), hairMat(color, 1.08)];
  const r = rng(style.length * 97 + style.charCodeAt(0));
  let n = 0;
  const lock = (pts: THREE.Vector3[], w: number, th: number, prof?: (t: number) => number) => {
    G.add(mesh(sweep(pts, w, th, outward, { ridge: 0.34, ...(prof ? { profile: prof } : {}) }), mats[n++ % 3]));
  };
  const back = style === 'bun' || style === 'ponytail';
  // 頭皮：沿髮際線包住頭骨
  const hairline = (a: number) => {
    const f = Math.abs(a);
    if (style === 'long' && f < 1.05) return 0.88 - 0.5 * (f / 1.05) ** 2;
    if (f < 1.05) return back ? 0.74 + 0.1 * Math.sin(Math.min(1, f / 0.8) * Math.PI) - 0.24 * (f / 1.05) ** 2 : 0.5 - 0.12 * (f / 1.05) ** 2;
    if (f < 1.5) return (back ? 0.5 : 0.38) - ((f - 1.05) / 0.45) * 0.45;
    return -0.05 - Math.min(1, (f - 1.5) / 0.5) * 0.6;
  };
  G.add(mesh(surface((u, v) => {
    const a = u * Math.PI * 2 - Math.PI;
    return surf(a, Math.PI / 2 - v * (Math.PI / 2 - hairline(a)), 1.045);
  }, 120, 30), mats[1]));

  // 沿頭皮從一點走到另一點的髮束
  const over = (a0: number, e0: number, a1: number, e1: number, lift: number, w: number, th = 3.2, end = 1.06) => {
    const p0 = surf(a0, e0);
    const p1 = surf(a1, e1);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const d = p0.clone().lerp(p1, t).normalize();
      pts.push(headR(d).multiplyScalar(1.03 + (end - 1.03) * t + lift * Math.sin(Math.PI * t)));
    }
    lock(pts, w, th);
  };
  /** 瀏海：從頭頂披到額前，末端微微翹起 */
  const fringe = (list: [number, number, number, number][], root: [number, number] = [0, 1.35], lift = 0.09) => {
    for (const [a, e, w, da] of list) over(root[0] + a * 0.45, root[1] - Math.abs(a) * 0.12, a + da, e, lift, w, 3.6, 1.1);
  };

  if (back) {
    // 往後梳的大髮束
    for (let i = 0; i < 15; i++) {
      const a = -1.45 + (i / 14) * 2.9;
      const e = hairline(a) - 0.03 + (i % 2) * 0.05;
      const tgt = new THREE.Vector3(Math.sin(a) * 5, 33, -13);
      const p0 = surf(a, e, 0.985);
      const pts: THREE.Vector3[] = [p0];
      for (let k = 1; k <= 6; k++) {
        const t = k / 7;
        const d = p0.clone().lerp(tgt, t).normalize();
        pts.push(headR(d).multiplyScalar(1.07 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.25)) + r() * 0.015));
      }
      pts.push(tgt.clone().setY(37));
      G.add(mesh(sweep(pts, 7.4 + r() * 1.6, 4.4, outward, { ridge: 0.36, profile: (t) => (0.72 + 0.35 * Math.sin(Math.PI * t) - 0.3 * t) * Math.min(1, 0.25 + t * 6) }), mats[i % 3]));
    }
    // 兩側炸開的鬢角與碎髮
    for (const s of [-1, 1]) {
      const q = (x: number, y: number, z: number) => new THREE.Vector3(s * x, y, z);
      lock([q(29, 22, 16), q(37, 13, 16), q(39, 2, 15), q(35.5, -9, 18)], 5.4, 3);
      lock([q(28, 27, 10), q(39, 21, 8), q(45, 10, 6), q(48.5, 1, 9)], 8.6, 5);
      lock([q(26, 31, 2), q(39, 29, -2), q(46, 20, -4), q(51, 13, -2)], 8.4, 5);
      lock([q(30, 16, -6), q(42, 9, -9), q(47, -4, -9), q(53, -11, -6)], 9, 5.4);
      lock([q(30, 0, -14), q(40, -9, -14), q(42, -20, -12), q(47, -27, -9)], 8, 5);
    }
    // 額前兩撮
    lock([new THREE.Vector3(5, 29, 24), new THREE.Vector3(12, 27, 32), new THREE.Vector3(20, 20, 32), new THREE.Vector3(23, 13, 32)], 4, 2.4);
    lock([new THREE.Vector3(2, 29, 25), new THREE.Vector3(-3, 27, 33.5), new THREE.Vector3(-9, 20, 35.5), new THREE.Vector3(-10, 14, 35.5)], 2.8, 2);
  }

  if (style === 'bun') {
    const c = new THREE.Vector3(0, 48, -14);
    G.add(sphere(13, mats[1], [c.x, c.y, c.z], [1.1, 0.92, 1]));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const pts = [0, 1, 2, 3, 4, 5].map((k) => {
        const el = -0.75 + k * 0.42;
        const b = a + k * 0.34;
        return new THREE.Vector3(Math.cos(el) * Math.sin(b) * 14.6, Math.sin(el) * 12.4, Math.cos(el) * Math.cos(b) * 13.4).add(c);
      });
      G.add(mesh(sweep(pts, 5.6, 2.8, (p) => p.clone().sub(c), { ridge: 0.3, profile: tailProfile }), mats[i % 3]));
    }
    for (const [x, y, z] of [[-15, 62, -16], [13, 65, -18], [3, 67, -15]] as P3[])
      lock([new THREE.Vector3(x * 0.4, 52, z), new THREE.Vector3(x * 0.75, 58, z), new THREE.Vector3(x, y, z)], 3.4, 2.4);
  }
  if (style === 'ponytail') {
    G.add(sphere(9, mats[1], [0, 40, -15], [1.1, 0.9, 1]));
    for (let i = 0; i < 9; i++) {
      const f = (i - 4) / 4;
      const x = 22 + i * 3.4;
      lock([
        new THREE.Vector3(f * 4, 42, -15),
        new THREE.Vector3(6 + f * 7, 61 - Math.abs(f) * 5, -19),
        new THREE.Vector3(x + 6, 52 + f * 7, -24),
        new THREE.Vector3(x + 17, 22 + f * 6, -26),
        new THREE.Vector3(x + 15, -10 + f * 9, -24),
        new THREE.Vector3(x + 21 + f * 5, -36 + (i % 3) * 8, -22),
      ], 7.4, 5, tailProfile);
    }
    fringe([[-0.62, 0.26, 7, -0.08], [-0.25, 0.2, 6.4, -0.05], [0.15, 0.22, 6, 0.1], [0.55, 0.24, 7, 0.12]], [0.1, 1.1], 0.12);
  }
  if (style === 'twin') {
    fringe([[-0.86, 0.02, 7, -0.1], [-0.56, 0.22, 7.4, -0.02], [-0.26, 0.27, 7, 0], [0.02, 0.24, 6.6, 0], [0.3, 0.27, 7, 0], [0.58, 0.22, 7.4, 0.02], [0.88, 0.02, 7, 0.1]]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) over(s * 0.25, 1.45, s * (1 + i * 0.42), 0.35 - i * 0.16, 0.06, 9);
      const c = new THREE.Vector3(s * 29, 33, -4);
      G.add(sphere(10.5, mats[1], [c.x, c.y, c.z]));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const pts = [0, 1, 2, 3, 4].map((k) => {
          const el = -0.8 + k * 0.5;
          const b = a + k * 0.4;
          return new THREE.Vector3(Math.cos(el) * Math.sin(b), Math.sin(el), Math.cos(el) * Math.cos(b)).multiplyScalar(12.6).add(c);
        });
        G.add(mesh(sweep(pts, 5.2, 2.6, (p) => p.clone().sub(c), { ridge: 0.3, profile: tailProfile }), mats[i % 3]));
      }
      const q = (x: number, y: number, z: number) => new THREE.Vector3(s * x, y, z);
      lock([q(33, 14, 12), q(40, 2, 13), q(41, -16, 14), q(36, -31, 17)], 5.2, 3);
      // 髮帶與鈴鐺
      const red = cloth('#c8374a');
      G.add(mesh(new THREE.TorusGeometry(9, 1.5, 10, 32).rotateX(Math.PI / 2).rotateZ(-s * 0.7).translate(s * 24.5, 26.5, -3), red));
      G.add(mesh(sweep([q(34, 26, 5), q(43, 16, 8), q(45, 2, 9), q(49, -10, 9)], 2, 0.6, () => new THREE.Vector3(0, 0.2, 1), { profile: (t) => 0.7 + t * 0.6 }), red));
      G.add(sphere(2.6, gold(), [s * 33, 25, 7]));
    }
  }
  if (style === 'long') {
    for (let i = 0; i < 13; i++) {
      const a = 1.35 + (i / 12) * (Math.PI * 2 - 2.7);
      const x = Math.sin(a);
      const z = Math.cos(a);
      lock([surf(a, 0.7, 1.05), surf(a, 0, 1.12), new THREE.Vector3(x * 41, -28, z * 33 - 4), new THREE.Vector3(x * 40, -56, z * 27 - 6), new THREE.Vector3(x * 35 + (r() - 0.5) * 8, -82 - r() * 8, z * 25 - 6)], 9.5, 4.6, (t) => 0.75 + 0.35 * Math.sin(t * 2.4) - Math.max(0, t - 0.7) * 2.6);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) over(s * 0.04, 1.2 - i * 0.02, s * (0.62 + i * 0.3), 0.28 - i * 0.07, 0.1, 8, 3.6, 1.12);
      const q = (x: number, y: number, z: number) => new THREE.Vector3(s * x, y, z);
      lock([q(31, 17, 15), q(38, 2, 16), q(38, -24, 17), q(33, -46, 21), q(36, -62, 20)], 6.4, 3.4);
      lock([q(8, 30, 23), q(18, 25, 30.5), q(27, 12, 28), q(32, -1, 24.5)], 4.6, 2.6);
    }
  }
  if (style === 'short') {
    fringe([[-0.95, 0.0, 7, -0.1], [-0.68, 0.16, 7.6, 0.04], [-0.38, 0.12, 7.6, 0.1], [-0.08, 0.22, 7, 0.14], [0.22, 0.14, 7.4, 0.12], [0.52, 0.2, 7.4, 0.1], [0.82, 0.04, 7.4, 0.12]], [-0.25, 1.2], 0.13);
    for (let i = 0; i < 20; i++) {
      const a = 1.05 + (i / 19) * (Math.PI * 2 - 2.1);
      over(a * 0.9, 1.25, a, -0.3 + (i % 3) * 0.12, 0.13, 9, 4.2, 1.17 + (i % 2) * 0.08);
    }
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const s0 = surf(a, 1.15, 1.02);
      lock([s0, surf(a, 0.95, 1.2), surf(a + 0.1, 0.72, 1.34 + r() * 0.08)], 7, 4.2);
    }
  }
  return G;
}

function buildOrnament(id: OrnamentId, top: 'bun' | 'flat'): THREE.Group {
  const G = new THREE.Group();
  const y = top === 'bun' ? 38 : 35;
  if (top === 'bun' && id !== 'crown') {
    // 髮束根部的布帶
    G.add(mesh(new THREE.TorusGeometry(9.5, 1.9, 12, 40).rotateX(Math.PI / 2).translate(0, 38, -14), cloth(id === 'ribbon' ? '#c8374a' : '#e7dcc4')));
  }
  if (id === 'crown') G.add(filigreeCrown(gold(), '#5fc7c9', top));
  if (id === 'ribbon') {
    const red = cloth('#c8374a');
    const pts = Array.from({ length: 13 }, (_, i) => surf(-1.5 + i * 0.25, 0.44 - Math.abs(-1.5 + i * 0.25) * 0.12, 1.15));
    G.add(mesh(sweep(pts, 2.6, 0.8, (p) => p.clone().normalize(), { profile: flatProfile }), red));
    const f = surf(0, 0.44, 1.18);
    G.add(gem('#f3e3b0', [f.x, f.y, f.z], [2.6, 2, 1]));
    for (const [a, b] of [[8, 0], [15, -9]])
      G.add(mesh(sweep([new THREE.Vector3(36, 8, -8), new THREE.Vector3(48, 4 + a / 3, -10), new THREE.Vector3(54, -12 + b, -8), new THREE.Vector3(61, -24 + b + a, -8)], 2.8, 0.6, () => new THREE.Vector3(0.2, 0.3, 1), { profile: (t) => 0.6 + t * 0.6 }), red));
  }
  if (id === 'lotus') {
    const L = new THREE.Group();
    for (const [n, rad, tilt, col] of [[9, 9, 0.95, '#f3a9bf'], [7, 6.5, 0.55, '#f9cbd8'], [5, 3, 0.2, '#fff0f3']] as [number, number, number, string][])
      for (let i = 0; i < n; i++) {
        const p = mesh(sweep([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 5, 2.6), new THREE.Vector3(0, 12, 0.6)], 3.4, 0.8, () => new THREE.Vector3(0, 0, 1), { profile: tailProfile }), cloth(col));
        const w = new THREE.Group();
        p.rotation.x = tilt;
        p.position.z = rad * 0.35;
        w.add(p);
        w.rotation.y = (i / n) * Math.PI * 2 + n;
        L.add(w);
      }
    L.add(sphere(2.6, gold(), [0, 4, 0]));
    L.position.set(top === 'bun' ? 0 : 23, top === 'bun' ? 40 : 24, top === 'bun' ? 0 : 20);
    if (top !== 'bun') L.rotation.set(0.7, 0, -0.7);
    else L.rotation.x = 0.5;
    L.scale.setScalar(1.05);
    G.add(L);
  }
  if (id === 'leaf') {
    const jade = metal('#4fb795', 0.15, 0.25);
    const P = new THREE.Group();
    P.add(mesh(limb([[-22, -4, 0], [24, 5, 0]], [0.7, 1.4]), gold()));
    for (const [px, py, r] of [[23, 5, 0.5], [21, 6, 1.5], [27, 5, -0.4]] as P3[]) {
      const l = mesh(sweep([new THREE.Vector3(0, 0, 0), new THREE.Vector3(5, 1, 1), new THREE.Vector3(12, 0, 0)], 3, 0.7, () => new THREE.Vector3(0, 0, 1), { profile: tailProfile, ridge: 0.5 }), jade);
      l.position.set(px, py, 0);
      l.rotation.z = r;
      P.add(l);
    }
    P.position.set(0, y + (top === 'bun' ? 4 : -4), top === 'bun' ? 1 : 24);
    P.scale.setScalar(0.95);
    G.add(P);
  }
  return G;
}

/** 鏤空髮冠：前方一片立起的雲紋冠片 */
function filigreeCrown(m: THREE.Material, stone: string, top: 'bun' | 'flat', h = 1): THREE.Group {
  const C = new THREE.Group();
  const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  C.add(mesh(new THREE.TorusGeometry(12, 1.7, 12, 48).rotateX(Math.PI / 2).scale(1, 1, 0.95), m));
  C.add(mesh(new THREE.TorusGeometry(12.4, 0.8, 10, 48).rotateX(Math.PI / 2).scale(1, 1, 0.95).translate(0, 3.2, 0), m));
  const curl = (s: number, x: number, y: number, k: number, a: number) => {
    const pts = Array.from({ length: 22 }, (_, i) => {
      const t = i / 21;
      const R = 5 * k * (1 - t * 0.86);
      const q = a + t * 7.4;
      return V(s * (x + Math.cos(q) * R), y + Math.sin(q) * R, 12.4 - Math.abs(x) * 0.34);
    });
    C.add(mesh(tube(pts, 0.85 * k ** 0.5), m));
  };
  for (const s of [-1, 1]) {
    curl(s, 5, 7 * h, 0.95, 2.6);
    curl(s, 10, 6 * h, 0.8, 2.2);
    curl(s, 3.6, 14 * h, 0.7, 2.8);
    C.add(mesh(sweep([V(s * 12, 2, 7), V(s * 14.5, 9 * h, 6), V(s * 12, 16 * h, 5)], 1.8, 0.9, () => V(0, 0, 1), { profile: tailProfile }), m));
  }
  C.add(mesh(sweep([V(0, 3, 12.6), V(0, 13 * h, 13), V(0, 24 * h, 11)], 2.6, 1.1, () => V(0, 0, 1), { profile: tailProfile }), m));
  C.add(gem(stone, [0, 6.5, 14], [2.5, 3.2, 1.8]));
  for (const s of [-1, 1]) C.add(gem(stone, [s * 8.2, 2.4, 11.2], [1.4, 1.4, 1.2]));
  if (top === 'bun') {
    C.position.set(0, 35, -11);
    C.scale.set(1.32, 1.2, 1.32);
    C.rotation.x = 0.16;
  }
  else {
    C.position.set(0, 33, 2);
    C.rotation.x = 0.12;
  }
  return C;
}

export function buildCrown(id: string, top: 'bun' | 'flat'): THREE.Group {
  const G = new THREE.Group();
  const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  if (id === 'gold_crown') {
    G.add(filigreeCrown(gold(), '#7b3fa8', top, 1.1));
  } else if (id === 'frost_crown') {
    const ice = metal('#bfe6f7', 0.1, 0.12);
    ice.emissive.set('#5aa9d6');
    ice.emissiveIntensity = 0.12;
    const C = filigreeCrown(metal('#dfe9f2', 0.9, 0.25), '#3f9fd8', top, 0.8);
    for (const [a, h] of [[0, 25], [-0.5, 19], [0.5, 19], [-1, 14], [1, 14]]) {
      const c = mesh(new THREE.ConeGeometry(2.4, h, 5).translate(0, h / 2, 0), ice);
      c.position.set(Math.sin(a) * 11.4, 2, Math.cos(a) * 10.4);
      c.rotation.set(0.1, 0, -a * 0.35);
      C.add(c);
    }
    G.add(C);
  } else if (id === 'wolf_crown') {
    const silver = metal('#cfe0ee', 0.75, 0.3);
    const fur = cloth('#dcecf7');
    const C = new THREE.Group();
    // 狼首銀冠：額前狼面＋兩側狼耳
    const band = Array.from({ length: 13 }, (_, i) => surf(-1.35 + i * 0.225, 0.56, 1.17));
    C.add(mesh(sweep(band, 2.8, 1.1, (p) => p.clone().normalize(), { profile: flatProfile }), silver));
    for (const s of [-1, 1]) {
      C.add(mesh(sweep([V(s * 21, 28, 8), V(s * 27, 42, 7), V(s * 28, 57, 4)], 8, 3.4, () => V(0, 0, 1), { profile: (t) => 1 - t * 0.96 }), fur));
      C.add(mesh(sweep([V(s * 22, 31, 11), V(s * 27, 41, 10), V(s * 27.6, 51, 7)], 4.6, 1.6, () => V(0, 0, 1), { profile: (t) => 1 - t * 0.96 }), cloth('#86b4d6')));
    }
    const f = surf(0, 0.56, 1.2);
    const W = new THREE.Group();
    W.add(mesh(sweep([V(0, 9, 0), V(0, 1, 2), V(0, -7, 3)], 7, 2.6, () => V(0, 0, 1), { profile: (t) => 1 - t * 0.72 }), silver));
    for (const s of [-1, 1]) {
      W.add(mesh(sweep([V(s * 4, 6, 0), V(s * 6, 12, -1), V(s * 6.4, 17, -2)], 2.8, 1.4, () => V(0, 0, 1), { profile: (t) => 1 - t * 0.95 }), silver));
      W.add(gem('#2f8fd0', [s * 2.9, 2.2, 3.8], [1.3, 0.8, 0.7]));
    }
    W.add(sphere(1.3, metal('#33465a', 0.3, 0.3), [0, -6, 5.4]));
    W.position.copy(f);
    W.rotation.x = -0.45;
    C.add(W);
    G.add(C);
  } else {
    // 青玉簪
    const jade = metal('#55bd9a', 0.12, 0.18);
    const P = new THREE.Group();
    P.add(mesh(limb([[-25, -5, 0], [24, 5, 0]], [0.8, 1.9]), jade));
    P.add(gem('#7fe0c0', [26, 5.4, 0], [4, 4, 3.4]));
    P.add(mesh(new THREE.TorusGeometry(4.6, 0.7, 8, 30).translate(26, 5.4, 0), gold()));
    for (let i = 0; i < 4; i++) P.add(bead(i % 2 ? '#f3e7c8' : '#d5465a', [26 + i * 0.3, -1 - i * 3.8, 1], 1.5));
    P.add(mesh(sweep([V(27, -15, 1), V(27.4, -20, 1), V(28.6, -27, 1)], 1.8, 1, () => V(0, 0, 1), { profile: (t) => 0.5 + t * 0.6 }), cloth('#d5465a')));
    P.position.set(0, top === 'bun' ? 43 : 32, top === 'bun' ? 1 : 24);
    G.add(P);
    if (top === 'bun') G.add(mesh(new THREE.TorusGeometry(9.5, 1.9, 12, 40).rotateX(Math.PI / 2).translate(0, 38, -14), cloth('#e7dcc4')));
  }
  return G;
}
