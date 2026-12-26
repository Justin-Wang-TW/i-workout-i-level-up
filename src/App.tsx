import { useEffect, useState, type ReactNode } from 'react';
import { levelInfo } from '../packages/game-core/index.ts';
import { setBgm, useBgm, useBgmPrefs } from './audio/bgm.ts';
import { Breakthrough } from './components/Breakthrough.tsx';
import { Celebration } from './components/Celebration.tsx';
import {
  claimableMilestones,
  clearPathNotice,
  markCelebrated,
  pathProgress,
  plotReadyAt,
  settlePath,
  shouldCelebrate,
} from './state/cultivation.ts';
import { getInv } from './state/inventory.ts';
import { Path } from './screens/Path.tsx';
import { CloudSyncProvider } from './cloud/CloudSync.tsx';
import { BackupProvider } from './cloud/Backup.tsx';
import { parseAuthLink } from './cloud/authLink.ts';
import { ConflictBanner } from './screens/CloudPanels.tsx';
import { ResetPassword } from './screens/ResetPassword.tsx';
import { IdleKeeper } from './screens/Battle.tsx';
import { settleStepGoal } from './state/season.ts';
import { GameProvider, useGame } from './state/GameContext.tsx';
import { claimableCount, markLevelSeen, streakOn, totalXp } from './state/game.ts';
import { History } from './screens/History.tsx';
import { Onboarding } from './screens/Onboarding.tsx';
import { Quests } from './screens/Quests.tsx';
import { Settings } from './screens/Settings.tsx';
import { Status } from './screens/Status.tsx';
import { Workout } from './screens/Workout.tsx';
import { WalkSession } from './gps/WalkSession.tsx';

type Tab = 'status' | 'quests' | 'path' | 'history' | 'settings';

const ICONS: Record<Tab, ReactNode> = {
  status: <path d="M2 20l6.5-11 4 6 3-4.5L22 20zM17.5 4.5a2 2 0 1 0 0 .01" />,
  quests: <path d="M6 3h12v18l-6-4-6 4z" />,
  path: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a4.5 4.5 0 0 1 0 9a4.5 4.5 0 0 0 0 9" />
      <circle cx="12" cy="7.5" r="1" />
      <circle cx="12" cy="16.5" r="1" />
    </>
  ),
  history: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
};

const LABELS: Record<Tab, string> = { status: '洞府', quests: '任務', path: '修行', history: '紀錄', settings: '設定' };

function LevelUpOverlay() {
  const { save, update } = useGame();
  const info = levelInfo(totalXp(save));
  if (info.level <= save.lastSeenLevel || !save.player) return null;
  return (
    <Breakthrough
      player={save.player}
      fromLevel={save.lastSeenLevel}
      toLevel={info.level}
      onDone={() => update(markLevelSeen)}
    />
  );
}

/** 今日功課圓滿時的慶祝（升級動畫優先） */
function CelebrationOverlay() {
  const { save, today, update } = useGame();
  if (!save.player || !shouldCelebrate(save, today)) return null;
  if (levelInfo(totalXp(save)).level > save.lastSeenLevel) return null;
  const p = pathProgress(save, today);
  return (
    <Celebration
      dayNo={p?.completed ?? 0}
      streak={streakOn(save, today)}
      hasPath={!!p}
      onDone={() => update((s) => markCelebrated(s, today))}
    />
  );
}

/** 逆天模式結算與通知 */
function PathKeeper() {
  const { save, today, update, notify } = useGame();
  const hard = save.path?.hard;
  useEffect(() => {
    if (hard) update((s) => settlePath(s, today));
  }, [hard, today, update]);
  const notice = save.path?.notice;
  useEffect(() => {
    if (!notice) return;
    notify('【天道示警】', notice);
    update(clearPathNotice);
  }, [notice, notify, update]);
  return null;
}

/** 每週一自動調整個人步數目標 */
function GoalKeeper() {
  const { save, today, update, notify } = useGame();
  const hasPlayer = !!save.player;
  const week = save.player?.stepGoalWeek;
  useEffect(() => {
    if (!hasPlayer) return;
    const r = settleStepGoal(save, today);
    if (r.save === save) return;
    update((s) => settleStepGoal(s, today).save);
    if (r.notice) notify('【道途調整】', r.notice);
    // 只在換週或第一次載入時檢查
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPlayer, week, today]);
  return null;
}

