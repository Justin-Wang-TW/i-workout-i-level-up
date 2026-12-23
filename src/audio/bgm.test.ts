import { describe, expect, it } from 'vitest';
import { LOOP, parsePrefs } from './bgm.ts';

describe('背景音樂', () => {
  it('曲子檔案存在', () => {
    expect(Object.keys(import.meta.glob('../../public/bgm/*.mp3'))).toEqual(['../../public/bgm/theme.mp3']);
  });

  it('設定壞掉或沒有時用預設值，音量限制在 0–1', () => {
    expect(parsePrefs(null)).toEqual({ on: true, volume: 0.7 });
    expect(parsePrefs('壞掉')).toEqual({ on: true, volume: 0.7 });
    expect(parsePrefs('null')).toEqual({ on: true, volume: 0.7 });
    expect(parsePrefs('{"on":false,"volume":3}')).toEqual({ on: false, volume: 1 });
  });

  it('循環長度剛好是 20 個小節（75 BPM、四拍），才接得上拍子', () => {
    expect(LOOP.end - LOOP.start).toBeCloseTo(20 * 4 * (60 / 75), 6);
  });
});
