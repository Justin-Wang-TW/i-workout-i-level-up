// 示範用的練功人偶：比例接近真人的玉白關節人偶，頂著修士的髮髻、繫著衣色腰帶。
// 每一節是獨立的剛體，由 pose() 依骨架擺放；鍛鍊到的部位會發光。
import * as THREE from 'three';
import { BONE, type Muscle, type Skeleton3, type V3 } from './motion.ts';

const V = (p: V3) => new THREE.Vector3(...p);

/** 沿 y 軸的旋轉體，可壓扁並讓前後隆起不同（[高度, 半徑, 前後偏移]） */
function shape(rows: [number, number, number?][], sx = 1, sz = 1): THREE.BufferGeometry {
  const curve = new THREE.SplineCurve(rows.map(([y, r]) => new THREE.Vector2(Math.max(r, 0.01), y)));
  const shift = new THREE.SplineCurve(rows.map(([y, , o]) => new THREE.Vector2(o ?? 0, y)));
  const n = 28;
  const pts = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n)).map((p) => new THREE.Vector2(Math.max(p.x, 0.01), p.y));
  const g = new THREE.LatheGeometry(pts, 28);
  const pos = g.attributes.position;
  const row = n + 1;
  for (let i = 0; i < pos.count; i += 1) {
    const o = shift.getPoint((i % row) / n).x;
    pos.setX(i, pos.getX(i) * sx + o);
    pos.setZ(i, pos.getZ(i) * sz);
  }
  g.computeVertexNormals();
  return g;
}

export interface Puppet {
  root: THREE.Group;
  pose: (s: Skeleton3) => void;
  /** 設定發光的部位與亮度（0–1） */
  glow: (on: Muscle[], level: number) => void;
  tint: (hair: string, sash: string) => void;
}

