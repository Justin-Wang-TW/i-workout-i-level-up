// 示範舞台：全畫面共用一個 WebGL 畫布，畫好後複製到各個 2D 畫布，縮圖再多也只占一個繪圖環境
import * as THREE from 'three';
import { MOVES3, poseAt3, skeleton3, type Move3 } from './motion.ts';
import { buildPuppet, type Puppet } from './puppet.ts';

let gl: THREE.WebGLRenderer | null = null;
let world: { scene: THREE.Scene; cam: THREE.PerspectiveCamera; puppet: Puppet; key: THREE.DirectionalLight } | null = null;

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, 'rgba(70,214,160,.42)');
  gr.addColorStop(0.55, 'rgba(50,160,125,.16)');
  gr.addColorStop(1, 'rgba(40,140,110,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 512);
  // 陣法圓環
  g.strokeStyle = 'rgba(150,240,205,.4)';
  g.lineWidth = 2;
  for (const r of [120, 176, 184]) {
    g.beginPath();
    g.arc(256, 256, r, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath();
    g.moveTo(256 + Math.cos(a) * 184, 256 + Math.sin(a) * 184);
    g.lineTo(256 + Math.cos(a) * (i % 3 ? 192 : 204), 256 + Math.sin(a) * (i % 3 ? 192 : 204));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function setup() {
  if (gl && world) return { gl, world };
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  r.setPixelRatio(1);
  r.setClearColor(0x000000, 0);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.domElement.addEventListener('webglcontextlost', () => {
    gl = null;
    world = null;
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#eaf3ff', '#5d7f70', 1.5));
  const key = new THREE.DirectionalLight('#fff0dc', 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 500 });
  key.shadow.normalBias = 0.6;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight('#7fe9c4', 1.1);
  rim.position.set(-120, 90, -140);
  scene.add(key, key.target, rim);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(96, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: floorTexture(), transparent: true, depthWrite: false }));
  glow.name = 'floor';
  const shade = new THREE.Mesh(new THREE.CircleGeometry(96, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.38, depthWrite: false }));
  shade.name = 'shade';
  shade.position.y = 0.05;
  shade.receiveShadow = true;
  glow.renderOrder = -2;
  shade.renderOrder = -1;
  const puppet = buildPuppet();
  scene.add(glow, shade, puppet.root);
  gl = r;
  world = { scene, cam: new THREE.PerspectiveCamera(26, 4 / 3, 10, 2000), puppet, key };
  return { gl, world };
}

/** 取整個循環的關節範圍，鏡頭不會跟著動作忽遠忽近 */
interface Extent {
  points: THREE.Vector3[];
  center: THREE.Vector3;
}
const extents = new Map<string, Extent>();
function extent(id: string, m: Move3): Extent {
  let e = extents.get(id);
  if (!e) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 24; i += 1) {
      const s = skeleton3(poseAt3(m, i / 24));
      for (const p of [...s.wrists, ...s.knees, ...s.ankles, ...s.shoulders, s.hip]) points.push(new THREE.Vector3(...p));
      points.push(new THREE.Vector3(...s.neck).addScaledVector(new THREE.Vector3(...s.frame.head.up), 22));
    }
    const box = new THREE.Box3().setFromPoints(points);
    box.min.y = 0;
    e = { points, center: box.getCenter(new THREE.Vector3()) };
    extents.set(id, e);
  }
  return e;
}

export interface Shot {
  id: string;
  phase: number;
  /** 視角：0 = 正側面、90 = 正面、-90 = 背面 */
  yaw: number;
  hair: string;
  sash: string;
  /** 發光呼吸 0–1 */
  pulse: number;
  /** 下方留給字幕的比例 */
  footer?: number;
  /** 第幾個常見錯誤；不填為標準動作 */
  fault?: number;
  /** 左右對調（換邊） */
  mirror?: boolean;
}

export function drawDemo(canvas: HTMLCanvasElement, shot: Shot): void {
  const m = MOVES3[shot.id];
  const ctx = canvas.getContext('2d');
  if (!m || !ctx) return;
  const { gl: r, world: w } = setup();
  const [W, H] = [canvas.width, canvas.height];
  const size = r.getSize(new THREE.Vector2());
  if (size.x !== W || size.y !== H) r.setSize(W, H, false);

  w.puppet.tint(shot.hair, shot.sash);
  const fault = shot.fault === undefined ? undefined : m.faults[shot.fault];
  w.puppet.glow(fault?.parts ?? m.muscles, shot.pulse, !!fault);
  w.puppet.pose(skeleton3(poseAt3(m, shot.phase, fault)));
  w.puppet.root.scale.x = shot.mirror ? -1 : 1;

  let { points, center } = extent(shot.id, m);
  if (shot.mirror) {
    const flipX = (v: THREE.Vector3) => new THREE.Vector3(-v.x, v.y, v.z);
    points = points.map(flipX);
    center = flipX(center);
  }
  const a = (shot.yaw * Math.PI) / 180;
  const tilt = 0.24;
  const back = new THREE.Vector3(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt));
  const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  const upv = new THREE.Vector3().crossVectors(back, right);
  const cam = w.cam;
  const footer = shot.footer ?? 0;
  const tv = Math.tan((cam.fov * Math.PI) / 360);
  const th = tv * (W / H);
  // 先求每個點剛好入鏡需要的距離，再取最遠的
  let dist = 0;
  const pad = 9;
  for (const p of points) {
    const q = p.clone().sub(center);
    const near = q.dot(back);
    dist = Math.max(dist, near + (Math.abs(q.dot(right)) + pad) / th, near + (Math.abs(q.dot(upv)) + pad) / (tv * (1 - footer)));
  }
  cam.aspect = W / H;
  cam.position.copy(center).addScaledVector(back, dist);
  cam.lookAt(center);
  if (footer) cam.setViewOffset(W, H, 0, (H * footer) / 2, W, H);
  else cam.clearViewOffset();
  cam.updateProjectionMatrix();

  // 主光跟著鏡頭走，轉到背面也看得清楚
  w.key.target.position.copy(center);
  w.key.position.copy(center).addScaledVector(back, 130).addScaledVector(right, -90).add(new THREE.Vector3(0, 170, 0));
  for (const n of ['floor', 'shade']) {
    const f = w.scene.getObjectByName(n)!;
    f.position.x = center.x;
    f.position.z = center.z;
  }
  r.render(w.scene, cam);
  if (r.getContext().isContextLost()) throw new Error('WebGL 已中斷');
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(r.domElement, 0, 0);
}
