export type FxId = 'swordSlash' | 'uppercut' | 'thrust' | 'heavyCleave' | 'groundSlam' | 'hitSpark' | 'critHit' | 'fireball' | 'explosion' | 'lightning' | 'zap' | 'splash';
export interface FxModule {
  meta: { duration: number; loop: boolean; options: Record<string, unknown> };
}
export interface Frame {
  w: number;
  h: number;
  color: Uint32Array;
  light: Uint32Array;
}
export interface FxOptions {
  x: number;
  y: number;
  flip?: boolean;
  seed?: number;
  palette?: string[];
  [option: string]: unknown;
}
export interface Fx {
  options: FxOptions;
  update(dt: number): void;
  draw(frame: Frame, layer?: 'back' | 'front'): void;
  stop(): void;
  done(): boolean;
}
export const FX: Record<FxId, FxModule>;
export function createFrame(w: number, h: number): Frame;
export function clearFrame(f: Frame): Frame;
export function createFx(mod: FxModule, o: FxOptions): Fx;
export function composite(f: Frame, out: Uint8ClampedArray, bg?: number | null): Uint8ClampedArray;
