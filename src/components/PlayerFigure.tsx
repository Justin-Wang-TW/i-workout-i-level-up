// 依玩家外觀設定畫出修士：Q版（預設）或寫意版
import type { Ref } from 'react';
import type { GearSlot, RealmId } from '../../packages/game-core/index.ts';
import type { StrikeFrame } from '../figure/spec.ts';
import type { Player } from '../state/types.ts';
import { Chibi } from './Chibi.tsx';
import { Cultivator } from './Cultivator.tsx';
import { defaultLook, type Look } from './look.ts';
import type { StrikeHandle } from './StrikeFrames.tsx';

export function lookOf(player: Pick<Player, 'avatar' | 'look'>): Look {
  return { ...defaultLook(player.avatar), ...player.look };
}

export function PlayerFigure({
  player,
  realm,
  size = 170,
  gear,
  animate = true,
  look: override,
  pose = 'sit',
  frames,
  weapon,
  strikeRef,
}: {
  player: Pick<Player, 'avatar' | 'look'>;
  realm: RealmId;
  size?: number;
  gear?: Partial<Record<GearSlot, string>>;
  animate?: boolean;
  /** 形象編輯時的預覽 */
  look?: Look;
  /** fight：站立戰鬥（降妖）。寫意版沒有戰鬥姿勢，改用 Q 版 */
  pose?: 'sit' | 'fight';
  frames?: StrikeFrame[];
  weapon?: 'sword' | 'talisman';
  strikeRef?: Ref<StrikeHandle>;
}) {
  const look = override ?? lookOf(player);
  if (pose === 'fight') {
    return <Chibi look={look} avatar={player.avatar} realm={realm} size={size} gear={gear} animate={animate} pose="fight" showCompanion={false} frames={frames} weapon={weapon} strikeRef={strikeRef} />;
  }
  if (look.style === 'classic') {
    return <Cultivator id={player.avatar} realm={realm} size={size} gear={gear} animate={animate} />;
  }
  return <Chibi look={look} avatar={player.avatar} realm={realm} size={size} gear={gear} animate={animate} />;
}
