// 把紙娃娃畫成圖片。每張圖只畫一次：用幾十盞微小光源累積出柔和的陰影，
// 畫完存成圖，之後動畫只移動圖片，不會一直耗電。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildBody, buildCushion } from './body.ts';
import { buildHead } from './head.ts';
import { buildCompanion, buildIcon, buildRelic, buildTreasure } from './items.ts';
import { env } from './materials.ts';
import { buildMonster } from './monsters.ts';
import { STRIKE_BOX, type FigureSpec, type Pose } from './spec.ts';
import { buildStrike } from './strike.ts';

const W = 200;
const H = 220;
/** 戰鬥動作一格只停留不到半秒，少畫幾次就夠柔和 */
const passesOf = (spec: FigureSpec) => (spec.kind === 'strike' ? 9 : 14);
const DOME = 3;

let gl: THREE.WebGLRenderer | null = null;
let quad: { scene: THREE.Scene; cam: THREE.OrthographicCamera; add: THREE.ShaderMaterial; out: THREE.ShaderMaterial; mesh: THREE.Mesh } | null = null;

function renderer(): THREE.WebGLRenderer {
  if (gl) return gl;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.setClearColor(0x000000, 0);
  r.domElement.addEventListener('webglcontextlost', () => {
    gl = null;
    quad = null;
    env.map = null;
  });
  const pm = new THREE.PMREMGenerator(r);
  env.map = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const add = new THREE.ShaderMaterial({
    vertexShader: vs,
    fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv) * k; }',
    uniforms: { t: { value: null }, k: { value: 1 } },
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  const out = new THREE.ShaderMaterial({
    vertexShader: vs,
    fragmentShader: `uniform sampler2D t; varying vec2 vUv;
      vec3 srgb(vec3 c){ return mix(1.055 * pow(c, vec3(1.0/2.4)) - 0.055, c * 12.92, step(c, vec3(0.0031308))); }
      void main(){
        vec4 a = texture2D(t, vUv);
        float al = clamp(a.a, 0.0, 1.0);
        vec3 c = al > 0.001 ? a.rgb / a.a : vec3(0.0);
        // 亮部柔和收斂，避免白衣過曝
        vec3 hi = 0.72 + 0.28 * (1.0 - exp(-(c - 0.72) / 0.28));
        c = mix(c, hi, step(0.72, c));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(vec3(0.0), mix(vec3(l), c, 1.08));
        gl_FragColor = vec4(srgb(c) * al, al);
      }`,
    uniforms: { t: { value: null } },
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), out);
  m.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(m);
  quad = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), add, out, mesh: m };
  gl = r;
  return r;
}

export const SCALE: Record<Pose, { s: number; waist: number; yaw: number }> = {
  sit: { s: 1.08, waist: 47, yaw: 0 },
  fight: { s: 0.93, waist: 71, yaw: 0.2 },
};

function pose(g: THREE.Object3D, p: Pose) {
  const { s, waist, yaw } = SCALE[p];
  g.scale.setScalar(s);
  g.position.y = waist * s + (p === 'fight' ? 6 : 6);
  g.rotation.y = yaw;
}

function build(spec: FigureSpec): THREE.Group {
  const G = new THREE.Group();
  switch (spec.kind) {
    case 'body': {
      const B = buildBody({ pose: spec.pose, robe: spec.robe, outfit: spec.outfit, back: spec.back, gear: spec.gear });
      const h = buildHead({ hair: spec.hair, hairColor: spec.hairColor, face: spec.face, ornament: spec.ornament, crown: spec.gear.head });
      h.scale.setScalar(spec.pose === 'sit' ? 0.94 : 1);
      h.position.set(0, spec.pose === 'sit' ? 73 : 75, 2);
      h.rotation.x = spec.pose === 'sit' ? 0.05 : 0;
      B.add(h);
      pose(B, spec.pose);
      G.add(B);
      if (spec.pose === 'sit') {
        const c = buildCushion();
        c.position.set(0, 17.5, 8);
        G.add(c);
      }
      break;
    }
    case 'strike':
      G.add(buildStrike(spec));
      break;
    case 'treasure':
      G.add(buildTreasure(spec.avatar));
      break;
    case 'relic': {
      const r = buildRelic(spec.id);
      r.position.set(-70, 172, 0);
      r.rotation.z = 0.2;
      r.scale.setScalar(0.95);
      G.add(r);
      break;
    }
    case 'companion': {
      const c = buildCompanion(spec.id);
      c.position.set(spec.id === 'koi' ? 54 : 66, spec.id === 'koi' ? 50 : 8, 26);
      c.rotation.y = spec.id === 'koi' ? 0.3 : -0.35;
      c.scale.setScalar(0.86);
      G.add(c);
      break;
    }
    case 'monster': {
      const m = buildMonster(spec.id, spec.boss, spec.mood);
      m.scale.setScalar(0.92);
      m.position.y = 14;
      G.add(m);
      break;
    }
    case 'icon':
      G.add(buildIcon(spec.id));
      break;
  }
  return G;
}

const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));

