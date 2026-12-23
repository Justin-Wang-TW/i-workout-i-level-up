// 背景音樂：用 Web Audio 無縫循環，換場景時淡入淡出。曲子由 tools/bgm.py 產生。
// 手機瀏覽器要等使用者點過畫面才准出聲，所以第一次點擊時才開始下載與播放。
import { useEffect, useSyncExternalStore } from 'react';

export type Track = 'cave' | 'journey' | 'battle' | 'training' | 'stillness';
/** 每首的實際秒數：mp3 解碼後頭尾可能多一小段空白，循環時要跳過 */
export const TRACKS: Record<Track, { name: string; seconds: number }> = {
  cave: { name: '雲岫', seconds: 80 },
  journey: { name: '行氣', seconds: 88.421 },
  battle: { name: '斬妖', seconds: 76.19 },
  training: { name: '鍛骨', seconds: 80 },
  stillness: { name: '歸真', seconds: 76.8 },
};

export interface BgmPrefs {
  on: boolean;
  /** 0–1 */
  volume: number;
}
const KEY = 'iwlu-bgm';
const FADE = 1.2;
const DEFAULTS: BgmPrefs = { on: true, volume: 0.7 };

export function parsePrefs(raw: string | null): BgmPrefs {
  try {
    const v = JSON.parse(raw ?? '{}') as Partial<BgmPrefs> | null;
    const volume = typeof v?.volume === 'number' && Number.isFinite(v.volume) ? Math.min(1, Math.max(0, v.volume)) : DEFAULTS.volume;
    return { on: typeof v?.on === 'boolean' ? v.on : DEFAULTS.on, volume };
  } catch {
    return DEFAULTS;
  }
}

/** 解碼後的長度比原曲多出的部分，前面最多是編碼器的 1105 個取樣 */
export function loopRange(decoded: number, seconds: number): [number, number] {
  const extra = decoded - seconds;
  if (extra < 0.002) return [0, decoded];
  const start = Math.min(extra, 1105 / 44100);
  return [start, start + seconds];
}

const read = () => {
  try {
    return parsePrefs(localStorage.getItem(KEY));
  } catch {
    return DEFAULTS;
  }
};

let prefs = typeof localStorage === 'undefined' ? DEFAULTS : read();
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let playing: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null;
let base: Track = 'cave';
const overrides: { track: Track }[] = [];
const buffers = new Map<Track, Promise<AudioBuffer>>();

const wanted = (): Track => overrides.at(-1)?.track ?? base;
/** 音量用平方，滑桿聽起來才均勻 */
const level = () => prefs.volume ** 2;

function load(c: AudioContext, track: Track) {
  const hit = buffers.get(track);
  if (hit) {
    buffers.delete(track);
    buffers.set(track, hit);
    return hit;
  }
  const p = fetch(`${import.meta.env.BASE_URL}bgm/${track}.mp3?v=1`)
    .then((r) => {
      if (!r.ok) throw new Error(`bgm ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => c.decodeAudioData(b));
  buffers.set(track, p);
  p.catch(() => buffers.delete(track));
  // 解碼後很占記憶體，只留最近兩首
  for (const k of buffers.keys()) {
    if (buffers.size <= 2) break;
    buffers.delete(k);
  }
  return p;
}

function stop() {
  if (!ctx || !playing) return;
  const { source, gain } = playing;
  gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
  source.stop(ctx.currentTime + FADE * 1.5);
  playing = null;
}

async function sync() {
  if (!ctx || !master) return;
  if (!prefs.on) {
    stop();
    return;
  }
  const track = wanted();
  if (playing?.track === track) return;
  let buffer: AudioBuffer;
  try {
    buffer = await load(ctx, track);
  } catch {
    return; // 離線又沒下載過：維持安靜，下次切換畫面再試
  }
  // 下載期間可能又換了畫面或關掉音樂
  if (!prefs.on || wanted() !== track || playing?.track === track) return;
  stop();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  [source.loopStart, source.loopEnd] = loopRange(buffer.duration, TRACKS[track].seconds);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
  source.connect(gain).connect(master);
  source.start(0, source.loopStart);
  playing = { track, source, gain };
}

/** 使用者點畫面時呼叫：建立或喚醒音訊 */
function wake() {
  if (!prefs.on || document.hidden) return;
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    // iPhone：跟著靜音鍵，也不打斷使用者自己在聽的音樂
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = level();
    master.connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  void sync();
}

export function setBgm(change: Partial<BgmPrefs>) {
  prefs = { ...prefs, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // 無法儲存時，這次開啟期間仍有效
  }
  if (ctx && master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
  if (prefs.on) wake();
  else stop();
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const useBgmPrefs = () => useSyncExternalStore(subscribe, () => prefs);

/** 放在最外層：設定目前分頁的曲子，並處理點擊喚醒與切到背景 */
export function useBgmBase(track: Track) {
  useEffect(() => {
    base = track;
    void sync();
  }, [track]);
  useEffect(() => {
    const onVisible = () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend().catch(() => undefined);
      else if (prefs.on) void ctx.resume().catch(() => undefined);
    };
    document.addEventListener('click', wake);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('click', wake);
      document.removeEventListener('visibilitychange', onVisible);
      stop();
    };
  }, []);
}

/** 畫面開著的期間改放另一首，離開就換回來 */
export function useBgm(track: Track) {
  useEffect(() => {
    const entry = { track };
    overrides.push(entry);
    void sync();
    return () => {
      overrides.splice(overrides.indexOf(entry), 1);
      void sync();
    };
  }, [track]);
}
