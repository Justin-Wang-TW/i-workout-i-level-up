// 衣櫥（紙娃娃）：髮型、衣裝、配件、法寶、場景都能即時試穿，滿意再儲存
import { useState } from 'react';
import { GEAR, GEAR_SLOT_LABEL, gearById, levelInfo, type GearDef, type GearSlot } from '../../packages/game-core/index.ts';
import { GearIcon } from '../components/GearIcon.tsx';
import { PlayerFigure, lookOf } from '../components/PlayerFigure.tsx';
import { Scene } from '../components/Scene.tsx';
import {
  BACKS,
  COMPANIONS,
  FACES,
  HAIR_COLORS,
  HAIR_COLOR_NAMES,
  HAIR_STYLES,
  ORNAMENTS,
  OUTFITS,
  ROBE_COLORS,
  ROBE_COLOR_NAMES,
  SCENES,
  type Look,
} from '../components/look.ts';
import { Panel } from '../components/ui.tsx';
import { useFigureImage } from '../figure/useFigure.ts';
import { useGame } from '../state/GameContext.tsx';
import { equipGear, meetsRealm } from '../state/cultivation.ts';
import { totalXp, updatePlayer } from '../state/game.ts';
import { getInv } from '../state/inventory.ts';

const REALM_NAME: Record<string, string> = {
  qi: '練氣',
  foundation: '築基',
  core: '金丹',
  nascent: '元嬰',
  spirit: '化神',
  tribulation: '渡劫',
  ascension: '飛升',
};

type Worn = Partial<Record<GearSlot, string>>;
type Tab = 'hair' | 'face' | 'cloth' | GearSlot | 'back' | 'pet' | 'scene';

const TABS: { id: Tab; label: string }[] = [
  { id: 'hair', label: '髮型' },
  { id: 'face', label: '表情' },
  { id: 'cloth', label: '衣裝' },
  { id: 'robe', label: '法衣' },
  { id: 'head', label: '頭飾' },
  { id: 'waist', label: '佩飾' },
  { id: 'feet', label: '足履' },
  { id: 'back', label: '背飾' },
  { id: 'relic', label: '法器' },
  { id: 'pet', label: '靈寵' },
  { id: 'scene', label: '場景' },
];

/** 紙娃娃左右兩側的欄位 */
const LEFT: GearSlot[] = ['head', 'robe', 'waist'];
const RIGHT: (GearSlot | 'back')[] = ['relic', 'back', 'feet'];
const slotLabel = (s: GearSlot | 'back') => (s === 'back' ? '背飾' : GEAR_SLOT_LABEL[s]);

const sameGear = (a: Worn, b: Worn) => (Object.keys(GEAR_SLOT_LABEL) as GearSlot[]).every((s) => a[s] === b[s]);

function howToGet(g: GearDef): string {
  if (g.drop) return '首領掉落';
  if (g.recipe) return '可煉器';
  return `${g.price} 靈石`;
}

