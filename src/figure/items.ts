// 法器、本命法寶、靈寵，以及裝備圖示
import * as THREE from 'three';
import { gearById } from '../../packages/game-core/index.ts';
import type { BackId, CompanionId, HairStyle, OrnamentId, OutfitId } from '../components/look.ts';
import type { AvatarId } from '../state/types.ts';
import { buildBack, buildBody, buildShoe, buildSword, buildTalisman, buildWaist, palette, tassel } from './body.ts';
import { flatProfile, limb, sweep, tailProfile, tube, type P3 } from './geometry.ts';
import { buildCrown, buildHead } from './head.ts';
import { cloth, gem, gold, mesh, metal, sphere } from './materials.ts';

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const lathe = (pts: [number, number][], m: THREE.Material, seg = 48) => mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), seg), m);

/** 法器：原點為中心，高約 30 */
export function buildRelic(id: string): THREE.Group {
  const G = new THREE.Group();
  const au = gold();
  if (id === 'gourd') {
    const m = metal('#a4552f', 0.25, 0.34);
    G.add(lathe([[0, -16], [7, -15.4], [11, -8], [8.4, -0.4], [4.4, 3], [6.8, 7.4], [6, 11.4], [2.4, 14], [1.8, 17]], m));
    G.add(mesh(new THREE.TorusGeometry(4.7, 1.3, 10, 40).rotateX(Math.PI / 2).translate(0, 3, 0), cloth('#c8374a')));
    G.add(sphere(2.4, au, [0, 18, 0], [1, 1.1, 1]));
    G.add(mesh(new THREE.TorusGeometry(5, 0.8, 8, 40).translate(0, -8, 10), au));
    G.add(gem('#e9b44c', [0, -8, 10.6], [3, 3, 1.4]));
    G.add(tassel('#c8374a', [5.6, 1, 3], 8));
  } else if (id === 'thunder_bell') {
    const m = metal('#8d73dc', 0.8, 0.28);
    G.add(lathe([[1.4, 12], [6, 10.6], [8.4, 4], [9.2, -4], [12.4, -11]], m));
    for (const [y, r] of [[-11, 12.4], [-5, 9.7], [5, 8.3]]) G.add(mesh(new THREE.TorusGeometry(r, 0.9, 10, 60).rotateX(Math.PI / 2).translate(0, y, 0), au));
    G.add(mesh(new THREE.TorusGeometry(3.4, 1.1, 10, 30).translate(0, 15, 0), au));
    G.add(mesh(sweep([V(1.6, 3.6, 8.9), V(-1.8, 0, 9.8), V(1.6, -0.6, 9.8), V(-1.6, -4, 10.2)], 0.9, 0.7, () => V(0, 0, 1), { profile: flatProfile }), metal('#ffe27a', 0.4, 0.2)));
    G.add(sphere(3, au, [0, -13, 0]));
    G.add(tassel('#7a5cc7', [0, -16, 0], 7));
  } else if (id === 'thunder_horn') {
    const horn = metal('#ead7a6', 0.1, 0.35);
    const pts: P3[] = [[14, -8, 0], [4, -12, 0], [-8, -6, 0], [-12, 7, 0], [-7, 17, 0]];
    G.add(mesh(limb(pts, [9, 7.4, 5.4, 3.2, 1.2]), horn));
    G.add(sphere(8, metal('#5a3a22', 0.1, 0.6), [15.4, -7.6, 0], [0.28, 0.98, 0.98]));
    const c = new THREE.CatmullRomCurve3(pts.map((q) => V(...q)), false, 'centripetal');
    for (const [t, r] of [[0.05, 9], [0.34, 7.4], [0.62, 5.2]]) {
      const ring = mesh(new THREE.TorusGeometry(r, 1.1, 10, 40), au);
      ring.position.copy(c.getPoint(t));
      ring.lookAt(c.getPoint(t).add(c.getTangent(t)));
      G.add(ring);
    }
    G.add(gem('#f7c93e', [-1, -10, 7], [2.2, 2.2, 1.4]));
    G.add(tassel('#d99a2b', [2, -18, 0], 7));
  } else {
    // 墨蛟珠
    const m = metal('#2f6f97', 0.2, 0.2);
    m.emissive.set('#3fb0d8');
    m.emissiveIntensity = 0.25;
    G.add(sphere(9.4, m));
    // 寶珠托在金雲座上，背後三道蛟焰
    for (const [x, h, lean] of [[-6, 17, -7], [0, 23, 2], [6, 17, 8]]) {
      const flame = metal(x ? '#7fd4ee' : '#c8f1fb', 0.1, 0.35);
      flame.emissive.set('#4fb8e0');
      flame.emissiveIntensity = 0.3;
      G.add(mesh(sweep([V(x, 2, -6), V(x * 1.3, 8, -7), V(x + lean * 0.3, 14, -6), V(x + lean, h, -5)], 5, 2, () => V(0, 0, 1), { profile: tailProfile, ridge: 0.3 }), flame));
    }
    for (const s of [-1, 1])
      for (const [cx, R, z] of [[5.4, 4.6, 6], [12, 3.4, 2]]) {
        const curl = Array.from({ length: 24 }, (_, i) => {
          const t = i / 23;
          const r = R * (1 - t * 0.8);
          return V(s * (cx + Math.cos(t * 8 + 2.4) * r), -9.4 + Math.sin(t * 8 + 2.4) * r, z);
        });
        G.add(mesh(tube(curl, 1.15), au));
      }
    G.add(mesh(limb([[-12, -13, 2], [0, -12.4, 6], [12, -13, 2]], [1.4, 2.2, 1.4]), au));
  }
  return G;
}

