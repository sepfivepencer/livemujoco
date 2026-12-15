// A small MuJoCo + three.js viewer used by every lesson.
//
// It turns MuJoCo geoms into three.js meshes, steps physics in real time,
// copies poses (geom_xpos / geom_xmat) into the meshes every frame, and lets
// the learner drag bodies with the mouse (applied via data.xfrc_applied).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { compile } from './engine.js';

const GEOM = { PLANE: 0, HFIELD: 1, SPHERE: 2, CAPSULE: 3, ELLIPSOID: 4, CYLINDER: 5, BOX: 6, MESH: 7 };

const isDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const PALETTE = {
  light: { bg: 0xf3f5f8, a: '#e4e8ee', b: '#d9dee6', line: '#cfd5de' },
  dark: { bg: 0x1b1d22, a: '#26292f', b: '#2d3038', line: '#363a43' },
};

function checkerTexture() {
  const P = isDark() ? PALETTE.dark : PALETTE.light;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = P.a; g.fillRect(0, 0, 128, 128);
  g.fillStyle = P.b; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  g.strokeStyle = P.line; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Sim {
  /**
   * @param {HTMLElement} container
   * @param {object} mj  loaded MuJoCo module
   * @param {object} opts { xml, camera: {pos, target}, onLoad, onControl, onStep, onFrame, drag }
   */
  constructor(container, mj, opts = {}) {
    this.mj = mj;
    this.opts = opts;
    this.container = container;
    this.paused = false;
    this.speed = 1;
    this.model = null;
    this.data = null;
    this.budget = 0;
    this.geomMeshes = [];

    // --- three.js setup -------------------------------------------------
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    const bg = (isDark() ? PALETTE.dark : PALETTE.light).bg;
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 12, 30);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
    camera.up.set(0, 0, 1); // MuJoCo is Z-up
    this.camera = camera;

    scene.add(new THREE.HemisphereLight(0xdde8ff, 0x202530, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, -4, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    this.root = new THREE.Group();
    scene.add(this.root);
    this.extras = new THREE.Group(); // lesson markers live here (world coordinates)
    scene.add(this.extras);

    // Drag line
    this.dragLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xff5a4e }),
    );
    this.dragLine.visible = false;
    scene.add(this.dragLine);

    this._setupDrag();
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    this.controls = controls;

    this._resize = () => {
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = w + 'px';
      renderer.domElement.style.height = h + 'px';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    this._ro = new ResizeObserver(this._resize);
    this._ro.observe(container);
    this._resize();

    if (opts.xml) this.load(opts.xml);
    this.setCamera(opts.camera);

    this._last = performance.now();
    this._raf = requestAnimationFrame(this._loop);
  }

  setCamera(cam) {
    let pos = cam?.pos, target = cam?.target;
    if ((!pos || !target) && this.model) {
      const c = this.model.stat.center, e = Math.max(this.model.stat.extent, 0.5);
      target = [c[0], c[1], c[2]];
      pos = [c[0] + 1.6 * e, c[1] - 1.9 * e, c[2] + 1.1 * e];
    }
    pos ??= [2.5, -2.5, 1.8];
    target ??= [0, 0, 0.5];
    this.camera.position.set(...pos);
    this.controls.target.set(...target);
    this.controls.update();
  }

  /** Compile and swap in a new model. Throws (leaving the old model running) on errors. */
  load(xml) {
    const model = compile(this.mj, xml);
    const data = new this.mj.MjData(model);
    this._disposeModel();
    this.model = model;
    this.data = data;
    this.xml = xml;
    this.mj.mj_forward(model, data);
    this._buildScene();
    this.budget = 0;
    this.opts.onLoad?.(model, data);
    this._sync();
    return model;
  }

  reset() {
    if (!this.model) return;
    this.mj.mj_resetData(this.model, this.data);
    if (this.model.nkey > 0) this.mj.mj_resetDataKeyframe(this.model, this.data, 0);
    this.opts.onReset?.(this.model, this.data);
    this.mj.mj_forward(this.model, this.data);
    this.budget = 0;
    this._sync();
  }

  /** Advance physics by one timestep, running the lesson's controller first. */
  step() {
    const { model: m, data: d } = this;
    this.opts.onControl?.(m, d);
    this._applyDrag();
    this.mj.mj_step(m, d);
    this.opts.onStep?.(m, d);
  }

  addMarker({ color = 0xff5577, radius = 0.03, opacity = 1 } = {}) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 20, 14),
      new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, emissive: color, emissiveIntensity: 0.35 }),
    );
    this.extras.add(mesh);
    return mesh;
  }

  /** A polyline trail (world coords) that keeps the last `max` points. */
  addTrail({ color = 0x5eb0ff, max = 400 } = {}) {
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(max * 3);
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setDrawRange(0, 0);
    const line = new THREE.Line(geom, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }));
    line.frustumCulled = false;
    this.extras.add(line);
    let n = 0;
    return {
      line,
      push(x, y, z) {
        if (n < max) { pos.set([x, y, z], n * 3); n++; }
        else { pos.copyWithin(0, 3); pos.set([x, y, z], (max - 1) * 3); }
        geom.setDrawRange(0, n);
        geom.attributes.position.needsUpdate = true;
      },
      clear() { n = 0; geom.setDrawRange(0, 0); },
    };
  }

  destroy() {
    cancelAnimationFrame(this._raf);
    this._destroyed = true;
    this._ro.disconnect();
    this.controls.dispose();
    this._disposeModel();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------
  _loop = (now) => {
    if (this._destroyed) return;
    this._raf = requestAnimationFrame(this._loop);
    const dtWall = Math.min((now - this._last) / 1000, 1 / 20);
    this._last = now;
    const m = this.model;
    if (m && !this.paused) {
      const dt = m.opt.timestep;
      this.budget += dtWall * this.speed;
      let n = 0;
      const t0 = performance.now();
      while (this.budget >= dt) {
        this.step();
        this.budget -= dt;
        if (++n % 50 === 0 && performance.now() - t0 > 12) { this.budget = 0; break; } // can't keep up
      }
    }
    if (m) {
      this._sync();
      this.opts.onFrame?.(m, this.data);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  _disposeModel() {
    for (const mesh of this.geomMeshes) {
      if (!mesh) continue;
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    this.root.clear();
    this.geomMeshes = [];
    this.drag = null;
    this.dragLine.visible = false;
    try { this.data?.delete(); } catch { /* already freed */ }
    try { this.model?.delete(); } catch { /* already freed */ }
    this.data = this.model = null;
  }

  _buildScene() {
    const m = this.model;
    const types = m.geom_type, sizes = m.geom_size, rgbaArr = m.geom_rgba;
    const matid = m.geom_matid, matRgba = m.mat_rgba, groups = m.geom_group, bodyid = m.geom_bodyid;
    for (let i = 0; i < m.ngeom; i++) {
      const type = types[i];
      const s = [sizes[3 * i], sizes[3 * i + 1], sizes[3 * i + 2]];
      let rgba = [rgbaArr[4 * i], rgbaArr[4 * i + 1], rgbaArr[4 * i + 2], rgbaArr[4 * i + 3]];
      if (matid[i] >= 0) { const k = matid[i] * 4; rgba = [matRgba[k], matRgba[k + 1], matRgba[k + 2], matRgba[k + 3]]; }
      if (groups[i] >= 3 || rgba[3] === 0) { this.geomMeshes.push(null); continue; }

      let geometry;
      switch (type) {
        case GEOM.PLANE: {
          const sx = s[0] > 0 ? s[0] : 10, sy = s[1] > 0 ? s[1] : 10;
          geometry = new THREE.PlaneGeometry(2 * sx, 2 * sy);
          break;
        }
        case GEOM.SPHERE: geometry = new THREE.SphereGeometry(s[0], 28, 18); break;
        case GEOM.CAPSULE: geometry = new THREE.CapsuleGeometry(s[0], 2 * s[1], 8, 20).rotateX(Math.PI / 2); break;
        case GEOM.ELLIPSOID: geometry = new THREE.SphereGeometry(1, 28, 18).scale(s[0], s[1], s[2]); break;
        case GEOM.CYLINDER: geometry = new THREE.CylinderGeometry(s[0], s[0], 2 * s[1], 28).rotateX(Math.PI / 2); break;
        case GEOM.BOX: geometry = new THREE.BoxGeometry(2 * s[0], 2 * s[1], 2 * s[2]); break;
        case GEOM.MESH: geometry = this._meshGeometry(m.geom_dataid[i]); break;
        default: this.geomMeshes.push(null); continue; // height fields not supported here
      }

      let material;
      if (type === GEOM.PLANE) {
        const tex = checkerTexture();
        const p = geometry.parameters;
        tex.repeat.set(p.width / 1, p.height / 1);
        material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
      } else {
        material = new THREE.MeshStandardMaterial({
          color: new THREE.Color().setRGB(rgba[0], rgba[1], rgba[2], THREE.SRGBColorSpace),
          roughness: 0.55, metalness: 0.1,
          transparent: rgba[3] < 1, opacity: rgba[3],
          flatShading: type === GEOM.MESH,
        });
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = type !== GEOM.PLANE;
      mesh.receiveShadow = true;
      mesh.userData.bodyId = bodyid[i];
      this.root.add(mesh);
      this.geomMeshes.push(mesh);
    }
  }

  _meshGeometry(meshId) {
    const m = this.model;
    const va = m.mesh_vertadr[meshId], vn = m.mesh_vertnum[meshId];
    const fa = m.mesh_faceadr[meshId], fn = m.mesh_facenum[meshId];
    const verts = new Float32Array(m.mesh_vert.subarray(va * 3, (va + vn) * 3));
    const faces = new Uint32Array(m.mesh_face.subarray(fa * 3, (fa + fn) * 3));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(new THREE.BufferAttribute(faces, 1));
    g.computeVertexNormals();
    return g;
  }

  _sync() {
    const d = this.data;
    const xpos = d.geom_xpos, xmat = d.geom_xmat;
    for (let i = 0; i < this.geomMeshes.length; i++) {
      const mesh = this.geomMeshes[i];
      if (!mesh) continue;
      const p = 3 * i, r = 9 * i;
      mesh.matrix.set(
        xmat[r], xmat[r + 1], xmat[r + 2], xpos[p],
        xmat[r + 3], xmat[r + 4], xmat[r + 5], xpos[p + 1],
        xmat[r + 6], xmat[r + 7], xmat[r + 8], xpos[p + 2],
        0, 0, 0, 1,
      );
      mesh.matrixWorldNeedsUpdate = true;
    }
    if (this.drag) {
      const a = this._grabWorld(), b = this.drag.target;
      const pos = this.dragLine.geometry.attributes.position;
      pos.setXYZ(0, a[0], a[1], a[2]);
      pos.setXYZ(1, b.x, b.y, b.z);
      pos.needsUpdate = true;
    }
  }

  // --- Mouse dragging: pull bodies with a virtual spring --------------------
  _setupDrag() {
    const el = this.renderer.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const setNdc = (e) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
    };
    this._onDown = (e) => {
      if (e.button !== 0 || this.opts.drag === false || !this.model) return;
      setNdc(e);
      const hits = ray.intersectObjects(this.root.children, false);
      const hit = hits.find((h) => h.object.userData.bodyId > 0);
      if (!hit) return;
      const b = hit.object.userData.bodyId;
      const mocap = this.model.body_mocapid[b];
      if (mocap >= 0 && this.opts.dragMocap === false) return;
      const d = this.data;
      // grab point in the body frame: R^T (p - xpos)
      const R = d.xmat.subarray(9 * b, 9 * b + 9), x = d.xpos.subarray(3 * b, 3 * b + 3);
      const dp = [hit.point.x - x[0], hit.point.y - x[1], hit.point.z - x[2]];
      const local = [0, 1, 2].map((c) => R[c] * dp[0] + R[3 + c] * dp[1] + R[6 + c] * dp[2]);
      const normal = new THREE.Vector3();
      this.camera.getWorldDirection(normal);
      this.drag = {
        body: b, local, target: hit.point.clone(), prev: null, mocap,
        offset: mocap >= 0 ? [x[0] - hit.point.x, x[1] - hit.point.y, x[2] - hit.point.z] : null,
        plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, hit.point),
      };
      this.controls.enabled = false;
      this.dragLine.visible = true;
      el.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
    };
    this._onMove = (e) => {
      if (!this.drag) return;
      setNdc(e);
      ray.ray.intersectPlane(this.drag.plane, this.drag.target);
      if (this.drag.mocap >= 0) this._applyDrag(); // move mocap bodies even when paused
    };
    this._onUp = () => {
      if (!this.drag) return;
      const { body } = this.drag;
      this.data?.xfrc_applied.fill(0, 6 * body, 6 * body + 6);
      this.drag = null;
      this.dragLine.visible = false;
      this.controls.enabled = true;
    };
    el.addEventListener('pointerdown', this._onDown);
    el.addEventListener('pointermove', this._onMove);
    el.addEventListener('pointerup', this._onUp);
    el.addEventListener('pointercancel', this._onUp);
  }

  _grabWorld() {
    const { body: b, local: l } = this.drag, d = this.data;
    const R = d.xmat, x = d.xpos, r = 9 * b;
    return [0, 1, 2].map((i) => x[3 * b + i] + R[r + 3 * i] * l[0] + R[r + 3 * i + 1] * l[1] + R[r + 3 * i + 2] * l[2]);
  }

  _applyDrag() {
    if (!this.drag) return;
    const m = this.model, d = this.data, b = this.drag.body;
    if (this.drag.mocap >= 0) {
      // Mocap bodies are moved directly (they are "puppets" with no physics).
      const t = this.drag.target, o = this.drag.offset;
      d.mocap_pos.set([t.x + o[0], t.y + o[1], t.z + o[2]], 3 * this.drag.mocap);
      this.opts.onMocapDrag?.(this.drag.mocap, d.mocap_pos.subarray(3 * this.drag.mocap, 3 * this.drag.mocap + 3));
      return;
    }
    const p = this._grabWorld();
    const dt = m.opt.timestep;
    const v = this.drag.prev ? p.map((pi, i) => (pi - this.drag.prev[i]) / dt) : [0, 0, 0];
    this.drag.prev = p;
    const mass = Math.max(m.body_subtreemass[b], 0.05);
    const k = 150, c = 2 * 0.8 * Math.sqrt(k);
    const t = this.drag.target;
    const F = [(t.x - p[0]) * k - c * v[0], (t.y - p[1]) * k - c * v[1], (t.z - p[2]) * k - c * v[2]].map((f) => f * mass);
    const com = d.xipos.subarray(3 * b, 3 * b + 3);
    const r = [p[0] - com[0], p[1] - com[1], p[2] - com[2]];
    const T = [r[1] * F[2] - r[2] * F[1], r[2] * F[0] - r[0] * F[2], r[0] * F[1] - r[1] * F[0]];
    d.xfrc_applied.set([...F, ...T], 6 * b);
  }
}
