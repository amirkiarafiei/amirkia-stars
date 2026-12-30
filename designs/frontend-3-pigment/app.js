(() => {
  const K = Kit, { $, $$ } = K, { esc, icon } = Stars;
  const list = $('#list'), tabs = $('#tabs'), flood = $('#flood'), root = document.documentElement;
  $('#glass').innerHTML = icon('search', 18);
  $('[data-view=list]').innerHTML = icon('list', 18) + '<span class="vh">List</span>'; $('[data-view=cards]').innerHTML = icon('grid', 18) + '<span class="vh">Cards</span>';

  // One hue per topic, spread evenly over the wheel, whatever the number of topics. "Others" stays neutral.
  const names = Stars.result.topics.map(t => t.name), hued = names.filter(n => n !== 'Others').length;
  const hue = new Map(names.map((n, i) => [n, n === 'Others' ? 'none' : Math.round((20 + i * 360 / hued) % 360)]));
  const paint = n => { const h = hue.get(n) ?? 'none'; return `data-hue="${h}"${h === 'none' ? '' : ` style="--h:${h}"`}`; };
  tabs.innerHTML = names.map(n => `<button class="tab" data-topic="${esc(n)}" ${paint(n)}><span>${esc(n)}</span><small></small></button>`).join('');

  // Rows of about equal length, so the last row never holds two giants.
  function rows() {
    const all = $$('.tab'), probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden;display:flex;width:max-content'; tabs.append(probe); probe.append(...all);
    const w = all.map(t => t.offsetWidth + 4), sum = w.reduce((a, b) => a + b, 0), n = Math.max(1, Math.ceil(sum / (tabs.clientWidth - 24))), out = Array.from({ length: n }, () => document.createElement('div'));
    let acc = 0; all.forEach((t, i) => { out[Math.min(n - 1, Math.floor((acc + w[i] / 2) / (sum / n)))].append(t); acc += w[i]; });
    out.forEach(r => r.className = 'tabrow'); tabs.replaceChildren(...out);
  }

  /* ---- signature: the chosen colour floods the page from the tab you pressed ---- */
  let shown = '', from = null, run = null;
  function pour(name) {
    if (name === shown) return; const prev = shown; shown = name;
    const tab = $$('.tab').find(t => t.dataset.topic === (name || prev)), r = tab.getBoundingClientRect();
    const [x, y] = from || [r.left + r.width / 2, r.top + r.height / 2], far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const g = getComputedStyle(tab).getPropertyValue('--g'), small = `circle(0px at ${x}px ${y}px)`, big = `circle(${far}px at ${x}px ${y}px)`;
    run?.cancel(); from = null;
    document.body.classList.toggle('flooded', !!name);
    if (name) { document.body.style.background = prev ? 'var(--now)' : ''; const old = root.style.getPropertyValue('--now'); if (prev) document.body.style.background = old; flood.style.background = g; root.style.setProperty('--now', g); }
    else { document.body.style.background = ''; root.style.removeProperty('--now'); }
    flood.style.clipPath = name ? 'none' : small;
    if (!K.calm.matches) run = flood.animate(name ? [{ clipPath: small }, { clipPath: big }] : [{ clipPath: big }, { clipPath: small }], { duration: 260, easing: name ? 'cubic-bezier(.3,.5,.3,1)' : 'cubic-bezier(.4,0,.6,1)' });
  }
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-topic]'); if (!b) return; if (e.clientX) from = [e.clientX, e.clientY]; Stars.toggle('topic', b.dataset.topic); });

  K.menu($('#lang'), { items: K.langItems, value: () => Stars.state.lang, pick: v => Stars.set({ lang: v }) });
  K.menu($('#upd'), { items: K.updItems, value: () => Stars.state.updated, pick: v => Stars.set({ updated: v }) });
  K.menu($('#sort'), { items: K.sortItems, value: () => Stars.result.sort, pick: K.pickSort, end: true });
  $('#arch').onclick = () => Stars.toggle('archived', 'hide');
  $('#tokens').addEventListener('click', e => { if (e.target.closest('button')) Stars.set({ tag: '' }); });
  addEventListener('scroll', () => $('#top').classList.toggle('stuck', scrollY > 8), { passive: true });

  /* ---- entries ---- */
  const size = s => s.description.length < 62 ? ' s' : s.description.length > 150 ? ' l' : '';
  const cardHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)} ${paint(s.topic)}><div class="t">${K.avatar(s, 26)}<h2>${K.link(s)}</h2>${K.expander(s)}</div>${K.desc(s).replace('class="desc', `class="desc${s.description ? size(s) : ''}`)}${K.why(s)}<span class="topic">${esc(s.topic)}</span><div class="meta">${K.stars(s)}${K.lang(s)}${K.forks(s)}${K.updated(s)}${K.archived(s)}</div>${K.note(s)}</article>`;
  const rowHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)} ${paint(s.topic)}><div class="head">${K.avatar(s, 34)}<div><h2>${K.link(s)}</h2>${K.desc(s)}${K.why(s)}</div><div class="meta"><span class="topic">${esc(s.topic)}</span>${K.lang(s)}${K.forks(s)}${s.archived ? K.archived(s) : K.updated(s)}${K.stars(s)}</div>${K.expander(s)}</div>${K.note(s)}</article>`;
  const guess = s => { const n = s.description.length || 26; return 128 + (n < 62 ? Math.ceil(n / 25) * 29 : n > 150 ? Math.ceil(n / 40) * 22 : Math.ceil(n / 32) * 25); };
  const cols = () => Math.max(1, Math.min(6, Math.floor((list.clientWidth + 12) / 312)));
  let n = 0;
  const draw = () => {
    const { items, loose } = Stars.result, view = Stars.state.view;
    list.className = items.length ? view === 'cards' ? 'cards masonry' : 'list' : '';
    if (!items.length) { list._io?.disconnect(); list._end?.remove(); list.innerHTML = K.empty(); }
    else if (view === 'cards') K.masonry(list, items, cardHtml, n = cols(), guess); else Stars.paint(list, items, rowHtml);
    $('.loose')?.remove(); if (loose) list.insertAdjacentHTML('beforebegin', K.loose());
  };
  addEventListener('resize', () => { rows(); if (Stars.state.view === 'cards' && Stars.result.items.length && cols() !== n) draw(); });

  document.fonts?.ready.then(rows);
  K.bindSearch($('[data-search]')); K.bindViews();
  Stars.subscribe((r, st, changed) => {
    const m = new Map(r.topics.map(t => [t.name, t.count]));
    $$('.tab').forEach(t => { const c = m.get(t.dataset.topic) || 0; $('small', t).textContent = c; t.setAttribute('aria-pressed', st.topic === t.dataset.topic); t.classList.toggle('zero', !c); });
    const set = (id, on, html) => { const b = $(id); b.classList.toggle('on', on); b.innerHTML = html; };
    set('#lang', !!st.lang, esc(st.lang || 'Language') + icon('chevron', 14));
    set('#upd', !!st.updated, (st.updated ? Stars.UPDATED.find(u => u[0] === st.updated)?.[1] : 'Last updated') + icon('chevron', 14));
    set('#arch', st.archived === 'hide', st.archived === 'hide' ? 'Archived hidden' : 'Hide archived'); $('#arch').setAttribute('aria-pressed', st.archived === 'hide');
    $('#sort').innerHTML = icon('sort') + K.sortName();
    $('#count').textContent = r.items.length === r.total ? K.plural(r.total, 'repository', 'repositories') : `${r.items.length.toLocaleString('en-US')} of ${K.plural(r.total, 'repository', 'repositories')}`;
    $('#tokens').innerHTML = st.tag ? `<li><button class="token" aria-label="Remove tag ${esc(st.tag)}">${icon('tag', 14)}${esc(st.tag)}${icon('x', 14)}</button></li>` : '';
    $('#reset').hidden = !Stars.activeFilters.length;
    if (!changed) rows();
    pour(st.topic); draw(); if (changed) K.toTop();
  });
})();
