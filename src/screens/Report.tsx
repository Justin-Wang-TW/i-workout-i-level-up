// v1.0 修行報告：週報、月報、年度修行錄
import { useState } from 'react';
import { Panel } from '../components/ui.tsx';
import { useGame } from '../state/GameContext.tsx';
import { buildReport, change, type ReportBucket, type ReportPeriod } from '../state/report.ts';

type Metric = 'steps' | 'waterMl' | 'xp';
const METRIC_LABEL: Record<Metric, string> = { steps: '步數', waterMl: '喝水（ml）', xp: '修為' };

/** 單一數列的長條圖：一個色相、細長條、頂端圓角，點一下長條顯示數值 */
function Bars({ buckets, metric }: { buckets: ReportBucket[]; metric: Metric }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 320;
  const H = 140;
  const padB = 18;
  const max = Math.max(1, ...buckets.map((b) => b[metric]));
  const step = W / buckets.length;
  const bw = Math.max(3, Math.min(22, step - 2));
  const sel = hover !== null ? buckets[hover] : null;
  return (
    <div className="report-chart">
      <div className="report-tip mono" aria-live="polite">
        {sel ? `${sel.label}：${sel[metric].toLocaleString()}` : `最高 ${max.toLocaleString()}`}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${METRIC_LABEL[metric]}長條圖`} onMouseLeave={() => setHover(null)}>
        <line x1="0" x2={W} y1={H - padB} y2={H - padB} className="report-axis" />
        <line x1="0" x2={W} y1={(H - padB) / 2} y2={(H - padB) / 2} className="report-grid" />
        {buckets.map((b, i) => {
          const h = ((H - padB - 6) * b[metric]) / max;
          const x = i * step + (step - bw) / 2;
          const y = H - padB - h;
          const r = Math.min(4, bw / 2, h);
          const d = h <= 0 ? '' : `M${x},${H - padB} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H - padB} Z`;
          const showLabel = buckets.length <= 12 || i % 5 === 0 || i === buckets.length - 1;
          return (
            <g key={i}>
              {d && <path d={d} className={`report-bar ${hover === i ? 'on' : ''}`} />}
              {/* 比長條大的點擊範圍 */}
              <rect
                x={i * step}
                y="0"
                width={step}
                height={H}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onClick={() => setHover(hover === i ? null : i)}
              />
              {showLabel && (
                <text x={i * step + step / 2} y={H - 4} className="report-label" textAnchor="middle">
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Delta({ cur, prev }: { cur: number; prev: number }) {
  const c = change(cur, prev);
  if (c === null) return null;
  return <span className={`delta ${c >= 0 ? 'up' : 'down'}`}>{c >= 0 ? '▲' : '▼'} {Math.abs(c)}%</span>;
}

export function ReportPanel() {
  const { save, today } = useGame();
  const [period, setPeriod] = useState<ReportPeriod>('week');
  const [offset, setOffset] = useState(0);
  const [metric, setMetric] = useState<Metric>('steps');
  const r = buildReport(save, period, today, offset);
  const prev = buildReport(save, period, today, offset - 1);
  const t = r.totals;
  const avgSteps = t.elapsed ? Math.round(t.steps / t.elapsed) : 0;
  const prevAvg = prev.totals.elapsed ? Math.round(prev.totals.steps / prev.totals.elapsed) : 0;

  return (
    <Panel title="修行報告">
      <div className="segmented">
        {(['week', 'month', 'year'] as ReportPeriod[]).map((p) => (
          <button
            key={p}
            className={period === p ? 'active' : ''}
            onClick={() => {
              setPeriod(p);
              setOffset(0);
            }}
          >
            {p === 'week' ? '週報' : p === 'month' ? '月報' : '年度'}
          </button>
        ))}
      </div>
      <div className="report-nav">
        <button className="btn btn-ghost btn-sm" onClick={() => setOffset(offset - 1)} aria-label="上一期">
          ‹
        </button>
        <b>{r.title}</b>
        <button className="btn btn-ghost btn-sm" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} aria-label="下一期">
          ›
        </button>
      </div>

      <div className="stat-grid report-stats">
        <div className="stat-pill">
          <span className="stat-label">日均步數</span>
          <span className="stat-value">{avgSteps.toLocaleString()}</span>
          <Delta cur={avgSteps} prev={prevAvg} />
        </div>
        <div className="stat-pill">
          <span className="stat-label">修為</span>
          <span className="stat-value">{t.xp.toLocaleString()}</span>
          <Delta cur={t.xp} prev={prev.totals.xp} />
        </div>
        <div className="stat-pill">
          <span className="stat-label">圓滿天數</span>
          <span className="stat-value">
            {t.activeDays}
            <small>/{t.elapsed}</small>
          </span>
        </div>
      </div>

      <div className="segmented seg-sm">
        {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
          <button key={m} className={metric === m ? 'active' : ''} onClick={() => setMetric(m)}>
            {METRIC_LABEL[m]}
          </button>
        ))}
      </div>
      <Bars buckets={r.buckets} metric={metric} />

      <ul className="report-facts">
        <li>
          喝水共 <b>{(t.waterMl / 1000).toFixed(1)}</b> 公升・淬體 <b>{t.bodyweightDays}</b> 天・運動 <b>{t.workoutMin}</b> 分鐘
        </li>
        <li>
          按時用膳 <b>{t.mealsOnTime}</b> 餐{t.sleepAvg !== null && <>・平均睡眠 <b>{t.sleepAvg}</b> 小時</>}
        </li>
        {r.best && (
          <li>
            最佳一天：{r.best.day.slice(5).replace('-', '/')} 走了 <b>{r.best.steps.toLocaleString()}</b> 步
          </li>
        )}
        {t.elapsed === 0 && <li className="muted">這段期間還沒開始。</li>}
      </ul>
    </Panel>
  );
}
