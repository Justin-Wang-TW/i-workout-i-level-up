// 背景音樂：整個遊戲共用一首，用 Web Audio 無縫循環。
// 手機瀏覽器要等使用者點過畫面才准出聲，所以第一次點擊時才開始下載與播放。
import { useEffect, useSyncExternalStore } from 'react';

/**
 * 循環區間（秒）：前奏只播一次，之後在曲子中段循環，不會播到結尾。
 * 檔案裡 92.8–95.2 秒已混入早 64 秒（20 小節）的同一段，所以兩個點前後的聲音相同，跳回去沒有接縫。
 */
export const LOOP = { start: 31.4, end: 95.4 };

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
let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let buffer: Promise<AudioBuffer> | null = null;

/** 音量用平方，滑桿聽起來才均勻 */
const level = () => prefs.volume ** 2;

function load(c: AudioContext) {
  if (!buffer) {
    buffer = fetch(`${import.meta.env.BASE_URL}bgm/theme.mp3?v=2`)
      .then((r) => {
        if (!r.ok) throw new Error(`bgm ${r.status}`);
        return r.arrayBuffer();
      })
      .then((b) => c.decodeAudioData(b));
    buffer.catch(() => (buffer = null));
  }
  return buffer;
}

function stop() {
  if (!ctx || !playing) return;
  const { source, gain } = playing;
  gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
  source.stop(ctx.currentTime + FADE * 1.5);
  playing = null;
}

async function start() {
  if (!ctx || !master || playing) return;
  let data: AudioBuffer;
  try {
    data = await load(ctx);
  } catch {
    return; // 離線又沒下載過：維持安靜，下次點擊再試
  }
  // 下載期間可能關掉音樂，或已經由另一次點擊開始播放
  if (!prefs.on || playing) return;
  const source = ctx.createBufferSource();
  source.buffer = data;
  source.loop = true;
  source.loopStart = LOOP.start;
  source.loopEnd = LOOP.end;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
  source.connect(gain).connect(master);
  source.start();
  playing = { source, gain };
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
  void start();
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

/** 放在最外層：處理點擊喚醒與切到背景 */
export function useBgm() {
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