/** 畫出一張透明背景的圖。px 是寬度像素 */
export async function renderFigure(spec: FigureSpec): Promise<Blob> {
  const r = renderer();
  const icon = spec.kind === 'icon';
  const strike = spec.kind === 'strike';
  const w = icon ? 256 : strike ? 912 : spec.kind === 'monster' ? 600 : 720;
  const h = icon ? 256 : strike ? Math.round((w * STRIKE_BOX.h) / STRIKE_BOX.w) : Math.round((w * H) / W);
  const PASSES = passesOf(spec);
  const model = build(spec);
  const scene = new THREE.Scene();
  scene.add(model);

  // 長焦鏡頭、微微俯視；z=0 平面剛好對上 200×220 的畫布
  const fov = 18;
  const cam = new THREE.PerspectiveCamera(fov, w / h, 1, 2000);
  const center = new THREE.Vector3(0, H / 2, 0);
  let half = H / 2;
  if (icon) {
    const box = new THREE.Box3().setFromObject(model, true);
    box.getCenter(center);
    const size = box.getSize(new THREE.Vector3());
    half = (Math.max(size.x, size.y) / 2) * 1.12 + size.z * 0.06;
  }
  const dist = half / Math.tan(((fov / 2) * Math.PI) / 180);
  if (strike) {
    // 鏡頭位置與立繪相同，只是取景範圍變大
    cam.fov = (Math.atan(STRIKE_BOX.h / 2 / dist) * 360) / Math.PI;
    center.y = H - (STRIKE_BOX.y + STRIKE_BOX.h / 2);
  }
  cam.near = dist * 0.4;
  cam.far = dist * 2;
  cam.updateProjectionMatrix();
  const tilt = 0.09;
  cam.position.set(center.x, center.y + Math.sin(tilt) * dist, center.z + Math.cos(tilt) * dist);
  cam.lookAt(center);
  const R = icon ? half * 1.6 : 165;

  const lights: THREE.DirectionalLight[] = [];
  for (let i = 0; i <= DOME; i++) {
    const l = new THREE.DirectionalLight(0xffffff, 1);
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    const c = l.shadow.camera;
    c.left = c.bottom = -R;
    c.right = c.top = R;
    c.near = 10;
    c.far = R * 6;
    l.shadow.bias = -0.0008;
    l.shadow.normalBias = R / 260;
    l.shadow.radius = 1.5;
    l.target.position.copy(center);
    scene.add(l, l.target);
    lights.push(l);
  }

  const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, samples: 4 } as const;
  const a = new THREE.WebGLRenderTarget(w, h, opts);
  const b = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
  const q = quad!;
  const halton = (i: number, base: number) => {
    let f = 1;
    let x = 0;
    while (i > 0) {
      f /= base;
      x += f * (i % base);
      i = Math.floor(i / base);
    }
    return x;
  };
  try {
    r.setRenderTarget(b);
    r.clear();
    const total = PASSES * DOME;
    for (let n = 0; n < PASSES; n++) {
      // 主光：左上前方的暖光，位置微微抖動形成柔邊
      const j1 = halton(n + 1, 2) - 0.5;
      const j2 = halton(n + 1, 3) - 0.5;
      lights[0].position.set(-0.55 + j1 * 0.5, 0.85 + j2 * 0.4, 0.95 + j1 * j2).normalize().multiplyScalar(R * 3).add(center);
      lights[0].color.set('#ffe9d2');
      lights[0].intensity = 2.1;
      for (let k = 0; k < DOME; k++) {
        // 天光：半球均勻取樣，上方偏冷、下方反射暖色
        const i = k * PASSES + n;
        const y = 1 - ((i + 0.5) / total) * 1.35;
        const phi = i * 2.399963;
        const s = Math.sqrt(Math.max(0, 1 - y * y));
        const l = lights[k + 1];
        l.position.set(Math.cos(phi) * s, y, Math.sin(phi) * s * 0.8 + 0.55).normalize().multiplyScalar(R * 3).add(center);
        l.color.set(y > 0 ? '#dfe8ff' : '#ffd9c4');
        l.intensity = ((y > 0 ? 0.75 + y * 0.6 : 1.05) * 4.6) / DOME;
      }
      cam.setViewOffset(w, h, halton(n + 1, 5) - 0.5, halton(n + 1, 7) - 0.5, w, h);
      r.setRenderTarget(a);
      r.clear();
      r.render(scene, cam);
      q.mesh.material = q.add;
      q.add.uniforms.t.value = a.texture;
      q.add.uniforms.k.value = 1 / PASSES;
      r.autoClear = false;
      r.setRenderTarget(b);
      r.render(q.scene, q.cam);
      r.autoClear = true;
      if (n % 3 === 2) await nextTask();
    }
    if (r.getContext().isContextLost()) throw new Error('WebGL 已中斷');
    r.setRenderTarget(null);
    r.setSize(w, h, false);
    q.mesh.material = q.out;
    q.out.uniforms.t.value = b.texture;
    r.clear();
    r.render(q.scene, q.cam);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(r.domElement, 0, 0);
    return await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('toBlob'))), 'image/png'));
  } finally {
    r.setRenderTarget(null);
    a.dispose();
    b.dispose();
    lights.forEach((l) => l.dispose());
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) {
        x.map?.dispose();
        x.dispose();
      }
    });
  }
}
