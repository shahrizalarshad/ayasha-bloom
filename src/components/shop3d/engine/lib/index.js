import * as arch from './arch.js';
import * as env from './env.js';
import * as fx from './fx.js';
import * as people from './people.js';
import * as product from './product.js';
import * as props from './props.js';
import * as town from './town.js';
import * as vehicles from './vehicles.js';
export * from './core.js';
export { preloadRealHeads } from './realhead.js';
export { fx, people, product, props, arch, town, env, vehicles };

export function resetAllLibCaches() {
  arch.resetCaches();
  env.resetCaches();
  town.resetCaches();
  vehicles.resetCaches();
  product.resetCaches();
  props.resetCaches();
  people.resetCaches();
  fx.disposeFx();
}
