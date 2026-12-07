// v1.3 金錢卦：三枚銅錢擲六次，由下而上成卦，查閱《周易》卦辭、爻辭解卦
import { useEffect, useState } from 'react';
import {
  LINE_LABEL,
  POSITION_LABEL,
  buildReading,
  fullName,
  isMoving,
  isYang,
  lineFromCoins,
  tossCoins,
  type CoinFace,
  type Hexagram,
  type LineValue,
} from '../../packages/game-core/index.ts';
import { Panel } from '../components/ui.tsx';
import { useGame } from '../state/GameContext.tsx';
import { addDivination, coinRng, deleteDivination } from '../state/divination.ts';
import type { DivinationRecord } from '../state/types.ts';

const MOTTO = '有感而占，以象起念，以卦問事。';
const TOSS_MS = 1100;

/** 原創銅錢：有字面刻「乾坤通寶」，背面素面 */
export function Coin({ face, spinning = false, size = 64 }: { face: CoinFace | null; spinning?: boolean; size?: number }) {
  return (
    <div className={`coin ${spinning ? 'spinning' : ''} ${face ?? 'blank'}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-label={face === 'word' ? '字（陰）' : face === 'back' ? '背（陽）' : '銅錢'}>
        <defs>
          <radialGradient id="coin-g" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#f3d68a" />
            <stop offset="60%" stopColor="#c99a45" />
            <stop offset="100%" stopColor="#8a6224" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="47" fill="url(#coin-g)" stroke="#6b4a18" strokeWidth="2" />
        <circle cx="50" cy="50" r="40" fill="none" stroke="#7a5420" strokeWidth="1.6" opacity="0.7" />
        <rect x="40" y="40" width="20" height="20" fill="#1a1410" stroke="#6b4a18" strokeWidth="2" />
        <rect x="35" y="35" width="30" height="30" fill="none" stroke="#7a5420" strokeWidth="1.4" opacity="0.7" />
        {face === 'word' && (
          <g fill="#4a3210" fontSize="17" fontWeight="700" textAnchor="middle" fontFamily="serif">
            <text x="50" y="29">乾</text>
            <text x="50" y="84">坤</text>
            <text x="77" y="56">通</text>
            <text x="23" y="56">寶</text>
          </g>
        )}
        {face === 'back' && (
          <g stroke="#7a5420" strokeWidth="2" fill="none" opacity="0.8">
            <path d="M28 26 Q36 20 44 26" />
            <path d="M56 74 Q64 80 72 74" />
          </g>
        )}
      </svg>
    </div>
  );
}

/** 六爻圖：由下而上，動爻標記 ○（老陽）×（老陰） */
export function HexFigure({ lines, bits, width = 92, marks = true, highlight = [] }: { lines?: LineValue[]; bits?: string; width?: number; marks?: boolean; highlight?: number[] }) {
  const rows = Array.from({ length: 6 }, (_, i) => {
    const v = lines?.[i];
    const yang = v !== undefined ? isYang(v) : bits ? bits[i] === '1' : null;
    return { i, v, yang };
  });
  return (
    <div className="hex-figure" style={{ width }}>
      {rows
        .slice()
        .reverse()
        .map(({ i, v, yang }) => (
          <div key={i} className={`hex-line ${yang === null ? 'empty' : yang ? 'yang' : 'yin'} ${highlight.includes(i) ? 'hl' : ''}`}>
            {yang === null ? <span className="bar ghost" /> : yang ? <span className="bar" /> : (
              <>
                <span className="bar half" />
                <span className="bar half" />
              </>
            )}
            {marks && v !== undefined && isMoving(v) && <i className="move-mark">{v === 9 ? '○' : '×'}</i>}
          </div>
        ))}
    </div>
  );
}

function HexCard({ h, label, lines, highlight }: { h: Hexagram; label: string; lines?: LineValue[]; highlight?: number[] }) {
  const f = fullName(h);
  return (
    <div className="hex-card">
      <div className="muted hex-card-label">{label}</div>
      <HexFigure lines={lines} bits={h.bits} highlight={highlight} />
      <div className="hex-name">{f.title}</div>
      <div className="muted hex-sub">
        第 {h.n} 卦・{f.upper}上{f.lower}下
      </div>
    </div>
  );
}

function ReadingView({ record, onClose }: { record: DivinationRecord; onClose?: () => void }) {
  const r = buildReading(record.lines);
  return (
    <div className="reading">
      {record.question && (
        <p className="reading-q">
          問：<b>{record.question}</b>
        </p>
      )}
      <div className="hex-pair">
        <HexCard h={r.primary} label="本卦" lines={record.lines} highlight={r.moving} />
        {r.changed && (
          <>
            <span className="hex-arrow" aria-hidden="true">
              ⟶
            </span>
            <HexCard h={r.changed} label="變卦" highlight={r.moving} />
          </>
        )}
      </div>
      <div className="line-table">
        {record.lines
          .map((v, i) => (
            <div key={i} className={isMoving(v) ? 'moving' : ''}>
              <span className="mono">{POSITION_LABEL[i]}</span>
              <span>
                {LINE_LABEL[v]}（{v}）
              </span>
              <span className="muted">{isMoving(v) ? (v === 9 ? '陽變陰' : '陰變陽') : '不變'}</span>
            </div>
          ))
          .reverse()}
      </div>

      <div className="reading-rule">
        <b>動爻 {r.moving.length} 個</b>・{r.rule}
      </div>
      <ul className="reading-texts">
        {r.texts.map((t) => (
          <li key={t.label} className={t.main ? 'main' : ''}>
            <div className="rt-label">
              {t.main ? '主' : '參'}・{t.label}
            </div>
            <div className="rt-text">{t.text}</div>
          </li>
        ))}
      </ul>

      <div className="reading-sum">
        <div>
          <span className="muted">本卦・目前的整體情勢</span>
          <p>{r.primary.hint}</p>
          <p className="muted">象曰：{r.primary.xiang}</p>
        </div>
        {r.changed && (
          <div>
            <span className="muted">變卦・變化後可能的局面</span>
            <p>{r.changed.hint}</p>
            <p className="muted">象曰：{r.changed.xiang}</p>
          </div>
        )}
      </div>
      <p className="hint">卦辭與爻辭為《周易》原文，白話提示是本 App 的簡要說明，僅供自省參考，重要決定請以現實判斷為主。</p>
      {onClose && (
        <button className="btn btn-ghost btn-block" onClick={onClose}>
          收起
        </button>
      )}
    </div>
  );
}

export function DivinationSection() {
  const { save, update } = useGame();
  const [phase, setPhase] = useState<'ask' | 'toss' | 'done'>('ask');
  const [question, setQuestion] = useState('');
  const [lines, setLines] = useState<LineValue[]>([]);
  const [coins, setCoins] = useState<CoinFace[] | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [record, setRecord] = useState<DivinationRecord | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const history = save.divinations ?? [];

  useEffect(() => {
    if (!spinning) return;
    const t = window.setTimeout(() => {
      const c = tossCoins(coinRng);
      const v = lineFromCoins(c);
      setCoins(c);
      setSpinning(false);
      const next = [...lines, v];
      setLines(next);
      if (next.length === 6) {
        const r = addDivination(save, question, next);
        update((s) => ({ ...s, divinations: [r.record, ...(s.divinations ?? [])].slice(0, 50) }));
        setRecord(r.record);
        window.setTimeout(() => setPhase('done'), 700);
      }
    }, TOSS_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning]);

  const restart = () => {
    setPhase('ask');
    setLines([]);
    setCoins(null);
    setRecord(null);
    setQuestion('');
  };

  const last = lines[lines.length - 1];

  return (
    <>
      <Panel title="金錢卦" right={<span className="muted">三枚銅錢・六次成卦</span>}>
        <p className="motto">{MOTTO}</p>

        {phase === 'ask' && (
          <>
            <label className="field">
              <span>心中所問（一事一問）</span>
              <textarea rows={2} maxLength={200} placeholder="例如：這個月開始晨跑，能持續下去嗎？" value={question} onChange={(e) => setQuestion(e.target.value)} />
            </label>
            <ol className="hint steps-list">
              <li>靜下心，專注在一個問題上。</li>
              <li>擲三枚銅錢六次：第一次是最下面的初爻，依序往上，第六次是上爻。</li>
              <li>有字的一面為陰（2），無字的背面為陽（3），三枚相加：6 老陰、7 少陽、8 少陰、9 老陽。</li>
              <li>老陽變陰、老陰變陽，得出本卦與變卦，再依動爻多寡查閱卦辭、爻辭。</li>
            </ol>
            <button className="btn btn-gold btn-block" onClick={() => setPhase('toss')}>
              {question.trim() ? '靜心起卦' : '不寫問題，直接起卦'}
            </button>
          </>
        )}

        {phase !== 'ask' && (
          <div className="toss">
            {question.trim() && <p className="reading-q">問：{question.trim()}</p>}
            <div className="toss-row">
              <HexFigure lines={lines} width={110} />
              <div className="grow toss-side">
                <div className="coins">
                  {[0, 1, 2].map((i) => (
                    <Coin key={`${lines.length}-${i}`} face={spinning ? null : coins?.[i] ?? null} spinning={spinning} size={58} />
                  ))}
                </div>
                <div className="toss-result">
                  {spinning
                    ? '銅錢翻轉中…'
                    : last
                      ? `${POSITION_LABEL[lines.length - 1]}：${coins?.filter((c) => c === 'back').length} 背 ${coins?.filter((c) => c === 'word').length} 字・${LINE_LABEL[last]}（${last}）${isMoving(last) ? '・動爻' : ''}`
                      : '雙手合十，心念所問，然後擲出'}
                </div>
                {phase === 'toss' && lines.length < 6 && (
                  <button className="btn btn-gold btn-block" disabled={spinning} onClick={() => setSpinning(true)}>
                    擲銅錢・{POSITION_LABEL[lines.length]}（第 {lines.length + 1} 次）
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Panel>

      {phase === 'done' && record && (
        <Panel title="解卦">
          <ReadingView record={record} />
          <button className="btn btn-primary btn-block" onClick={restart}>
            再問一事
          </button>
          <p className="hint">「初筮告，再三瀆，瀆則不告。」同一件事不宜反覆占問。</p>
        </Panel>
      )}

      {history.length > 0 && (
        <Panel title="卦簿" right={<span className="muted">最近 {Math.min(history.length, 20)} 筆</span>}>
          <ul className="div-history">
            {history.slice(0, 20).map((d) => {
              const r = buildReading(d.lines);
              const open = viewing === d.id;
              return (
                <li key={d.id}>
                  <button className="div-row" onClick={() => setViewing(open ? null : d.id)}>
                    <HexFigure lines={d.lines} width={34} marks={false} />
                    <div className="grow">
                      <div>
                        {fullName(r.primary).title}
                        {r.changed && <span className="muted"> ⟶ {fullName(r.changed).title}</span>}
                      </div>
                      <div className="muted">
                        {d.at.slice(5, 10).replace('-', '/')}・{d.question || '未寫問題'}
                      </div>
                    </div>
                  </button>
                  {open && (
                    <>
                      <ReadingView record={d} onClose={() => setViewing(null)} />
                      <button className="btn btn-ghost btn-sm" onClick={() => update((s) => deleteDivination(s, d.id))}>
                        刪除這筆
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </>
  );
}

/** 洞府上的入口 */
export function DivinationMini({ onOpen }: { onOpen: () => void }) {
  const { save } = useGame();
  const last = save.divinations?.[0];
  return (
    <Panel title="金錢卦">
      <button className="battle-mini" onClick={onOpen}>
        <div className="mini-coins" aria-hidden="true">
          <Coin face="word" size={30} />
          <Coin face="back" size={30} />
          <Coin face="word" size={30} />
        </div>
        <div className="grow">
          <div>{MOTTO}</div>
          <div className="muted">{last ? `上次：${fullName(buildReading(last.lines).primary).title}` : '心中有事，擲錢問卦'}</div>
        </div>
        <span className="chev" aria-hidden="true">›</span>
      </button>
    </Panel>
  );
}
