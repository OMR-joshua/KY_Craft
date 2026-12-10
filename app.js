(() => {
  'use strict';

  const SHOP = window.SHOP || {};
  const site = SHOP.site || {};
  const colls = SHOP.collections || [];
  const items = (SHOP.items || []).filter(i => i && i.id);

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const enc = encodeURIComponent;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(3, '0');

  // All prices are Malaysian ringgit.
  const MYR = new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' });
  const fmt = n => (n === '' || n == null || !isFinite(Number(n))) ? '' : MYR.format(Number(n));

  const store = {
    get(k, d) { try { const v = localStorage.getItem('cg:' + k); return v == null ? d : JSON.parse(v); } catch (err) { return d; } },
    set(k, v) { try { localStorage.setItem('cg:' + k, JSON.stringify(v)); } catch (err) { /* private mode */ } }
  };

  const byId = id => items.find(i => i.id === id);
  const coll = id => colls.find(c => c.id === id);
  const collName = it => (coll(it.collection) || {}).name || '';

  let wish = store.get('wish', []).filter(byId);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // the cards always sway, unless the device itself asks for less motion
  try { localStorage.removeItem('cg:view'); localStorage.removeItem('cg:sway'); } catch (err) { /* ignore */ }
  let falling = false, arrival = null;
  let current = null;        // the active line controller
  let renderedHash = null;   // what the page behind the overlay is showing
  let pageTitle = document.title;

  /* ---------- images ---------- */
  function placeholder(t) {
    let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) % 360;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='hsl(${h} 38% 84%)'/><circle cx='150' cy='165' r='64' fill='hsl(${(h + 45) % 360} 45% 66%)'/><circle cx='150' cy='165' r='26' fill='hsl(${h} 40% 92%)'/><text x='150' y='350' font-family='sans-serif' font-size='18' text-anchor='middle' fill='hsl(${h} 25% 28%)'>${esc(t)}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }
  function mkImg(p) {
    const img = new Image();
    img.alt = p.title || ''; img.draggable = false; img.decoding = 'async';
    img.onerror = () => { img.onerror = null; img.src = placeholder(p.title || ''); };
    img.src = p.image || placeholder(p.title || '');
    return img;
  }

  /* ---------- entries (what hangs on the line) ---------- */
  const itemEntry = it => ({
    pic: it,
    title: it.title,
    meta: [collName(it), it.status === 'sold' ? 'Sold out' : fmt(it.price)].filter(Boolean),
    open: () => { location.hash = '#/w/' + enc(it.id); }
  });
  const collEntry = c => {
    const mine = items.filter(i => i.collection === c.id);
    return {
      pic: { title: c.name, image: c.cover || (mine[0] && mine[0].image) || '' },
      title: c.name,
      meta: [mine.length + (mine.length === 1 ? ' piece' : ' pieces')],
      open: el => fallInto(el, '#/c/' + enc(c.id))
    };
  };

  /* ---------- the endless line ---------- */
  function createLine(host, entries, cb) {
    const n = entries.length;
    let S = 1, K = n, pos = 0, vel = 0, snap = null, drag = null, raf = 0, last = performance.now();
    let els = [], xs = [], centerIdx = -1, held = null, locked = false;

    const rope = document.createElement('div');
    rope.className = 'rope';
    host.append(rope);

    function build() {
      const keep = Math.round(pos / S);
      els.forEach(e => e.remove()); els = [];
      const vw = host.clientWidth, vh = host.clientHeight;
      const w = Math.max(140, Math.min(320, vw * 0.64, (vh - 190) * 0.75));
      S = w + Math.max(24, w * 0.14);
      host.style.setProperty('--w', w + 'px');
      host.style.setProperty('--rope', Math.max(18, (vh - (w * 4 / 3 + 90)) / 2) + 'px');
      // Repeat the set enough times that the loop always fills the screen.
      K = n * Math.ceil((Math.ceil(vw / S) + 4) / n);
      for (let j = 0; j < K; j++) {
        const e = entries[j % n];
        const el = document.createElement('figure');
        el.className = 'sheet';
        el.innerHTML = '<span class="clip"></span><div class="paper"></div><figcaption></figcaption>';
        $('.paper', el).append(mkImg(e.pic));
        $('figcaption', el).innerHTML = `<b>${esc(e.title)}</b>` + e.meta.map(m => `<i>${esc(m)}</i>`).join('');
        host.append(el); els.push(el);
      }
      xs = new Array(K).fill(0);
      pos = keep * S; snap = null; vel = 0; centerIdx = -1;
    }

    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (drag) {
        vel *= Math.pow(0.002, dt);                  // a held pointer stops the swing
      } else if (snap !== null) {
        pos += (snap - pos) * Math.min(1, dt * 8);   // glide to the nearest sheet
        if (Math.abs(snap - pos) < 0.4) { pos = snap; snap = null; vel = 0; }
      } else if (vel !== 0) {
        pos += vel * dt; vel *= Math.pow(0.05, dt);  // coast, then settle
        if (Math.abs(vel) < 40) { vel = 0; snap = Math.round(pos / S) * S; }
      }
      const total = K * S, t = now / 1000;
      const lean = Math.max(-12, Math.min(12, -vel * 0.01));
      let best = 0, bd = Infinity;
      for (let j = 0; j < K; j++) {
        let x = j * S - pos;
        x = ((x + total / 2) % total + total) % total - total / 2;   // wrap = endless loop
        const d = Math.abs(x) / S;
        if (d < bd) { bd = d; best = j; }
        const r = lean * (1 - Math.min(d, 2) * 0.2) + (calm ? 0 : Math.sin(t * 1.4 + j * 1.7) * 1.8);
        const el = els[j];
        if (el === held) { xs[j] = x; continue; }           // a torn-off card stays exactly where it was
        el.style.transform = `translate3d(${x.toFixed(1)}px,0,0) rotate(${r.toFixed(2)}deg) scale(${(1 - Math.min(d, 2) * 0.06).toFixed(3)})`;
        el.style.opacity = (1 - Math.min(d, 3) * 0.14).toFixed(2);
        xs[j] = x;
      }
      if (best !== centerIdx) {
        if (els[centerIdx]) els[centerIdx].classList.remove('is-center');
        els[best].classList.add('is-center');
        centerIdx = best;
        cb.onCenter(best % n);
      }
    }

    const down = e => {
      if (e.button > 0 || locked) return;
      drag = { x: e.clientX, t: e.timeStamp, moved: 0, j: els.indexOf(e.target.closest('.sheet')) };
      snap = null; host.classList.add('grab');
      try { host.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    const move = e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, s = Math.max(1, e.timeStamp - drag.t) / 1000;
      drag.x = e.clientX; drag.t = e.timeStamp; drag.moved += Math.abs(dx);
      pos -= dx; vel = vel * 0.5 + (-dx / s) * 0.5;
    };
    const up = () => {
      if (!drag) return;
      const d = drag; drag = null; host.classList.remove('grab');
      if (d.moved < 6 && d.j >= 0) {                       // a tap, not a drag
        if (Math.abs(xs[d.j]) < S / 2) { vel = 0; snap = Math.round(pos / S) * S; entries[d.j % n].open(els[d.j]); }
        else { vel = 0; snap = pos + xs[d.j]; }            // bring that sheet to the middle
        return;
      }
      if (Math.abs(vel) < 40) { vel = 0; snap = Math.round(pos / S) * S; }
    };
    const wheel = e => {
      e.preventDefault();
      if (locked) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      vel = Math.max(-3500, Math.min(3500, vel + d * 5)); snap = null;
    };
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.addEventListener('wheel', wheel, { passive: false });
    host.addEventListener('dragstart', e => e.preventDefault());

    build();
    let rw = host.clientWidth, rh = host.clientHeight;
    const onSize = () => {
      if (host.clientWidth !== rw || host.clientHeight !== rh) { rw = host.clientWidth; rh = host.clientHeight; build(); }
    };
    let ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(onSize); ro.observe(host); }
    else { addEventListener('resize', onSize); addEventListener('orientationchange', onSize); }   // older tablets
    raf = requestAnimationFrame(tick);

    return {
      step(dir) { if (locked) return; const base = snap !== null ? snap : Math.round(pos / S) * S; snap = base + dir * S; vel = 0; },
      openCenter() { const j = Math.max(0, centerIdx); entries[j % n].open(els[j]); },
      lock(el) { locked = true; held = el || null; snap = null; vel = 0; drag = null; },   // freeze the line, keep one card still
      destroy() {
        cancelAnimationFrame(raf);
        if (ro) ro.disconnect(); else { removeEventListener('resize', onSize); removeEventListener('orientationchange', onSize); }
      }
    };
  }

  /* ---------- page plumbing ---------- */
  function destroy() { if (current) { current.destroy(); current = null; } }

  function setPage(kind, chipActive) {
    destroy();
    document.body.dataset.page = kind;
    const chips = $('#chips');
    if (chipActive == null || !colls.length) chips.hidden = true;
    else {
      chips.hidden = false;
      chips.innerHTML = `<a href="#/line" class="${chipActive === '' ? 'on' : ''}">All</a>` +
        colls.map(c => `<a href="#/c/${enc(c.id)}" class="${chipActive === c.id ? 'on' : ''}">${esc(c.name)}</a>`).join('');
    }
    const m = $('#main'); m.innerHTML = ''; m.scrollTop = 0;
    return m;
  }

  function showEntries(entries, o = {}) {
    const m = setPage('line', o.chip);
    document.title = (o.title ? o.title + ' | ' : '') + (site.name || 'Craft gallery');
    if (o.blurb) m.insertAdjacentHTML('beforeend', `<p class="blurb">${esc(o.blurb)}</p>`);
    const counter = $('#counter'), hint = $('#hint');
    if (!entries.length) {
      m.insertAdjacentHTML('beforeend', '<p class="empty">Nothing hangs here yet. Add items to this collection in data/shop.js.</p>');
      counter.textContent = '000 / 000'; hint.textContent = '';
    } else {
      const st = document.createElement('div'); st.className = 'stage'; m.append(st);
      hint.textContent = 'Drag to run the line. Tap the middle sheet to open it.';
      current = createLine(st, entries, {
        onCenter: i => { counter.textContent = `${pad(i + 1)} / ${pad(entries.length)}`; }
      });
    }
    if (arrival) arrive(m, $('.stage', m));
  }

  /* ---------- letting a collection card drop, and falling into the collection ---------- */
  // The peg lets go and the card drops. The view chases it down, faster and faster, until the surroundings
  // are only streaks; the collection then rises out of that speed and settles.
  function speedLines() {
    const f = document.createElement('div');
    f.className = 'fall';
    f.innerHTML = '<div class="haze"></div><div class="st st1"></div><div class="st st2"></div><div class="st st3"></div>';
    return f;
  }
  const RUSH = 'cubic-bezier(.6,.05,.9,.45)';            // strong ease-in: gravity, always speeding up
  function fallInto(sheet, hash) {
    const stage = sheet && sheet.parentElement, main = stage && stage.parentElement;
    const go = () => { location.hash = hash; };
    if (falling || calm || !main || !sheet.animate || !current || !current.lock) { go(); return; }
    falling = true;
    current.lock(sheet);                                       // freeze the line; the chosen card is the only thing that moves
    document.body.classList.add('falling');
    const mr = main.getBoundingClientRect(), sr = stage.getBoundingClientRect(), paper = $('.paper', sheet), pr = paper.getBoundingClientRect();
    const cx = pr.left - sr.left + pr.width / 2, cy = pr.top - sr.top + pr.height / 2, sh = stage.clientHeight;

    // The card that falls: a copy without its peg, in a layer of its own so the view can rush past it.
    const ghost = sheet.cloneNode(true);
    const gpeg = $('.clip', ghost); if (gpeg) gpeg.remove();
    const wrap = document.createElement('div');
    wrap.className = 'ghost';
    wrap.style.cssText = `left:${sr.left - mr.left}px;top:${sr.top - mr.top}px;width:${stage.clientWidth}px;height:${sh}px;` +
      `transform-origin:${cx}px ${cy}px;--w:${stage.style.getPropertyValue('--w')};--rope:${stage.style.getPropertyValue('--rope')}`;
    wrap.append(ghost); main.append(wrap);
    paper.style.visibility = 'hidden'; $('figcaption', sheet).style.visibility = 'hidden';   // only the empty peg stays on the rope
    const peg = $('.clip', sheet);
    if (peg) {                                                 // the peg springs open and swings
      peg.style.transformOrigin = '50% 15%';
      peg.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(34deg)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0deg)' }], { duration: 600, easing: 'ease-out' });
    }
    wrap.animate([
      { transform: 'translateY(0) rotate(0deg) scale(1, 1)', filter: 'blur(0px)', offset: 0 },
      { transform: 'translateY(-5px) rotate(-2deg) scale(1, 1)', filter: 'blur(0px)', offset: 0.1 },       // the peg lets go
      { transform: 'translateY(12px) rotate(3deg) scale(1.01, 1.04)', filter: 'blur(0px)', offset: 0.35 },
      { transform: 'translateY(26px) rotate(-2deg) scale(1.02, 1.12)', filter: 'blur(1px)', offset: 0.7 },  // stretching with speed
      { transform: 'translateY(40px) rotate(1deg) scale(1.03, 1.24)', filter: 'blur(3px)', offset: 1 }
    ], { duration: 1000, easing: 'ease-in', fill: 'forwards' });

    // The view follows the card down: the whole line is pulled upwards past it, ever faster and blurrier.
    stage.style.transformOrigin = `${cx}px ${cy}px`;
    stage.animate([
      { transform: 'translateY(0) scaleY(1)', filter: 'blur(0px)' },
      { transform: `translateY(${-sh * 2.6}px) scaleY(2)`, filter: 'blur(10px)' }
    ], { duration: 860, delay: 140, easing: RUSH, fill: 'forwards' });

    // Speed lines and a haze take over, so nothing is recognisable by the time we arrive.
    const fall = speedLines(); main.append(fall);
    const lines = [['.st1', 5200], ['.st2', 7600], ['.st3', 10400]];
    lines.forEach(([sel, dist]) => {
      const el = $(sel, fall);
      el.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: `0 ${-dist}px` }], { duration: 1000, easing: RUSH, fill: 'forwards' });
      el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1 }], { duration: 1000, fill: 'forwards' });
    });
    $('.haze', fall).animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 0.95 }], { duration: 1000, fill: 'forwards' });

    setTimeout(() => { arrival = true; go(); }, 1000);
    setTimeout(() => {                                         // safety net: never leave the page stuck mid-fall
      if (falling) {
        arrival = null; falling = false; document.body.classList.remove('falling');
        $$('.fall, .ghost').forEach(e => e.remove());
        const st = $('.stage'); if (st) st.getAnimations().forEach(a => a.cancel());
      }
    }, 3500);
  }
  // The new collection rises out of the speed and settles.
  function arrive(main, stage) {
    arrival = null;
    const fall = speedLines(); main.append(fall);
    const done = () => { fall.remove(); document.body.classList.remove('falling'); falling = false; };
    if (!fall.animate) { done(); return; }
    [['.st1', 2600], ['.st2', 3800], ['.st3', 5200]].forEach(([sel, dist]) => {
      const el = $(sel, fall);
      el.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: `0 ${-dist}px` }], { duration: 800, easing: 'cubic-bezier(.1,.75,.2,1)', fill: 'forwards' });   // braking
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
    });
    const hz = $('.haze', fall).animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 750, delay: 60, easing: 'ease-out', fill: 'forwards' });
    if (stage && stage.animate) stage.animate([
      { transform: 'translateY(42%) scaleY(1.5)', filter: 'blur(10px)' },
      { transform: 'translateY(0) scaleY(1)', filter: 'blur(0px)' }
    ], { duration: 850, easing: 'cubic-bezier(.1,.75,.2,1)' });
    hz.onfinish = done;
    setTimeout(done, 1500);
  }

  /* ---------- pages ---------- */
  const renderIndex = () => showEntries(items.map(itemEntry), { chip: '' });
  const renderCollections = () => showEntries(colls.map(collEntry), { title: 'Collections' });
  function renderCollection(id) {
    const c = coll(id);
    if (!c) { renderIndex(); return; }
    showEntries(items.filter(i => i.collection === id).map(itemEntry), { chip: id, title: c.name, blurb: c.blurb });
  }

  const digits = s => String(s || '').replace(/\D/g, '');
  function contact(msg) {
    if (site.whatsapp) return `https://wa.me/${digits(site.whatsapp)}?text=${enc(msg)}`;
    if (site.email) return `mailto:${site.email}?subject=${enc('Order enquiry')}&body=${enc(msg)}`;
    return site.instagram || '#/info';
  }
  const contactLabel = () => site.whatsapp ? 'Order on WhatsApp' : site.email ? 'Order by email' : 'Message me';

  // The collection name shows in the colour you set for that collection (collections[].color in data/shop.js).
  const collColor = it => String((coll(it.collection) || {}).color || '').replace(/[^#\w(),.%\s-]/g, '');
  const collTag = it => collName(it)
    ? `<p class="coll"${collColor(it) ? ` style="--cc:${esc(collColor(it))}"` : ''}>${esc(collName(it))}</p>` : '';
  // Shown on every craft's close-up page, in the hall and in the flat view.
  const policyHtml = () => `<div class="policy">
      <p><b>Delivery</b>${esc(site.shipping || 'Delivery is arranged when you place your order.')}</p>
      <p class="nr"><b>No refunds</b>${esc(site.refund || 'All items sold are strictly non-refundable.')}</p>
    </div>`;

  function renderInfo() {
    const m = setPage('text', null);
    document.title = 'Info | ' + (site.name || '');
    const paras = String(site.about || '').split(/\n\s*\n/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
    const links = [
      site.instagram && ['Instagram', site.instagram],
      site.whatsapp && ['WhatsApp', 'https://wa.me/' + digits(site.whatsapp)],
      site.email && ['Email', 'mailto:' + site.email]
    ].filter(Boolean).map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${l}</a>`).join(', ');
    m.innerHTML = `<article class="text"><h1>${esc(site.artist || site.name)}</h1>${paras}` +
      (site.shipping ? `<h3>Shipping and orders</h3><p>${esc(site.shipping)}</p>` : '') +
      `<p>All prices are in Malaysian ringgit (MYR).</p>` +
      (links ? `<p>Find me on ${links}.</p>` : '') + '</article>';
  }

  function renderWishlist() {
    const m = setPage('text', null);
    document.title = 'Wishlist | ' + (site.name || '');
    const list = wish.map(byId).filter(Boolean);
    const total = list.reduce((s, i) => s + (Number(i.price) || 0), 0);
    const msg = 'Hi! I would like to order:\n' + list.map(i => `- ${i.title} (${fmt(i.price)})`).join('\n') + `\nTotal: ${fmt(total)}`;
    m.innerHTML = '<article class="text"><h1>Wishlist</h1>' + (list.length
      ? `<ul class="wl">${list.map(i => `<li><a href="#/w/${enc(i.id)}">${esc(i.title)}</a><span>${esc(fmt(i.price))}</span><button type="button" data-rm="${esc(i.id)}">Remove</button></li>`).join('')}</ul>
         <p>Total: ${esc(fmt(total))}</p>
         <p><a class="btn solid" href="${esc(contact(msg))}" target="_blank" rel="noopener">${contactLabel()}</a></p>`
      : '<p>Nothing saved yet. Open a piece and choose Save.</p>') + '</article>';
    m.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) toggleWish(b.dataset.rm); };
  }

  /* ---------- wishlist ---------- */
  function updateWishCount() { $('#wishLink').textContent = `Wishlist (${wish.length})`; }
  function toggleWish(id) {
    wish = wish.includes(id) ? wish.filter(x => x !== id) : [...wish, id];
    store.set('wish', wish); updateWishCount();
    if (renderedHash === '#/wishlist' && $('#overlay').hidden) renderWishlist();
    const b = $('[data-wish]'); if (b) b.textContent = wish.includes(id) ? 'Saved' : 'Save';
  }

  /* ---------- item overlay ---------- */
  function openItem(id) {
    const it = byId(id), ov = $('#overlay');
    if (!it) { location.hash = renderedHash || '#/'; return; }
    const sold = it.status === 'sold';
    const msg = sold
      ? `Hi! "${it.title}" is sold out. Could you make another one?`
      : `Hi! I would like to order: ${it.title} (${fmt(it.price)})`;
    ov.hidden = false;
    ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(it.title)}">
      <button type="button" class="x" data-close>Close</button>
      <div class="pic"></div>
      <div class="meta">
        ${collTag(it)}
        <h2>${esc(it.title)}</h2>
        <p class="price">${sold ? 'Sold out' : esc(fmt(it.price))}</p>
        ${it.description ? `<p>${esc(it.description)}</p>` : ''}
        ${it.details ? `<p class="small">${esc(it.details)}</p>` : ''}
        ${policyHtml()}
        <div class="actions">
          <button type="button" class="btn" data-wish>${wish.includes(it.id) ? 'Saved' : 'Save'}</button>
          <a class="btn solid" target="_blank" rel="noopener" href="${esc(contact(msg))}">${sold ? 'Ask for a custom one' : contactLabel()}</a>
        </div>
      </div></div>`;
    $('.pic', ov).append(mkImg(it));
    ov.onclick = e => {
      if (e.target === ov || e.target.closest('[data-close]')) location.hash = renderedHash || '#/';
      else if (e.target.closest('[data-wish]')) toggleWish(it.id);
    };
    $('.x', ov).focus();
    document.title = it.title + ' | ' + (site.name || '');
  }
  function closeOverlay() { const ov = $('#overlay'); ov.hidden = true; ov.innerHTML = ''; ov.onclick = null; }

  /* ---------- search ---------- */
  function openSearch() {
    if ($('.palette')) return;
    const p = document.createElement('div');
    p.className = 'palette';
    p.innerHTML = '<div class="box"><input type="search" placeholder="Search crafts or collections" aria-label="Search"><ul></ul></div>';
    document.body.append(p);
    const input = $('input', p), ul = $('ul', p);
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const cs = q ? colls.filter(c => c.name.toLowerCase().includes(q)) : [];
      const hits = items.filter(i => !q || `${i.title} ${collName(i)} ${i.description || ''}`.toLowerCase().includes(q)).slice(0, 8);
      ul.innerHTML =
        cs.map(c => `<li><a href="#/c/${enc(c.id)}">${esc(c.name)} <small>Collection</small></a></li>`).join('') +
        hits.map(i => `<li><a href="#/w/${enc(i.id)}">${esc(i.title)} <small>${esc(collName(i))}</small></a></li>`).join('') ||
        '<li><a href="#/" tabindex="-1">No match. Try another word.</a></li>';
    };
    const close = () => p.remove();
    p.addEventListener('click', e => { if (e.target === p || e.target.closest('a')) close(); });
    input.addEventListener('input', draw);
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter') { const a = $('a', ul); if (a) { location.hash = a.getAttribute('href'); close(); } }
    });
    draw(); input.focus();
  }

  /* ---------- exhibition hall (first thing visitors see) ---------- */
  const hallCtx = {
    esc, fmt, placeholder, collName, collTag, policyHtml, contact, contactLabel, toggleWish,
    isWished: id => wish.includes(id),
    blocked: () => !$('#overlay').hidden || !!$('.palette') || !!$('.drawer')
  };
  function renderHall(id) {
    const m = setPage('hall', null);
    const c = id ? coll(id) : null;
    const list = c ? items.filter(i => i.collection === c.id) : items;
    document.title = (c ? c.name + ' | ' : '') + (site.name || 'Craft gallery');
    if (!list.length) { m.innerHTML = '<p class="empty">Nothing hangs in this hall yet. Add items in data/shop.js.</p>'; return; }
    if (!window.CGHall) { m.innerHTML = '<p class="empty">The hall file js/hall.js is missing. <a href="#/line">Open the endless line instead</a>.</p>'; return; }
    current = window.CGHall.mount(m, list, hallCtx);
  }

  /* ---------- directory menu ---------- */
  function closeMenu(refocus = true) {
    const d = $('.drawer'); if (!d) return;
    d.remove(); $('#menuBtn').setAttribute('aria-expanded', 'false');
    if (refocus) $('#menuBtn').focus();
  }
  function openMenu() {
    if ($('.drawer')) { closeMenu(); return; }
    const count = id => items.filter(i => i.collection === id).length;
    const row = (href, label, note) => `<li><a href="${href}">${esc(label)}${note != null ? `<small>${esc(note)}</small>` : ''}</a></li>`;
    const d = document.createElement('div');
    d.className = 'drawer';
    d.innerHTML = `<div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Directory">
      <button type="button" class="x" data-close>Close</button>
      <h2>Directory</h2>
      <h3>Walk through the hall</h3>
      <ul>${row('#/', 'Whole exhibition', items.length + ' pieces')}${colls.map(c => row('#/hall/' + enc(c.id), c.name, count(c.id) + ' pieces')).join('')}</ul>
      <h3>Browse</h3>
      <ul>${row('#/line', 'Endless line')}${row('#/collections', 'Collections')}${row('#/wishlist', 'Wishlist', wish.length + ' saved')}${row('#/info', 'Info')}</ul>
    </div>`;
    document.body.append(d);
    $('#menuBtn').setAttribute('aria-expanded', 'true');
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-close]')) closeMenu();
      else if (e.target.closest('a')) closeMenu(false);
    });
    $('.x', d).focus();
  }

  /* ---------- routing ---------- */
  const parts = h => h.replace(/^#\/?/, '').split('/').map(s => { try { return decodeURIComponent(s); } catch (err) { return s; } });

  function render(h) {
    const [a, b] = parts(h);
    const key = (a === 'c' || a === 'line') ? 'line' : a === 'hall' ? '' : (a || '');
    $$('#nav a').forEach(x => x.classList.toggle('on', x.dataset.r === key));
    if (a === 'line') renderIndex();
    else if (a === 'collections') renderCollections();
    else if (a === 'c') renderCollection(b);
    else if (a === 'info') renderInfo();
    else if (a === 'wishlist') renderWishlist();
    else renderHall(a === 'hall' ? b : '');   // home page = the exhibition hall
    renderedHash = h; pageTitle = document.title;
  }
  function route(force) {
    const h = location.hash || '#/';
    const [a, b] = parts(h);
    if (a === 'w') {                       // item overlay sits on top of whatever is rendered
      if (renderedHash == null) render('#/');
      openItem(b); return;
    }
    closeOverlay();
    if (force || h !== renderedHash) render(h);
    else if (!$('#main').firstChild) render(h);
    else document.title = pageTitle;       // back from an overlay: the line keeps its place
  }

  /* ---------- wiring ---------- */
  $('#brand').textContent = site.name || 'Craft gallery';
  $('#searchBtn').onclick = openSearch;
  $('#menuBtn').onclick = openMenu;
  addEventListener('hashchange', () => route(false));
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
    if (e.key === 'Escape' && $('.drawer')) { e.preventDefault(); closeMenu(); return; }
    if (e.target.matches && e.target.matches('input, textarea')) return;
    const ov = $('#overlay');
    if (!ov.hidden) { if (e.key === 'Escape') location.hash = renderedHash || '#/'; return; }
    if ($('.palette') || $('.drawer') || !current || !current.step) return;   // the hall handles its own keys
    if (e.key === 'ArrowRight') current.step(1);
    else if (e.key === 'ArrowLeft') current.step(-1);
    else if (e.key === 'Enter' && document.activeElement === document.body) current.openCenter();
  });

  updateWishCount();
  route(true);
})();
