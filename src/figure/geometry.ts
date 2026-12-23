// 立體修士的基本造型工具：髮束、布料、鑲邊與圖樣貼圖
import * as THREE from 'three';

export type P3 = [number, number, number];
export const v3 = (p: P3) => new THREE.Vector3(...p);

/** 固定種子的亂數，讓同一個造型每次長得一樣 */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type Profile = (t: number) => number;
/** 髮束輪廓：根部略窄、中段飽滿、末端收尖 */
export const lockProfile: Profile = (t) => Math.max(0.02, (0.55 + 0.45 * Math.sin(Math.min(1, t / 0.4) * (Math.PI / 2))) * Math.pow(1 - Math.pow(t, 2.6), 0.75));
export const flatProfile: Profile = () => 1;
export const tailProfile: Profile = (t) => Math.max(0.02, Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7);

/** 沿曲線掃出扁平截面（髮束、衣領、飄帶都用它） */
export function sweep(
  points: THREE.Vector3[],
  width: number,
  thick: number,
  normalAt: (p: THREE.Vector3, t: number) => THREE.Vector3,
  opts: { profile?: Profile; thickProfile?: Profile; seg?: number; ring?: number; ridge?: number } = {},
): THREE.BufferGeometry {
  const { profile = lockProfile, thickProfile = profile, seg = 28, ridge = 0, ring = ridge ? 36 : 14 } = opts;
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const n = normalAt(p, t).clone();
    n.addScaledVector(tan, -n.dot(tan)).normalize();
    const b = new THREE.Vector3().crossVectors(tan, n);
    const w = width * profile(t);
    const h = thick * thickProfile(t);
    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      // 髮束上緣刻一道淺溝，看起來像一撮一撮的頭髮
      const groove = ridge && s > 0 ? 1 - ridge * (0.5 + 0.5 * Math.cos(c * Math.PI * 3)) : 1;
      const q = p.clone().addScaledVector(b, w * Math.sign(c) * Math.abs(c) ** 0.85).addScaledVector(n, h * s * groove);
      pos.push(q.x, q.y, q.z);
      uv.push(j / ring, t);
    }
  }
  const row = ring + 1;
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < ring; j++) {
      const a = i * row + j;
      idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  // 兩端封口
  for (const [base, flip] of [[0, true], [seg * row, false]] as [number, boolean][]) {
    for (let j = 1; j < ring - 1; j++) idx.push(base, flip ? base + j + 1 : base + j, flip ? base + j : base + j + 1);
  }
  return finish(pos, uv, idx);
}

function finish(pos: number[], uv: number[], idx: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // 統一讓三角面朝外（以帶號體積判斷），陰影偏移才會往正確方向
  const n = pos.length / 3;
  const m = [0, 0, 0];
  for (let i = 0; i < pos.length; i++) m[i % 3] += pos[i] / n;
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [pos[a] - m[0], pos[a + 1] - m[1], pos[a + 2] - m[2], pos[b] - m[0], pos[b + 1] - m[1], pos[b + 2] - m[2], pos[c] - m[0], pos[c + 1] - m[1], pos[c + 2] - m[2]];
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 參數曲面（單層，材質用雙面） */
export function surface(fn: (u: number, v: number) => THREE.Vector3, nu = 72, nv = 24, uvOf?: (u: number, v: number, p: THREE.Vector3) => [number, number]) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const p = fn(i / nu, j / nv);
      pos.push(p.x, p.y, p.z);
      uv.push(...(uvOf ? uvOf(i / nu, j / nv, p) : ([i / nu, 1 - j / nv] as [number, number])));
    }
  const row = nu + 1;
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  return finish(pos, uv, idx);
}

export function tube(points: THREE.Vector3[], r: number, closed = false, seg = 64) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'centripetal'), seg, r, 8, closed);
}

/** 半徑會變化的管子：手臂、褲管、狐狸尾巴 */
export function limb(points: P3[], radii: number[], seg = 28, ring = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map(v3), false, 'centripetal');
  const rad = (t: number) => {
    const x = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(x));
    const f = x - i;
    const k = f * f * (3 - 2 * f);
    return radii[i] * (1 - k) + radii[i + 1] * k;
  };
  const frames = curve.computeFrenetFrames(seg, false);
  return surface(
    (u, v) => {
      // 兩端用半球收尾
      const cap = 0.06;
      const e = v < cap ? Math.sqrt(1 - (1 - v / cap) ** 2) : v > 1 - cap ? Math.sqrt(1 - (1 - (1 - v) / cap) ** 2) : 1;
      const i = Math.min(seg, Math.round(v * seg));
      const a = u * Math.PI * 2;
      return curve
        .getPoint(v)
        .addScaledVector(frames.normals[i], Math.cos(a) * rad(v) * e)
        .addScaledVector(frames.binormals[i], Math.sin(a) * rad(v) * e);
    },
    ring,
    seg,
  );
}

