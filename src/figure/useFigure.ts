// 取得紙娃娃圖片：記憶體 → 手機快取 → 現場繪製。同一造型只會畫一次。
import { useEffect, useState } from 'react';
import { FIGURE_VERSION, specKey, type FigureSpec } from './spec.ts';

/** 名稱要和 public/sw.js 保留的快取一致 */
const STORE = 'iwlu-figures';
const KEEP = 180;

const urls = new Map<string, string>();
const pending = new Map<string, Promise<string>>();
/** WebGL 不能用時就不再嘗試，直接用平面備援圖 */
let broken = false;

const address = (key: string) => new URL(`./__figure/${encodeURIComponent(key)}`, window.location.href).href;

async function openStore(): Promise<Cache | null> {
  try {
    return 'caches' in window ? await caches.open(STORE) : null;
  } catch {
    return null;
  }
}

async function trim(store: Cache) {
  const keys = await store.keys();
  const tag = `/__figure/${encodeURIComponent(`${FIGURE_VERSION}:`)}`;
  const old = keys.filter((k) => !k.url.includes(tag));
  const extra = keys.filter((k) => k.url.includes(tag)).slice(0, -KEEP);
  await Promise.all([...old, ...extra].map((k) => store.delete(k)));
}

// 一次只畫一張；人物優先於圖示，同類中最新的要求先畫（換裝時馬上看到結果）
type Job = { spec: FigureSpec; ok: (b: Blob) => void; no: (e: unknown) => void };
const jobs: Job[] = [];
let working = false;

function draw(spec: FigureSpec): Promise<Blob> {
  return new Promise((ok, no) => {
    jobs.push({ spec, ok, no });
    void work();
  });
}

async function work() {
  if (working) return;
  working = true;
  // 讓同一輪畫面更新的要求都進來再排順序
  await new Promise((r) => setTimeout(r, 0));
  while (jobs.length) {
    let i = jobs.length - 1;
    while (i > 0 && jobs[i].spec.kind === 'icon') i--;
    if (jobs[i].spec.kind === 'icon') i = 0;
    const [job] = jobs.splice(i, 1);
    try {
      if (broken) throw new Error('WebGL 無法使用');
      const { renderFigure } = await import('./render.ts');
      // 切到背景時 WebGL 可能被系統收回，失敗時重建一次再試
      job.ok(await renderFigure(job.spec).catch(() => renderFigure(job.spec)));
    } catch (e) {
      broken = true;
      job.no(e);
    }
  }
  working = false;
}

async function load(spec: FigureSpec, key: string): Promise<string> {
  const store = await openStore();
  const hit = await store?.match(address(key)).catch(() => undefined);
  let blob = hit ? await hit.blob() : null;
  if (!blob) {
    blob = await draw(spec);
    // 存不進快取（例如空間不足）不影響顯示
    if (store)
      void store
        .put(address(key), new Response(blob, { headers: { 'Content-Type': 'image/png' } }))
        .then(() => trim(store))
        .catch(() => undefined);
  }
  const url = URL.createObjectURL(blob);
  urls.set(key, url);
  return url;
}

export function figureImage(spec: FigureSpec): Promise<string> {
  const key = specKey(spec);
  const ready = urls.get(key);
  if (ready) return Promise.resolve(ready);
  let p = pending.get(key);
  if (!p) {
    p = load(spec, key).finally(() => pending.delete(key));
    pending.set(key, p);
  }
  return p;
}

/** 換裝時先保留上一張圖，新圖畫好才換上，畫面不會閃 */
export function useFigureImage(spec: FigureSpec | null): { url: string | null; loading: boolean; failed: boolean } {
  const key = spec ? specKey(spec) : '';
  const [state, set] = useState<{ key: string; url: string | null; failed: boolean }>(() => ({ key, url: urls.get(key) ?? null, failed: false }));
  useEffect(() => {
    if (!spec) return set({ key, url: null, failed: false });
    let live = true;
    figureImage(spec).then(
      (url) => live && set({ key, url, failed: false }),
      () => live && set({ key, url: null, failed: true }),
    );
    return () => {
      live = false;
    };
    // spec 的內容完全由 key 決定
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const ready = urls.get(key);
  return { url: key ? (ready ?? state.url) : null, loading: !!key && !ready && !state.failed, failed: state.failed && state.key === key };
}
