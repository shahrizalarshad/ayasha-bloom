// lib/index.js — entry point for world files. DO NOT EDIT.
//   import { THREE, scene, box, mat, finish, …core names…, fx, people, product, props, arch, town, env, vehicles } from './lib/index.js';
// Core helpers are exported flat; every other module is a NAMESPACE (fx.atmosphere(), people.person(), props.counter(), …),
// so two modules can never clash on a name and the namespace tells you which lib/API-<module>.md documents the function.
export * from './core.js';
export * as fx from './fx.js';
export * as people from './people.js';
export * as product from './product.js';
export * as props from './props.js';
export * as arch from './arch.js';
export * as town from './town.js';
export * as env from './env.js';
export * as vehicles from './vehicles.js';
