// 戰鬥動作：同一個紙娃娃擺出一格一格的姿勢（蓄力、出招、收招）。
// 做法參考 pixelfx：先有蓄力，出招瞬間直接跳到命中的姿勢，再停頓、收回。
// 座標以腰部為原點、螢幕方向為準：x 向右（妖物在右邊）、y 向上、z 朝向玩家。
import * as THREE from 'three';
import { beltBow, buildBack, buildShoe, buildSword, buildTalisman, hand, palette, sleeve, standSkirt, tassel, upperBody } from './body.ts';
import type { P3 } from './geometry.ts';
import { limb } from './geometry.ts';
import { buildHead } from './head.ts';
import { mesh } from './materials.ts';
import type { FigureSpec, StrikeFrame } from './spec.ts';

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const FLOOR = -57;
const SCALE = 0.93;
const WAIST = 71;

interface StrikePose {
  /** 下半身、上半身、頭轉向右邊的角度 */
  hips: number;
  chest: number;
  head: number;
  /** 上半身往右傾（負值往後仰） */
  lean: number;
  /** 蹲低多少 */
  crouch: number;
  /** 離地高度 */
  air?: number;
  /** 持兵器的手、兵器指向 */
  main: P3;
  blade: P3;
  /** 空著的手 */
  off: P3;
  /** 前腳、後腳：[左右, 離地, 前後] */
  front: P3;
  rear: P3;
  /** 衣襬往後飄（負值往左） */
  sway: number;
}

export const POSES: Record<StrikeFrame, StrikePose> = {
  guard: { hips: 0.45, chest: 0.4, head: 0.42, lean: 0.03, crouch: 3, main: [37, 11, 22], blade: [0.5, 1, 0.1], off: [-27, 6, 15], front: [17, 0, 5], rear: [-13, 0, -3], sway: -4 },
  // 斬：舉劍過肩 → 劈下
  wind: { hips: 0.3, chest: -0.15, head: 0.5, lean: -0.16, crouch: 7, main: [34, 50, 18], blade: [0.08, 1, 0.05], off: [32, 20, 20], front: [15, 0, 5], rear: [-18, 0, -3], sway: 4 },
  cut: { hips: 0.7, chest: 0.75, head: 0.6, lean: 0.14, crouch: 6, main: [40, 36, 20], blade: [0.85, 0.75, 0.2], off: [-27, 18, 4], front: [25, 0, 5], rear: [-20, 0, -4], sway: -13 },
  down: { hips: 0.8, chest: 1, head: 0.62, lean: 0.24, crouch: 11, main: [44, 6, 18], blade: [1, -0.42, 0.15], off: [-28, 20, -2], front: [30, 0, 5], rear: [-24, 0, -5], sway: -15 },
  // 撩：由下往上反手
  rise: { hips: 0.65, chest: 0.35, head: 0.55, lean: -0.08, crouch: 3, main: [42, 42, 18], blade: [0.7, 1, 0.05], off: [-28, 4, 10], front: [23, 0, 5], rear: [-18, 0, -4], sway: -10 },
  // 刺：收劍於腰 → 直刺
  draw: { hips: 0.5, chest: -0.1, head: 0.62, lean: -0.08, crouch: 11, main: [-16, 13, 30], blade: [1, 0.06, 0.12], off: [35, 24, 16], front: [18, 0, 5], rear: [-22, 0, -4], sway: 3 },
  thrust: { hips: 0.95, chest: 1.1, head: 0.68, lean: 0.26, crouch: 13, main: [50, 21, 14], blade: [1, 0.04, 0.05], off: [-34, 25, -4], front: [35, 0, 5], rear: [-30, 0, -5], sway: -18 },
  // 躍劈：騰空舉劍 → 重劈落地
  leap: { hips: 0.55, chest: 0.3, head: 0.55, lean: -0.14, crouch: 0, air: 12, main: [37, 54, 18], blade: [-0.06, 1, 0.05], off: [22, 44, 24], front: [18, 12, 5], rear: [-14, 4, -4], sway: 6 },
  slam: { hips: 0.85, chest: 1, head: 0.7, lean: 0.34, crouch: 18, main: [45, -2, 18], blade: [1, -0.5, 0.12], off: [34, 2, 22], front: [31, 0, 5], rear: [-25, 0, -5], sway: -10 },
  // 施法：凝氣於胸 → 推掌出招
  gather: { hips: 0.4, chest: 0.05, head: 0.45, lean: -0.1, crouch: 6, main: [32, 30, 27], blade: [0.3, 1, 0.1], off: [22, 12, 31], front: [15, 0, 5], rear: [-15, 0, -3], sway: 3 },
  cast: { hips: 0.75, chest: 0.85, head: 0.62, lean: 0.15, crouch: 7, main: [46, 27, 18], blade: [1, 0.35, 0.1], off: [-26, 16, 8], front: [25, 0, 5], rear: [-20, 0, -4], sway: -14 },
};

