import { describe, expect, it } from 'vitest';
import { lookOf } from '../components/PlayerFigure.tsx';
import type { Look } from '../components/look.ts';
import { specKey, type FigureSpec } from './spec.ts';

const body = (gear: Record<string, string | undefined>): FigureSpec => ({
  kind: 'body', pose: 'sit', hair: 'bun', hairColor: '#1e1c26', robe: '#2f8f83', outfit: 'robe', back: 'none', face: 'calm', ornament: 'none', gear,
});

describe('紙娃娃描述', () => {
  it('穿戴順序不同、欄位空著，都算同一張圖', () => {
    expect(specKey(body({ head: 'jade_pin', robe: 'fox_robe' }))).toBe(specKey(body({ robe: 'fox_robe', waist: undefined, head: 'jade_pin' })));
  });
  it('換一件裝備就是另一張圖', () => {
    expect(specKey(body({ robe: 'fox_robe' }))).not.toBe(specKey(body({ robe: 'star_robe' })));
  });
  it('舊存檔沒有衣裝與背飾時補上預設值，並保留原本的選擇', () => {
    const old = { style: 'chibi', hair: 'long', hairColor: '#4a3326', robe: '#6a4fa3', face: 'smile', ornament: 'leaf', companion: 'fox', scene: 'bamboo' } as Look;
    expect(lookOf({ avatar: 'sword', look: old })).toMatchObject({ ...old, outfit: 'robe', back: 'none' });
  });
});
