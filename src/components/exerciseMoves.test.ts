import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../../packages/game-core/index.ts';
import { GROUND_Y, LEN, MOVES, poseAt, skeleton, type Vec } from './exerciseMoves.ts';

const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('淬體功法動作示範', () => {
  it('動作池裡的每個動作都有示範動畫', () => {
    // 核心撐體類只有立體示範：從正側面看火柴人都像棒式，容易誤導
    for (const e of EXERCISES.slice(0, 10)) expect(MOVES[e.id], e.id).toBeDefined();
  });

  it('關鍵影格從 0 開始、到 1 結束且依序排列，靜止格存在', () => {
    for (const [id, m] of Object.entries(MOVES)) {
      expect(m.keys[0].t, id).toBe(0);
      expect(m.keys[m.keys.length - 1].t, id).toBe(1);
      for (let i = 1; i < m.keys.length; i += 1) expect(m.keys[i].t, id).toBeGreaterThanOrEqual(m.keys[i - 1].t);
      expect(m.keys[m.still], id).toBeDefined();
    }
  });

  it('整個循環中手腳長度不變、不穿過地面、不跑出畫面', () => {
    for (const [id, m] of Object.entries(MOVES)) {
      for (let i = 0; i <= 100; i += 1) {
        const s = skeleton(m, poseAt(m, i / 100));
        for (const k of [0, 1] as const) {
          expect(dist(s.hip, s.knees[k]), id).toBeCloseTo(LEN.thigh, 3);
          expect(dist(s.knees[k], s.feet[k]), id).toBeCloseTo(LEN.shin, 3);
          expect(dist(s.neck, s.elbows[k]), id).toBeCloseTo(LEN.upperArm, 3);
          expect(dist(s.elbows[k], s.hands[k]), id).toBeCloseTo(LEN.forearm, 3);
        }
        const pts = [s.hip, s.neck, ...s.knees, ...s.feet, ...s.elbows, ...s.hands];
        for (const [pi, p] of pts.entries()) {
          expect(p[1], `${id} @${i} pt${pi}`).toBeLessThanOrEqual(GROUND_Y + 0.5);
          expect(p[1], `${id} @${i}`).toBeGreaterThanOrEqual(-10);
          expect(p[0], `${id} @${i}`).toBeGreaterThanOrEqual(0);
          expect(p[0], `${id} @${i}`).toBeLessThanOrEqual(200);
        }
        expect(s.head[1] + LEN.head, `${id} head @${i}`).toBeLessThanOrEqual(GROUND_Y + 0.5);
      }
    }
  });
});
