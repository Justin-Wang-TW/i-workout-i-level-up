// 紙娃娃的完整描述：同一份描述一定畫出同一張圖，可以拿來當快取的鍵
import type { GearSlot } from '../../packages/game-core/index.ts';
import type { BackId, CompanionId, FaceId, HairStyle, OrnamentId, OutfitId } from '../components/look.ts';
import type { AvatarId } from '../state/types.ts';

export type Pose = 'sit' | 'fight';

/** 戰鬥動作的分解格 */
export type StrikeFrame = 'guard' | 'wind' | 'cut' | 'down' | 'rise' | 'draw' | 'thrust' | 'leap' | 'slam' | 'gather' | 'cast';

export type FigureSpec =
  | {
      kind: 'body';
      pose: Pose;
      hair: HairStyle;
      hairColor: string;
      robe: string;
      outfit: OutfitId;
      back: BackId;
      face: FaceId;
      ornament: OrnamentId;
      gear: Partial<Record<GearSlot, string>>;
    }
  | {
      /** 戰鬥動作的一格：整個人連同兵器，依當時穿戴的裝備畫出 */
      kind: 'strike';
      frame: StrikeFrame;
      weapon: 'sword' | 'talisman';
      hair: HairStyle;
      hairColor: string;
      robe: string;
      outfit: OutfitId;
      back: BackId;
      ornament: OrnamentId;
      gear: Partial<Record<GearSlot, string>>;
    }
  | { kind: 'treasure'; avatar: AvatarId }
  | { kind: 'relic'; id: string }
  | { kind: 'companion'; id: CompanionId }
  /** 妖物。boss：頭目版本（戴妖冠）；mood：平常或受擊 */
  | { kind: 'monster'; id: string; boss: boolean; mood: 'idle' | 'hurt' }
  | { kind: 'icon'; id: string };

/** 立體造型改版時加 1，舊的快取圖就不會再用 */
export const FIGURE_VERSION = 1;

export const specKey = (s: FigureSpec) => `${FIGURE_VERSION}:${JSON.stringify(s, (_k, v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
)}`;

/** 戰鬥動作圖比 200×220 的立繪大，劍揮出去才不會被切掉（單位同立繪的 SVG 座標） */
export const STRIKE_BOX = { x: -90, y: -50, w: 380, h: 285 };
