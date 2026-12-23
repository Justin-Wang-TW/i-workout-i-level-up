import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../../packages/game-core/index.ts';
import { BONE, MOVES3, cueAt, poseAt3, skeleton3, type V3 } from './motion.ts';

const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const each = (f: (id: string, s: ReturnType<typeof skeleton3>, i: number) => void) => {
  for (const [id, m] of Object.entries(MOVES3)) for (let i = 0; i <= 200; i += 1) f(id, skeleton3(poseAt3(m, i / 200)), i);
};

describe('立體動作示範', () => {
  it('每個功法都有示範，時間點與要點依序排列', () => {
    for (const e of EXERCISES) expect(MOVES3[e.id], e.id).toBeDefined();
    for (const [id, m] of Object.entries(MOVES3)) {
      expect(m.keys[0].t, id).toBe(0);
      expect(m.keys.at(-1)!.t, id).toBe(1);
      m.keys.slice(1).forEach((k, i) => expect(k.t, id).toBeGreaterThan(m.keys[i].t));
      expect(m.cues[0].t, id).toBe(0);
      m.cues.forEach((c, i) => expect(cueAt(m, c.t), id).toBe(i));
    }
  });

  it('手腳長度不變，關節與腳掌不穿過地面', () => {
    each((id, s, i) => {
      for (const k of [0, 1] as const) {
        expect(dist(s.hips[k], s.knees[k]), `${id}@${i}`).toBeCloseTo(BONE.thigh, 3);
        expect(dist(s.knees[k], s.ankles[k]), `${id}@${i}`).toBeCloseTo(BONE.shin, 3);
        expect(dist(s.shoulders[k], s.elbows[k]), `${id}@${i}`).toBeCloseTo(BONE.upperArm, 3);
        expect(dist(s.elbows[k], s.wrists[k]), `${id}@${i}`).toBeCloseTo(BONE.forearm, 3);
        expect(s.knees[k][1], `${id} 膝 @${i}`).toBeGreaterThan(3.5);
        expect(s.elbows[k][1], `${id} 肘 @${i}`).toBeGreaterThan(2);
        expect(s.wrists[k][1], `${id} 腕 @${i}`).toBeGreaterThan(2);
        expect(s.ankles[k][1], `${id} 踝 @${i}`).toBeGreaterThan(s.floor[k] - 0.4);
      }
    });
  });

  it('每個功法都有錯誤示範，和標準動作有明顯差別且不穿過地面', () => {
    for (const [id, m] of Object.entries(MOVES3)) {
      expect(m.faults.length, id).toBeGreaterThan(0);
      for (const f of m.faults) {
        let gap = 0;
        for (let i = 0; i <= 100; i += 1) {
          const [a, b] = [skeleton3(poseAt3(m, i / 100)), skeleton3(poseAt3(m, i / 100, f))];
          for (const k of [0, 1] as const) {
            expect(b.knees[k][1], `${id} ${f.label} @${i}`).toBeGreaterThan(2);
            gap = Math.max(gap, dist(a.knees[k], b.knees[k]), dist(a.elbows[k], b.elbows[k]), dist(a.hip, b.hip), dist(a.neck, b.neck), dist(a.wrists[k], b.wrists[k]), dist(a.frame.head.up, b.frame.head.up) * 14);
          }
        }
        expect(gap, `${id} ${f.label}`).toBeGreaterThan(5);
      }
    }
  });

  it('動作連續，沒有瞬間跳動（含循環接點）', () => {
    for (const [id, m] of Object.entries(MOVES3)) {
      const at = (i: number) => skeleton3(poseAt3(m, i / 400));
      for (let i = 0; i < 400; i += 1) {
        const [a, b] = [at(i), at(i + 1)];
        for (const k of [0, 1] as const)
          for (const j of ['knees', 'ankles', 'elbows', 'wrists'] as const) expect(dist(a[j][k], b[j][k]), `${id} ${j} @${i}`).toBeLessThan(6);
      }
    }
  });

  it('撐地的手掌與踩地的腳保持不動', () => {
    for (const [id, idx] of [['pushup', 0], ['mountain_climber', 0]] as const) {
      const m = MOVES3[id];
      const w0 = skeleton3(poseAt3(m, 0)).wrists[idx];
      for (let i = 0; i <= 50; i += 1) expect(dist(skeleton3(poseAt3(m, i / 50)).wrists[idx], w0), id).toBeLessThan(1);
    }
    const sq = MOVES3.squat;
    const f0 = skeleton3(poseAt3(sq, 0)).ankles[0];
    for (let i = 0; i <= 50; i += 1) expect(dist(skeleton3(poseAt3(sq, i / 50)).ankles[0], f0)).toBeLessThan(0.5);
  });
});
