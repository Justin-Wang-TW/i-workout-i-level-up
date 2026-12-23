import * as THREE from 'three';
import type { P3 } from './geometry.ts';

/** 反射環境：由 render.ts 設定，給金屬與玉石用 */
export const env: { map: THREE.Texture | null } = { map: null };

export function mesh(g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}

export const cloth = (color: string, map?: THREE.Texture) =>
  new THREE.MeshPhysicalMaterial({ color: map ? '#ffffff' : color, map: map ?? null, roughness: 0.82, sheen: 0.15, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide });

export const metal = (color: string, metalness = 1, roughness = 0.32) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: env.map, envMapIntensity: metalness > 0.5 ? 1.15 : 0.6, side: THREE.DoubleSide });

export const gold = () => metal('#cf9a55', 1, 0.38);

export const skinMat = () => {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffdcc8', roughness: 0.6, side: THREE.DoubleSide });
  // 皮膚透光感：暗部帶一點暖色
  m.emissive.set('#e07a58');
  m.emissiveIntensity = 0.16;
  return m;
};

export const hairMat = (color: string, k: number) => {
  const c = new THREE.Color(color);
  // 銀白髮提亮，避免看起來像灰色塑膠
  if (color === '#c9ccd6') c.set('#eeebe8');
  c.multiplyScalar(k);
  return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, envMap: env.map, envMapIntensity: 0.18, sheen: 0.2, sheenRoughness: 0.35, sheenColor: new THREE.Color('#fff4e6'), side: THREE.DoubleSide });
};

export function sphere(r: number, m: THREE.Material, at: P3 = [0, 0, 0], scale: P3 = [1, 1, 1]) {
  const s = mesh(new THREE.SphereGeometry(r, 40, 28), m);
  s.position.set(...at);
  s.scale.set(...scale);
  return s;
}

export function gem(color: string, at: P3, scale: P3) {
  const m = metal(color, 0.1, 0.24);
  m.emissive.set(color);
  m.emissiveIntensity = 0.18;
  return sphere(1, m, at, scale);
}

export const bead = (color: string, at: P3, r: number) => sphere(r, metal(color, 0.05, 0.25), at);
