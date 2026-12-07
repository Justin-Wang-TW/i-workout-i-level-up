// 二十四節氣天象：洞府背景依節氣自動換上雪、雨、花、葉、螢火、烈日等效果
export type Precip = 'snow' | 'rain' | 'petal' | 'leaf' | 'firefly' | 'none';
export type Ground = 'snow' | 'frost' | 'green' | 'flowers' | 'gold' | null;

export interface SeasonFx {
  /** 天色濾鏡 */
  tint: string;
  tintOpacity: number;
  precip: Precip;
  /** 粒子數量 */
  amount: number;
  /** 山頭積雪 0–1 */
  snowCap: number;
  ground: Ground;
  thunder?: boolean;
  /** 夏日烈陽 */
  sun?: boolean;
  /** 冬至一陽來復、白露寒露的露珠 */
  glow?: boolean;
  dew?: boolean;
  /** 花瓣或葉子的顏色 */
  color?: string;
}

const FX: Record<string, SeasonFx> = {
  minor_cold: { tint: '#dfe8f0', tintOpacity: 0.3, precip: 'snow', amount: 40, snowCap: 0.85, ground: 'snow' },
  major_cold: { tint: '#e8eef5', tintOpacity: 0.4, precip: 'snow', amount: 70, snowCap: 1, ground: 'snow' },
  spring_begins: { tint: '#f6e8ec', tintOpacity: 0.15, precip: 'petal', amount: 14, snowCap: 0.3, ground: 'green', color: '#f7c6d4' },
  rain_water: { tint: '#9fb0bd', tintOpacity: 0.25, precip: 'rain', amount: 40, snowCap: 0, ground: 'green' },
  insects_awaken: { tint: '#6b6f85', tintOpacity: 0.3, precip: 'rain', amount: 30, snowCap: 0, ground: 'green', thunder: true },
  spring_equinox: { tint: '#ffe9f0', tintOpacity: 0.12, precip: 'petal', amount: 22, snowCap: 0, ground: 'flowers', color: '#f9b8cc' },
  clear_bright: { tint: '#cfe0d0', tintOpacity: 0.22, precip: 'rain', amount: 22, snowCap: 0, ground: 'green' },
  grain_rain: { tint: '#a9bfae', tintOpacity: 0.25, precip: 'rain', amount: 50, snowCap: 0, ground: 'green' },
  summer_begins: { tint: '#fff3c4', tintOpacity: 0.15, precip: 'none', amount: 0, snowCap: 0, ground: 'green', sun: true },
  grain_buds: { tint: '#f3f7d0', tintOpacity: 0.12, precip: 'firefly', amount: 10, snowCap: 0, ground: 'green' },
  grain_in_ear: { tint: '#b9c6c0', tintOpacity: 0.22, precip: 'rain', amount: 30, snowCap: 0, ground: 'green' },
  summer_solstice: { tint: '#ffe3a0', tintOpacity: 0.22, precip: 'firefly', amount: 8, snowCap: 0, ground: 'green', sun: true },
  minor_heat: { tint: '#ffdca0', tintOpacity: 0.2, precip: 'firefly', amount: 16, snowCap: 0, ground: 'green', sun: true },
  major_heat: { tint: '#ffcf8a', tintOpacity: 0.28, precip: 'none', amount: 0, snowCap: 0, ground: 'green', sun: true },
  autumn_begins: { tint: '#f6e2b8', tintOpacity: 0.12, precip: 'leaf', amount: 10, snowCap: 0, ground: 'green', color: '#e0a24a' },
  end_of_heat: { tint: '#f3d9a8', tintOpacity: 0.14, precip: 'leaf', amount: 16, snowCap: 0, ground: 'gold', color: '#d98b3a' },
  white_dew: { tint: '#e6eef2', tintOpacity: 0.2, precip: 'leaf', amount: 8, snowCap: 0, ground: 'gold', dew: true, color: '#d9a04a' },
  autumn_equinox: { tint: '#f2d19a', tintOpacity: 0.16, precip: 'leaf', amount: 24, snowCap: 0, ground: 'gold', color: '#c9622f' },
  cold_dew: { tint: '#d9dfe6', tintOpacity: 0.22, precip: 'leaf', amount: 20, snowCap: 0, ground: 'gold', dew: true, color: '#b8452a' },
  frost_descent: { tint: '#d5dde6', tintOpacity: 0.25, precip: 'leaf', amount: 14, snowCap: 0.25, ground: 'frost', color: '#a33a26' },
  winter_begins: { tint: '#cfd8e0', tintOpacity: 0.28, precip: 'snow', amount: 8, snowCap: 0.45, ground: 'frost' },
  minor_snow: { tint: '#dbe3ec', tintOpacity: 0.3, precip: 'snow', amount: 24, snowCap: 0.65, ground: 'frost' },
  major_snow: { tint: '#eef3f8', tintOpacity: 0.42, precip: 'snow', amount: 80, snowCap: 1, ground: 'snow' },
  winter_solstice: { tint: '#c9d3e6', tintOpacity: 0.32, precip: 'snow', amount: 30, snowCap: 0.9, ground: 'snow', glow: true },
};

export function seasonFx(termId: string): SeasonFx {
  return FX[termId] ?? FX.major_snow;
}
