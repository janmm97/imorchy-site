// Orchy final site behaviour · Miles · 2026-11-25
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const IO = 'IntersectionObserver' in window;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const setPause = (btn, paused, noun = 'animation') => { btn.setAttribute('aria-pressed', String(paused)); btn.setAttribute('aria-label', (paused ? 'Play ' : 'Pause ') + noun); };

  // reveal on scroll
  const rv = $$('.rv');
  if (reduce || !IO) rv.forEach(e => e.classList.add('in'));
  else { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }); rv.forEach(e => io.observe(e)); }

  // videos: play only while visible, pause control, poster under reduced motion
  const held = new WeakSet();
  const vids = $$('.stage video');
  vids.forEach(v => {
    v.muted = true;
    const btn = v.closest('.stage').querySelector('.pause');
    if (reduce) { held.add(v); v.pause(); btn && setPause(btn, true); }
    btn?.addEventListener('click', () => {
      const p = btn.getAttribute('aria-pressed') !== 'true';
      setPause(btn, p, btn.dataset.noun);
      if (p) { held.add(v); v.pause(); } else { held.delete(v); v.play().catch(() => {}); }
    });
  });
  if (IO) { const vo = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !held.has(v)) v.play().catch(() => {}); else v.pause(); }), { threshold: .25 }); vids.forEach(v => vo.observe(v)); }

  // CSS motion scenes: pause button + pause while offscreen
  $$('.stage .scene').forEach(sc => {
    const btn = sc.closest('.stage').querySelector('.pause');
    let user = reduce;
    if (reduce) { sc.classList.add('off'); btn && setPause(btn, true); }
    btn?.addEventListener('click', () => { user = btn.getAttribute('aria-pressed') !== 'true'; setPause(btn, user); sc.classList.toggle('off', user); });
    if (IO) new IntersectionObserver(es => es.forEach(e => sc.classList.toggle('off', user || !e.isIntersecting))).observe(sc);
  });

  // spotlight + subtle tilt on cards (fine pointer, motion allowed)
  if (fine && !reduce) {
    $$('.bx,.spot').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        el.style.setProperty('--mx', x + 'px'); el.style.setProperty('--my', y + 'px');
        if (el.classList.contains('bx')) el.style.transform = `perspective(900px) rotateX(${(.5 - y / r.height) * 3}deg) rotateY(${(x / r.width - .5) * 3}deg)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  // interactive approvals gate
  $$('[data-gate]').forEach(g => {
    const log = g.querySelector('.gx-log'), st = g.querySelector('.gx-state'), draft = g.querySelector('.gx-draft p');
    const drafts = JSON.parse(g.dataset.gate); let i = 0;
    const add = (cls, k, v) => { const li = document.createElement('li'); li.className = cls + ' new'; li.innerHTML = `<span>${k}</span><b>${v}</b>`; log.prepend(li); while (log.children.length > 4) log.lastChild.remove(); };
    g.querySelectorAll('.gx-btns button').forEach(b => b.addEventListener('click', () => {
      const ok = b.classList.contains('ok'), d = drafts[i % drafts.length];
      add(ok ? 'done' : 'no', d.k, ok ? 'SENT · YOU APPROVED' : 'DENIED · NOTHING WENT OUT');
      st.textContent = ok ? 'Approved. It went out, and the log shows who said yes.' : 'Denied. Nothing went out. The draft stays for you to edit.';
      i++; const n = drafts[i % drafts.length];
      setTimeout(() => { draft.textContent = n.t; g.querySelector('.gx-draft small').textContent = n.a; add('wait', n.k, 'WAITING FOR YOU'); }, 500);
    }));
  });

  // tabs (roving, arrow keys)
  $$('[role=tablist]:not(#s-demo *)').forEach(tl => {
    const tabs = $$('[role=tab]', tl);
    const sel = t => { tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); };
    tabs.forEach((t, i) => { t.addEventListener('click', () => sel(t)); t.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); const n = tabs[(i + k + tabs.length) % tabs.length]; sel(n); n.focus(); }); });
  });

  // pricing: monthly / yearly (radiogroup; both prices are in the HTML, JS only shows one)
  const bill = $$('.bw-seg[role="radiogroup"] [role="radio"]');
  const pick = (b) => {
    const y = b.dataset.bill === 'year';
    bill.forEach(x => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
    $$('.plan').forEach(p => { // a card (li.plan) and its compare-table column share data-name
      const has = 'y' in p.dataset; const show = y && has;
      const els = [p, ...$$('.bw-cmp-plan').filter(h => h.dataset.name === p.dataset.name)];
      els.forEach(el => {
        el.querySelectorAll('[data-bill]').forEach(e => { e.hidden = e.dataset.bill !== (show ? 'year' : 'month'); });
        el.querySelectorAll('[data-when]').forEach(e => { e.hidden = e.dataset.when !== (y ? 'year' : 'month'); });
        if (has) el.querySelectorAll('a[href*="interval="]').forEach(go => { go.href = go.getAttribute('href').replace(/interval=\w+/, 'interval=' + (show ? 'year' : 'month')); });
      });
    });
  };
  bill.forEach((b, i) => {
    b.addEventListener('click', () => pick(b));
    b.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const n = bill[(i + d + bill.length) % bill.length]; n.focus(); pick(n);
    });
  });

  // credits estimate: the wording lives in the HTML data attributes
  const cr = $('#s-cr'), crOut = $('#s-cr-out');
  if (cr && crOut) {
    const plans = $$('.plan[data-cr]');
    const upd = () => {
      const v = +cr.value, n = Number(v).toLocaleString('en-US');
      const p = plans.find(x => +x.dataset.cr >= v) || plans[plans.length - 1];
      cr.setAttribute('aria-valuetext', (cr.dataset.valuetext || '{v}').replace('{v}', n));
      crOut.querySelector('span').innerHTML = crOut.dataset.fit.replace('{v}', n).replace('{n}', p.dataset.name).replace('{m}', p.dataset.m).replace('{soon}', 'soon' in p.dataset ? crOut.dataset.soon : '');
    };
    cr.addEventListener('input', upd);
  }

  // apps filter
  $$('[data-filter]').forEach(inp => {
    const items = $$('#' + inp.dataset.filter + ' li'), out = document.getElementById(inp.dataset.filter + '-n');
    inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase(); let n = 0;
      items.forEach(li => { const hit = !q || li.dataset.n.includes(q); li.hidden = !hit; n += hit; });
      out.textContent = n ? `${n} shown` : 'Not listed here. 1,100+ apps connect through One.';
    });
  });

  // header: two menus and the phone sheet (markup from header() in build.mjs)
  const head = document.querySelector('.s-head'), burger = head && head.querySelector('.s-burger');
  if (burger) {
    const btns = $$('[aria-controls]', head), panel = b => document.getElementById(b.getAttribute('aria-controls'));
    const isOpen = b => b.getAttribute('aria-expanded') === 'true';
    const set = (b, open) => {
      b.setAttribute('aria-expanded', String(open));
      panel(b).hidden = !open;
      if (b === burger) b.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    const closeAll = () => btns.forEach(b => set(b, false));
    btns.forEach(b => b.addEventListener('click', () => {
      const open = !isOpen(b);
      closeAll();
      set(b, open);
      (open ? panel(b).querySelector('a') : b).focus();
    }));
    document.addEventListener('click', e => { if (!btns.some(b => b.contains(e.target) || panel(b).contains(e.target))) closeAll(); });
    document.addEventListener('keydown', e => {
      const b = btns.find(isOpen);
      if (!b) return;
      if (e.key === 'Escape') { set(b, false); b.focus(); }
      // the sheet covers the page, so Tab goes round between it and its button
      if (e.key === 'Tab' && b === burger) {
        const last = $$('a', panel(b)).pop(), from = document.activeElement;
        if (e.shiftKey ? from === b : from === last) { e.preventDefault(); (e.shiftKey ? last : b).focus(); }
      }
    });
    // tabbing out of a menu closes it
    head.addEventListener('focusout', e => {
      const b = btns.find(isOpen);
      if (b && b !== burger && e.relatedTarget && e.relatedTarget !== b && !panel(b).contains(e.relatedTarget)) set(b, false);
    });
    matchMedia('(min-width:900px)').addEventListener('change', closeAll);
  }
})();
