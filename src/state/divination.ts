// 金錢卦紀錄
import type { LineValue } from '../../packages/game-core/index.ts';
import { newId } from './game.ts';
import type { DivinationRecord, SaveData } from './types.ts';

export const MAX_DIVINATIONS = 50;

export function addDivination(save: SaveData, question: string, lines: LineValue[], now = new Date()): { save: SaveData; record: DivinationRecord } {
  const record: DivinationRecord = { id: newId(), at: now.toISOString(), question: question.trim().slice(0, 200), lines };
  return { save: { ...save, divinations: [record, ...(save.divinations ?? [])].slice(0, MAX_DIVINATIONS) }, record };
}

export function deleteDivination(save: SaveData, id: string): SaveData {
  return { ...save, divinations: (save.divinations ?? []).filter((d) => d.id !== id) };
}

/** 安全的亂數（擲銅錢用） */
export function coinRng(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] / 2 ** 32;
  }
  return Math.random();
}
