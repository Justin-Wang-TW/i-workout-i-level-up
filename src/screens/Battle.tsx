// v1.2 降妖：放置打怪。修士自動出招，妖物受擊倒下，關掉 App 也會繼續。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IDLE, bossDpsNeeded, herbById, levelInfo, monsterFor, termOf, type HerbId, type MonsterDef } from '../../packages/game-core/index.ts';
import { framesOf, moveFor, trailColors, type Hit } from '../battle/moves.ts';
import { useBattle } from '../battle/useBattle.ts';
import { MonsterArt, preloadMonsters } from '../components/Monster.tsx';
import { PlayerFigure, lookOf } from '../components/PlayerFigure.tsx';
import { Scene } from '../components/Scene.tsx';
import { seasonFx } from '../components/season.ts';
import { Panel, ProgressBar } from '../components/ui.tsx';
import { useGame } from '../state/GameContext.tsx';
import { totalXp } from '../state/game.ts';
import { collectIdle, idleView, retryIdleBoss, settleIdle } from '../state/idle.ts';
import { getInv } from '../state/inventory.ts';

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** 每隔 ms 毫秒重繪一次 */
function useTicker(ms: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

function herbText(herbs: Partial<Record<HerbId, number>>): string {
  return (Object.entries(herbs) as [HerbId, number][]).map(([id, n]) => `${herbById(id).name}×${n}`).join('、');
}

/** 攻擊力改變時先結算，讓變強之前的時間用舊攻擊力算 */
export function IdleKeeper() {
  const { save, today, update } = useGame();
  const v = save.player ? idleView(save, today, new Date()) : null;
  const dps = v?.power.dps ?? 0;
  const stored = save.idle?.dps;
  useEffect(() => {
    if (!save.player) return;
    if (stored !== dps) update((s) => settleIdle(s, today, new Date()));
  }, [dps, stored, today, update, save.player]);
  return null;
}

/** 戰鬥畫面：修士在左、妖物在右 */
function Arena({ height = 230, figure = 120 }: { height?: number; figure?: number }) {
  const { save, today } = useGame();
  const [now, setNow] = useState(() => new Date());
  const v = idleView(save, today, now);
  const player = save.player!;
  const realm = levelInfo(totalXp(save)).realm.id;
  const inv = getInv(save);
  const look = lookOf(player);
  const still = reducedMotion() || v.full;

  const avatar = player.avatar;
  const { relic, robe } = inv.equipped;
  const move = useMemo(() => moveFor(avatar, { relic }), [avatar, relic]);
  const frames = useMemo(() => framesOf(move), [move]);
  const trail = useMemo(() => trailColors({ robe }), [robe]);

  // 血量與傷害數字都在「打到」的那一刻才更新，畫面和出招同步
  const [blow, setBlow] = useState<{ n: number; crit: boolean } | null>(null);
  const onHit = useCallback((_h: Hit, crit: boolean) => {
    setNow(new Date());
    setBlow((b) => ({ n: (b?.n ?? 0) + 1, crit }));
  }, []);
  const stage = useBattle({ move, trail, paused: still, onHit });
  useEffect(() => {
    if (!still) return;
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, [still]);

  // 打倒時，舊的妖物留下來播倒下動畫
  const killKey = v.state.totalKills;
  const prev = useRef<{ key: number; m: MonsterDef; boss: boolean } | null>(null);
  const [dying, setDying] = useState<{ id: number; m: MonsterDef; boss: boolean } | null>(null);
  useEffect(() => {
    const p = prev.current;
    if (p && p.key !== killKey && !still) {
      setDying({ id: killKey, m: p.m, boss: p.boss });
      const t = window.setTimeout(() => setDying(null), 700);
      prev.current = { key: killKey, m: v.monster, boss: v.boss };
      return () => window.clearTimeout(t);
    }
    prev.current = { key: killKey, m: v.monster, boss: v.boss };
  }, [killKey, v.monster, v.boss, still]);

  // 這一關會出場的妖物先畫好，頭目排最後
  const { stage: floor, stuck } = v.state;
  useEffect(() => {
    if (still) return;
    const small = Array.from({ length: IDLE.killsPerStage - 1 }, (_, i) => ({ m: monsterFor(floor, i), boss: false }));
    return preloadMonsters(stuck ? small : [...small, { m: monsterFor(floor, IDLE.killsPerStage - 1), boss: true }]);
  }, [floor, stuck, still]);

  const dmg = Math.max(1, Math.round((v.power.dps * move.dur) / move.hits.length));
  const sizeOf = (boss: boolean) => figure * (boss ? 1.18 : 1);

  return (
    <div className="arena">
      <Scene id={look.scene} height={height} season={seasonFx(termOf(today).id)}>
        <div className="arena-stage" ref={stage.stage}>
          <div className="arena-hud">
            <span className="arena-stage-no">第 {v.state.stage} 關</span>
            <span className="arena-wave">
              {v.boss ? '頭目' : v.state.stuck ? '修煉中' : `${v.state.kills + 1} / ${IDLE.killsPerStage}`}
            </span>
          </div>
          <div className="arena-player" ref={stage.player}>
            <PlayerFigure
              player={player}
              realm={realm}
              size={figure}
              gear={inv.equipped}
              animate={!still}
              pose="fight"
              frames={still ? undefined : frames}
              weapon={move.weapon}
              strikeRef={stage.figure}
            />
          </div>
          <canvas className="arena-fx" ref={stage.canvas} aria-hidden="true" />
          <div className="arena-monster">
            <div className="m-hp">
              <span className="m-name">
                {v.boss && <b>頭目・</b>}
                {v.monster.name}
              </span>
              <ProgressBar value={v.hpLeft * v.hp} max={v.hp} tone={v.boss ? 'gold' : 'jade'} />
            </div>
            <div className="m-react" ref={stage.foe}>
              <div className="m-body" key={`m${killKey}`}>
                <MonsterArt m={v.monster} boss={v.boss} size={sizeOf(v.boss)} hurt={still ? undefined : 'swap'} />
              </div>
            </div>
            {dying && (
              <div className="m-dying" key={`d${dying.id}`}>
                <MonsterArt m={dying.m} boss={dying.boss} size={sizeOf(dying.boss)} hurt="always" />
              </div>
            )}
            {!still && blow && (
              <span key={`n${blow.n}`} className={`dmg-num mono ${blow.crit ? 'crit' : ''}`} aria-hidden="true">
                {blow.crit ? `${dmg * 2}!` : dmg}
              </span>
            )}
          </div>
          {v.full && <div className="arena-full">戰利品袋已滿，收下後繼續降妖</div>}
        </div>
      </Scene>
    </div>
  );
}

/** 洞府上的小卡 */
export function BattleMini({ onOpen }: { onOpen: () => void }) {
  const { save, today, now } = useGame();
  const v = idleView(save, today, now);
  const p = v.state.pending;
  return (
    <Panel title="降妖" right={<span className="muted">第 {v.state.stage} 關・攻擊 {v.power.dps}</span>}>
      <button className="battle-mini" onClick={onOpen}>
        <MonsterArt m={v.monster} boss={v.boss} size={52} />
        <div className="grow">
          <div>{v.full ? '戰利品袋已滿！' : v.state.stuck ? `頭目太強，留在本關修煉` : `正在討伐${v.monster.name}`}</div>
          <div className="muted mono">
            待收：靈石 {Math.floor(p.stones).toLocaleString()}・妖物 {p.kills}
          </div>
        </div>
        <span className="chev" aria-hidden="true">›</span>
      </button>
    </Panel>
  );
}

export function BattleSection() {
  const { save, today, update, notify } = useGame();
  const now = useTicker(1000);
  const v = idleView(save, today, now);
  const p = v.state.pending;
  const need = bossDpsNeeded(v.state.stage);
  const pct = Math.min(100, Math.round(((p.sec ?? 0) / (IDLE.maxHours * 3600)) * 100));
  const nextBossMonster = monsterFor(v.state.stage, IDLE.killsPerStage - 1);

  return (
    <>
      <Panel title="降妖" right={<span className="muted">最高第 {v.state.best} 關・共斬 {v.state.totalKills.toLocaleString()}</span>}>
        <Arena />
        <div className="power-row">
          <div>
            <div className="muted">攻擊力</div>
            <b className="mono power-num">{v.power.dps}</b>
          </div>
          <div className="grow power-detail muted">
            根基 {v.power.base}
            {v.power.buffPct > 0 ? <span className="buff">・戰意 +{v.power.buffPct}%</span> : '・今天還沒有戰意加成'}
          </div>
        </div>
        <p className="hint">
          每完成一項今日功課，戰意 +{IDLE.questBuffPct}%（最多 +{IDLE.questBuffMax}%）。升級、累積屬性、收集法寶也會變強。
        </p>
      </Panel>

      <Panel title="戰利品" right={<span className="muted">{pct}%・最多存 {IDLE.maxHours} 小時</span>}>
        <ProgressBar value={pct} max={100} tone={v.full ? 'gold' : 'jade'} />
        <div className="loot-row">
          <span>
            <i className="gem" aria-hidden="true" /> 靈石 <b className="mono">{Math.floor(p.stones).toLocaleString()}</b>
          </span>
          <span>
            妖物 <b className="mono">{p.kills.toLocaleString()}</b>
          </span>
        </div>
        {Object.keys(p.herbs).length > 0 && <p className="muted">頭目掉落：{herbText(p.herbs)}</p>}
        <button
          className="btn btn-gold btn-block"
          disabled={!p.kills}
          onClick={() => {
            const r = collectIdle(save, today, new Date());
            if (!r.kills) return;
            update((s) => collectIdle(s, today, new Date()).save);
            const h = herbText(r.herbs);
            notify('【降妖歸來】', `斬妖 ${r.kills} 隻・靈石 +${r.stones}${h ? `・${h}` : ''}`);
          }}
        >
          收下戰利品
        </button>
      </Panel>

      {v.state.stuck && (
        <Panel title="頭目擋路">
          <div className="boss-block">
            <MonsterArt m={nextBossMonster} boss size={64} />
            <p className="grow">
              第 {v.state.stage} 關頭目要在 {IDLE.bossTimeLimitSec} 秒內打倒，需要攻擊力 <b className="mono">{need}</b>，你目前是{' '}
              <b className="mono">{v.power.dps}</b>。先在本關修煉，完成今天的功課就能提升戰意。
            </p>
          </div>
          <button
            className="btn btn-primary btn-block"
            disabled={v.power.dps < need}
            onClick={() => {
              update((s) => retryIdleBoss(s, today, new Date()));
              notify('再戰頭目！');
            }}
          >
            {v.power.dps < need ? `還差 ${Math.ceil((need - v.power.dps) * 10) / 10} 攻擊力` : '再戰頭目'}
          </button>
        </Panel>
      )}

      <Panel title="規則">
        <ul className="hint rule-list">
          <li>每關 {IDLE.killsPerStage - 1} 隻小妖加 1 隻頭目，打倒頭目才能進下一關，每 3 關的頭目會掉落靈草。</li>
          <li>頭目要在 {IDLE.bossTimeLimitSec} 秒內打倒，打不過就留在本關修煉，攻擊力夠了會自動再挑戰。</li>
          <li>關掉 App 也會繼續打，戰利品最多累積 {IDLE.maxHours} 小時，記得回來收。</li>
        </ul>
      </Panel>
    </>
  );
}
