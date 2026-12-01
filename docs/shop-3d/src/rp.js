import { THREE, scene, box, mat, texMat, noiseTex, lights, finish } from './lib/core.js';
import * as P from './lib/people.js';
lights({ exposure: .8, sky: ['#8f8a86', '#c9c3bc'], sun: 2.6, sunColor: '#fff0e0', sunPos: [1.7, 3.3, 3.2], hemi: ['#f3ebe4', '#6a5d55', .34], env: .22 });
scene.traverse(o => { if (o.isDirectionalLight) { o.target.position.set(0, 1.2, 0); scene.add(o.target); Object.assign(o.shadow.camera, { left: -1.6, right: 1.6, top: 1.2, bottom: -1.6, near: .5, far: 12 }); o.shadow.camera.updateProjectionMatrix(); o.shadow.mapSize.set(4096, 4096); o.shadow.bias = -.0002; o.shadow.normalBias = .004; o.shadow.radius = 5; } });
const f = new THREE.DirectionalLight('#dfe8ff', .55); f.position.set(-3, 1.6, 2.5); scene.add(f);
box(60, .1, 60, texMat(noiseTex('#b9b2a7', [16, 16], .05)), 0, -.05, 0); box(60, 8, .2, mat('#8d8782'), 0, 4, -2.5);
const a = P.AISYAH({ outfit: 'u1', x: -.34, pose: 'stand' }), s = P.SHAH({ outfit: 'u1', x: .36, pose: 'stand' });
finish({ full: { pos: [0, 1.15, 3.9], look: [0, .9, 0], fov: 30 }, pair: { pos: [0, 1.5, 1.9], look: [0, 1.42, 0], fov: 30 }, ais: { pos: [-.3, 1.46, .8], look: [-.34, 1.4, 0], fov: 30 }, shah: { pos: [.3, 1.62, .8], look: [.36, 1.585, 0], fov: 24 }, shah3q: { pos: [.5, 1.6, .78], look: [.36, 1.54, 0], fov: 30 }, ais3q: { pos: [-.30, 1.47, .8], look: [-.34, 1.42, 0], fov: 24 } });
