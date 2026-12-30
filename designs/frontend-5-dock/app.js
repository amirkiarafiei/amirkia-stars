(() => {
  const K = Kit, { $, $$ } = K, { esc, icon } = Stars;
  const list = $('#list'), dock = $('#dock'), tray = $('#tray'), input = $('[data-search]'), root = document.documentElement;
  $('#glass').innerHTML = icon('search', 20);
  $('[data-view=list]').innerHTML = icon('list', 19) + '<span class="vh">List</span>'; $('[data-view=cards]').innerHTML = icon('grid', 19) + '<span class="vh">Cards</span>';

  /* ---- theme ---- */
  const themeBtn = $('#theme'), paintTheme = () => { const d = root.dataset.theme === 'dark'; themeBtn.innerHTML = icon(d ? 'sun' : 'moon', 20); themeBtn.setAttribute('aria-label', d ? 'Use light theme' : 'Use dark theme'); $('meta[name=theme-color]').content = d ? '#2a1620' : '#f1e4e8'; };
  themeBtn.onclick = () => { const go = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; paintTheme(); }; document.startViewTransition && !K.calm.matches ? document.startViewTransition(go) : go(); try { localStorage.setItem('stars-theme', root.dataset.theme); } catch { /* private window */ } };
  paintTheme();

  /* ---- entries: one markup for both views ---- */
  const html = (s, i) => `<div class="slot"><article class="item${K.cls(s)}" ${K.attrs(s, i)}><i class="bg"></i>${K.avatar(s, 56)}<h2>${K.link(s)}</h2>${K.expander(s)}<div class="say">${K.desc(s)}${K.why(s)}</div><div class="facts1">${K.stars(s)}${K.forks(s)}${K.archived(s)}</div><div class="facts2">${K.lang(s)}${K.updated(s)}</div>${K.note(s)}</article></div>`;

  /* ---- signature: every piece of an entry travels to its new place. Reads live positions, so a second click mid-way just turns around. ---- */
  const PARTS = ['.bg', '.av', '.repo', '.exp', '.desc', '.stat-star', '.stat-fork', '.lang', '.upd'], SPRING = 'cubic-bezier(.3,1.18,.4,1)';
  const measure = it => PARTS.map(p => { const e = $(p, it); return { e, r: e.getBoundingClientRect(), f: p === '.repo' ? parseFloat(getComputedStyle(e).fontSize) : 0 }; });
  function morph(items, change, ms = 250) {
    if (K.calm.matches) return change();
    const near = it => { const r = it.getBoundingClientRect(); return r.bottom > -60 && r.top < innerHeight + 60; };
    const all = items(), was = new Map(all.map((it, i) => [it, i < 400 && near(it)])), pre = new Map();
    for (const it of all) if (was.get(it) || it.dataset.i < 60 || Math.abs(it.getBoundingClientRect().top) < innerHeight * 4) pre.set(it, measure(it));
    pre.forEach(m => m.forEach(p => { p.e._m?.cancel(); }));
    change();
    const jobs = []; pre.forEach((m, it) => { if (was.get(it) || near(it)) jobs.push([m, measure(it)]); });
    for (const [a, b] of jobs) b.forEach(({ e, r, f }, k) => {
      const o = a[k].r, dx = o.left - r.left, dy = o.top - r.top; if (!r.width || !o.width) return;
      let kf;
      if (k === 0) kf = [{ transform: `translate(${dx}px,${dy}px)`, width: o.width + 'px', height: o.height + 'px' }, { transform: 'none', width: r.width + 'px', height: r.height + 'px' }];
      else if (k === 1) kf = [{ transform: `translate(${dx}px,${dy}px) scale(${o.width / r.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }];
      else if (f) kf = [{ transform: `translate(${dx}px,${dy}px) scale(${a[k].f / f})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }];
      else { if (Math.abs(dx) + Math.abs(dy) < 1) return; kf = [{ transform: `translate(${dx}px,${dy}px)`, opacity: k === 4 ? .25 : 1 }, { transform: 'none', opacity: 1 }]; }
      e._m = e.animate(kf, { duration: ms, easing: SPRING });
    });
  }
  const items = () => $$('.item', list);
  const cols = () => getComputedStyle(list).gridTemplateColumns.split(' ').length;

  let settle = 0;
  function switchView(view) {
    const lead = items().find(x => x.getBoundingClientRect().bottom > 60), y = lead?.getBoundingClientRect().top, top = scrollY < 60;
    clearTimeout(settle); settle = setTimeout(() => list.classList.remove('morphing'), 280);
    morph(items, () => { K.closeAll(); list.className = view + ' morphing'; if (lead && !top) scrollBy({ top: lead.getBoundingClientRect().top - Math.max(y, 16), behavior: 'instant' }); });
  }

  /* ---- expanding: a row grows and pushes; a card is lifted and grows over its neighbours, so the grid never moves ---- */
  K.hooks.before = (it, on, apply) => {
    if (Stars.state.view !== 'cards') return apply();
    const set = [it, ...$$('.item.is-open', list).filter(o => o !== it)];
    morph(() => set, () => {
      set.slice(1).forEach(o => K.apply(o, false)); const c = cols(), k = it.dataset.i % c; it.dataset.side = c < 3 || k === 0 ? 'start' : k === c - 1 ? 'end' : 'mid'; apply();
      if (on) { const r = it.getBoundingClientRect(), over = r.bottom - (dock.getBoundingClientRect().top - 14); if (over > 0) scrollBy({ top: Math.min(over, r.top - 14), behavior: 'instant' }); }
    }, 230);
    if (on && !K.calm.matches) $('.note-in', it).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-in' });
  };

  /* ---- dock ---- */
  const key = (k, v, label, o = {}) => `<button class="key ${o.cls || ''}" data-k="${k}" data-v="${esc(v)}"${k === 'topic' ? ` data-topic="${esc(v)}"` : ''}>${o.color ? `<i class="dot" style="--c:${o.color}"></i>` : ''}<span>${esc(label)}</span>${o.count ? '<small></small>' : ''}</button>`;
  $('#p-topic').innerHTML = Stars.result.topics.map(t => key('topic', t.name, t.name, { count: 1 })).join('');
  const langs = new Map(); Stars.all.forEach(s => s.language && langs.set(s.language, [(langs.get(s.language)?.[0] || 0) + 1, s.langColor]));
  $('#p-lang').innerHTML = [...langs].sort((a, b) => b[1][0] - a[1][0]).map(([n, x]) => key('lang', n, n, { color: x[1], count: 1 })).join('');
  $('#p-updated').innerHTML = Stars.UPDATED.map(u => key('updated', u[0], u[1])).join('') + key('archived', 'hide', 'Hide archived', { cls: 'gap' });
  $('#p-sort').innerHTML = Stars.SORTS.map(s => key('sort', s[0], s[1])).join('');
  let openTray = '';
  function show(name) {
    openTray = openTray === name ? '' : name;
    $$('[data-tray]').forEach(b => b.setAttribute('aria-expanded', b.dataset.tray === openTray));
    if (openTray) $$('.panel').forEach(p => { p.hidden = p.id !== 'p-' + openTray; });
    tray.classList.toggle('on', !!openTray); tray.style.height = openTray ? $('.panels').offsetHeight + 'px' : '0';
  }
  addEventListener('resize', () => { if (openTray) tray.style.height = $('.panels').offsetHeight + 'px'; });
  dock.addEventListener('click', e => {
    const t = e.target.closest('[data-tray]'); if (t) return show(t.dataset.tray);
    const o = e.target.closest('[data-off]'); if (o) return Stars.set({ [o.dataset.off]: Stars.DEFAULTS[o.dataset.off] });
    const b = e.target.closest('[data-k]'); if (!b) return; const { k, v } = b.dataset;
    if (k === 'sort') { K.pickSort(v); show(''); } else if (k === 'updated') Stars.set({ updated: v }); else Stars.toggle(k, v);
  });
  document.addEventListener('pointerdown', e => {
    if (dock.contains(e.target)) return; if (openTray) show('');
    if (Stars.state.view === 'cards' && !e.target.closest('.is-open')) { const o = $('.is-open', list); if (o && !e.target.closest('[data-item]')) K.toggle(o, false); }
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && openTray) { e.preventDefault(); const b = $(`[data-tray="${openTray}"]`); show(''); b.focus(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input')) return;
    const t = { t: 'topic', l: 'lang', u: 'updated', s: 'sort' }[e.key]; if (t) { show(t); if (openTray) $('.key', $('#p-' + t)).focus(); }
    if (e.key === 'v') Stars.set({ view: Stars.state.view === 'list' ? 'cards' : 'list' });
  }, true);

  K.bindSearch(input); K.bindViews();
  Stars.subscribe((r, st, changed) => {
    if (changed?.length === 1 && changed[0] === 'view') return r.items.length && switchView(st.view);
    const n = { topic: new Map(r.topics.map(t => [t.name, t.count])), lang: new Map(r.languages.map(t => [t.name, t.count])) }, act = Stars.activeFilters;
    $$('.panel [data-k]').forEach(b => { const { k, v } = b.dataset, m = n[k]; b.setAttribute('aria-pressed', k === 'sort' ? r.sort === v : st[k] === v); if (m) { const x = m.get(v) || 0; $('small', b).textContent = x; b.classList.toggle('zero', !x); } });
    $('#p-sort [data-v=match]').hidden = !st.q;
    $('#tokens').innerHTML = act.map(x => `<li><button class="token" data-off="${x.key}" aria-label="Remove filter ${esc(K.label[x.key](x.value))}">${esc(K.label[x.key](x.value))}${icon('x', 15)}</button></li>`).join('') + (act.length > 1 ? '<li><button class="token all" data-clear>Clear all</button></li>' : '');
    const by = { starred: 'recently starred first', match: 'best match first', stars: 'most stars first', updated: 'recently updated first', forks: 'most forks first', name: 'by name' }[r.sort];
    $('#count').innerHTML = `${r.items.length === r.total ? '' : r.items.length.toLocaleString('en-US') + ' of '}${K.plural(r.total, 'repository', 'repositories')}<span>, ${by}</span>`;
    if (st.view === 'cards') K.closeAll();
    clearTimeout(settle); list.className = r.items.length ? st.view : '';
    if (r.items.length) Stars.paint(list, r.items, html, 36); else { list._io?.disconnect(); list.innerHTML = K.empty(); }
    $('.loose')?.remove(); if (r.loose) list.insertAdjacentHTML('beforebegin', K.loose());
    if (changed) K.toTop();
  });
})();
