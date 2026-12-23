// 原創立體 Q版修士（紙娃娃）：本體、衣裝、髮型、配件由 src/figure 的零件組成，
// 畫成透明圖片後疊在 SVG 裡；吐納、出招與境界特效都在這一層播放。
import { useId, type ReactNode } from 'react';
import type { GearSlot, RealmId } from '../../packages/game-core/index.ts';
import { ARM_PIVOT, type FigureSpec } from '../figure/spec.ts';
import { useFigureImage } from '../figure/useFigure.ts';
import type { AvatarId } from '../state/types.ts';
import { ChibiFlat } from './ChibiFlat.tsx';
import { REALM_COLOR } from './Cultivator.tsx';
import type { Look } from './look.ts';

const ORDER: RealmId[] = ['qi', 'foundation', 'core', 'nascent', 'spirit', 'tribulation', 'ascension'];
const atLeast = (realm: RealmId, min: RealmId) => ORDER.indexOf(realm) >= ORDER.indexOf(min);

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export interface ChibiProps {
  look: Look;
  avatar: AvatarId;
  realm?: RealmId;
  size?: number;
  animate?: boolean;
  gear?: Partial<Record<GearSlot, string>>;
  showCompanion?: boolean;
  /** sit：盤坐吐納；fight：站立持劍戰鬥（降妖用） */
  pose?: 'sit' | 'fight';
}

const Layer = ({ url }: { url: string | null }) => (url ? <image href={url} width="200" height="220" /> : null);

