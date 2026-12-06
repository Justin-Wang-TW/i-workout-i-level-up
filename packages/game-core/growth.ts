// 自動調整目標（v1.0 起）：連續輕鬆達標就調高一點，常常沒達到就降一點。
import { GAME_CONFIG } from './config.ts';

export interface GoalAdjustment {
  goal: number;
  change: 'up' | 'down' | 'same';
}

/**
 * 依上一週有幾天達到個人步數目標，算出這週的新目標。
 * @param hitDays 上週達標天數（0–7）
 * @param activeDays 上週有任何步數紀錄的天數；太少時不調整，避免沒同步就被降目標
 */
export function adjustStepGoal(current: number, hitDays: number, activeDays: number): GoalAdjustment {
  const a = GAME_CONFIG.adaptiveSteps;
  if (activeDays < 4) return { goal: current, change: 'same' };
  if (hitDays >= a.raiseIfDays) {
    const goal = Math.min(a.max, current + a.step);
    return { goal, change: goal > current ? 'up' : 'same' };
  }
  if (hitDays <= a.lowerIfDays) {
    const goal = Math.max(a.min, current - a.step);
    return { goal, change: goal < current ? 'down' : 'same' };
  }
  return { goal: current, change: 'same' };
}
