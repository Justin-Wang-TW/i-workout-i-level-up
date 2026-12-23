// v1.0：秘境首領、節氣節日活動、印記收集、個人步數目標
import { useState } from 'react';
import {
  ALL_SEALS,
  BOSS_REWARD,
  EVENT_REWARD,
  GAME_CONFIG,
  diffDays,
  gearById,
  nextEvent,
  weekStartOf,
  addDays,
  type BossDef,
} from '../../packages/game-core/index.ts';
import { Panel, ProgressBar } from '../components/ui.tsx';
import { GearIcon } from '../components/GearIcon.tsx';
import { useFigureImage } from '../figure/useFigure.ts';
import { useGame } from '../state/GameContext.tsx';
import { stepGoalOf } from '../state/game.ts';
import { bossStatus, claimBoss, claimEvent, collectedSeals, eventStatus, setStepGoal } from '../state/season.ts';

const WEEKDAY = '一二三四五六日';

/** 首領肖像：圓印為底，立體妖獸從印中探出頭來 */
export function BossEmblem({ boss, size = 72, defeated = false }: { boss: BossDef; size?: number; defeated?: boolean }) {
  const art = useFigureImage({ kind: 'monster', id: boss.id, boss: false, mood: defeated ? 'hurt' : 'idle' });
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`boss-emblem ${defeated ? 'defeated' : ''}`} aria-hidden="true">
      <defs>
        <radialGradient id={`bg-${boss.id}`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor={boss.color} stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0b0f1a" stopOpacity="0.95" />
        </radialGradient>
        {/* 上半部不裁切，犄角和耳朵可以超出圓印 */}
        <clipPath id={`clip-${boss.id}`}>
          <path d="M-10 -20 H110 V50 H96 A46 46 0 0 1 4 50 H-10Z" />
        </clipPath>
      </defs>
      <circle cx="50" cy="52" r="45" fill={`url(#bg-${boss.id})`} stroke={boss.color} strokeWidth="2.5" />
      <circle cx="50" cy="52" r="39" fill="none" stroke={boss.color} strokeOpacity="0.35" strokeDasharray="3 4" />
      {art.url && !art.loading ? (
        <image href={art.url} x="2" y="-7" width="96" height="105.6" clipPath={`url(#clip-${boss.id})`} />
      ) : (
        art.failed && (
          <g>
            <path d="M30 34 Q22 16 34 12 Q32 24 40 32Z M70 34 Q78 16 66 12 Q68 24 60 32Z" fill={boss.color} opacity="0.9" />
            <path d="M28 44 Q30 28 50 27 Q70 28 72 44 Q74 60 62 70 Q56 78 50 79 Q44 78 38 70 Q26 60 28 44Z" fill="#141a2b" stroke={boss.color} strokeWidth="2" />
            <path d="M36 47 L46 50 L37 53Z M64 47 L54 50 L63 53Z" fill="#ffe28a" />
            <path d="M44 66 L46 73 L48 66Z M52 66 L54 73 L56 66Z" fill="#f3ead2" />
          </g>
        )
      )}
      {defeated && <path d="M22 22 L78 78" stroke="#c0392b" strokeWidth="6" strokeLinecap="round" opacity="0.85" />}
    </svg>
  );
}

function ClaimBossButton() {
  const { save, today, update, notify } = useGame();
  const st = bossStatus(save, today);
  if (!st.defeated) return null;
  if (st.claimed) return <span className="ok">已收下戰利品</span>;
  return (
    <button
      className="btn btn-gold btn-block"
      onClick={() => {
        const r = claimBoss(save, today);
        if (!r.xp) return;
        update((s) => claimBoss(s, today).save);
        notify(`【斬妖除魔】${st.boss.name}`, `修為 +${r.xp}・靈石 +${r.stones}${r.drop ? `・得到「${gearById(r.drop)?.name}」` : ''}`);
      }}
    >
      收下戰利品
    </button>
  );
}

/** 洞府上的精簡版 */
export function BossMini({ onOpen }: { onOpen: () => void }) {
  const { save, today } = useGame();
  const st = bossStatus(save, today);
  const left = diffDays(today, addDays(weekStartOf(today), 7));
  return (
    <Panel title="秘境首領" right={<span className="muted">{st.defeated ? (st.claimed ? '已斬殺' : '可領戰利品') : `${left} 日後離去`}</span>}>
      <button className="boss-mini" onClick={onOpen}>
        <BossEmblem boss={st.boss} size={56} defeated={st.defeated} />
        <div className="grow">
          <div className="boss-name">{st.boss.name}</div>
          <ProgressBar value={st.hp - st.dealt} max={st.hp} tone="gold" />
          <div className="muted mono">
            血量 {(st.hp - st.dealt).toLocaleString()} / {st.hp.toLocaleString()}
          </div>
        </div>
        <span className="chev" aria-hidden="true">›</span>
      </button>
    </Panel>
  );
}