/** 本命法寶 */
export function buildTreasure(id: AvatarId): THREE.Group {
  const G = new THREE.Group();
  if (id === 'sword') {
    const s = buildSword(false);
    s.rotation.z = Math.PI - 0.24;
    s.position.set(70, 78, 6);
    s.scale.setScalar(0.92);
    G.add(s);
    G.add(tassel('#4fb3c4', [64.6, 52, 6], 14));
  } else if (id === 'alchemy') {
    const f = buildFurnace();
    f.position.set(-72, 62, 10);
    f.scale.setScalar(0.95);
    G.add(f);
  } else if (id === 'talisman') {
    for (const [x, y, r] of [[-76, 112, 0.2], [74, 116, -0.18], [80, 62, -0.32]]) {
      const t = buildTalisman();
      t.position.set(x, y, 4);
      t.rotation.set(0, -Math.sign(x) * 0.35, r);
      t.scale.setScalar(0.85);
      G.add(t);
    }
  }
  return G;
}

function buildFurnace(): THREE.Group {
  const G = new THREE.Group();
  const bronze = metal('#a9793c', 0.85, 0.4);
  G.add(lathe([[0, -12], [9, -11], [15, -3], [14, 5], [11, 8]], bronze));
  G.add(lathe([[12.6, 8.6], [11, 12], [5, 16], [2, 17]], bronze));
  G.add(sphere(3, gold(), [0, 19, 0]));
  for (const y of [8.4, -3]) G.add(mesh(new THREE.TorusGeometry(y > 0 ? 12.4 : 15, 1.1, 10, 60).rotateX(Math.PI / 2).translate(0, y, 0), gold()));
  for (const a of [0.5, 2.6, 4.7]) G.add(mesh(limb([[Math.sin(a) * 9, -8, Math.cos(a) * 9], [Math.sin(a) * 13, -16, Math.cos(a) * 13], [Math.sin(a) * 12, -22, Math.cos(a) * 12]], [3, 2.4, 2]), bronze));
  for (const s of [-1, 1]) G.add(mesh(new THREE.TorusGeometry(4.4, 1.2, 10, 30).translate(s * 16, 8, 0), gold()));
  const fire = metal('#ffb347', 0, 0.4);
  fire.emissive.set('#ff7a1c');
  fire.emissiveIntensity = 0.8;
  G.add(sphere(4.4, fire, [0, 1.4, 12.4], [1, 1, 0.5]));
  return G;
}

