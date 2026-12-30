/* Behaviour under the page: painting, expanding, FLIP movement, menus, keyboard.
   No colours, no layout. Each design keeps its own copy so any one of them can ship alone. */
(() => {
  const S = window.Stars, results = document.getElementById('results');
  if (!S) { results.innerHTML = '<p class="fail" role="alert">The repository data did not load. Reload the page to try again.</p>'; return; }
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const esc = S.esc, icon = S.icon, still = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = new Map(S.all.map(s => [s.id, s])), open = new Set(), running = new Set();
  const full = n => n.toLocaleString('en-US');
  const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
  let o = {};

  const items = () => $$('[data-item]', results);
  const isCards = () => S.state.view === 'cards';

  /* The pieces every entry is made of. A design decides their order. */
  function bits(s) {
    const why = S.state.q && S.result.hiddenMatch(s);
    return {
      attrs: `data-item data-id="${s.id}"`,
      avatar: `<span class="av" aria-hidden="true">${esc(s.owner[0].toUpperCase())}<img src="${esc(s.avatar)}&s=64" width="40" height="40" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`,
      name: `<a class="name" href="${esc(s.url)}" target="_blank" rel="noopener"><span class="own">${S.highlight(s.owner)}/</span><wbr><span class="repo">${S.highlight(s.name)}</span></a>`,
      desc: s.description ? `<p class="desc">${S.highlight(s.description)}</p>` : '<p class="desc desc--none">No description on GitHub.</p>',
      star: `<span class="stat star" title="${full(s.stars)} stars">${icon('star')}<span>${s.starsText}</span><span class="visually-hidden"> stars</span></span>`,
      fork: `<span class="stat fork" title="${full(s.forks)} forks">${icon('fork')}<span>${s.forksText}</span><span class="visually-hidden"> forks</span></span>`,
      lang: s.language ? `<span class="lang"><i class="dot" style="--dot:${s.langColor}"></i>${esc(s.language)}</span>` : '<span class="lang lang--none">No language</span>',
      date: `<time class="date" datetime="${s.updated_at}" title="Last updated ${s.updated_at.slice(0, 10)}">${s.updatedText}</time>`,
      arch: s.archived ? '<span class="arch">Archived</span>' : '',
      why: why ? `<p class="why">Matches <mark>${esc(why)}</mark> in our notes</p>` : '',
      more: `<button class="more" type="button" data-expand aria-expanded="false" aria-controls="n${s.id}" aria-label="Notes on ${esc(s.name)}">${icon('chevron')}</button>`,
      note: `<div class="note" data-note id="n${s.id}" hidden></div>`,
    };
  }
  const tagButton = (t, cls) => `<button class="tag ${cls}" type="button" data-tag="${esc(t)}" aria-pressed="${S.state.tag === t}">${esc(t)}</button>`;
  /* The hidden half of an entry, in two parts that never mix: ours and GitHub's. */
  function notes(s) {
    return {
      summary: s.note ? `<p class="sum">${esc(s.note.summary)}</p>` : '<p class="sum sum--none">The summary for this repository is not written yet.</p>',
      ours: s.note ? `<div class="tags">${s.note.tags.map(t => tagButton(t, 'tag--ours')).join('')}</div>` : '',
      theirs: s.topics.length ? `<div class="tags">${s.topics.map(t => tagButton(t, 'tag--hub')).join('')}</div>` : '<p class="sum--none">The owner has set no topics.</p>',
      topic: `<button class="tolink" type="button" data-settopic="${esc(s.topic)}">${esc(s.topic)}</button>`,
      site: /^https?:/.test(s.homepage || '') ? `<a class="site" href="${esc(s.homepage)}" target="_blank" rel="noopener">${esc(s.homepage.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 44))}</a>` : '',
    };
  }

  /* FLIP on transform and clip-path only. Reads in-flight positions first, so a second click just redirects it. */
  function flip(mutate, { born = false, dur = 220 } = {}) {
    if (still.matches || document.hidden) return mutate();
    const vh = innerHeight, was = new Map(), near = r => r.bottom > -400 && r.top < vh + 900;
    for (const el of items()) { const r = el.getBoundingClientRect(); if (near(r)) was.set(el.dataset.id, r); }
    running.forEach(a => a.cancel()); running.clear();
    mutate();
    const go = (el, frames, ms) => { const a = el.animate(frames, { duration: ms, easing: EASE }); running.add(a); a.onfinish = () => running.delete(a); };
    const seen = items().map(el => [el, el.getBoundingClientRect()]).filter(([, r]) => r.top < vh && r.bottom > 0 || near(r));
    for (const [el, r] of seen) {
      const b = was.get(el.dataset.id);
      if (!b) { if (born && r.top < vh) go(el, [{ opacity: 0 }, { opacity: 1 }], 160); continue; }
      const dx = b.left - r.left, dy = b.top - r.top, from = {}, to = {};
      if (el.hasAttribute('data-opening')) {
        const cut = [0, Math.max(0, r.width - b.width - Math.max(0, dx)), Math.max(0, r.height - b.height), Math.max(0, dx)];
        from.clipPath = `inset(-8px ${cut[1] || -48}px ${cut[2] || -48}px ${cut[3] || -48}px)`; to.clipPath = 'inset(-8px -48px -48px -48px)';
        from.transform = `translateY(${dy}px)`; to.transform = 'none';
      } else if (Math.abs(dx) + Math.abs(dy) > 1 && (b.top < vh || r.top < vh)) { from.transform = `translate(${dx}px, ${dy}px)`; to.transform = 'none'; } else continue;
      go(el, [from, to], dur);
    }
  }

  /* Cards sit on a fixed row unit, so an opened card takes whole units and its neighbours close up around it. */
  function fit(el) {
    el.style.removeProperty('--span'); el.style.removeProperty('grid-row-start'); el.style.removeProperty('grid-column');
    const c = o.cards; if (!isCards() || !el.hasAttribute('data-open') || !c) return;
    const cs = getComputedStyle(results), unit = parseFloat(cs.gridAutoRows), gap = parseFloat(cs.rowGap) || 0, cols = cs.gridTemplateColumns.split(' ').length;
    if (!unit) return;
    if (c.wide && cols > 1) {
      const at = items().indexOf(el), col = Math.min(at % cols, cols - 2) + 1;
      el.style.gridColumn = `${col} / span 2`; el.style.gridRowStart = Math.floor(at / cols) * c.closed + 1;
    }
    el.style.alignSelf = 'start'; el.style.height = 'auto';
    const h = el.offsetHeight + (parseFloat(getComputedStyle(el).marginBottom) || 0);
    el.style.alignSelf = ''; el.style.height = '';
    el.style.setProperty('--span', Math.max(c.closed, Math.ceil((h + gap) / (unit + gap))));
  }
  function set(el, on) {
    const s = byId.get(+el.dataset.id), n = $('[data-note]', el);
    if (on && !n.firstChild) n.innerHTML = o.note(s, notes(s));
    n.hidden = !on; el.toggleAttribute('data-open', on);
    $('[data-expand]', el).setAttribute('aria-expanded', on);
    on ? open.add(s.id) : open.delete(s.id); fit(el);
  }
  function toggle(el) {
    const on = !el.hasAttribute('data-open');
    flip(() => {
      if (on && isCards() && o.cards?.wide) items().filter(x => x !== el && x.hasAttribute('data-open')).forEach(x => set(x, false));
      if (on) el.setAttribute('data-opening', ''); set(el, on);
    });
    el.removeAttribute('data-opening'); el.toggleAttribute('data-fresh', on);
    if (on) { const m = new DOMMatrix(getComputedStyle(el).transform), b = el.getBoundingClientRect(), r = { top: b.top - m.m42, bottom: b.bottom - m.m42 }, low = innerHeight - (o.dock?.() || 0) - 12; if (r.bottom > low) scrollBy({ top: Math.min(r.bottom - low, r.top - top() - 12), behavior: still.matches ? 'auto' : 'smooth' }); }
  }
  const top = () => o.head?.() || 0;

  function paint() {
    const { items: list } = S.result;
    results.toggleAttribute('data-empty', !list.length);
    if (!list.length) {
      results._io?.disconnect();
      const q = S.state.q.trim(), f = S.activeFilters.length;
      results.innerHTML = `<div class="empty"><h2>${q ? `Nothing matches “${esc(q)}”` : 'Nothing matches these filters'}</h2><p>${q && f ? 'The search and the filters leave no repository.' : q ? 'No name, description, tag or keyword has these words.' : 'No starred repository fits all of them at once.'}</p><button class="btn" type="button" data-clear-all>${f ? 'Clear search and filters' : 'Clear search'}</button></div>`;
      return;
    }
    S.paint(results, list, (s, i) => o.entry(s, bits(s), i), 48);
    if (open.size) for (const el of items()) if (open.has(+el.dataset.id)) set(el, true);
    const here = new Set(items().map(e => +e.dataset.id)); for (const id of open) if (!here.has(id)) open.delete(id);
  }

  /* Removable filters, one button each. */
  function chips({ skip = [] } = {}) {
    const name = f => f.key === 'updated' ? S.UPDATED.find(u => u[0] === f.value)?.[1] : f.key === 'archived' ? 'Archived hidden' : f.key === 'tag' ? 'Tag: ' + f.value : f.value;
    const on = S.activeFilters.filter(f => !skip.includes(f.key));
    return on.map(f => `<button class="chip" type="button" data-clear="${f.key}" aria-label="Remove filter ${esc(name(f))}">${esc(name(f))}${icon('x', 12)}</button>`).join('');
  }
  const count = r => r.items.length === r.total ? `${full(r.total)} repositories` : `${full(r.items.length)} of ${full(r.total)}`;

  /* Menus: native popovers, so Escape, light dismiss and the top layer come free. */
  const menus = [];
  function menu(id, list, pick) {
    const panel = document.getElementById(id), btn = $(`[popovertarget="${id}"]`), m = { draw() {
      const at = panel.contains(document.activeElement) ? document.activeElement.dataset.v : null;
      $('[data-list]', panel).innerHTML = list().map(x => `<button class="opt" type="button" data-v="${esc(x.value)}" ${x.topic ? `data-topic="${esc(x.value)}"` : ''} aria-pressed="${x.on}" ${x.count === 0 && !x.on ? 'disabled' : ''}>${x.color ? `<i class="dot" style="--dot:${x.color}"></i>` : ''}<span class="opt__t">${esc(x.label)}</span>${x.count == null ? '' : `<span class="opt__n">${full(x.count)}</span>`}</button>`).join('');
      if (at != null) $$('.opt', panel).find(b => b.dataset.v === at)?.focus();
    } };
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    panel.addEventListener('beforetoggle', e => {
      btn.setAttribute('aria-expanded', e.newState === 'open'); if (e.newState !== 'open') return;
      panel.style.cssText = ''; if (innerWidth < 640 && !o.place) return;
      (o.place || place)(btn, panel);
    });
    panel.addEventListener('toggle', e => { if (e.newState === 'open') { if (!o.place && innerWidth >= 640) place(btn, panel); ($('.opt[aria-pressed="true"]', panel) || $('.opt:not(:disabled)', panel))?.focus({ preventScroll: false }); } });
    panel.addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) { panel.hidePopover(); btn.focus({ preventScroll: true }); pick(b.dataset.v); } });
    panel.addEventListener('keydown', e => {
      const all = $$('.opt:not(:disabled)', panel), i = all.indexOf(document.activeElement);
      const to = e.key === 'ArrowDown' ? all[i + 1] || all[0] : e.key === 'ArrowUp' ? all[i - 1] || all.at(-1) : e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1)
        : e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey ? [...all.slice(i + 1), ...all].find(b => b.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase())) : null;
      if (to) { e.preventDefault(); e.stopPropagation(); to.focus(); }
    });
    menus.push(m); m.draw(); return m;
  }
  function place(btn, panel) {
    const b = btn.getBoundingClientRect(), w = panel.offsetWidth || 260;
    panel.style.left = Math.max(12, Math.min(b.left, innerWidth - w - 12)) + 'px'; panel.style.top = b.bottom + 6 + 'px';
    panel.style.maxHeight = innerHeight - b.bottom - 20 + 'px';
  }
  const lists = {
    topic: () => [{ value: '', label: 'All topics', on: !S.state.topic }, ...S.result.topics.map(t => ({ value: t.name, label: t.name, count: t.count, on: S.state.topic === t.name, topic: true }))],
    lang: () => { const l = S.result.languages.map(x => ({ value: x.name, label: x.name, count: x.count, color: x.color, on: S.state.lang === x.name })); return [{ value: '', label: 'All languages', on: !S.state.lang }, ...l]; },
    updated: () => S.UPDATED.map(([v, t]) => ({ value: v, label: t, on: S.state.updated === v })),
    archived: () => [['show', 'Shown'], ['hide', 'Hidden']].map(([v, t]) => ({ value: v, label: t, on: S.state.archived === v })),
    sort: () => S.SORTS.filter(([v]) => v !== 'match' || S.state.q).map(([v, t]) => ({ value: v, label: t, on: S.result.sort === v })),
  };
  const sortName = () => S.SORTS.find(x => x[0] === S.result.sort)[1];

  /* Focus walks entry to entry on the expand buttons, so Enter opens one with no extra code. */
  function walk(step) {
    const all = items(), i = all.findIndex(e => e.contains(document.activeElement));
    if (i < 0 && step < 0) return;
    if (i + step < 0) return $('[data-search]').focus();
    const el = i < 0 ? all.find(e => e.getBoundingClientRect().top >= top() - 4) || all[0] : all[i + step]; if (!el) return;
    $('[data-expand]', el).focus({ preventScroll: true, focusVisible: true });
    const r = el.getBoundingClientRect(), t = top() + 8, b = innerHeight - (o.dock?.() || 0) - 8;
    if (r.top < t) scrollBy(0, r.top - t); else if (r.bottom > b) scrollBy(0, Math.min(r.bottom - b, r.top - t));
  }

  function start(opts) {
    o = opts; const input = $('[data-search]'); input.value = S.state.q;
    let wait = 0; input.addEventListener('input', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { wait = 0; S.set({ q: input.value }); }); });
    results.addEventListener('click', e => {
      const t = e.target.closest('[data-tag]'); if (t) return S.toggle('tag', t.dataset.tag);
      const st = e.target.closest('[data-settopic]'); if (st) return S.set({ topic: st.dataset.settopic });
      const el = e.target.closest('[data-item]'); if (!el) return;
      if (e.target.closest('[data-expand]')) return toggle(el);
      if (e.target.closest('a, button, [data-note]') || String(getSelection())) return; toggle(el);
    });
    document.addEventListener('click', e => {
      const v = e.target.closest('[data-view]'); if (v && v !== results) return S.set({ view: v.dataset.view });
      const c = e.target.closest('[data-clear]'); if (c) return S.set({ [c.dataset.clear]: S.DEFAULTS[c.dataset.clear] });
      if (e.target.closest('[data-clear-all]')) { S.clear(); input.focus({ preventScroll: true }); }
    });
    addEventListener('keydown', e => {
      const at = document.activeElement, typing = at === input;
      if (e.ctrlKey || e.metaKey || e.altKey || at?.closest?.('[popover]')) return;
      if (e.key === 'Escape') {
        if (typing) { if (input.value) { e.preventDefault(); S.set({ q: '' }); } else input.blur(); return; }
        const el = at?.closest?.('[data-item][data-open]'); if (el) { toggle(el); $('[data-expand]', el).focus(); } return;
      }
      const inside = results.contains(at), arrow = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, jk = e.key === 'j' ? 1 : e.key === 'k' ? -1 : 0;
      if (arrow && (inside || typing && arrow > 0) || jk && !/^(INPUT|TEXTAREA|SELECT)$/.test(at?.tagName)) { e.preventDefault(); walk(arrow || jk); }
    });
    S.subscribe((r, st, changed) => {
      if (!wait && input.value !== st.q) input.value = st.q; // typing in progress wins over the state
      $$('[data-view]').forEach(b => b !== results && b.setAttribute('aria-pressed', b.dataset.view === st.view));
      const only = changed && changed.every(k => k === 'view');
      if (changed?.includes('q')) open.clear();
      const draw = () => {
        if (!changed || changed.includes('view')) results.dataset.layout = st.view;
        if (!only) paint(); else items().filter(x => x.hasAttribute('data-open')).forEach(fit);
        o.change?.(r, st, changed); menus.forEach(m => m.draw());
      };
      if (!changed) return draw();
      if (only) {
        const y = scrollY > 80 && items().find(e => e.getBoundingClientRect().bottom > top() + 8);
        return flip(() => { draw(); if (y) scrollBy(0, y.getBoundingClientRect().top - top() - 12); }, { dur: 240 });
      }
      const home = () => { const y = results.getBoundingClientRect().top + scrollY - top() - (o.lead || 0); if (scrollY > y) scrollTo(0, Math.max(0, y)); };
      if (o.shuffle && !changed.includes('q')) flip(() => { draw(); home(); }, { born: true, dur: 260 }); else { draw(); home(); }
    });
    let rs; addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(() => { items().filter(x => x.hasAttribute('data-open')).forEach(fit); o.resize?.(); }); });
    document.fonts?.ready.then(() => { items().filter(x => x.hasAttribute('data-open')).forEach(fit); o.resize?.(); });
  }
  window.Kit = { start, menu, lists, chips, count, sortName, full, $, $$, esc, icon, still };
})();
