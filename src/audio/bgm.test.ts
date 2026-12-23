import { describe, expect, it } from 'vitest';
import { TRACKS, loopRange, parsePrefs } from './bgm.ts';
import { trackForSection, trackForTab } from './scenes.ts';

describe('背景音樂', () => {
  it('每首曲子都有檔案', () => {
    const files = Object.keys(import.meta.glob('../../public/bgm/*.mp3'));
    expect(files.map((f) => f.split('/').at(-1)).sort()).toEqual(Object.keys(TRACKS).map((t) => `${t}.mp3`).sort());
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

  it('不同畫面放不同曲子', () => {
    expect(trackForTab('status')).toBe('cave');
    expect(trackForTab('quests')).toBe('journey');
    expect(trackForSection('battle')).toBe('battle');
    expect(trackForSection('divine')).toBe('stillness');
    expect(trackForSection('gear')).toBe('journey');
  });
});