export function Chibi(props: ChibiProps) {
  const { look, avatar, realm = 'qi', size = 180, animate = true, gear = {}, showCompanion = true, pose = 'sit' } = props;
  const fight = pose === 'fight';
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const on = animate && !reducedMotion();
  const a = (n: ReactNode) => (on ? n : null);
  const aura = REALM_COLOR[realm];
  const face = fight ? 'bright' : look.face;

  // 法器另外成一層，不影響本體的圖
  const { relic, ...worn } = gear;
  const spec: FigureSpec = {
    kind: 'body',
    pose,
    hair: look.hair,
    hairColor: look.hairColor,
    robe: look.robe,
    outfit: look.outfit,
    back: look.back,
    face,
    ornament: look.ornament,
    gear: worn,
  };
  const body = useFigureImage(spec);
  const blink = useFigureImage(on && face === 'bright' && body.url && !body.loading ? { ...spec, face: 'calm' } : null);
  const arm = useFigureImage(fight ? { kind: 'arm', robe: look.robe, outfit: look.outfit, robeGear: gear.robe, avatar } : null);
  const treasure = useFigureImage(!fight && atLeast(realm, 'foundation') && avatar !== 'body' ? { kind: 'treasure', avatar } : null);
  const relicImg = useFigureImage(relic ? { kind: 'relic', id: relic } : null);
  const pet = useFigureImage(showCompanion && look.companion !== 'none' ? { kind: 'companion', id: look.companion } : null);

  if (body.failed || arm.failed) return <ChibiFlat {...props} />;

  const float = (dur: string, dy: number) =>
    a(<animateTransform attributeName="transform" type="translate" values={`0 0;0 ${dy};0 0`} dur={dur} repeatCount="indefinite" />);
  const haloY = fight ? 80 : 90;

  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 200 220" role="img" aria-label="Q版修士" aria-busy={body.loading} className="figure-svg">
      <defs>
        <radialGradient id={`ca${uid}`} cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor={aura} stopOpacity="0.5" />
          <stop offset="65%" stopColor={aura} stopOpacity="0.12" />
          <stop offset="100%" stopColor={aura} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`cc${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff7d1" />
          <stop offset="55%" stopColor="#f2c94c" />
          <stop offset="100%" stopColor="#f2c94c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 飛升：金光 */}
      {realm === 'ascension' && (
        <g transform="translate(100 100)" opacity="0.45">
          <g>
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M-4 0 L0 -108 L4 0 Z" fill="#ffe7a8" transform={`rotate(${i * 30})`} />
            ))}
            {a(<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="40s" repeatCount="indefinite" />)}
          </g>
        </g>
      )}

      {/* 靈氣光暈 */}
      <ellipse cx="100" cy="118" rx="94" ry="100" fill={`url(#ca${uid})`}>
        {a(<animate attributeName="opacity" values="0.55;1;0.55" dur="4s" repeatCount="indefinite" />)}
      </ellipse>

      {/* 元嬰以上：頭後光環 */}
      {atLeast(realm, 'nascent') && (
        <g transform={`translate(100 ${haloY})`}>
          {atLeast(realm, 'spirit') && (
            <g opacity="0.7">
              {Array.from({ length: 16 }, (_, i) => (
                <line key={i} x1="0" y1="-66" x2="0" y2="-76" stroke={aura} strokeWidth="1.6" strokeLinecap="round" transform={`rotate(${i * 22.5})`} />
              ))}
              {a(<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="24s" repeatCount="indefinite" />)}
            </g>
          )}
          <circle r="61" fill="none" stroke={aura} strokeWidth="2" opacity="0.8" />
        </g>
      )}

      {/* 渡劫：雷光 */}
      {realm === 'tribulation' && (
        <g fill="none" stroke="#e9e3ff" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M22 2 L34 28 L24 30 L40 60" opacity="0">
            {a(<animate attributeName="opacity" values="0;0;1;0;0;0;0.8;0" keyTimes="0;0.4;0.42;0.46;0.7;0.72;0.74;1" dur="5s" repeatCount="indefinite" />)}
          </path>
          <path d="M178 0 L166 24 L176 26 L158 56" opacity="0">
            {a(<animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.15;0.17;0.21;1" dur="4.3s" repeatCount="indefinite" />)}
          </path>
        </g>
      )}

      {/* 體修的本命金鐘 */}
      {!fight && atLeast(realm, 'foundation') && avatar === 'body' && (
        <path d="M34 206 Q26 74 100 8 Q174 74 166 206 Z" fill="#f0c27a" fillOpacity="0.07" stroke="#f0c27a" strokeWidth="1.6" opacity="0.6">
          {a(<animate attributeName="opacity" values="0.3;0.75;0.3" dur="3s" repeatCount="indefinite" />)}
        </path>
      )}
      <g>
        {float('3.2s', -6)}
        <Layer url={treasure.url} />
      </g>

      <ellipse cx="100" cy={fight ? 208 : 207} rx={fight ? 40 : 60} ry="7" fill="#000" opacity="0.22" />

      {body.url ? (
        <g className="figure-in">
          {fight ? float('0.9s', -2.5) : float('4s', -1.6)}
          <Layer url={body.url} />
          {blink.url && !blink.loading && (
            <g opacity="0">
              <Layer url={blink.url} />
              <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.93;0.935;0.96;0.965;1" dur="4.6s" repeatCount="indefinite" />
            </g>
          )}
          {/* 金丹以上：丹田金丹 */}
          {atLeast(realm, 'core') && (
            <circle cx="100" cy={fight ? 142 : 158} r="8" fill={`url(#cc${uid})`}>
              {a(<animate attributeName="r" values="6;9;6" dur="2.4s" repeatCount="indefinite" />)}
            </circle>
          )}
          {/* 持兵器的手：蓄力、揮下、收招，和出招節奏同步 */}
          {fight && (
            <g>
              {a(
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values={[0, 0, -34, 78, 40, 0].map((r) => `${r} ${ARM_PIVOT.x} ${ARM_PIVOT.y}`).join(';')}
                  keyTimes="0;0.45;0.6;0.72;0.86;1"
                  dur="0.9s"
                  repeatCount="indefinite"
                />,
              )}
              <Layer url={arm.url} />
            </g>
          )}
        </g>
      ) : (
        /* 繪製中：一團靈氣慢慢凝聚成人形 */
        <circle cx="100" cy="130" r="26" fill={aura} opacity="0.35">
          {a(<animate attributeName="r" values="20;34;20" dur="1.4s" repeatCount="indefinite" />)}
        </circle>
      )}

      <g>
        {float('3.4s', -5)}
        <Layer url={relicImg.url} />
      </g>
      <g>
        {float('2.8s', -3)}
        <Layer url={pet.url} />
      </g>

      {/* 靈氣粒子 */}
      {on &&
        [62, 80, 96, 112, 128, 142].map((x, i) => (
          <circle key={i} cx={x} cy="196" r={1.4 + (i % 3) * 0.4} fill={realm === 'ascension' ? '#ffe7a8' : aura} opacity="0">
            <animate attributeName="cy" values="196;30" dur={`${4.6 + (i % 4) * 0.5}s`} begin={`${i * 0.8}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;0.9;0" dur={`${4.6 + (i % 4) * 0.5}s`} begin={`${i * 0.8}s`} repeatCount="indefinite" />
          </circle>
        ))}
    </svg>
  );
}