export function BossSection() {
  const { save, today } = useGame();
  const st = bossStatus(save, today);
  const left = diffDays(today, addDays(st.weekStart, 7));
  const drop = gearById(st.boss.drop);
  return (
    <>
      <Panel title="本週秘境首領" right={<span className="muted">每週一更換・還剩 {left} 日</span>}>
        <div className="boss-hero">
          <BossEmblem boss={st.boss} size={110} defeated={st.defeated} />
          <div className="grow">
            <div className="boss-name lg">{st.boss.name}</div>
            <p className="muted">{st.boss.lore}</p>
            <ProgressBar value={st.hp - st.dealt} max={st.hp} tone="gold" />
            <div className="mono">
              血量 {(st.hp - st.dealt).toLocaleString()} / {st.hp.toLocaleString()}
              {st.defeated && <span className="ok">・已斬殺</span>}
            </div>
          </div>
        </div>
        <p className="hint">
          這週的步數、喝水、淬體、運動、按時用膳和入定都會變成傷害。打倒後得修為 {BOSS_REWARD.xp}、靈石{' '}
          {st.firstKill ? BOSS_REWARD.stones : BOSS_REWARD.repeatStones}
          {st.firstKill && drop ? `，第一次擊敗還會掉落法寶「${drop.name}」：${drop.desc}` : ''}。
        </p>
        {drop && (
          <div className="boss-drop">
            <GearIcon id={drop.id} size={48} dim={st.firstKill} />
            <div>
              <div>掉落：{drop.name}</div>
              <div className="muted">{st.firstKill ? drop.desc : '已經得到過了'}</div>
            </div>
          </div>
        )}
        <ClaimBossButton />
      </Panel>

      <Panel title="本週戰報">
        <ul className="boss-log">
          {st.days.map((d) => (
            <li key={d.day}>
              <span className="mono">
                {d.day.slice(5).replace('-', '/')}（{WEEKDAY[(new Date(`${d.day}T00:00:00Z`).getUTCDay() + 6) % 7]}）
              </span>
              <span className="grow muted">{d.hits.length ? d.hits.map((h) => `${h.label} ${h.damage}`).join('・') : '尚未出手'}</span>
              <b className="mono">{d.total}</b>
            </li>
          ))}
        </ul>
        <p className="hint">傷害算法：每 100 步 1 點（上限 200）、喝水達標 60、淬體 80、運動每分鐘 2 點（上限 90 分鐘）、每餐按時 10、睡滿 7 小時 30。</p>
      </Panel>

      <SealsPanel />
    </>
  );
}

/** 節氣節日印記收集 */
export function SealsPanel() {
  const { save, today } = useGame();
  const got = collectedSeals(save);
  const next = nextEvent(addDays(today, 1));
  return (
    <Panel title="節氣印記" right={<span className="muted mono">{got.size} / {ALL_SEALS.length}</span>}>
      <p className="hint">
        二十四節氣和春節、元宵、端午、七夕、中秋、重陽、除夕當天，洞府會出現限定功課，完成可得修為 {EVENT_REWARD.xp}、靈石 {EVENT_REWARD.stones} 和一枚印記。
        {next && `下一個是 ${next.day.slice(5).replace('-', '/')} 的「${next.event.name}」。`}
      </p>
      <div className="seal-grid">
        {ALL_SEALS.map((s) => (
          <span key={s.id} className={`seal ${got.has(s.id) ? 'got' : ''}`} title={s.name}>
            {s.name}
          </span>
        ))}
      </div>
    </Panel>
  );
}

/** 洞府上的節氣節日功課（只有當天才出現） */
export function EventPanel() {
  const { save, today, update, notify } = useGame();
  const st = eventStatus(save, today);
  if (!st) return null;
  const e = st.event;
  const isBinary = st.target === 1;
  return (
    <Panel title={`${e.kind === 'term' ? '節氣' : '佳節'}・${e.name}`} className="event-panel" right={<span className="muted">今日限定</span>}>
      <p className="event-lore">{e.lore}</p>
      <div className="quest-top">
        <div>
          <div className="quest-name">{e.questName}</div>
          <div className="quest-desc">{e.questDesc}</div>
        </div>
        <div className="quest-xp mono">+{EVENT_REWARD.xp} 修為</div>
      </div>
      {!isBinary && (
        <>
          <ProgressBar value={st.current} max={st.target} tone={st.completed ? 'gold' : 'jade'} />
          <div className="quest-progress mono">
            {Math.round(st.current).toLocaleString()} / {st.target.toLocaleString()}
          </div>
        </>
      )}
      {st.claimed ? (
        <span className="ok">已得「{e.name}」印記</span>
      ) : st.completed ? (
        <button
          className="btn btn-gold btn-block"
          onClick={() => {
            update((s) => claimEvent(s, today));
            notify(`【${e.name}印記】`, `修為 +${EVENT_REWARD.xp}・靈石 +${EVENT_REWARD.stones}`);
          }}
        >
          領取印記
        </button>
      ) : (
        <span className="muted">進行中</span>
      )}
    </Panel>
  );
}

/** 設定頁：個人步數目標 */
export function StepGoalField() {
  const { save, today, update, notify } = useGame();
  const goal = stepGoalOf(save);
  const [v, setV] = useState(String(goal));
  const a = GAME_CONFIG.adaptiveSteps;
  return (
    <div className="field">
      <span>踏雲初行・個人步數目標</span>
      <div className="form-row">
        <input className="grow" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} />
        <button
          className="btn btn-primary"
          onClick={() => {
            const n = Number(v);
            if (!Number.isFinite(n) || n <= 0) return;
            update((s) => setStepGoal(s, n, today));
            notify('已更新步數目標');
          }}
        >
          儲存
        </button>
      </div>
      <p className="hint">
        每週一自動調整：上週有 {a.raiseIfDays} 天以上達標就加 {a.step} 步，只有 {a.lowerIfDays} 天以下就減 {a.step} 步（範圍 {a.min.toLocaleString()}–
        {a.max.toLocaleString()}）。周天行功的 8,000 步是揮汗有禮門檻，固定不變。
      </p>
    </div>
  );
}
