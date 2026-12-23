// 降妖用到的特效。新增時也要在 index.d.ts 的 FxId 補上名稱。
export { createFrame, clearFrame, createFx, composite } from './core/fx.js';
import * as swordSlash from './fx/melee/sword-slash.js';
import * as uppercut from './fx/melee/uppercut.js';
import * as thrust from './fx/melee/thrust.js';
import * as heavyCleave from './fx/melee/heavy-cleave.js';
import * as groundSlam from './fx/impacts/ground-slam.js';
import * as hitSpark from './fx/impacts/hit-spark.js';
import * as critHit from './fx/impacts/crit-hit.js';
import * as fireball from './fx/fire/fireball.js';
import * as explosion from './fx/explosions/small-explosion.js';
import * as lightning from './fx/lightning/lightning-strike.js';
import * as zap from './fx/lightning/zap-hit.js';
import * as splash from './fx/water/splash.js';

export const FX = { swordSlash, uppercut, thrust, heavyCleave, groundSlam, hitSpark, critHit, fireball, explosion, lightning, zap, splash };
