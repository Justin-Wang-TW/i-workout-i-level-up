// 金錢卦：三枚銅錢擲六次，由下而上成卦，依動爻數取辭（朱熹《易學啟蒙》的占法）
import { HEXAGRAMS, type Hexagram } from './zhouyi.ts';

/** 一枚銅錢：有字的一面為陰（2），無字的一面（背）為陽（3） */
export type CoinFace = 'word' | 'back';
/** 6 老陰、7 少陽、8 少陰、9 老陽 */
export type LineValue = 6 | 7 | 8 | 9;

export const LINE_LABEL: Record<LineValue, string> = { 6: '老陰', 7: '少陽', 8: '少陰', 9: '老陽' };
export const POSITION_LABEL = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

export function lineFromCoins(coins: CoinFace[]): LineValue {
  return coins.reduce<number>((s, c) => s + (c === 'back' ? 3 : 2), 0) as LineValue;
}

/** 擲三枚銅錢；rng 回傳 0–1 */
export function tossCoins(rng: () => number): CoinFace[] {
  return [0, 1, 2].map(() => (rng() < 0.5 ? 'word' : 'back'));
}

export const isYang = (v: LineValue) => v === 7 || v === 9;
export const isMoving = (v: LineValue) => v === 6 || v === 9;

/** 由下而上的六爻 → 卦 */
export function hexagramOf(bits: string): Hexagram {
  const h = HEXAGRAMS.find((x) => x.bits === bits);
  if (!h) throw new Error(`沒有這個卦：${bits}`);
  return h;
}

const TRIGRAM: Record<string, { name: string; image: string }> = {
  '111': { name: '乾', image: '天' },
  '000': { name: '坤', image: '地' },
  '100': { name: '震', image: '雷' },
  '010': { name: '坎', image: '水' },
  '001': { name: '艮', image: '山' },
  '011': { name: '巽', image: '風' },
  '101': { name: '離', image: '火' },
  '110': { name: '兌', image: '澤' },
};

/** 例如「水雷屯」「乾為天」，以及上下卦 */
export function fullName(h: Hexagram): { title: string; upper: string; lower: string } {
  const lower = TRIGRAM[h.bits.slice(0, 3)];
  const upper = TRIGRAM[h.bits.slice(3)];
  const title = upper.name === lower.name ? `${h.name}為${upper.image}` : `${upper.image}${lower.image}${h.name}`;
  return { title, upper: `${upper.name}${upper.image}`, lower: `${lower.name}${lower.image}` };
}

/** 爻題：初九、六二、九三…上六 */
export function lineName(h: Hexagram, i: number): string {
  const yang = h.bits[i] === '1';
  const num = yang ? '九' : '六';
  if (i === 0) return `初${num}`;
  if (i === 5) return `上${num}`;
  return `${num}${'二三四五'[i - 1]}`;
}

export interface ReadingText {
  /** 出處，例如「本卦卦辭」「屯・九五」 */
  label: string;
  text: string;
  /** 這次占卜應優先看的 */
  main: boolean;
}

export interface Reading {
  lines: LineValue[];
  primary: Hexagram;
  /** 沒有動爻時為 null */
  changed: Hexagram | null;
  /** 動爻位置（0 為初爻） */
  moving: number[];
  /** 依動爻數決定的讀法說明 */
  rule: string;
  texts: ReadingText[];
}

export function buildReading(lines: LineValue[]): Reading {
  if (lines.length !== 6) throw new Error('要擲滿六次');
  const primaryBits = lines.map((v) => (isYang(v) ? '1' : '0')).join('');
  const changedBits = lines.map((v) => (v === 9 ? '0' : v === 6 ? '1' : isYang(v) ? '1' : '0')).join('');
  const primary = hexagramOf(primaryBits);
  const moving = lines.map((v, i) => (isMoving(v) ? i : -1)).filter((i) => i >= 0);
  const changed = moving.length ? hexagramOf(changedBits) : null;
  const still = [0, 1, 2, 3, 4, 5].filter((i) => !moving.includes(i));
  const yaoText = (h: Hexagram, i: number, main: boolean): ReadingText => ({ label: `${h.name}・${lineName(h, i)}`, text: h.yao[i], main });
  const guaText = (h: Hexagram, label: string, main: boolean): ReadingText => ({ label: `${label}・${h.name}卦辭`, text: h.gua, main });

  let rule = '';
  let texts: ReadingText[] = [];
  switch (moving.length) {
    case 0:
      rule = '六爻皆靜，沒有動爻：看本卦的卦辭。';
      texts = [guaText(primary, '本卦', true)];
      break;
    case 1:
      rule = '一爻動：以本卦這一個動爻的爻辭為主，卦辭為輔。';
      texts = [yaoText(primary, moving[0], true), guaText(primary, '本卦', false)];
      break;
    case 2:
      rule = '二爻動：看本卦兩個動爻的爻辭，以位置在上的那一爻為主。';
      texts = [yaoText(primary, moving[1], true), yaoText(primary, moving[0], false)];
      break;
    case 3:
      rule = '三爻動：看本卦與變卦的卦辭，以本卦為主（貞），變卦為輔（悔）。';
      texts = [guaText(primary, '本卦', true), guaText(changed!, '變卦', false)];
      break;
    case 4:
      rule = '四爻動：看變卦中兩個不動之爻的爻辭，以下面那一爻為主。';
      texts = [yaoText(changed!, still[0], true), yaoText(changed!, still[1], false)];
      break;
    case 5:
      rule = '五爻動：看變卦中唯一不動那一爻的爻辭。';
      texts = [yaoText(changed!, still[0], true), guaText(changed!, '變卦', false)];
      break;
    default:
      if (primary.use) {
        rule = `六爻皆動，且本卦為${primary.name}：看「${primary.name === '乾' ? '用九' : '用六'}」。`;
        texts = [{ label: `${primary.name}・${primary.name === '乾' ? '用九' : '用六'}`, text: primary.use, main: true }, guaText(changed!, '變卦', false)];
      } else {
        rule = '六爻皆動：看變卦的卦辭。';
        texts = [guaText(changed!, '變卦', true), guaText(primary, '本卦', false)];
      }
  }
  return { lines, primary, changed, moving, rule, texts };
}
