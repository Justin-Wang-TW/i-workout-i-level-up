import { useEffect, useState } from 'react';
import { COURSE_LABEL, DIFFICULTY_LABEL, MAX_LEVEL, planMinutes, restBefore, trainingPlan, type Course, type Effort, type TrainingStep } from '../../packages/game-core/index.ts';
import { ExerciseDemo } from '../components/ExerciseDemo.tsx';
import { Panel, ProgressBar } from '../components/ui.tsx';
import { useGame } from '../state/GameContext.tsx';
import { completeBodyweight, getDayLog, rateBodyweight, trainingPoints, updatePlayer } from '../state/game.ts';

const EFFORTS: { id: Effort; label: string; reply: string }[] = [
  { id: 'easy', label: '太輕鬆', reply: '好，下次直接加量。' },
  { id: 'right', label: '剛剛好', reply: '很好，照這個步調慢慢加。' },
  { id: 'hard', label: '太吃力', reply: '收到，下次先減一點。' },
];

const stepName = (s: TrainingStep) => `${s.exercise.name}${s.side ? `・${s.side === 'left' ? '左' : '右'}手撐` : ''}`;

type Phase =
  | { kind: 'safety' }
  | { kind: 'intro' }
  | { kind: 'exercise'; index: number }
  | { kind: 'rest'; next: number }
  | { kind: 'done' };

function useCountdown(seconds: number, running: boolean, onEnd: () => void, resetKey: string) {
  // 計時狀態綁定 resetKey：換到下一個動作時自動從頭開始，不會沿用上一個的剩餘秒數
  const [state, setState] = useState({ key: resetKey, left: seconds });
  const left = state.key === resetKey ? state.left : seconds;
  useEffect(() => {
    if (!running) return;
    if (left <= 0) {
      onEnd();
      return;
    }
    const t = window.setTimeout(() => setState({ key: resetKey, left: left - 1 }), 1000);
    return () => window.clearTimeout(t);
  }, [running, left, onEnd, resetKey]);
  return left;
}

