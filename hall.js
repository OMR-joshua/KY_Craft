/*
  Exhibition hall: a curved, circular gallery. The visitor walks along the aisle, which bends
  to the left around a central core, so the outer (right-hand) wall sweeps across the view.
  Crafts hang on both walls from a brass rail by two cords. The aisle is a closed ring, so it
  is endless. Needs Three.js (loaded in index.html). app.js calls CGHall.mount(...).
*/
(() => {
  'use strict';

  // Hall dimensions in metres
  const AISLE = 6.6, H = 4.4, RAIL_Y = 3.7, EYE = 1.62, FOG_FAR = 26, SEG = 160;
  const MIN_R_IN = 6.5, SP = 4.6;       // smallest inner radius, and wanted gap between pieces
  const BIAS = 0.14;                    // the eyes lean a little into the curve (radians)
  // Frame: mount (white card), artwork, and how it hangs from the rail
  const MW = 1.57, MH = 2.02, AW = 1.35, AH = 1.8, BODY_Y = -1.95, OFF = 0.28, WALL_GAP = 0.1;
  const SPEED = 2.3, TAU = Math.PI * 2;

  const mod = (a, n) => ((a % n) + n) % n;
  const wrapPi = a => mod(a + Math.PI, TAU) - Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = t => t * t * (3 - 2 * t);
  const loadImg = src => new Promise(res => {
    if (!src) return res(null);
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
  });

  function build(host, list, ctx) {
    const THREE = window.THREE;
    host.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'hall';
    host.append(root);

    const fail = (msg, why) => {
      root.innerHTML = `<p class="empty">${ctx.esc(msg)} <a href="#/line">Open the endless line instead</a>.${why ? `<br><small>${ctx.esc(why)}</small>` : ''}</p>`;
      return { destroy() { root.remove(); } };
    };
    if (!THREE) return fail('The 3D hall could not start because its library (three.min.js) could not be loaded.',
      'Looked in: ' + (threeTried.length ? threeTried.join(', ') : 'js/vendor/three.min.js') + '. Put the file three.min.js in the folder js/vendor/ of your project.');
    // Some phones and tablets refuse smooth edges (antialiasing); try again without before giving up.
    let renderer = null, why = '';
    [true, false].some(aa => {
      try { renderer = new THREE.WebGLRenderer({ antialias: aa }); return true; }
      catch (e) { why = e && e.message ? e.message : String(e); return false; }
    });
    if (!renderer) return fail('This device could not start 3D graphics (WebGL).', why);

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const q = (s, r = root) => r.querySelector(s);
    const qa = (s, r = root) => [...r.querySelectorAll(s)];

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
    const canvas = renderer.domElement;
    canvas.className = 'hall-canvas';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Exhibition hall. Use the Flat view link for a simpler page.');
    root.append(canvas);

    const scene = new THREE.Scene();
    const MIST = 0xe4eae5;
    scene.background = new THREE.Color(MIST);
    scene.fog = new THREE.Fog(MIST, 7, FOG_FAR);
    const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 60);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8d98a6, 0.95));
    const lamp = new THREE.PointLight(0xfff1dc, 0.55, 14, 1.6);
    scene.add(lamp);

    /* ---------- layout: a ring with pieces on the inner and the outer wall ---------- */
    const n = list.length;
    const nIn = n * Math.ceil(6 / n);                                   // pieces on the inner wall
    const R_IN = Math.max(MIN_R_IN, nIn * SP / TAU);
    const R_OUT = R_IN + AISLE;
    const nOut = n * Math.max(1, Math.round(nIn * (R_OUT / R_IN) / n));  // the outer wall is longer
    const R_MID = R_IN + AISLE / 2, R_WALK = R_IN + AISLE * 0.42;        // start a little toward the inner side
    const R_MIN = R_IN + 0.8, R_MAX = R_OUT - 0.8;

    /* ---------- room ---------- */
    const floorTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#273044'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#2f3950'; g.fillRect(3, 3, 122, 122); g.fillRect(131, 131, 122, 122);
      g.fillStyle = '#2b3449'; g.fillRect(131, 3, 122, 122); g.fillRect(3, 131, 122, 122);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(R_OUT, R_OUT);   // 2 m tiles
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    })();
    const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0 }, extra));
    const put = (geo, mat, y, rx) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; if (rx) m.rotation.x = rx; scene.add(m); return m; };
    const ring = (a, b) => new THREE.RingGeometry(a, b, SEG, 1);
    const wall = r => new THREE.CylinderGeometry(r, r, 1, SEG, 1, true);
    const brass = new THREE.MeshStandardMaterial({ color: 0xb8975a, roughness: 0.3, metalness: 0.8 });
    const trim = std(0xffffff);
    const wallIn = std(0xdfe7e1), wallOut = std(0xdfe7e1, { side: THREE.BackSide });
    const trimOut = std(0xffffff, { side: THREE.BackSide });

    put(ring(R_IN, R_OUT), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35, metalness: 0.15 }), 0, -Math.PI / 2);
    put(ring(R_MID - 1.1, R_MID + 1.1), std(0x3b4762, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0.02, -Math.PI / 2); // runner
    put(ring(R_IN, R_OUT), std(0xf6f7f4), H, Math.PI / 2);                                                                                       // ceiling
    put(ring(R_MID - 0.35, R_MID + 0.35), new THREE.MeshBasicMaterial({ color: 0xfffbf0 }), H - 0.02, Math.PI / 2);                              // light ring
    const band = (r, h, y, mat) => { const m = put(wall(r), mat, y); m.scale.y = h; };
    band(R_IN, H, H / 2, wallIn);                  band(R_OUT, H, H / 2, wallOut);
    band(R_IN + 0.03, 0.2, 0.1, trim);             band(R_OUT - 0.03, 0.2, 0.1, trimOut);          // skirting
    band(R_IN + 0.05, 0.12, H - 0.06, trim);       band(R_OUT - 0.05, 0.12, H - 0.06, trimOut);    // cornice
    [R_IN + WALL_GAP, R_OUT - WALL_GAP].forEach(r => put(new THREE.TorusGeometry(r, 0.024, 8, SEG), brass, RAIL_Y, Math.PI / 2));   // rails

    /* ---------- artwork textures (one per item, shared by every copy) ---------- */
    const TW = coarse ? 450 : 600, TH = TW * 4 / 3;     // lighter textures on phones
    let taintedNote = false;
    const ents = list.map((item, i) => {
      const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
      const tex = new THREE.CanvasTexture(cv);
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const ent = { item, i, cv, g: cv.getContext('2d'), tex, mat: new THREE.MeshBasicMaterial({ map: tex }), color: 0, base: null, ph: null, alt: {}, slots: [] };
      ent.g.fillStyle = '#f2f2ee'; ent.g.fillRect(0, 0, TW, TH);
      return ent;
    });

    function paint(ent) {
      const w = ent.cv.width, h = ent.cv.height, g = ent.g;
      const col = (ent.item.colors || [])[ent.color];
      const alt = col ? ent.alt[ent.color] : null;
      const draw = im => {
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h);
        if (!im) return;
        const iw = im.naturalWidth || im.width || 300, ih = im.naturalHeight || im.height || 400;   // some browsers report 0 for SVG
        const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
        try { g.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); } catch (e) { /* unreadable picture: leave it blank */ }
        // No photo for this colour? Re-tint the main photo. (The first colour is the photo's own colour.)
        if (!alt && col && ent.color > 0 && col.hex) {
          g.globalCompositeOperation = 'color'; g.fillStyle = col.hex; g.fillRect(0, 0, w, h);
          g.globalCompositeOperation = 'source-over';
        }
      };
      draw(alt || ent.base);
      try { g.getImageData(0, 0, 1, 1); }
      catch (e) {                                   // photo blocked (page opened as a local file)
        draw(ent.ph);
        if (!taintedNote) { taintedNote = true; note('Photos cannot load when the page is opened as a file. Run a small web server or use GitHub Pages.'); }
      }
      ent.tex.needsUpdate = true;
    }
    async function loadEnt(ent) {
      const it = ent.item;
      ent.ph = await loadImg(ctx.placeholder(it.title || ''));
      ent.base = (await loadImg(it.image)) || ent.ph;
      paint(ent);
      (it.colors || []).forEach(async (c, ci) => {
        if (!c.image) return;
        const im = await loadImg(c.image);
        if (im) { ent.alt[ci] = im; if (ent.color === ci) paint(ent); }
      });
    }

    /* ---------- hanging frames ---------- */
    const shadowMat = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      gr.addColorStop(0, 'rgba(20,30,40,.5)'); gr.addColorStop(1, 'rgba(20,30,40,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    })();
    const mountMat = std(0xffffff, { roughness: 0.6 }), edgeMat = std(0xc9a45c, { roughness: 0.45 });   // thin gold rim
    const cordMat = new THREE.MeshBasicMaterial({ color: 0xa88b55 });
    const geo = {
      mount: new THREE.BoxGeometry(MW, MH, 0.06), edge: new THREE.BoxGeometry(MW + 0.05, MH + 0.05, 0.05),
      art: new THREE.PlaneGeometry(AW, AH), shadow: new THREE.PlaneGeometry(2.5, 3), ring: new THREE.SphereGeometry(0.035, 12, 8)
    };
    const UP = new THREE.Vector3(0, 1, 0);
    function cord(a, b, parent) {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, len, 6), cordMat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, d.normalize());
      parent.add(m);
    }

    const slots = [], pickables = [];
    // th = angle round the ring. Position = (r cos th, y, -r sin th); walking forward increases th.
    function buildSlot(ent, inner, th) {
      const c = Math.cos(th), s = Math.sin(th);
      const rh = inner ? R_IN + WALL_GAP : R_OUT - WALL_GAP;            // where the rail is
      const nrm = inner ? { x: c, z: -s } : { x: -c, z: s };            // direction the piece faces (into the aisle)
      const rootG = new THREE.Group();
      rootG.position.set(rh * c, RAIL_Y, -rh * s);
      rootG.rotation.y = Math.atan2(nrm.x, nrm.z);
      const swing = new THREE.Group(), body = new THREE.Group();
      rootG.add(swing); swing.add(body);
      body.position.set(0, BODY_Y, OFF);
      const edge = new THREE.Mesh(geo.edge, edgeMat); edge.position.z = -0.012; body.add(edge);
      body.add(new THREE.Mesh(geo.mount, mountMat));
      const art = new THREE.Mesh(geo.art, ent.mat); art.position.z = 0.034; body.add(art);
      const hx = MW / 2 - 0.12, hy = BODY_Y + MH / 2;
      cord(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-hx, hy, OFF), swing);
      cord(new THREE.Vector3(0, 0, 0), new THREE.Vector3(hx, hy, OFF), swing);
      swing.add(new THREE.Mesh(geo.ring, brass));
      const sh = new THREE.Mesh(geo.shadow, shadowMat); sh.position.set(0, BODY_Y, -WALL_GAP + 0.01); rootG.add(sh);
      scene.add(rootG);
      const slot = {
        ent, nrm, swing, body, art, phase: Math.random() * 6.28, hover: 0, pulse: 0,
        cx: rh * c + nrm.x * OFF, cz: -rh * s + nrm.z * OFF            // centre of the piece in the world
      };
      art.userData.slot = slot;
      slots.push(slot); pickables.push(art); ent.slots.push(slot);
    }
    for (let i = 0; i < nIn; i++) buildSlot(ents[i % n], true, (i + 0.5) * TAU / nIn);
    for (let j = 0; j < nOut; j++) buildSlot(ents[(j + (n >> 1)) % n], false, (j + 0.5) * TAU / nOut);

    /* ---------- UI ---------- */
    root.insertAdjacentHTML('beforeend', `
      <div class="hall-tips" role="note"></div>
      <div class="hall-label hall-glass" hidden></div>
      <div class="hall-hud">
        <button type="button" class="hall-glass" data-act="help" aria-label="How to move around">?</button>
        <button type="button" class="hall-glass" data-act="stroll" aria-pressed="false">Stroll</button>
        <a class="hall-glass" href="#/line">Flat view</a>
      </div>
      <div class="hall-pad">
        <button type="button" class="hall-glass" data-hold="fwd" aria-label="Walk forward">&#9650;</button>
        <button type="button" class="hall-glass" data-hold="back" aria-label="Step back">&#9660;</button>
      </div>
      <aside class="hall-panel" hidden></aside>
      <p class="hall-note hall-glass" hidden></p>`);
    const tips = q('.hall-tips'), label = q('.hall-label'), panel = q('.hall-panel'), noteEl = q('.hall-note');
    tips.innerHTML = '<button type="button" class="tip-x" data-act="tipx" aria-label="Hide tips">&times;</button><h2>Walk the hall</h2><ul>' + (coarse
      ? '<li><b>Hold &#9650;</b> to walk forward and &#9660; to step back</li><li><b>Drag</b> to look around</li><li><b>Tap a craft</b> to look closer and pick a colour</li>'
      : '<li><b>W</b> or <b>&uarr;</b> walks forward, <b>S</b> or <b>&darr;</b> steps back</li><li><b>Drag</b> to look around, <b>A</b> and <b>D</b> to sidestep</li><li><b>Click a craft</b> to look closer and pick a colour</li>') + '</ul>';
    function note(msg) { noteEl.textContent = msg; noteEl.hidden = false; }

    /* ---------- state ---------- */
    // Walking state in polar form: angle round the ring, distance from the centre, and how far
    // the visitor has turned their head away from the aisle direction.
    const p = { th: 0, r: R_WALK, look: 0 };
    const cam = { x: 0, y: EYE, z: 0, yaw: 0, pitch: 0 };
    const fromPolar = () => { cam.x = p.r * Math.cos(p.th); cam.z = -p.r * Math.sin(p.th); cam.yaw = p.th + BIAS + p.look; };
    const toPolar = () => { p.th = mod(Math.atan2(-cam.z, cam.x), TAU); p.r = clamp(Math.hypot(cam.x, cam.z), R_MIN, R_MAX); p.look = wrapPi(cam.yaw - p.th - BIAS); };
    fromPolar();

    let mode = 'walk', cur = null, tw = null, hot = null, focus = null, labelKey = '';
    let vf = 0, vs = 0, phase = 0, wheelV = 0, intro = calm ? 0 : 3.6, stroll = false, tipTimer = 0;
    const keys = new Set(), hold = { fwd: false, back: false };
    const size = { w: 1, h: 1 }, vo = { x: 0, y: 0, on: false };
    let drag = null, ptr = null;

    const ray = new THREE.Raycaster(); ray.far = 11;
    const pick = (nx, ny) => {
      ray.setFromCamera({ x: nx, y: ny }, camera);
      const h = ray.intersectObjects(pickables, false)[0];
      return h ? h.object.userData.slot : null;
    };
    const ndc = e => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }; };

    function userMoved() {
      intro = 0;
      if (!tipTimer && !tips.classList.contains('off')) tipTimer = setTimeout(() => tips.classList.add('off'), 3000);
    }

    /* ---------- closer look ---------- */
    // The panel sits on the right (wide screens) or at the bottom (phones). We shift the picture so the
    // craft is centred in the free space, and step back far enough that the whole piece fits.
    function layout() {
      const rw = root.clientWidth, rh = root.clientHeight, bottom = rw <= 700;
      return { rw, rh, bottom, pw: bottom ? 0 : panel.offsetWidth + 32, ph: bottom ? panel.offsetHeight + 12 : 0 };
    }
    function inspectPose(slot) {
      const Ls = layout(), tf = Math.tan(camera.fov * Math.PI / 360), asp = Ls.rw / Ls.rh;
      const fh = Math.max(0.25, (Ls.rh - Ls.ph) / Ls.rh), fw = Math.max(0.25, (Ls.rw - Ls.pw) / Ls.rw);
      const d = clamp(Math.max((MH * 1.15) / (0.66 * fh * 2 * tf), (MW * 1.2) / (0.66 * fw * asp * 2 * tf)), 2.2, AISLE - 1.3);
      return { x: slot.cx + slot.nrm.x * d, y: 1.75, z: slot.cz + slot.nrm.z * d, yaw: Math.atan2(slot.nrm.x, slot.nrm.z), pitch: 0 };
    }
    const orderMsg = ent => {
      const it = ent.item, c = (it.colors || [])[ent.color];
      return it.status === 'sold' ? `Hi! "${it.title}" is sold out. Could you make another one?`
        : `Hi! I would like to order: ${it.title}${c ? ' in ' + c.name : ''} (${ctx.fmt(it.price)})`;
    };
    function syncPanel() {
      if (!cur) return;
      const ent = cur.ent, it = ent.item, cols = it.colors || [];
      qa('.sw', panel).forEach(b => { const on = +b.dataset.ci === ent.color; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      const nm = q('.cname b', panel); if (nm && cols[ent.color]) nm.textContent = cols[ent.color].name;
      q('[data-save]', panel).textContent = ctx.isWished(it.id) ? 'Saved' : 'Save';
      const a = q('a.solid', panel);
      a.href = ctx.contact(orderMsg(ent));
      a.textContent = it.status === 'sold' ? 'Ask for a custom one' : ctx.contactLabel();
    }
    function showPanel(slot) {
      const it = slot.ent.item, sold = it.status === 'sold', cols = it.colors || [], e = ctx.esc;
      panel.hidden = false; panel.scrollTop = 0;
      panel.innerHTML = `<button type="button" class="x" data-act="back">Back to the hall</button>
        ${ctx.collTag(it)}
        <h2>${e(it.title)}</h2>
        <p class="price">${sold ? 'Sold out' : e(ctx.fmt(it.price))}</p>
        ${it.description ? `<p>${e(it.description)}</p>` : ''}
        ${it.details ? `<p class="small">${e(it.details)}</p>` : ''}
        ${cols.length ? `<div><p class="cname">Colour: <b></b></p><div class="swatches" role="radiogroup" aria-label="Colour">${cols.map((c, i) => `<button type="button" role="radio" class="sw" data-ci="${i}" aria-label="${e(c.name)}" title="${e(c.name)}" style="--c:${e(c.hex || '#cccccc')}"></button>`).join('')}</div></div>` : ''}
        ${ctx.policyHtml()}
        <div class="actions"><button type="button" class="btn" data-save></button><a class="btn solid" target="_blank" rel="noopener"></a></div>`;
      syncPanel();
    }
    function setColor(ci) {
      const ent = cur.ent; ent.color = ci; paint(ent);
      ent.slots.forEach(s => { s.pulse = 1; });
      syncPanel();
    }
    function inspect(slot) {
      if (mode !== 'walk' || !slot) return;
      mode = 'inspect'; cur = slot; focus = null; hot = null;
      root.classList.add('inspecting'); label.hidden = true; labelKey = '';
      showPanel(slot);
      const to = inspectPose(slot), from = Object.assign({}, cam);
      to.yaw = from.yaw + wrapPi(to.yaw - from.yaw);                 // turn the short way round
      tw = { t: 0, dur: 1, from, to };
    }
    function leave() {
      if (mode !== 'inspect') return;
      mode = 'leaving'; panel.hidden = true; root.classList.remove('inspecting'); cur = null;
      const th0 = Math.atan2(-cam.z, cam.x), r1 = lerp(Math.hypot(cam.x, cam.z), R_WALK, 0.6);
      const from = Object.assign({}, cam);
      tw = {
        t: 0, dur: 0.8, from,
        to: { x: r1 * Math.cos(th0), y: EYE, z: -r1 * Math.sin(th0), yaw: from.yaw + wrapPi(th0 + BIAS - from.yaw), pitch: 0 },   // face along the aisle again
        done: () => { toPolar(); mode = 'walk'; }
      };
    }

    /* ---------- input ---------- */
    const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    const kd = e => {
      if (e.defaultPrevented || ctx.blocked()) return;
      if (e.target.matches && e.target.matches('input, textarea')) return;
      if (MOVE.includes(e.code)) { keys.add(e.code); e.preventDefault(); userMoved(); if (mode === 'inspect') leave(); }
      else if (e.code === 'KeyE' || (e.code === 'Enter' && document.activeElement === document.body)) { if (mode === 'walk' && focus) inspect(focus); }
      else if (e.code === 'Escape') leave();
    };
    const ku = e => keys.delete(e.code);
    const clearKeys = () => { keys.clear(); hold.fwd = hold.back = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', clearKeys);

    canvas.addEventListener('pointerdown', e => {
      if (drag) return;                                               // ignore a second finger
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, slop: e.pointerType === 'touch' ? 10 : 6 };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType !== 'touch') ptr = ndc(e);
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > drag.slop) userMoved();
      if (mode === 'walk') {                                          // look around (the crafts themselves never move)
        p.look = clamp(p.look - dx * 0.0045, -Math.PI, Math.PI);
        p.look = wrapPi(p.look);
        cam.pitch = clamp(cam.pitch - dy * 0.003, -0.6, 0.6);
      }
    });
    const up = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const tap = drag.moved < drag.slop; drag = null; canvas.style.cursor = 'grab';
      if (!tap) return;
      const pt = ndc(e), hit = pick(pt.x, pt.y);
      if (mode === 'walk') { userMoved(); if (hit) inspect(hit); }
      else if (mode === 'inspect' && hit !== cur) leave();
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('pointerleave', () => { ptr = null; });
    canvas.addEventListener('wheel', e => {
      if (mode !== 'walk') return;
      e.preventDefault(); userMoved();
      wheelV = clamp(wheelV + e.deltaY * 0.004, -2, 2);
    }, { passive: false });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); note('The 3D view was interrupted. Reload the page, or use Flat view.'); });
    canvas.addEventListener('webglcontextrestored', () => { noteEl.hidden = true; });

    root.addEventListener('click', e => {
      const t = e.target.closest('[data-act],[data-ci],[data-save]');
      if (!t) return;
      if (t.dataset.act === 'help') { clearTimeout(tipTimer); tipTimer = 0; tips.classList.remove('off'); }
      else if (t.dataset.act === 'tipx') { tips.classList.add('off'); }
      else if (t.dataset.act === 'stroll') { stroll = !stroll; t.setAttribute('aria-pressed', String(stroll)); }
      else if (t.dataset.act === 'back') leave();
      else if (t.dataset.ci != null && cur) setColor(+t.dataset.ci);
      else if (t.hasAttribute('data-save') && cur) { ctx.toggleWish(cur.ent.item.id); syncPanel(); }
    });
    qa('[data-hold]').forEach(b => {
      const set = v => { hold[b.dataset.hold] = v; if (v) userMoved(); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } set(true); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => set(false)));
      b.addEventListener('contextmenu', e => e.preventDefault());
    });

    /* ---------- loop ---------- */
    let raf = 0, last = performance.now(), t = 0, frameN = 0;

    function walk(dt) {
      const blocked = ctx.blocked();
      let f = 0, s = 0, turn = 0;
      if (!blocked) {
        if (keys.has('KeyW') || keys.has('ArrowUp') || hold.fwd) f += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown') || hold.back) f -= 1;
        if (keys.has('KeyD')) s += 1; if (keys.has('KeyA')) s -= 1;
        if (keys.has('ArrowLeft')) turn += 1; if (keys.has('ArrowRight')) turn -= 1;
        f += wheelV; wheelV *= Math.pow(0.02, dt);
        if (f === 0 && (stroll || intro > 0)) { f = stroll ? 0.45 : 0.6; if (intro > 0) intro -= dt; }
      }
      f = clamp(f, -1.6, 1.6);
      vf = lerp(vf, f * SPEED, Math.min(1, dt * 5)); vs = lerp(vs, s * SPEED * 0.8, Math.min(1, dt * 5));
      p.th = mod(p.th + (vf / p.r) * dt, TAU);                       // walk along the curve (arc length / radius)
      p.r = clamp(p.r + vs * dt, R_MIN, R_MAX);                      // sidestep toward either wall
      p.look = wrapPi(p.look + turn * 1.6 * dt);
      if (Math.abs(f) > 0.05 && !drag && !turn) {                    // eyes drift back to the aisle while walking
        p.look *= Math.pow(0.6, dt); cam.pitch *= Math.pow(0.35, dt);
      }
      cam.y = lerp(cam.y, EYE, Math.min(1, dt * 6));
      fromPolar();
    }

    function applyView(dt) {
      let tx = 0, ty = 0;
      if (mode === 'inspect' && cur && !panel.hidden) { const Ls = layout(); if (Ls.bottom) ty = Ls.ph / 2; else tx = Ls.pw / 2; }
      const k = Math.min(1, dt * 5);
      vo.x = lerp(vo.x, tx, k); vo.y = lerp(vo.y, ty, k);
      if (!tx && !ty && Math.abs(vo.x) < 0.4 && Math.abs(vo.y) < 0.4) {
        if (vo.on) { camera.clearViewOffset(); vo.on = false; vo.x = vo.y = 0; }
      } else { camera.setViewOffset(size.w, size.h, vo.x, vo.y, size.w, size.h); vo.on = true; }
    }

    function update(dt) {
      if (tw) {
        tw.t += dt / tw.dur;
        const k = ease(Math.min(1, tw.t));
        ['x', 'y', 'z', 'yaw', 'pitch'].forEach(a => { cam[a] = lerp(tw.from[a], tw.to[a], k); });
        if (tw.t >= 1) { const d = tw.done; tw = null; if (d) d(); }
        vf = vs = 0;
      } else if (mode === 'walk') walk(dt);

      const speed = Math.hypot(vf, vs);
      phase += speed * dt * 2.6;
      const bob = calm ? 0 : Math.sin(phase * 2) * 0.022 * Math.min(1, speed / SPEED);
      camera.position.set(cam.x, cam.y + bob, cam.z);
      camera.rotation.set(cam.pitch, cam.yaw, calm ? 0 : Math.sin(phase) * 0.0025 * Math.min(1, speed / SPEED), 'YXZ');
      lamp.position.set(cam.x, 2.9, cam.z);
      applyView(dt);

      if (++frameN % 2 === 0) {
        camera.updateMatrixWorld();
        const c = mode === 'walk' ? pick(0, 0) : null, h = ptr ? pick(ptr.x, ptr.y) : null;
        hot = mode === 'walk' ? h : (mode === 'inspect' && h === cur ? h : null);
        focus = mode === 'walk' && !ctx.blocked() ? (h || c) : null;
        if (!drag) canvas.style.cursor = h && mode === 'walk' ? 'pointer' : 'grab';
        const key = focus ? focus.ent.item.id : '';
        if (key !== labelKey) {
          labelKey = key;
          if (!focus) label.hidden = true;
          else {
            const it = focus.ent.item;
            label.hidden = false;
            label.innerHTML = `<b>${ctx.esc(it.title)}</b><span>${it.status === 'sold' ? 'Sold out' : ctx.esc(ctx.fmt(it.price))}</span><span class="dim">${coarse ? 'Tap to look closer' : 'Click or press E to look closer'}</span>`;
          }
        }
      }

      // Pieces only sway gently on their cords. Nothing rotates around the vertical axis, so a piece can never swing into the wall.
      const lean = clamp(-vf * 0.006, -0.02, 0.02);
      for (const s of slots) {
        const on = mode === 'inspect' && s === cur;
        s.swing.rotation.x = calm ? 0 : Math.sin(t * 0.9 + s.phase) * 0.011 * (on ? 0.15 : 1) + lean;
        s.hover += ((s === hot ? 1 : 0) - s.hover) * Math.min(1, dt * 8);
        s.pulse = Math.max(0, s.pulse - dt * 1.8);
        s.body.scale.setScalar(1 + s.hover * 0.025 + Math.sin(s.pulse * Math.PI) * 0.05);
      }
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      update(dt);
      renderer.render(scene, camera);
    }

    const resize = () => {
      const w = root.clientWidth, h = root.clientHeight;
      if (!w || !h) return;
      size.w = w; size.h = h;
      renderer.setSize(w, h, false);
      const a = w / h;
      camera.aspect = a; camera.fov = a < 0.8 ? 82 : a > 1.8 ? 60 : 68; camera.updateProjectionMatrix();
      if (mode === 'inspect' && cur && !tw) Object.assign(cam, inspectPose(cur));   // rotate the phone while looking closer
    };
    let ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(root); }
    else { addEventListener('resize', resize); addEventListener('orientationchange', resize); }   // older tablets
    resize();
    ents.forEach(loadEnt);
    raf = requestAnimationFrame(loop);

    return {
      destroy() {
        cancelAnimationFrame(raf); clearTimeout(tipTimer);
        if (ro) ro.disconnect(); else { removeEventListener('resize', resize); removeEventListener('orientationchange', resize); }
        removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', clearKeys);
        ents.forEach(e => { e.tex.dispose(); e.mat.dispose(); });
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch (e) { /* ignore */ }
        root.remove();
      }
    };
  }

  /* ---------- finding Three.js ---------- */
  // index.html loads js/vendor/three.min.js. If that file is missing or in the wrong folder, try the other
  // likely places and finally public copies, so the hall still opens.
  const THREE_SOURCES = [
    'js/vendor/three.min.js', 'js/three.min.js', 'three.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js'
  ];
  let threeState = window.THREE ? 'ready' : 'idle';
  const threeWaiters = [], threeTried = [];
  function ensureThree(cb) {
    if (window.THREE) { cb(true); return; }
    if (threeState === 'failed') { cb(false); return; }
    threeWaiters.push(cb);
    if (threeState === 'loading') return;
    threeState = 'loading';
    let i = 0;
    const finish = ok => { threeState = ok ? 'ready' : 'failed'; threeWaiters.splice(0).forEach(f => f(ok)); };
    const next = () => {
      if (window.THREE) { finish(true); return; }
      if (i >= THREE_SOURCES.length) { finish(false); return; }
      const src = THREE_SOURCES[i++], s = document.createElement('script');
      const miss = () => { threeTried.push(src); next(); };
      s.onload = () => { if (window.THREE) finish(true); else miss(); };   // a file that loads but is not Three.js counts as missing
      s.onerror = miss;
      s.src = src;
      document.head.append(s);
    };
    next();
  }
  if (!window.THREE) ensureThree(function () { /* start looking right away */ });

  function mount(host, list, ctx) {
    if (window.THREE) return build(host, list, ctx);
    host.innerHTML = '';
    const wait = document.createElement('div');
    wait.className = 'hall';
    wait.innerHTML = '<p class="empty">Opening the hall…</p>';
    host.append(wait);
    let inner = null, dead = false;
    ensureThree(() => { if (!dead) inner = build(host, list, ctx); });   // build() shows the reason if it still failed
    return { destroy() { dead = true; if (inner) inner.destroy(); else wait.remove(); } };
  }

  window.CGHall = { mount };
})();