export function buildPuppet(): Puppet {
  const root = new THREE.Group();
  const skin = () => new THREE.MeshStandardMaterial({ color: '#efe3d3', roughness: 0.5 });
  const plain = skin();
  const joint = new THREE.MeshStandardMaterial({ color: '#5b4038', roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a85c', roughness: 0.35, metalness: 0.35 });
  const hair = new THREE.MeshStandardMaterial({ color: '#e9e6e4', roughness: 0.55 });
  const sash = new THREE.MeshStandardMaterial({ color: '#5fb8a4', roughness: 0.8 });
  const muscle = Object.fromEntries((['chest', 'shoulder', 'arm', 'abs', 'back', 'glute', 'thigh', 'calf'] as Muscle[]).map((m) => [m, skin()])) as Record<Muscle, THREE.MeshStandardMaterial>;

  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, at: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...at);
    o.scale.set(...scale);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const ball = new THREE.SphereGeometry(1, 28, 20);
  const group = () => {
    const g = new THREE.Group();
    root.add(g);
    return g;
  };

  // 軀幹各節：y 向頭、x 向前、z 向側
  const pelvis = group();
  mesh(ball, plain, pelvis, [0, 1, 0], [6.4, 5.6, 9.2]);
  for (const z of [-1, 1]) mesh(ball, muscle.glute, pelvis, [-2.8, -1, z * 4], [5.2, 5.6, 5]);
  const waist = group();
  mesh(shape([[-2, 6.2], [3, 6.2], [8, 6.4], [13, 6.6], [16, 5]], 0.86, 1.18), joint, waist);
  // 腹肌：前方三排
  for (const y of [5, 8.4, 11.8]) for (const z of [-1, 1]) mesh(ball, muscle.abs, waist, [3.9, y, z * 2.6], [2.5, 1.9, 2.8]);
  const belt = mesh(new THREE.TorusGeometry(7.6, 1.5, 10, 48).rotateX(Math.PI / 2), sash, waist, [0, 1.4, 0], [0.9, 1.3, 1.24]);
  belt.receiveShadow = false;
  mesh(ball, gold, waist, [8, 1.4, 0], [0.9, 1.6, 2]);
  const chest = group();
  mesh(shape([[-1, 5.4], [3, 7], [10, 8.6], [16, 8.4], [20, 5.6], [22.4, 3]], 0.76, 1.14), plain, chest);
  for (const z of [-1, 1]) {
    mesh(ball, muscle.chest, chest, [3.4, 13, z * 4.2], [3.2, 4.4, 5.1]);
    mesh(ball, muscle.back, chest, [-3.2, 11, z * 4.4], [3.9, 7.6, 4.7]);
  }
  mesh(new THREE.CylinderGeometry(2.9, 3.3, 7, 24), joint, chest, [0, 23, 0]);
  const headG = group();
  // 頭：頸根在原點
  mesh(ball, plain, headG, [0.6, 14, 0], [6.5, 8, 6]);
  mesh(ball, plain, headG, [1.4, 10.6, 0], [4.9, 4.6, 4.6]);
  for (const z of [-1, 1]) mesh(ball, joint, headG, [6.4, 13.2, z * 2.2], [0.55, 0.9, 0.75]);
  mesh(new THREE.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateZ(0.7), hair, headG, [-0.1, 14.6, 0], [7.3, 8.5, 6.9]);
  mesh(ball, hair, headG, [-1.8, 24, 0], [3.3, 3.1, 3.3]);
  mesh(new THREE.TorusGeometry(2.6, 0.7, 10, 30).rotateX(Math.PI / 2), gold, headG, [-1.6, 21.8, 0]);
  mesh(new THREE.CylinderGeometry(0.35, 0.35, 12, 10).rotateX(Math.PI / 2), gold, headG, [-1.8, 24, 0]);

  // 四肢：原點在上端關節、-y 指向下端、x 向關節彎曲的前方
  const thighG = shape([[-26, 3.3], [-22, 4], [-12, 5.6, 0.5], [-4, 6, 0.2], [2, 4.2], [4, 1]]);
  const shinG = shape([[-25, 2.2], [-20, 2.5], [-12, 3.9, -1], [-6, 4.4, -1.1], [-1.5, 3.3], [1, 1.6]]);
  const upperG = shape([[-18, 2.4], [-13, 3.2], [-7, 3.6], [-1, 3.2], [1, 1.4]]);
  const foreG = shape([[-16, 1.8], [-11, 2.3], [-5, 3.1], [-1, 2.7], [1, 1.2]]);
  const pair = <T,>(f: () => T): [T, T] => [f(), f()];
  const limb = (g: THREE.BufferGeometry, m: THREE.Material, r: number) =>
    pair(() => {
      const G = group();
      mesh(g, m, G);
      mesh(ball, joint, G, [0, 0, 0], [r, r, r]);
      return G;
    });
  const thighs = limb(thighG, muscle.thigh, 5);
  const shins = limb(shinG, muscle.calf, 3.7);
  const uppers = limb(upperG, muscle.arm, 3);
  const fores = limb(foreG, plain, 2.8);
  uppers.forEach((u) => mesh(ball, muscle.shoulder, u, [0, -0.8, 0], [4.6, 5, 4.6]));
  // 膝蓋骨，讓人看得出膝蓋朝向
  shins.forEach((u) => mesh(ball, gold, u, [2.9, 0, 0], [1.2, 1.8, 1.7]));

  // 腳：x 向腳尖、y 向腳背，原點在腳踝
  const feet = pair(() => {
    const G = group();
    mesh(ball, joint, G, [0, 0, 0], [2.6, 2.6, 2.6]);
    mesh(ball, plain, G, [-0.8, -2.1, 0], [3, 2.1, 2.5]);
    mesh(ball, plain, G, [3.6, -2, 0], [5.4, 2.2, 2.9]);
    mesh(ball, plain, G, [7.4, -2.9, 0], [3.4, 1.3, 3.1]);
    return G;
  });
  // 手：x 向指尖、y 向手背，原點在手腕
  const hands = pair(() => {
    const G = group();
    mesh(ball, joint, G, [0, 0, 0], [2, 2, 2]);
    mesh(ball, plain, G, [3, -0.6, 0], [3.3, 1.5, 2.6]);
    for (let i = 0; i < 4; i += 1) mesh(ball, plain, G, [6.6 - Math.abs(i - 1.4) * 0.4, -1.1, (i - 1.5) * 1.25], [2.6, 0.75, 0.7]);
    return G;
  });
  // 拇指左右相反
  hands.forEach((h, i) => mesh(ball, plain, h, [3.6, -1, i === 0 ? -3 : 3], [2.1, 0.8, 0.8]));

  const basis = new THREE.Matrix4();
  /** x、y 為期望方向（會正交化，y 優先） */
  const place = (o: THREE.Object3D, at: V3, y: THREE.Vector3, x: THREE.Vector3) => {
    const yy = y.clone().normalize();
    const xx = x.clone().addScaledVector(yy, -x.dot(yy)).normalize();
    basis.makeBasis(xx, yy, new THREE.Vector3().crossVectors(xx, yy));
    o.quaternion.setFromRotationMatrix(basis);
    o.position.set(...at);
  };
  const spin = (o: THREE.Object3D, at: V3, deg: number) => {
    o.position.set(...at);
    o.rotation.set(0, 0, (-deg * Math.PI) / 180);
  };
  const fwd = new THREE.Vector3();
  const facing = (deg: number) => fwd.set(Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180), 0);

  const pose = (s: Skeleton3) => {
    spin(pelvis, s.hip, s.pitch.pelvis);
    spin(waist, s.hip, s.pitch.waist);
    spin(chest, s.waist, s.pitch.chest);
    spin(headG, s.neck, s.pitch.head);
    for (const i of [0, 1] as const) {
      const [hip, knee, ankle] = [V(s.hips[i]), V(s.knees[i]), V(s.ankles[i])];
      const thigh = hip.clone().sub(knee);
      const shin = knee.clone().sub(ankle);
      // 膝蓋彎曲時，前方就是彎曲的方向；伸直時改用骨盆的正面，兩者平滑銜接
      const bend = thigh.clone().normalize().sub(shin.clone().normalize()).negate();
      const front = facing(s.pitch.pelvis).clone().multiplyScalar(0.35).add(bend);
      place(thighs[i], s.hips[i], thigh, front);
      place(shins[i], s.knees[i], shin, front);
      const t = (s.toe[i] * Math.PI) / 180;
      const out = (i === 0 ? 1 : -1) * 0.16;
      const toeDir = new THREE.Vector3(Math.cos(t), -Math.sin(t), out);
      place(feet[i], s.ankles[i], new THREE.Vector3(Math.sin(t), Math.cos(t), 0), toeDir);
      const [sh, el, wr] = [V(s.shoulders[i]), V(s.elbows[i]), V(s.wrists[i])];
      const up = sh.clone().sub(el);
      const fore = el.clone().sub(wr);
      const chestFront = facing(s.pitch.chest).clone();
      place(uppers[i], s.shoulders[i], up, chestFront);
      place(fores[i], s.elbows[i], fore, chestFront);
      // 手腕貼近地面時手掌攤平，其他時候順著前臂
      const flat = 1 - THREE.MathUtils.smoothstep(s.wrists[i][1], BONE.wrist + 0.4, BONE.wrist + 6);
      const along = fore.clone().normalize().negate();
      const dir = along.lerp(new THREE.Vector3(1, 0, 0), flat);
      const back = new THREE.Vector3(0, 0, i === 0 ? 1 : -1).lerp(new THREE.Vector3(0, 1, 0), Math.max(flat, 0.001));
      const x = dir.normalize();
      const y = back.addScaledVector(x, -back.dot(x));
      place(hands[i], s.wrists[i], y, x);
    }
  };

  const jade = new THREE.Color('#2fe0a0');
  const base = new THREE.Color('#efe3d3');
  const lit = new THREE.Color('#a9f0cf');
  return {
    root,
    pose,
    glow: (on, level) => {
      for (const [name, m] of Object.entries(muscle) as [Muscle, THREE.MeshStandardMaterial][]) {
        const k = on.includes(name) ? 1 : 0;
        m.color.copy(base).lerp(lit, k);
        m.emissive.copy(jade);
        m.emissiveIntensity = k * (0.22 + 0.3 * level);
      }
    },
    tint: (h, s) => {
      hair.color.set(h === '#c9ccd6' ? '#e9e6e4' : h);
      sash.color.set(s === '#e9e4d8' ? '#5fb8a4' : s);
    },
  };
}
