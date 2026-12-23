// 妖物：和修士用同一套立體畫法。平常與受擊各一張圖疊在一起，打到時只切換顯示。
import type { MonsterDef } from '../../packages/game-core/index.ts';
import type { FigureSpec } from '../figure/spec.ts';
import { figureImage, useFigureImage } from '../figure/useFigure.ts';
import { MonsterFlat } from './MonsterFlat.tsx';

type Mood = 'idle' | 'hurt';
const specOf = (id: string, boss: boolean, mood: Mood): FigureSpec => ({ kind: 'monster', id, boss, mood });

/** 飄在空中的妖物，影子比較小、比較淡 */
const AIRBORNE = new Set(['bat', 'wisp']);

/** 先把接下來會出場的妖物畫好，換下一隻時不用等。回傳取消函式 */
export function preloadMonsters(list: { m: MonsterDef; boss: boolean }[]): () => void {
  let live = true;
  void (async () => {
    try {
      for (const { m, boss } of list)
        for (const mood of ['idle', 'hurt'] as const) {
          if (!live) return;
          await figureImage(specOf(m.id, boss, mood));
        }
    } catch {
      // 不能用 WebGL：MonsterArt 會自己改用平面圖
    }
  })();
  return () => {
    live = false;
  };
}

/** hurt：'swap' 會多備一張受擊圖，由外層的 .is-hurt 切換；'always' 只顯示受擊圖 */
export function MonsterArt({ m, boss = false, size = 120, hurt }: { m: MonsterDef; boss?: boolean; size?: number; hurt?: 'swap' | 'always' }) {
  const idle = useFigureImage(specOf(m.id, boss, 'idle'));
  const pain = useFigureImage(hurt ? specOf(m.id, boss, 'hurt') : null);
  // 換妖物時不要先閃出上一隻的圖
  const base = idle.loading ? null : idle.url;
  const ouch = pain.loading ? null : pain.url;
  const air = AIRBORNE.has(m.shape);
  const shown = hurt === 'always' ? (ouch ?? base) : base;
  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} className={`monster-art ${boss ? 'boss' : ''}`} aria-label={boss ? `頭目・${m.name}` : m.name} aria-busy={idle.loading} role="img">
      <ellipse cx="100" cy="205" rx={air ? 38 : 66} ry={air ? 6 : 10} fill="#000" opacity={air ? 0.18 : 0.28} />
      {boss && <circle cx="100" cy="122" r="92" fill={m.color} opacity="0.16" className="m-aura" />}
      <g className="m-bob">
        {shown ? (
          <>
            <image href={shown} width="200" height="220" className={hurt === 'swap' && ouch ? 'm-idle' : undefined} />
            {hurt === 'swap' && ouch && <image href={ouch} width="200" height="220" className="m-hurt" />}
          </>
        ) : (
          <g transform="translate(10 26) scale(1.8)" className={idle.failed ? undefined : 'm-wait'}>
            <MonsterFlat m={m} boss={boss} />
          </g>
        )}
      </g>
    </svg>
  );
}
