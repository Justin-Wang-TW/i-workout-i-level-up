import { describe, expect, it } from 'vitest';
import { HEXAGRAMS, buildReading, fullName, hexagramOf, lineFromCoins, lineName, termOf, type LineValue } from '../../packages/game-core/index.ts';

describe('六十四卦資料', () => {
  it('64 卦、六爻齊全、卦象不重複', () => {
    expect(HEXAGRAMS).toHaveLength(64);
    expect(new Set(HEXAGRAMS.map((h) => h.bits)).size).toBe(64);
    for (const h of HEXAGRAMS) {
      expect(h.yao).toHaveLength(6);
      expect(h.gua.length).toBeGreaterThan(1);
      expect(h.hint.length).toBeGreaterThan(5);
      // 簡轉繁常見錯字
      expect(`${h.gua}${h.yao.join('')}`).not.toMatch(/[兇於鹹鬥]/);
    }
    expect(HEXAGRAMS.filter((h) => h.use).map((h) => h.name)).toEqual(['乾', '坤']);
  });

  it('卦名與爻題', () => {
    expect(fullName(hexagramOf('100010')).title).toBe('水雷屯');
    expect(fullName(hexagramOf('111111')).title).toBe('乾為天');
    expect(fullName(hexagramOf('101010')).title).toBe('水火既濟');
    const tun = hexagramOf('100010');
    expect([0, 1, 2, 3, 4, 5].map((i) => lineName(tun, i))).toEqual(['初九', '六二', '六三', '六四', '九五', '上六']);
  });
});

describe('金錢卦', () => {
  it('三枚銅錢：字為 2、背為 3', () => {
    expect(lineFromCoins(['back', 'back', 'back'])).toBe(9);
    expect(lineFromCoins(['word', 'word', 'word'])).toBe(6);
    expect(lineFromCoins(['back', 'word', 'word'])).toBe(7);
    expect(lineFromCoins(['back', 'back', 'word'])).toBe(8);
  });

  const read = (lines: LineValue[]) => buildReading(lines);

  it('第一次擲出是初爻（最下面）', () => {
    // 初爻陽、其餘陰 → 地雷復
    const r = read([7, 8, 8, 8, 8, 8]);
    expect(r.primary.name).toBe('復');
    expect(r.changed).toBeNull();
    expect(r.texts).toEqual([expect.objectContaining({ label: '本卦・復卦辭', main: true })]);
  });

  it('一爻動：本卦動爻爻辭為主', () => {
    const r = read([9, 7, 7, 7, 7, 7]);
    expect(r.primary.name).toBe('乾');
    expect(r.changed!.name).toBe('姤');
    expect(r.texts[0]).toMatchObject({ label: '乾・初九', text: '潛龍，勿用。', main: true });
  });

  it('二爻動：以上面那一爻為主', () => {
    const r = read([9, 7, 7, 7, 9, 7]);
    expect(r.texts[0]).toMatchObject({ label: '乾・九五', main: true });
    expect(r.texts[1]).toMatchObject({ label: '乾・初九', main: false });
  });

  it('三爻動：本卦卦辭為主、變卦卦辭為輔', () => {
    const r = read([9, 9, 9, 7, 7, 7]);
    expect(r.changed!.name).toBe('否');
    expect(r.texts.map((t) => t.label)).toEqual(['本卦・乾卦辭', '變卦・否卦辭']);
  });

  it('四爻動：變卦兩個不動爻，以下爻為主', () => {
    const r = read([7, 9, 9, 9, 7, 9]);
    // 變卦 1 0 0 0 1 0 → 屯；不動的是初爻與五爻
    expect(r.changed!.name).toBe('屯');
    expect(r.texts[0]).toMatchObject({ label: '屯・初九', main: true });
    expect(r.texts[1]).toMatchObject({ label: '屯・九五', main: false });
  });

  it('五爻動：變卦唯一不動之爻', () => {
    const r = read([9, 9, 7, 9, 9, 9]);
    expect(r.changed!.bits).toBe('001000');
    expect(r.texts[0]).toMatchObject({ label: '謙・九三', main: true });
  });

  it('六爻皆動：乾看用九、坤看用六、其他看變卦卦辭', () => {
    expect(read([9, 9, 9, 9, 9, 9]).texts[0]).toMatchObject({ label: '乾・用九', text: '見群龍無首，吉。' });
    expect(read([6, 6, 6, 6, 6, 6]).texts[0]).toMatchObject({ label: '坤・用六', text: '利永貞。' });
    const r = read([9, 6, 9, 6, 9, 6]);
    expect(r.primary.name).toBe('既濟');
    expect(r.changed!.name).toBe('未濟');
    expect(r.texts[0]).toMatchObject({ label: '變卦・未濟卦辭', main: true });
  });
});

describe('節氣天象', () => {
  it('依日期找到目前的節氣', () => {
    expect(termOf('2026-12-07').name).toBe('大雪');
    expect(termOf('2026-12-06').name).toBe('小雪');
    expect(termOf('2026-12-22').name).toBe('冬至');
    expect(termOf('2027-01-02').name).toBe('冬至');
    expect(termOf('2026-02-04').name).toBe('立春');
  });
});