/** 靈寵：腳底在原點 */
export function buildCompanion(id: CompanionId): THREE.Group {
  const G = new THREE.Group();
  const ink = metal('#2a201f', 0, 0.2);
  const eyes = (x: number, y: number, z: number, r = 1.7) => {
    for (const s of [-1, 1]) {
      G.add(sphere(r, ink, [s * x, y, z], [0.9, 1.15, 0.6]));
      G.add(sphere(r * 0.35, cloth('#ffffff'), [s * x + 0.5, y + 0.8, z + r * 0.55]));
    }
  };
  if (id === 'fox') {
    const o = cloth('#ee9a4d');
    const w = cloth('#fff4e8');
    G.add(mesh(limb([[0, 6, 0], [0, 15, -1]], [10.5, 8]), o));
    G.add(sphere(6.6, w, [0, 10, 5.4], [0.9, 1.2, 0.7]));
    G.add(sphere(11, o, [0, 26, 2], [1.12, 0.9, 0.95]));
    G.add(sphere(6.4, w, [0, 22, 7.4], [1.35, 0.72, 0.9]));
    G.add(sphere(1.3, ink, [0, 23.6, 13.2]));
    for (const s of [-1, 1]) {
      G.add(mesh(sweep([V(s * 6, 32, 0), V(s * 8.6, 40, -1), V(s * 9.6, 47, -2)], 5, 2.2, () => V(0, 0, 1), { profile: (t) => 1 - t * 0.95 }), o));
      G.add(mesh(sweep([V(s * 6.4, 33, 2), V(s * 8.6, 39, 1), V(s * 9.4, 43, 0)], 2.8, 1, () => V(0, 0, 1), { profile: (t) => 1 - t * 0.95 }), w));
      G.add(sphere(3, cloth('#6b3d2a'), [s * 4.4, 2, 6.6], [1, 0.8, 1.3]));
    }
    G.add(mesh(limb([[4, 5, -6], [16, 6, -8], [22, 18, -8], [18, 31, -7]], [3.4, 7, 7.6, 4.6]), o));
    G.add(sphere(4.7, w, [17.4, 32.4, -7], [0.9, 1.5, 0.9]));
    eyes(5, 27, 11.2);
    G.add(mesh(new THREE.TorusGeometry(7.4, 1.2, 10, 30).rotateX(Math.PI / 2).translate(0, 17.4, 1), cloth('#c8374a')));
    G.add(sphere(2.2, gold(), [0, 16, 8.6]));
  } else if (id === 'crane') {
    const w = cloth('#fdfcf8');
    const k = cloth('#2e2b38');
    for (const s of [-1, 1]) G.add(mesh(limb([[s * 3, 14, 0], [s * 3, 7, 0], [s * 3, 0.6, 1]], [1, 0.9, 1]), ink));
    G.add(sphere(10.5, w, [1, 21, 0], [1.25, 0.88, 0.9]));
    for (let i = 0; i < 4; i++) G.add(mesh(sweep([V(6, 24 - i * 2, 4 - i * 3), V(16, 20 - i * 2, 3 - i * 3), V(24, 13 - i, 1 - i * 2)], 3, 1.2, () => V(0, 0.5, 1), { profile: tailProfile }), i % 2 ? k : w));
    G.add(mesh(limb([[-7, 24, 2], [-14, 32, 3], [-10, 41, 3], [-11, 47, 3]], [5, 3, 2.6, 3.4]), w));
    G.add(sphere(5.2, w, [-11.6, 49, 3.4]));
    G.add(sphere(3, cloth('#d63f4a'), [-11.4, 53, 3.6], [1.1, 0.6, 1]));
    G.add(mesh(limb([[-15, 48.4, 5], [-20, 47, 6.4], [-26, 45.4, 7.6]], [1.6, 1.2, 0.4]), gold()));
    G.add(sphere(1, ink, [-13.6, 49.8, 7.8]));
  } else if (id === 'cloud') {
    const w = cloth('#f7f9ff');
    for (const [x, y, z, r] of [[0, 15, 0, 13], [-12, 11, 0, 9], [12, 11, 0, 9.6], [5, 23, -2, 9], [-6, 22, -2, 8]]) G.add(sphere(r, w, [x, y, z]));
    eyes(5, 15, 12.6, 1.8);
    for (const s of [-1, 1]) G.add(sphere(2.6, cloth('#ffb3b0'), [s * 9.4, 11.4, 10.6], [1.2, 0.7, 0.4]));
    G.add(mesh(sweep([V(-2, 11, 13), V(0, 10, 13.3), V(2, 11, 13)], 0.5, 0.4, () => V(0, 0, 1), { profile: flatProfile }), ink));
  } else if (id === 'koi') {
    const w = cloth('#fff6ee');
    const r = cloth('#e8553c');
    G.add(mesh(limb([[-15, 24, 0], [-6, 26, 2], [6, 25, 4], [14, 22, 2], [20, 22, -1]], [5, 8.6, 8.4, 4.8, 2]), w));
    for (const [x, y, z, s] of [[-7, 32, 4, 5], [6, 31.4, 5, 5.6]] as [number, number, number, number][]) G.add(sphere(s, r, [x, y, z], [1.2, 0.55, 0.95]));
    G.add(sphere(4.4, r, [-15, 27, 1], [1, 0.8, 1]));
    for (const a of [0.6, -0.5]) G.add(mesh(sweep([V(19, 22, -1), V(27, 22 + a * 9, -2), V(35, 22 + a * 19, -1)], 4.4, 0.9, () => V(0, 0, 1), { profile: tailProfile }), r));
    G.add(mesh(sweep([V(-2, 33, 2), V(5, 40, 0), V(12, 38, 0)], 4, 0.8, () => V(0, 0, 1), { profile: tailProfile }), r));
    G.add(mesh(sweep([V(-6, 20, 8), V(0, 14, 12), V(5, 11, 13)], 3, 0.8, () => V(0, 0, 1), { profile: tailProfile }), r));
    G.add(sphere(1.6, ink, [-14, 25, 5.4]));
    G.add(sphere(0.6, w, [-14.4, 25.8, 6.6]));
  }
  return G;
}