/** 兩段式手臂：由肩、手的位置求手肘，手肘往下垂 */
function elbow(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
  const d = from.distanceTo(to);
  const out = Math.sqrt(Math.max(0, 19 ** 2 - (d / 2) ** 2));
  const dir = to.clone().sub(from).normalize();
  const down = V(-0.25, -1, 0.35);
  down.addScaledVector(dir, -down.dot(dir)).normalize();
  return from.clone().lerp(to, 0.5).addScaledVector(down, out);
}

const p3 = (v: THREE.Vector3): P3 => [v.x, v.y, v.z];

export function buildStrike(o: Extract<FigureSpec, { kind: 'strike' }>): THREE.Group {
  const G = new THREE.Group();
  const q = POSES[o.frame];
  const p = palette(o.robe, o.gear.robe);
  const floor = FLOOR + q.crouch;

  // 上半身：繞腰部轉身、前傾
  const U = new THREE.Group();
  U.add(upperBody(p, o.outfit, o.gear.robe));
  if (o.back !== 'none') U.add(buildBack(o.back, 'fight'));
  U.rotation.set(0, q.chest, -q.lean, 'ZYX');
  U.updateMatrix();
  G.add(U);

  // 頭保持看著妖物，不完全跟著身體轉
  const head = buildHead({ hair: o.hair, hairColor: o.hairColor, face: 'bright', ornament: o.ornament, crown: o.gear.head });
  head.position.copy(V(0, 75, 2).applyMatrix4(U.matrix));
  head.rotation.set(0, q.head, -q.lean * 0.6, 'ZYX');
  G.add(head);

  // 兩隻手
  for (const main of [true, false]) {
    const at = V(...(main ? q.main : q.off));
    const shoulder = V(main ? 14 : -14, 30, 1).applyMatrix4(U.matrix);
    const mid = elbow(shoulder, at);
    const wrist = at.clone().lerp(mid, 0.3);
    G.add(sleeve(p, o.outfit, [p3(shoulder), p3(mid), p3(wrist)], 10.5));
    const h = hand([0, 0, 0], [0, 0, 0], main);
    h.position.copy(at);
    h.quaternion.setFromUnitVectors(V(0, 0, 1), at.clone().sub(mid).normalize());
    G.add(h);
    if (!main) continue;
    const w = new THREE.Group();
    const dir = V(...q.blade).normalize();
    if (o.weapon === 'talisman') {
      const t = buildTalisman();
      t.position.y = 16;
      t.scale.setScalar(1.15);
      w.add(t);
      w.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    } else {
      const s = buildSword(false);
      s.position.y = 12;
      w.add(s);
      w.quaternion.setFromUnitVectors(V(0, -1, 0), dir);
      const t = tassel('#4fb3c4', p3(at.clone().addScaledVector(dir, -14)), 13);
      t.rotation.z = q.sway * 0.03;
      G.add(t);
    }
    w.position.copy(at).add(V(0, 0, 4));
    G.add(w);
  }

  // 雙腳踩在地上，膝蓋朝前彎
  const spin = new THREE.Matrix4().makeRotationY(q.hips);
  for (const front of [true, false]) {
    const [fx, fy, fz] = front ? q.front : q.rear;
    const hip = V(front ? 7 : -7, -8, 0).applyMatrix4(spin);
    const ankle = V(fx, floor + fy + 11, fz);
    const knee = hip.clone().lerp(ankle, 0.5).add(V(front ? 5 : 2, 1, 5));
    G.add(mesh(limb([p3(hip), p3(knee), p3(ankle)], [10.5, 11, 6.5]), p.dark));
    const f = buildShoe(o.gear.feet, p);
    f.position.set(fx, floor + fy, fz);
    f.rotation.set(fy ? 0.4 : 0, front ? 1.0 : 0.6, 0, 'YXZ');
    G.add(f);
  }

  // 衣襬：跟著下半身轉，蹲低時攤開，往移動的反方向飄
  const back = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), -q.hips);
  const spread = 1 + (q.front[0] - q.rear[0]) * 0.006;
  const S = standSkirt(p, o.outfit, o.gear.waist, (r, v) => {
    // 沿螢幕左右方向拉開
    const along = r.dot(back) * (spread - 1) * v;
    r.addScaledVector(back, along + q.sway * v * v);
    r.y += q.crouch * 0.55 * v + Math.abs(q.sway) * 0.25 * v * v;
    return r;
  });
  S.add(beltBow(p));
  S.rotation.y = q.hips;
  G.add(S);

  G.scale.setScalar(SCALE);
  G.position.y = (WAIST - q.crouch + (q.air ?? 0)) * SCALE;
  return G;
}