export function Workout({ onClose }: { onClose: () => void }) {
  const { save, today, update, notify } = useGame();
  const player = save.player!;
  const [course, setCourse] = useState<Course>('daily');
  // 份量在打開時就固定，完成後升層不會改動正在顯示的內容
  const [points] = useState(() => trainingPoints(save, today));
  const plan = trainingPlan(today, player.difficulty, points, course);
  const menu = plan.steps;
  // 今天已練過、再練一次：可以無限次進入，但修為與累進進度每天只算一次
  const [extra, setExtra] = useState(() => getDayLog(save, today).bodyweightDone);
  const [effort, setEffort] = useState<Effort | null>(null);
  const next = trainingPlan(today, player.difficulty, trainingPoints(save, today), course);
  const [phase, setPhase] = useState<Phase>(player.safetyAcknowledged ? { kind: 'intro' } : { kind: 'safety' });
  const [running, setRunning] = useState(false);

  const current = phase.kind === 'exercise' ? menu[phase.index] : null;
  const isTimed = current?.exercise.kind === 'seconds';

  const goNext = () => {
    if (phase.kind !== 'exercise') return;
    setRunning(false);
    if (phase.index >= menu.length - 1) {
      const again = getDayLog(save, today).bodyweightDone;
      setExtra(again);
      update((s) => completeBodyweight(s, today));
      setPhase({ kind: 'done' });
      notify('【淬體功法】功成！', again ? '今日加練完成' : '前往「任務」領取修為');
    } else {
      setPhase({ kind: 'rest', next: phase.index + 1 });
    }
  };

  const exerciseLeft = useCountdown(
    current && isTimed ? current.amount : 0,
    phase.kind === 'exercise' && isTimed && running,
    goNext,
    phase.kind === 'exercise' ? `ex-${phase.index}` : 'none',
  );

  const endRest = () => {
    if (phase.kind === 'rest') {
      setPhase({ kind: 'exercise', index: phase.next });
      // 核心淬煉是間歇訓練，休息完直接開始計時
      setRunning(course === 'core');
    }
  };
  const restLeft = useCountdown(phase.kind === 'rest' ? restBefore(plan, phase.next) : 0, phase.kind === 'rest', endRest, phase.kind === 'rest' ? `rest-${phase.next}` : 'none');

  const doneCount = phase.kind === 'exercise' ? phase.index : phase.kind === 'rest' ? phase.next : phase.kind === 'done' ? menu.length : 0;

  return (
    <div className="overlay workout">
      <div className="workout-inner">
        <div className="workout-head">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕ 離開
          </button>
          <span className="muted">
            {COURSE_LABEL[course]}・{DIFFICULTY_LABEL[player.difficulty]}
          </span>
        </div>
        <ProgressBar value={doneCount} max={menu.length} />

        {phase.kind === 'safety' && (
          <Panel title="修煉前須知">
            <ul className="plain">
              <li>運動中如有胸悶、頭暈、疼痛，請立即停止。</li>
              <li>有心血管疾病、懷孕、受傷或慢性病者，請先詢問醫師。</li>
              <li>選擇平穩、不易滑倒的地面，動作以標準優先、不求快。</li>
            </ul>
            <button
              className="btn btn-primary btn-block"
              onClick={() => {
                update((s) => updatePlayer(s, { safetyAcknowledged: true }));
                setPhase({ kind: 'intro' });
              }}
            >
              我了解了
            </button>
          </Panel>
        )}

        {phase.kind === 'intro' && (
          <Panel title="今日功法" right={<span className="muted">約 {planMinutes(plan)} 分鐘</span>}>
            <div className="segmented">
              {(Object.keys(COURSE_LABEL) as Course[]).map((c) => (
                <button key={c} className={course === c ? 'active' : ''} aria-pressed={course === c} onClick={() => setCourse(c)}>
                  {COURSE_LABEL[c]}
                </button>
              ))}
            </div>
            <p className="train-level">
              <b>
                第 {plan.level} 層<small> / {MAX_LEVEL}</small>
              </b>
              <span>
                {plan.rounds} 組・每個動作間休息 {plan.rest} 秒{plan.rounds > 1 && plan.roundRest !== plan.rest ? `，換組休息 ${plan.roundRest} 秒` : ''}
              </span>
              <span className="muted">{plan.toNext ? `再練 ${plan.toNext} 次就加量` : '已到最高層'}</span>
            </p>
            {extra && <p className="hint">今天已經練過了，可以繼續加練；修為與層數進度每天只算一次。</p>}
            <ol className="menu-list with-demo">
              {plan.menu.map((m, i) => (
                <li key={i}>
                  <ExerciseDemo id={m.exercise.id} name={m.exercise.name} size="sm" mirror={m.side === 'right'} animate={plan.menu.length <= 6} />
                  <span>{stepName(m)}</span>
                  <span className="mono">
                    {m.amount}
                    {m.exercise.kind === 'seconds' ? ' 秒' : ' 下'}
                    {m.exercise.perSide && !m.side ? '（每邊）' : ''}
                  </span>
                </li>
              ))}
            </ol>
            <button className="btn btn-primary btn-block" onClick={() => setPhase({ kind: 'exercise', index: 0 })}>
              開始
            </button>
          </Panel>
        )}

        {phase.kind === 'exercise' && current && (
          <Panel title={`${phase.index + 1} / ${menu.length}`} right={plan.rounds > 1 ? <span className="muted">第 {current.round} 組</span> : undefined}>
            <h2 className="ex-name">{stepName(current)}</h2>
            <ExerciseDemo key={phase.index} id={current.exercise.id} name={current.exercise.name} mirror={current.side === 'right'} />
            <div className="ex-amount mono">
              {isTimed ? `${exerciseLeft}` : current.amount}
              <small>{isTimed ? ' 秒' : ` 下${current.exercise.perSide ? '（每邊）' : ''}`}</small>
            </div>
            <p>{current.exercise.how}</p>
            <p className="hint">注意：{current.exercise.caution}</p>
            {isTimed ? (
              <div className="water-actions">
                <button className="btn btn-primary" onClick={() => setRunning((r) => !r)}>
                  {running ? '暫停' : exerciseLeft === current.amount ? '開始計時' : '繼續'}
                </button>
                <button className="btn btn-ghost" onClick={goNext}>
                  完成
                </button>
              </div>
            ) : (
              <button className="btn btn-primary btn-block" onClick={goNext}>
                完成 {current.amount} 下
              </button>
            )}
          </Panel>
        )}

        {phase.kind === 'rest' && (
          <Panel title="調息">
            <div className="ex-amount mono">
              {restLeft}
              <small> 秒</small>
            </div>
            <p>下一個：{stepName(menu[phase.next])}</p>
            <ExerciseDemo
              key={phase.next}
              id={menu[phase.next].exercise.id}
              name={menu[phase.next].exercise.name}
              mirror={menu[phase.next].side === 'right'}
            />
            <button className="btn btn-ghost btn-block" onClick={endRest}>
              跳過調息
            </button>
          </Panel>
        )}

        {phase.kind === 'done' && (
          <Panel title="【天道】功課圓滿">
            <p>
              {extra
                ? '加練完成，筋骨又堅韌了幾分。修為與層數進度每天只算一次，想再練隨時可以回來。'
                : '今日淬體功法已修煉完畢，筋骨又堅韌了幾分。前往「任務」領取修為吧！'}
            </p>
            {!extra && (
              <>
                <p className="muted">今天的份量感覺如何？</p>
                <div className="segmented">
                  {EFFORTS.map((e) => (
                    <button
                      key={e.id}
                      className={effort === e.id ? 'active' : ''}
                      disabled={effort !== null}
                      onClick={() => {
                        setEffort(e.id);
                        update((s) => rateBodyweight(s, today, e.id));
                      }}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="train-level">
              <b>
                下次第 {next.level} 層<small> / {MAX_LEVEL}</small>
              </b>
              <span>{next.rounds} 組</span>
              <span className="muted">{effort ? EFFORTS.find((e) => e.id === effort)!.reply : next.toNext ? `再練 ${next.toNext} 次就加量` : '已到最高層'}</span>
            </p>
            <button className="btn btn-primary btn-block" onClick={onClose}>
              返回
            </button>
          </Panel>
        )}
      </div>
    </div>
  );
}