function Toasts() {
  const { toasts } = useGame();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <strong>{t.title}</strong>
          {t.body && <span>{t.body}</span>}
        </div>
      ))}
    </div>
  );
}

function BgmToggle() {
  const { on } = useBgmPrefs();
  return (
    <button className={`bgm-toggle ${on ? 'on' : ''}`} aria-pressed={on} aria-label="背景音樂" title="背景音樂" onClick={() => setBgm({ on: !on })}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18V6l10-2v12" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="16.5" cy="16" r="2.5" />
        {!on && <path d="M3 3l18 18" />}
      </svg>
    </button>
  );
}

function Shell() {
  const { save, today } = useGame();
  const [tab, setTabState] = useState<Tab>(() => {
    // 從推播通知點進來時，網址會帶 ?tab=…
    const t = new URLSearchParams(window.location.search).get('tab');
    return t && t in LABELS ? (t as Tab) : 'status';
  });
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; tab?: string } | null;
      if (d?.type === 'open-tab' && d.tab && d.tab in LABELS) setTabState(d.tab as Tab);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, []);
  useBgm();
  // 切換分頁時回到頂端
  const setTab = (t: Tab) => {
    setTabState(t);
    window.scrollTo(0, 0);
  };
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const [pathSection, setPathSection] = useState<'path' | 'look' | 'boss' | 'battle' | 'divine'>('path');

  if (!save.player) {
    return (
      <>
        <Onboarding />
        <Toasts />
      </>
    );
  }

  const badge = claimableCount(save, today);
  const inv = getInv(save);
  const nowMs = Date.now();
  const pathBadge =
    claimableMilestones(save, today).length +
    (inv.expedition && Date.parse(inv.expedition.end) <= nowMs ? 1 : 0) +
    inv.plots.filter((p) => p && plotReadyAt(p) <= nowMs).length;

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">我運動，我升級<small>修仙錄</small></span>
        <span className="topbar-right">
          <span className="muted mono">{today}</span>
          <BgmToggle />
        </span>
      </header>
      <main>
        <ConflictBanner />
        {tab === 'status' && (
          <Status
            onOpenWorkout={() => setWorkoutOpen(true)}
            onOpenWalk={() => setWalkOpen(true)}
            onGoQuests={() => setTab('quests')}
            onGoPath={() => {
              setPathSection('path');
              setTab('path');
            }}
            onGoLook={() => {
              setPathSection('look');
              setTab('path');
            }}
            onGoBoss={() => {
              setPathSection('boss');
              setTab('path');
            }}
            onGoBattle={() => {
              setPathSection('battle');
              setTab('path');
            }}
            onGoDivine={() => {
              setPathSection('divine');
              setTab('path');
            }}
          />
        )}
        {tab === 'quests' && <Quests />}
        {tab === 'path' && <Path key={pathSection} initial={pathSection} />}
        {tab === 'history' && <History />}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="tabbar" aria-label="主選單">
        {(Object.keys(LABELS) as Tab[]).map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => {
              if (t === 'path') setPathSection('path');
              setTab(t);
            }} aria-current={tab === t ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
              {ICONS[t]}
            </svg>
            <span>{LABELS[t]}</span>
            {t === 'quests' && badge > 0 && <span className="badge">{badge}</span>}
            {t === 'path' && pathBadge > 0 && <span className="badge">{pathBadge}</span>}
          </button>
        ))}
      </nav>
      {workoutOpen && <Workout onClose={() => setWorkoutOpen(false)} />}
      {walkOpen && <WalkSession onClose={() => setWalkOpen(false)} />}
      <LevelUpOverlay />
      <CelebrationOverlay />
      <PathKeeper />
      <GoalKeeper />
      <IdleKeeper />
      <Toasts />
    </div>
  );
}

export default function App() {
  // 從重設密碼信點進來：只顯示設定密碼，不啟動遊戲與雲端備份
  const [link, setLink] = useState(() => parseAuthLink(window.location));
  if (link) return <ResetPassword link={link} onClose={() => setLink(null)} />;
  return (
    <GameProvider>
      <CloudSyncProvider>
        <BackupProvider>
          <Shell />
        </BackupProvider>
      </CloudSyncProvider>
    </GameProvider>
  );
}