export type Pattern = 'plain' | 'cloud' | 'star' | 'herb' | 'scale' | 'fox' | 'wave';

/** 衣料圖樣：底色＋刺繡 */
export function clothTexture(kind: Pattern, base: string, ink: string, ink2: string): THREE.Texture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const curl = (x: number, y: number, s: number, flip: number, color: string) => {
    g.save();
    g.translate(x, y);
    g.scale(s * flip, s);
    g.strokeStyle = color;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(0, 0, 9, 0.4, Math.PI * 1.7);
    g.arc(-4, 4, 21, Math.PI * 1.75, Math.PI * 0.55, true);
    g.stroke();
    g.beginPath();
    g.arc(34, 14, 15, Math.PI * 0.9, Math.PI * 2.2);
    g.stroke();
    g.beginPath();
    g.moveTo(-22, 26);
    g.quadraticCurveTo(12, 44, 66, 24);
    g.quadraticCurveTo(84, 18, 96, 28);
    g.stroke();
    g.restore();
  };
  if (kind === 'cloud' || kind === 'wave') {
    const spots: [number, number, number, number][] = [[80, 90, 1, 1], [330, 60, 0.8, -1], [420, 210, 1.05, -1], [170, 260, 0.85, 1], [70, 410, 0.9, 1], [330, 400, 1.1, -1]];
    spots.forEach(([x, y, s, f], i) => curl(x, y, s * 1.15, f, i % 2 ? ink2 : ink));
  } else if (kind === 'star') {
    const r = rng(7);
    for (let i = 0; i < 9; i++) {
      const x = r() * S;
      const y = r() * S;
      const gr = g.createRadialGradient(x, y, 0, x, y, 90);
      gr.addColorStop(0, 'rgba(160,140,255,.35)');
      gr.addColorStop(1, 'rgba(160,140,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, S, S);
    }
    let last: [number, number] | null = null;
    for (let i = 0; i < 26; i++) {
      const x = 20 + r() * (S - 40);
      const y = 20 + r() * (S - 40);
      const k = 4 + r() * 9;
      g.fillStyle = i % 3 ? '#fff6d0' : ink;
      g.beginPath();
      for (let a = 0; a < 8; a++) {
        const q = a % 2 ? k * 0.35 : k;
        g.lineTo(x + Math.cos((a * Math.PI) / 4) * q, y + Math.sin((a * Math.PI) / 4) * q);
      }
      g.fill();
      if (last && Math.hypot(last[0] - x, last[1] - y) < 190) {
        g.strokeStyle = 'rgba(255,246,208,.45)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(...last);
        g.lineTo(x, y);
        g.stroke();
      }
      last = [x, y];
    }
  } else if (kind === 'herb') {
    for (let i = 0; i < 6; i++) {
      const x = 50 + (i % 3) * 170;
      const y = 60 + Math.floor(i / 3) * 256 + (i % 2) * 60;
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x, y + 110);
      g.quadraticCurveTo(x + 26, y + 50, x + 6, y);
      g.stroke();
      for (let k = 0; k < 5; k++) {
        g.save();
        g.translate(x + 14 - Math.abs(k - 2) * 2, y + 8 + k * 21);
        g.rotate(k % 2 ? 0.7 : -0.7 + Math.PI);
        g.fillStyle = k % 2 ? ink : ink2;
        g.beginPath();
        g.ellipse(20, 0, 20, 8, 0, 0, 7);
        g.fill();
        g.restore();
      }
    }
  } else if (kind === 'scale') {
    const w = S / 8;
    for (let row = 9; row >= -1; row--)
      for (let i = -1; i < 9; i++) {
        const x = i * w + (row % 2 ? w / 2 : 0);
        const y = row * (S / 8);
        const gr = g.createLinearGradient(0, y, 0, y + w * 1.2);
        gr.addColorStop(0, ink2);
        gr.addColorStop(1, base);
        g.fillStyle = gr;
        g.strokeStyle = ink;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x, y + w, x + w / 2, y + w * 1.25);
        g.quadraticCurveTo(x + w, y + w, x + w, y);
        g.closePath();
        g.fill();
        g.stroke();
      }
  } else if (kind === 'fox') {
    for (let i = 0; i < 7; i++) {
      const x = 60 + (i % 3) * 175 + (i % 2) * 20;
      const y = 60 + Math.floor(i / 3) * 170;
      for (let p = 0; p < 5; p++) {
        g.fillStyle = p % 2 ? ink : ink2;
        g.save();
        g.translate(x, y);
        g.rotate((p * Math.PI * 2) / 5);
        g.beginPath();
        g.ellipse(0, -17, 11, 16, 0, 0, 7);
        g.fill();
        g.restore();
      }
      g.fillStyle = '#e9b44c';
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
