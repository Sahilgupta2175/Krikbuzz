// The other end of load.ts. One message is one command, and only the newest picture is drawn, so nothing ever queues up.
import { mount, still } from './ball-scene.js';

const resting = new Map(); // id: { canvas, look }
const scenes = new Map(); // id: { scene, seen }, the big ball of the landing page
const next = new Map(); // id: what to draw at the next frame
let planned = false;
const frame = self.requestAnimationFrame?.bind(self) ?? ((f) => setTimeout(f, 16));

function draw() {
  planned = false;
  for (const [id, job] of next) job(id);
  next.clear();
}
function plan(id, job) {
  next.set(id, job);
  if (!planned) frame(draw);
  planned = true;
}

const commands = {
  async start({ font, look }) {
    try {
      self.fonts.add(await new FontFace('Anek Latin', `url(${font})`, { weight: '100 800', stretch: '75% 125%' }).load());
    } catch {
      // the stamp on the leather is then set in another letter
    }
    try {
      const test = new OffscreenCanvas(64, 64);
      still(test, look, () => postMessage({ is: 'lost' })); // builds everything
      const started = performance.now();
      still(test, { ...look, roll: 1 });
      test.getContext('2d').getImageData(0, 0, 1, 1); // waits until it is really drawn
      postMessage({ is: 'ready', ms: performance.now() - started });
    } catch {
      postMessage({ is: 'lost' }); // no 3D on this device
    }
  },
  rest: ({ id, canvas, look }) => resting.set(id, { canvas, look }),
  roll: ({ id, roll }) =>
    plan(id, () => {
      const r = resting.get(id);
      if (!r) return;
      still(r.canvas, { ...r.look, roll });
      postMessage({ is: 'drawn', id });
    }),
  mount({ id, canvas, dpr }) {
    try {
      scenes.set(id, { scene: mount(canvas, dpr), seen: false });
      postMessage({ is: 'mounted', id });
    } catch {
      postMessage({ is: 'lost' });
    }
  },
  scene({ id, call, value }) {
    const big = scenes.get(id);
    if (!big) return;
    if (call !== 'draw') return big.scene[call](...value);
    plan(id, () => {
      big.scene.draw(value);
      if (!big.seen) postMessage({ is: 'drawn', id }); // from now on it may replace the picture
      big.seen = true;
    });
  },
  gone({ id }) {
    scenes.get(id)?.scene.dispose();
    for (const all of [scenes, resting, next]) all.delete(id);
  },
};
self.onmessage = ({ data }) => commands[data.do](data);
