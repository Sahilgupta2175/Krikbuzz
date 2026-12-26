// The 3D ball. `still` draws the ball that rests in the score panel. `mount` is the landing page: every stitch of the main
// row takes the length of the runs scored off one ball (data 0 to 1), and the row can bend open into a straight line (flat 0 to 1).
// It runs in a worker (ball-worker.js): building it takes
// up to a second, and the page must not wait for that. So there is no document and no window in here.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SLOTS, uOf } from './seam';

const MAX = 1100;
const paper = (w, h) => new OffscreenCanvas(w, h);
const col = (hex) => new THREE.Color(hex);

let noise;
function noiseTiles() {
  // soft value noise, used for the grain of the leather and for its uneven dye
  if (noise) return noise;
  const n = 512;
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    out = paper(n, n);
  const x = out.getContext('2d'),
    d = x.createImageData(n, n),
    layers = [
      [8, 0.5],
      [64, 0.9],
      [150, 1],
    ].map(([f, a]) => ({ f, a, g: Array.from({ length: f * f }, rnd) }));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (const { f, a, g } of layers) {
        const u = (i / n) * f,
          w = (j / n) * f,
          k = u | 0,
          l = w | 0,
          p = u - k,
          q = w - l,
          at = (X, Y) => g[(Y % f) * f + (X % f)];
        v += a * ((at(k, l) * (1 - p) + at(k + 1, l) * p) * (1 - q) + (at(k, l + 1) * (1 - p) + at(k + 1, l + 1) * p) * q);
      }
      const o = (j * n + i) * 4;
      d.data[o] = d.data[o + 1] = d.data[o + 2] = (v / 2.4) * 255;
      d.data[o + 3] = 255;
    }
  x.putImageData(d, 0, 0);
  return (noise = out);
}
function grain() {
  const t = new THREE.CanvasTexture(noiseTiles());
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 2.6);
  return t;
}

