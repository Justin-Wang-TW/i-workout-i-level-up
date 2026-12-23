import { describe, expect, it } from 'vitest';
import { BOSSES, MONSTERS } from '../../packages/game-core/index.ts';
import { MONSTER_IDS } from './monsters.ts';

describe('妖物造型', () => {
  it('每一種妖物與秘境首領都有自己的立體造型', () => {
    for (const { id } of [...MONSTERS, ...BOSSES]) expect(MONSTER_IDS).toContain(id);
  });
});