export function LookEditor() {
  const { save, update, notify } = useGame();
  const player = save.player!;
  const inv = getInv(save);
  const saved = lookOf(player);
  const [draft, setDraft] = useState<Look>(saved);
  const [worn, setWorn] = useState<Worn>(inv.equipped);
  const [tab, setTab] = useState<Tab>('hair');
  const realm = levelInfo(totalXp(save)).realm.id;
  const trying = Object.values(worn).filter((id): id is string => !!id && !inv.gear.includes(id));
  // 還沒取得的法寶只能試穿，儲存時保留原本的裝備
  const keep: Worn = Object.fromEntries(
    (Object.keys(GEAR_SLOT_LABEL) as GearSlot[]).map((s) => [s, worn[s] && !inv.gear.includes(worn[s]) ? inv.equipped[s] : worn[s]]),
  );
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || !sameGear(keep, inv.equipped);
  const changed = dirty || trying.length > 0;
  const set = <K extends keyof Look>(k: K, v: Look[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const wear = (slot: GearSlot, id?: string) => setWorn((w) => ({ ...w, [slot]: id }));
  const chibi = draft.style === 'chibi';

  const slotButton = (s: GearSlot | 'back') => {
    const id = s === 'back' ? undefined : worn[s];
    return (
      <button key={s} className={`doll-slot ${tab === s ? 'active' : ''}`} onClick={() => setTab(s)} aria-label={`更換${slotLabel(s)}`}>
        {id ? <GearIcon id={id} size={46} /> : s === 'back' && draft.back !== 'none' ? <Thumb id={`back:${draft.back}`} /> : <i aria-hidden="true">＋</i>}
        <span>{slotLabel(s)}</span>
      </button>
    );
  };

  const gearTiles = (slot: GearSlot) => (
    <>
      <Tile active={!worn[slot]} label="不穿戴" onPick={() => wear(slot)} />
      {GEAR.filter((g) => g.slot === slot).map((g) => {
        const owned = inv.gear.includes(g.id);
        return (
          <Tile key={g.id} active={worn[slot] === g.id} label={g.name} note={owned ? undefined : `試穿・${howToGet(g)}`} onPick={() => wear(slot, g.id)}>
            <GearIcon id={g.id} size={62} />
          </Tile>
        );
      })}
    </>
  );

  return (
    <>
      <div className="look-preview">
        <Scene id={draft.scene} height={310}>
          <PlayerFigure player={player} look={draft} realm={realm} size={214} gear={worn} />
        </Scene>
        {chibi && (
          <>
            <div className="doll-slots left">{LEFT.map(slotButton)}</div>
            <div className="doll-slots right">{RIGHT.map(slotButton)}</div>
          </>
        )}
      </div>
      {trying.length > 0 && (
        <p className="hint">
          試穿中：{trying.map((id) => gearById(id)?.name).join('、')}。還沒取得的法寶可以先看效果，儲存時不會穿上。
        </p>
      )}
      <div className="look-actions">
        <button
          className="btn btn-gold"
          disabled={!dirty}
          onClick={() => {
            update((s) =>
              (Object.keys(GEAR_SLOT_LABEL) as GearSlot[]).reduce((acc, slot) => equipGear(acc, slot, keep[slot] ?? null), updatePlayer(s, { look: draft })),
            );
            setWorn(keep);
            notify('【形象已更新】', '洞府中的修士已換上新裝');
          }}
        >
          儲存形象
        </button>
        <button
          className="btn btn-ghost"
          disabled={!changed}
          onClick={() => {
            setDraft(saved);
            setWorn(inv.equipped);
          }}
        >
          還原
        </button>
      </div>

      <div className="segmented seg-scroll wardrobe-tabs" role="tablist">
        {TABS.filter((t) => chibi || t.id === 'scene').map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'hair' && (
        <Panel title="髮型">
          <div className="wardrobe">
            {HAIR_STYLES.map((h) => (
              <Tile key={h.id} active={draft.hair === h.id} label={h.name} onPick={() => set('hair', h.id)}>
                <Thumb id={`hair:${h.id}:${draft.hairColor}`} />
              </Tile>
            ))}
          </div>
          <Swatches label="髮色" colors={HAIR_COLORS} names={HAIR_COLOR_NAMES} value={draft.hairColor} onPick={(c) => set('hairColor', c)} />
        </Panel>
      )}
      {tab === 'face' && (
        <Panel title="表情">
          <div className="chips">
            {FACES.map((f) => (
              <button key={f.id} className={`chip ${draft.face === f.id ? 'active' : ''}`} aria-pressed={draft.face === f.id} onClick={() => set('face', f.id)}>
                {f.name}
              </button>
            ))}
          </div>
          <p className="hint">降妖時一律睜眼迎戰。</p>
        </Panel>
      )}
      {tab === 'cloth' && (
        <Panel title="衣裝">
          <div className="wardrobe">
            {OUTFITS.map((o) => (
              <Tile key={o.id} active={draft.outfit === o.id} label={o.name} onPick={() => set('outfit', o.id)}>
                <Thumb id={`outfit:${o.id}:${draft.robe}`} />
              </Tile>
            ))}
          </div>
          <Swatches label="衣色" colors={ROBE_COLORS} names={ROBE_COLOR_NAMES.map((n) => `${n}袍`)} value={draft.robe} onPick={(c) => set('robe', c)} />
          {worn.robe && <p className="hint">穿著法衣「{gearById(worn.robe)?.name}」時，衣色與花紋以法衣為準。</p>}
        </Panel>
      )}
      {tab === 'head' && (
        <Panel title="頭飾">
          <div className="wardrobe">
            {ORNAMENTS.map((o) => (
              <Tile
                key={o.id}
                active={draft.ornament === o.id && !worn.head}
                label={o.name}
                onPick={() => {
                  set('ornament', o.id);
                  wear('head');
                }}
              >
                {o.id !== 'none' && <Thumb id={`ornament:${o.id}`} />}
              </Tile>
            ))}
          </div>
          <h4 className="wardrobe-sub">法寶</h4>
          <div className="wardrobe">{gearTiles('head')}</div>
        </Panel>
      )}
      {(tab === 'robe' || tab === 'waist' || tab === 'feet' || tab === 'relic') && (
        <Panel title={GEAR_SLOT_LABEL[tab]}>
          <div className="wardrobe">{gearTiles(tab)}</div>
        </Panel>
      )}
      {tab === 'back' && (
        <Panel title="背飾">
          <div className="wardrobe">
            {BACKS.map((b) => (
              <Tile key={b.id} active={draft.back === b.id} label={b.name} onPick={() => set('back', b.id)}>
                {b.id !== 'none' && <Thumb id={`back:${b.id}`} />}
              </Tile>
            ))}
          </div>
        </Panel>
      )}
      {tab === 'pet' && (
        <Panel title="靈寵">
          <div className="wardrobe">
            {COMPANIONS.map((c) => (
              <Tile key={c.id} active={draft.companion === c.id} label={c.name} onPick={() => set('companion', c.id)}>
                {c.id !== 'none' && <Thumb id={`pet:${c.id}`} />}
              </Tile>
            ))}
          </div>
        </Panel>
      )}
      {tab === 'scene' && (
        <Panel title="場景" right={<span className="muted">境界越高，解鎖越多</span>}>
          <ul className="scene-list">
            {SCENES.map((sc) => {
              const ok = meetsRealm(save, sc.realm);
              return (
                <li key={sc.id}>
                  <button
                    className={`scene-pick ${draft.scene === sc.id ? 'active' : ''}`}
                    disabled={!ok}
                    onClick={() => set('scene', sc.id)}
                    aria-pressed={draft.scene === sc.id}
                  >
                    <div className="scene-thumb">
                      <Scene id={sc.id} height={74} />
                    </div>
                    <span>{sc.name}</span>
                    <small className="muted">{ok ? sc.desc : `${REALM_NAME[sc.realm]}解鎖`}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <Panel title="畫風">
        <div className="segmented">
          <button className={chibi ? 'active' : ''} onClick={() => set('style', 'chibi')}>
            Q版
            <small>立體國風・可換裝</small>
          </button>
          <button
            className={!chibi ? 'active' : ''}
            onClick={() => {
              set('style', 'classic');
              setTab('scene');
            }}
          >
            寫意
            <small>原本的修士</small>
          </button>
        </div>
      </Panel>
    </>
  );
}

/** 造型選項的小圖，和身上穿的是同一組造型 */
function Thumb({ id }: { id: string }) {
  const { url } = useFigureImage({ kind: 'icon', id });
  return url ? <img className="wardrobe-thumb" src={url} alt="" /> : <span className="wardrobe-thumb" />;
}

function Tile({ active, label, note, onPick, children }: { active: boolean; label: string; note?: string; onPick: () => void; children?: React.ReactNode }) {
  return (
    <button className={`wardrobe-tile ${active ? 'active' : ''}`} aria-pressed={active} onClick={onPick}>
      <span className="wardrobe-art">{children || <i aria-hidden="true">無</i>}</span>
      <span>{label}</span>
      {note && <small>{note}</small>}
    </button>
  );
}

function Swatches({ label, colors, names, value, onPick }: { label: string; colors: string[]; names: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="swatches">
        {colors.map((c, i) => (
          <button key={c} className={`swatch ${value === c ? 'active' : ''}`} style={{ background: c }} aria-label={names[i]} aria-pressed={value === c} onClick={() => onPick(c)} />
        ))}
      </div>
    </div>
  );
}