/** 裝備圖示：與穿在身上的是同一組造型 */
export function buildIcon(id: string): THREE.Group {
  const G = new THREE.Group();
  // 造型選項：hair:bun:#1e1c26、ornament:crown、outfit:robe、back:sword、pet:fox
  const [kind, sub, color] = id.split(':');
  if (sub) {
    const head = { hair: 'bun' as HairStyle, hairColor: '#4a3326', face: 'calm' as const, ornament: 'none' as OrnamentId };
    if (kind === 'hair') G.add(buildHead({ ...head, hair: sub as HairStyle, hairColor: color }));
    else if (kind === 'ornament') G.add(buildHead({ ...head, ornament: sub as OrnamentId, hair: sub === 'ribbon' || sub === 'mark' ? 'short' : 'bun' }));
    else if (kind === 'outfit') G.add(buildBody({ pose: 'fight', robe: color ?? '#e9e4d8', outfit: sub as OutfitId, back: 'none', gear: {}, mannequin: true }));
    else if (kind === 'back') G.add(buildBack(sub as BackId, 'sit'));
    else if (kind === 'pet') G.add(buildCompanion(sub as CompanionId));
    return G;
  }
  const slot = gearById(id)?.slot;
  if (slot === 'head') {
    const c = buildCrown(id, id === 'jade_pin' ? 'flat' : id === 'wolf_crown' ? 'flat' : 'bun');
    c.rotation.set(id === 'jade_pin' ? 0 : 0.2, id === 'jade_pin' ? 0 : -0.3, id === 'jade_pin' ? 0.5 : 0);
    G.add(c);
  } else if (slot === 'robe') {
    const b = buildBody({ pose: 'fight', robe: '#e9e4d8', outfit: 'robe', back: 'none', gear: { robe: id }, mannequin: true });
    G.add(b);
  } else if (slot === 'waist') {
    G.add(buildWaist(id, 0, 0));
  } else if (slot === 'feet') {
    const p = palette('#e9e4d8');
    for (const s of [-1, 1]) {
      const f = buildShoe(id, p);
      f.position.set(s * 8, 0, s * 4);
      f.rotation.y = -0.9;
      G.add(f);
    }
  } else if (slot === 'relic') {
    G.add(buildRelic(id));
  }
  return G;
}
