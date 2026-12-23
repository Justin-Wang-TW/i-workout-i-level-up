import { describe, expect, it } from 'vitest';
import { SECONDS, loopRange, parsePrefs } from './bgm.ts';

describe('背景音樂', () => {
  it('曲子檔案存在', () => {
    expect(Object.keys(import.meta.glob('../../public/bgm/*.mp3'))).toEqual(['../../public/bgm/theme.mp3']);
    expect(SECONDS).toBeGreaterThan(30);
  });

  it('設定壞掉或沒有時用預設值，音量限制在 0–1', () => {
    expect(parsePrefs(null)).toEqual({ on: true, volume: 0.7 });
    expect(parsePrefs('壞掉')).toEqual({ on: true, volume: 0.7 });
    expect(parsePrefs('null')).toEqual({ on: true, volume: 0.7 });
    expect(parsePrefs('{"on":false,"volume":3}')).toEqual({ on: false, volume: 1 });
  });

  it('循環範圍跳過 mp3 多出來的空白', () => {
    expect(loopRange(80, 80)).toEqual([0, 80]);
    const [a, b] = loopRange(80.05, 80);
    expect(a).toBeCloseTo(0.025, 2);
    expect(b - a).toBeCloseTo(80, 6);
    expect(b).toBeLessThanOrEqual(80.05);
  });
});
