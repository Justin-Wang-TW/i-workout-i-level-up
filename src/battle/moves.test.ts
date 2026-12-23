import { describe, expect, it } from 'vitest';
import { GEAR } from '../../packages/game-core/index.ts';
import { FX } from '../vendor/pixelfx/index.js';
import { MOVES, framesOf, moveFor, stanceAt, trailColors } from './moves.ts';

describe('降妖招式表', () => {
  for (const [id, m] of Object.entries(MOVES)) {
    it(`${id}：頭尾都站在原位，才能一套接一套`, () => {
      expect(stanceAt(m, 0)).toEqual({ frame: 'guard', x: 0, y: 0 });
      expect(stanceAt(m, m.dur)).toEqual({ frame: 'guard', x: 0, y: 0 });
      expect(framesOf(m)[0]).toBe('guard');
    });
    it(`${id}：時間由早到晚，命中時已經出招，最後一擊只有一下`, () => {
      const ts = m.keys.map((k) => k[0]);
      expect(ts).toEqual([...ts].sort((a, b) => a - b));
      expect(m.hits.filter((h) => h.finisher)).toEqual([m.hits.at(-1)]);
      for (const h of m.hits) {
        expect(h.t).toBeLessThan(m.dur);
        expect(['cut', 'down', 'rise', 'thrust', 'cast', 'slam']).toContain(stanceAt(m, h.t).frame);
      }
      for (const c of m.cues) expect(FX[c.fx]).toBeDefined();
    });
  }
  it('每件法器都讓最後一擊帶上特效', () => {
    const relics = GEAR.filter((g) => g.slot === 'relic');
    expect(relics.length).toBeGreaterThan(0);
    for (const g of relics) {
      const m = moveFor('sword', { relic: g.id });
      expect(m.cues.length).toBe(MOVES.sword.cues.length + 1);
      expect(m.cues.every((c) => c.t >= 0)).toBe(true);
    }
  });
  it('劍光顏色跟著法衣', () => {
    expect(trailColors({})).toBeUndefined();
    expect(trailColors({ robe: 'star_robe' })![3]).toBe('#b28dff');
  });
});
