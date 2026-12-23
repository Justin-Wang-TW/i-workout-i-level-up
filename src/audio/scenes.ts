// 哪個畫面放哪首曲子
import type { Track } from './bgm.ts';

const TABS: Record<string, Track> = { status: 'cave', quests: 'journey', path: 'journey', history: 'cave', settings: 'cave' };
const SECTIONS: Record<string, Track> = { battle: 'battle', boss: 'battle', divine: 'stillness', garden: 'stillness' };

export const trackForTab = (tab: string): Track => TABS[tab] ?? 'cave';
export const trackForSection = (section: string): Track => SECTIONS[section] ?? 'journey';
