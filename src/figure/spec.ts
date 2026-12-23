// 紙娃娃的完整描述：同一份描述一定畫出同一張圖，可以拿來當快取的鍵
import type { GearSlot } from '../../packages/game-core/index.ts';
import type { BackId, CompanionId, FaceId, HairStyle, OrnamentId, OutfitId } from '../components/look.ts';
import type { AvatarId } from '../state/types.ts';

export type Pose = 'sit' | 'fight';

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
  | { kind: 'arm'; robe: string; outfit: OutfitId; robeGear?: string; avatar: AvatarId }
  | { kind: 'treasure'; avatar: AvatarId }
  | { kind: 'relic'; id: string }
  | { kind: 'companion'; id: CompanionId }
  | { kind: 'icon'; id: string };

/** 立體造型改版時加 1，舊的快取圖就不會再用 */
export const FIGURE_VERSION = 1;

export const specKey = (s: FigureSpec) => `${FIGURE_VERSION}:${JSON.stringify(s, (_k, v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
)}`;

/** 出招手臂的旋轉中心（SVG 座標） */
export const ARM_PIVOT = { x: 114, y: 122 };