/** one half of the cover: dyed leather with a maker's stamp */
function cover(size = 2048) {
  const c = paper(size, size / 4),
    x = c.getContext('2d'),
    k = size / 2048,
    t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  const dye = (ground, stamp, flip) => {
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    x.fillStyle = ground;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'multiply';
    x.globalAlpha = 0.16;
    for (let i = 0; i < 4; i++) x.drawImage(noiseTiles(), i * 512 * k, 0, 512 * k, 512 * k);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 0.9;
    x.fillStyle = stamp;
    x.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      x.save();
      x.translate(2048 * k * ((i + 0.5) / 3), 150 * k);
      if (flip) x.rotate(Math.PI);
      x.font = `600 ${64 * k}px 'Anek Latin', sans-serif`;
      x.fillText('krikbuzz', 0, 6 * k);
      x.font = `500 ${24 * k}px 'Anek Latin', sans-serif`;
      x.fillText('Every ball. Every fact. Proven.', 0, 42 * k);
      x.restore();
    }
    x.globalAlpha = 1;
    t.needsUpdate = true;
  };
  return { map: t, dye };
}
function core() {
  const c = paper(512, 512),
    x = c.getContext('2d');
  x.fillStyle = '#B98B5E';
  x.fillRect(0, 0, 512, 512);
  for (let r = 250; r > 70; r -= 5) {
    x.strokeStyle = r % 10 ? '#EADFCD' : '#CFBE9F';
    x.lineWidth = 4;
    x.beginPath();
    x.arc(256, 256, r, 0, 7);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function halfGeometry() {
  // half a ball around +x, radius 1, with the raised lip where the halves meet
  const pts = [];
  for (let i = 0; i <= 72; i++) {
    const k = i / 72,
      a = 0.006 + (Math.PI / 2 - 0.006) * k * k,
      r = 1 + 0.014 * Math.exp(-((a / 0.1) ** 2)) - 0.02 * Math.exp(-((a / 0.012) ** 2));
    pts.push(new THREE.Vector2(Math.max(1e-5, r * Math.cos(a)), r * Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, 128).rotateZ(-Math.PI / 2);
}
function skinMaterial(map, bump) {
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 0.9, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.3 });
}

function thread() {
  const cap = new THREE.CapsuleGeometry(1, 0.0001, 5, 10),
    g = new THREE.InstancedBufferGeometry();
  g.index = cap.index;
  g.setAttribute('position', cap.attributes.position);
  g.setAttribute('normal', cap.attributes.normal);
  const pos = cap.attributes.position,
    end = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) end[i] = pos.getY(i) > 0 ? 1 : 0;
  g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  for (const n of ['aPos', 'aFig', 'aCol']) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(n, a);
  }
  g.instanceCount = 0;
  const V = (value) => ({ value });
  const U = {
    uK: V(0.004),
    uU0: V(0),
    uL: V(1500),
    uUnit: V(14),
    uRad: V(3),
    uBase: V(6),
    uFs: V(1),
    uFlat: V(0),
    uData: V(0),
    uDeco: V(1),
    uHot: V(new THREE.Vector3(-9, 0, 0.006)),
    uMine: V(col('#fff')),
    uOther: V(col('#000')),
    uRope: V(col('#fff')),
  };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  m.toneMapped = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      attribute float aEnd; attribute vec4 aPos; attribute vec4 aFig; attribute vec4 aCol; // aPos: u, side, start, length. aFig: thickness, lift, growth, kind (0 ball, 1 only as data, 2 plain stitching)
      uniform float uK, uU0, uL, uUnit, uRad, uBase, uFs, uData, uDeco; uniform vec3 uHot, uMine, uOther, uRope;
      varying vec3 vCol; varying float vDim; vec3 bent; vec3 bentN;
      void bend() {
        float kind = aFig.w, side = aPos.y * uFs, du = aPos.x - uU0; du -= floor(du + 0.5);
        float vis = kind < 0.5 ? 1.0 : kind < 1.5 ? uData : uDeco * (aPos.y < 0.0 ? 1.0 - uData : 1.0), len = kind < 0.5 ? mix(0.8, aPos.w * aFig.z, uData) : aPos.w * vis;
        float hot = kind < 1.5 ? uHot.y * (1.0 - smoothstep(uHot.z * 0.6, uHot.z, abs(aPos.x - uHot.x))) : 0.0;
        float rad = uRad * (kind < 0.5 ? mix(1.0, aFig.x, uData) : aFig.x * vis) * (1.0 + 0.5 * hot);
        float a = uBase + aPos.z * uUnit + aEnd * len * uUnit + position.y * rad, b = du * uL + side * position.x * rad, h = (aFig.y + 2.0 * hot) * uRad + position.z * rad;
        float x = side * a, R = 1.0 / uK, p = x * uK, t = b * uK, rr = cos(p) * (R + h);
        bent = vec3(sin(p) * (R + h), -sin(t) * rr, cos(t) * rr - R);
        vec3 ep = vec3(cos(p), -sin(p) * sin(t), -sin(p) * cos(t)), et = vec3(0.0, cos(t), -sin(t)), er = vec3(sin(p), cos(p) * sin(t), cos(p) * cos(t));
        bentN = side * normal.y * ep + side * normal.x * et + normal.z * er; bentN.y = -bentN.y;
        vCol = mix(aPos.y < 0.0 ? uMine : uOther, aCol.a > 1.5 ? uRope : aCol.rgb, min(aCol.a, 1.0) * uData); vDim = kind > 1.5 ? 0.0 : uHot.y * (1.0 - step(0.35, hot));
      }`,
      )
      .replace('#include <beginnormal_vertex>', 'bend(); vec3 objectNormal = bentN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = bent;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying float vDim; uniform float uFlat;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;')
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\n gl_FragColor.rgb = mix(min(gl_FragColor.rgb, vCol * 1.05), vCol, max(uFlat, 0.45)) * (1.0 - 0.45 * vDim * (1.0 - uFlat));',
      );
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, U, g };
}

/** balls: [{ slot, runs, wicket, extra, grow }]. colors: { dark, light, line, gold, rope, out } */
export function mount(canvas, dpr) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(2, dpr));
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 0.92;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(26, 1, 10, 20000);
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight('#fff3e2', 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 34;
  key.shadow.blurSamples = 25;
  key.shadow.bias = -0.0005;
  scene.add(key, key.target);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: '#2a120a' }));
  wall.receiveShadow = true;
  scene.add(wall);
  const root = new THREE.Group();
  scene.add(root);
  const bump = grain(),
    cork = core(),
    geo = halfGeometry(),
    disc = new THREE.CircleGeometry(0.99, 96).rotateY(-Math.PI / 2);
  const half = () => {
    const g = new THREE.Group(),
      c = cover();
    g.add(
      new THREE.Mesh(geo, skinMaterial(c.map, bump)),
      new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ map: cork, roughness: 0.9 })),
    );
    root.add(g);
    return { g, c };
  };
  const dark = half(),
    light = half(),
    shade = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  shade.castShadow = true;
  root.add(shade);
  const st = thread();
  root.add(st.mesh);
  let W = 1,
    H = 1,
    C = {};
  return {
    size(w, h) {
      W = w;
      H = h;
      r.setSize(w, h, false);
      cam.aspect = w / h;
      cam.position.z = h / 2 / Math.tan((13 * Math.PI) / 180);
      cam.updateProjectionMatrix();
    },
    dress(c) {
      C = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, col(v)]));
      dark.c.dye(c.dark, c.light, false);
      light.c.dye(c.light, c.dark, true);
    },
    marks(list) {
      const P = st.g.attributes.aPos,
        F = st.g.attributes.aFig,
        K = st.g.attributes.aCol;
      let n = 0;
      const put = (u, side, start, len, thick, lift, grow, kind, c) => {
        if (n >= MAX) return;
        P.setXYZW(n, u, side, start, len);
        F.setXYZW(n, thick, lift, grow, kind);
        K.setXYZW(n, c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, c === 'rope' ? 2 : c ? 1 : 0);
        n++;
      };
      for (let i = 0; i < 120; i++) {
        const u = uOf(i),
          m = list[i],
          g = m?.grow ?? 1;
        if (!m) put(u, -1, 0, 0, 0.5, 0.4, 1, 0);
        else if (m.wicket) {
          put(u, -1, 0, 5.4, 0.36, 0.5, g, 0);
          put(u, -1, 5.4 * g, 0, 1.9, 1, 1, 1, C.out);
        } else put(u, -1, 0, Math.max(0.3, m.runs), 1, 0.5, g, 0, m.runs >= 4 ? 'rope' : null);
        if (m?.extra) put(u, -1, Math.max(0.3, m.runs) + 0.8, 0.6 * m.extra, 0.6, 0.5, 1, 1);
        put(u, 1, 0, 0.8, 1, 0.5, 1, 2);
        for (const s of [-1, 1]) {
          put(u, s, 1.55, 0.42, 0.8, 0.3, 1, 2);
          put(u, s, 2.6, 0.42, 0.8, 0.3, 1, 2);
        }
      }
      st.g.instanceCount = n;
      P.needsUpdate = F.needsUpdate = K.needsUpdate = true;
    },
    /** cx, cy: centre of the ball in CSS px from the middle of the canvas. turn: 0 has the seam lying, dark half above. yaw turns it about its own centre, which lies R behind the origin */
    draw({ cx, cy, R, open = 0, flat = 0, data = 0, deco = 1, u0, length, unit, turn = 0, yaw = 0, shadow = 1, hot, z = 0 }) {
      const mix = (a, b, k) => a + (b - a) * k,
        k = Math.max(2e-5, (1 / R) * (1 - flat) ** 1.6),
        away = open ** 1.45,
        far = Math.max(W, H) * 0.75 + R;
      root.rotation.set(0, yaw, Math.PI / 2 + turn);
      root.position.set(cx + R * Math.sin(yaw), -cy, z - R * (1 - Math.cos(yaw)));
      for (const [h, side] of [
        [dark, 1],
        [light, -1],
      ]) {
        h.g.visible = open < 0.995;
        h.g.position.set(side * away * far, 0, -R + away * R * 1.6);
        h.g.rotation.set((side < 0 ? 1 : -1) * u0 * Math.PI * 2, side * open ** 1.3 * 1.15 + (side < 0 ? Math.PI : 0), 0, 'YXZ');
        h.g.scale.setScalar(R);
      }
      shade.visible = open < 0.5;
      shade.position.z = -R;
      shade.scale.setScalar(R);
      const U = st.U;
      U.uK.value = k;
      U.uU0.value = u0;
      U.uFs.value = -1;
      U.uFlat.value = flat;
      U.uData.value = data;
      U.uDeco.value = deco;
      U.uL.value = mix(2 * Math.PI * R, length, flat);
      U.uUnit.value = mix(R * 0.066, unit, flat);
      U.uRad.value = mix(((2 * Math.PI * R) / SLOTS) * 0.3, Math.max(1, (length / SLOTS) * 0.33), flat);
      U.uBase.value = mix(R * 0.04, 6, flat);
      U.uMine.value.copy(C.light).lerp(C.line, Math.max(flat, Math.min(1, open * 2.2)));
      U.uOther.value.copy(C.dark);
      U.uRope.value.copy(C.gold).lerp(C.rope, Math.max(flat, open));
      if (hot) U.uHot.value.set(hot.u, hot.k, hot.width || 0.006);
      else U.uHot.value.set(-9, 0, 0.006);
      key.position.set(cx - R * 2.2, -cy + R * 2.8, R * 3.2);
      key.target.position.set(cx, -cy, -R);
      const c = key.shadow.camera,
        e = R * 3;
      if (Math.abs(c.right - e) > 1) {
        c.left = c.bottom = -e;
        c.right = c.top = e;
        c.near = 1;
        c.far = R * 12;
        c.updateProjectionMatrix();
      }
      wall.scale.set(W * 2.5, H * 2.5, 1);
      wall.position.set(0, 0, -R * 2.1);
      wall.material.opacity = 0.2 * shadow * (1 - Math.min(1, open * 2));
      r.render(scene, cam);
    },
    dispose() {
      r.dispose();
      r.forceContextLoss();
    },
  };
}

// The ball that rests in the score panel and in lists: one renderer, many plain canvases
let small;
export function still(target, { dark, light, roll = 0, tilt = -0.42, yaw = 0.3 }, onLost) {
  if (!small) {
    const cv = paper(640, 640);
    cv.addEventListener('webglcontextlost', () => onLost?.());
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setSize(640, 640, false);
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 0.92;
    const scene = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
    cam.position.z = 6.05;
    scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    const key = new THREE.DirectionalLight('#fff3e2', 2.3);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const g = new THREE.Group(),
      geo = halfGeometry(),
      bump = grain(),
      K = [cover(1024), cover(1024)],
      [A, B] = K.map((c) => new THREE.Mesh(geo, skinMaterial(c.map, bump)));
    B.rotation.y = Math.PI;
    g.add(A, B);
    const n = 92,
      o = new THREE.Object3D(),
      threads = [1, -1].map((s) => {
        const I = new THREE.InstancedMesh(
          new THREE.CapsuleGeometry(0.013, 0.052, 4, 8),
          new THREE.MeshStandardMaterial({ roughness: 0.6 }),
          n * 3,
        );
        let q = 0;
        for (const [p, len] of [
          [0.062, 1],
          [0.135, 0.6],
          [0.2, 0.6],
        ])
          for (let i = 0; i < n; i++) {
            const t = (i / n) * Math.PI * 2,
              a = p * s;
            o.position.set(Math.sin(a) * 1.012, Math.cos(a) * Math.cos(t) * 1.012, Math.cos(a) * Math.sin(t) * 1.012);
            o.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              new THREE.Vector3(Math.cos(a), -Math.sin(a) * Math.cos(t), -Math.sin(a) * Math.sin(t)),
            );
            o.scale.set(1, len, 1);
            o.updateMatrix();
            I.setMatrixAt(q++, o.matrix);
          }
        g.add(I);
        return I;
      });
    const hold = new THREE.Group();
    hold.add(g);
    scene.add(hold);
    small = { r, scene, cam, g, hold, K, threads, cv, key: '' };
  }
  if (small.key !== dark + light) {
    small.key = dark + light;
    small.K[0].dye(dark, light, false);
    small.K[1].dye(light, dark, true);
    small.threads[0].material.color.set(light);
    small.threads[1].material.color.set(dark);
  }
  small.hold.rotation.set(0.12, yaw, Math.PI / 2 + tilt);
  small.g.rotation.x = roll;
  small.r.render(small.scene, small.cam);
  const x = target.getContext('2d');
  x.clearRect(0, 0, target.width, target.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(small.cv, 0, 0, target.width, target.height);
}
