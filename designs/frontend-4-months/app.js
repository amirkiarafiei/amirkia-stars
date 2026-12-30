(() => {
  const K = Kit, { $, $$ } = K, { esc, icon } = Stars;
  const list = $('#list'), rail = $('#rail'), top = $('#top');
  $('#glass').innerHTML = icon('search', 18); $('#prev').innerHTML = $('#next').innerHTML = icon('chevron', 20);
  $('[data-view=list]').innerHTML = icon('list', 18) + '<span class="vh">List</span>'; $('[data-view=cards]').innerHTML = icon('grid', 18) + '<span class="vh">Cards</span>';
  const fit = () => document.documentElement.style.setProperty('--head', top.offsetHeight + 'px'); new ResizeObserver(fit).observe(top);

  /* ---- topic rail ---- */
  rail.innerHTML = Stars.result.topics.map(t => `<button class="t" data-topic="${esc(t.name)}"><span>${esc(t.name)}</span><small></small></button>`).join('');
  rail.addEventListener('click', e => { const b = e.target.closest('[data-topic]'); if (b) Stars.toggle('topic', b.dataset.topic); });
  const edges = () => { const a = rail.scrollLeft, z = rail.scrollWidth - rail.clientWidth - a; $('#prev').disabled = a < 4; $('#next').disabled = z < 4; rail.style.setProperty('--l', Math.min(40, a) + 'px'); rail.style.setProperty('--r', Math.min(40, Math.max(0, z)) + 'px'); };
  rail.addEventListener('scroll', edges, { passive: true }); addEventListener('resize', edges); document.fonts?.ready.then(edges);
  $('#prev').onclick = () => rail.scrollBy({ left: -rail.clientWidth * .7 }); $('#next').onclick = () => rail.scrollBy({ left: rail.clientWidth * .7 });
  const center = b => rail.scrollTo({ left: b.offsetLeft - rail.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2, behavior: K.calm.matches ? 'instant' : 'smooth' });
  rail.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) center(e.target); });

  /* ---- grouping: follows the sort order. "Topic" is one more way to sort. ---- */
  let byTopic = false;
  const month = iso => { const d = new Date(iso); return { key: iso.slice(0, 7), big: d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }), small: String(d.getUTCFullYear()) }; };
  const band = (n, noun, steps) => { const i = steps.findIndex(x => n >= x), lo = steps[i], hi = steps[i - 1]; const b = i < 0 ? `Under ${Stars.format(steps.at(-1))}` : hi ? `${Stars.format(lo)} to ${Stars.format(hi)}` : `Over ${Stars.format(lo)}`; return { key: b, big: b, small: noun }; };
  const groupOf = {
    starred: s => month(s.starred_at), updated: s => month(s.updated_at), match: () => ({ key: 'm', big: 'Best matches', small: '' }),
    stars: s => band(s.stars, 'stars', [1e5, 5e4, 2e4, 1e4, 5000, 2000, 1000, 500, 100]), forks: s => band(s.forks, 'forks', [2e4, 1e4, 5000, 2000, 1000, 500, 100, 50, 10]),
    name: s => { const c = s.name[0].toUpperCase(), k = /[A-Z]/.test(c) ? c : '0 to 9'; return { key: k, big: k, small: '' }; },
    topic: s => ({ key: s.topic, big: s.topic, small: '' }),
  };
  function groups() {
    const f = groupOf[byTopic ? 'topic' : Stars.result.sort], m = new Map();
    for (const s of Stars.result.items) { const g = f(s); if (!m.has(g.key)) m.set(g.key, { ...g, items: [] }); m.get(g.key).items.push(s); }
    const out = [...m.values()]; if (byTopic) { const o = Stars.result.topics.map(t => t.name); out.sort((a, b) => o.indexOf(a.key) - o.indexOf(b.key)); }
    if (Stars.result.sort === 'name' && !byTopic) out.sort((a, b) => a.key.localeCompare(b.key));
    let n = 0; out.forEach(g => { g.start = n; n += g.items.length; }); return out;
  }

  /* ---- entries ---- */
  const meta = s => `<div class="meta">${K.stars(s)}${K.archived(s)}${K.lang(s)}${K.forks(s)}${K.updated(s)}</div>`;
  const rowHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)}><div class="head">${K.avatar(s, 42)}<div><h3>${K.link(s)}</h3>${K.desc(s)}${K.why(s)}</div>${meta(s)}${K.expander(s)}</div>${K.note(s).replaceAll('h3>', 'h4>')}</article>`;
  const cardHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)}><div class="in"><div class="c"><div class="who">${K.avatar(s, 36)}<h3>${K.link(s)}</h3></div>${K.expander(s)}</div>${K.desc(s)}${K.why(s)}${meta(s)}</div>${K.note(s).replaceAll('h3>', 'h4>')}</article>`;

  /* ---- groups render as headings first; their entries fill in when you come near ---- */
  const folded = new Set(); let G = [], io = null;
  const PAGE = 36;
  function fill(g, n = PAGE) {
    const rows = g.rows, html = Stars.state.view === 'cards' ? cardHtml : rowHtml; g.end?.remove();
    rows.insertAdjacentHTML('beforeend', g.items.slice(g.done, g.done + n).map((s, k) => html(s, g.start + g.done + k)).join('')); g.done += n;
    if (g.done < g.items.length) { g.end ??= Object.assign(document.createElement('span'), { className: 'end' }); g.end._g = g; rows.append(g.end); io.observe(g.end); } else rows.style.minHeight = '';
  }
  const label = g => `<button class="gb${g.big.length > 11 ? ' long' : ''}" aria-expanded="${!folded.has(g.key)}"><strong>${esc(g.big)}</strong><span>${icon('chevron', 14)}${g.small ? `<em>${esc(g.small)}</em>` : ''}<em>${g.items.length.toLocaleString('en-US')}<small> ${g.items.length === 1 ? 'repository' : 'repositories'}</small></em></span></button>`;
  const strip = g => `<div class="strip" title="Open this group">${g.items.slice(0, 40).map(s => K.avatar(s, 32)).join('')}</div>`;
  function build(g) {
    const f = folded.has(g.key); g.el.classList.toggle('folded', f); g.el.innerHTML = `<h2 class="mh">${label(g)}</h2>${f ? strip(g) : '<div class="rows"></div>'}`;
    if (f) return; g.rows = $('.rows', g.el); g.done = 0; g.end = null;
    const cards = Stars.state.view === 'cards'; g.rows.style.minHeight = (cards ? Math.ceil(g.items.length / 3) * 190 : g.items.length * 78) + 'px';
    if (g.start < 24 && g.start === 0 || g.near) fill(g); else { const e = document.createElement('span'); e.className = 'end'; e._g = g; g.end = e; g.rows.append(e); io.observe(e); }
  }
  function draw() {
    io?.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target.isConnected) { io.unobserve(e.target); fill(e.target._g); } }), { rootMargin: '1100px 0px' });
    const { items, loose } = Stars.result; list.className = Stars.state.view; $('.loose')?.remove();
    if (!items.length) { G = []; list.innerHTML = K.empty(); foldLabel(); return; }
    G = groups(); list.innerHTML = '';
    for (const g of G) { g.el = document.createElement('section'); g.el.className = 'group'; g.el._g = g; list.append(g.el); }
    G.forEach((g, i) => { g.near = i < 3 && g.start < 20; build(g); });
    if (loose) list.insertAdjacentHTML('beforebegin', K.loose()); foldLabel();
  }

  /* ---- signature: fold a month to a strip of faces, and the rest of the year slides up ---- */
  const allFolded = () => G.length > 0 && G.every(g => folded.has(g.key));
  const foldLabel = () => { const b = $('#fold'); b.hidden = G.length < 2; b.textContent = allFolded() ? 'Unfold all' : 'Fold all'; };
  function fold(change, hold) {
    const y = hold?.getBoundingClientRect().top;
    K.flip(() => $$('.group', list), () => { change(); if (hold) { const head = top.offsetHeight, d = hold.getBoundingClientRect().top - Math.max(y, head); scrollBy({ top: d, behavior: 'instant' }); } }, { ms: 260, max: 420 });
    foldLabel();
  }
  const flipOne = g => { fold(() => { folded.has(g.key) ? folded.delete(g.key) : folded.add(g.key); g.near = true; build(g); }, g.el); $('.gb', g.el).focus({ preventScroll: true, focusVisible: false }); };
  list.addEventListener('click', e => { if (e.target.closest('.gb,.strip')) flipOne(e.target.closest('.group')._g); });
  $('#fold').onclick = () => { const all = allFolded(); K.toTop(); fold(() => G.forEach((g, i) => { const was = folded.has(g.key); all ? folded.delete(g.key) : folded.add(g.key); g.near = i < 1; if (was === all) build(g); })); };

  /* ---- cards: the open one takes its row, the others flow around it ---- */
  const cols = r => getComputedStyle(r).gridTemplateColumns.split(' ').length;
  const place = it => { const g = it.closest('.group')._g; it.style.gridRow = Math.floor((it.dataset.i - g.start) / cols(g.rows)) + 1; };
  K.hooks.before = (it, on, apply) => {
    if (Stars.state.view !== 'cards') return apply();
    const y = it.getBoundingClientRect().top;
    K.flip(() => $$('.item', list), () => {
      $$('.item.is-open', list).forEach(o => { if (o !== it) { K.apply(o, false); o.style.gridRow = ''; } });
      apply(); on ? place(it) : it.style.gridRow = ''; scrollBy({ top: it.getBoundingClientRect().top - y, behavior: 'instant' });
    });
  };
  addEventListener('resize', () => { const o = $('.cards .is-open'); if (o) place(o); });

  K.menu($('#lang'), { items: K.langItems, value: () => Stars.state.lang, pick: v => Stars.set({ lang: v }) });
  K.menu($('#upd'), { items: K.updItems, value: () => Stars.state.updated, pick: v => Stars.set({ updated: v }) });
  K.menu($('#sort'), { items: () => [...K.sortItems(), { value: 'topic', label: 'Topic' }], value: () => byTopic ? 'topic' : Stars.result.sort, end: true,
    pick: v => { const was = byTopic; byTopic = v === 'topic'; folded.clear(); if (!byTopic) K.pickSort(v); if (was !== byTopic) { K.toTop(); draw(); sortLabel(); } } });
  const sortLabel = () => { $('#sort').innerHTML = icon('sort') + (byTopic ? 'Topic' : K.sortName()); };
  $('#arch').onclick = () => Stars.toggle('archived', 'hide');
  $('#tokens').addEventListener('click', e => { if (e.target.closest('button')) Stars.set({ tag: '' }); });

  K.bindSearch($('[data-search]')); K.bindViews();
  Stars.subscribe((r, st, changed) => {
    const m = new Map(r.topics.map(t => [t.name, t.count]));
    $$('.t').forEach(t => { const c = m.get(t.dataset.topic) || 0; $('small', t).textContent = c; t.setAttribute('aria-pressed', st.topic === t.dataset.topic); t.classList.toggle('zero', !c); });
    if (!changed || changed.includes('topic')) { const on = $('.t[aria-pressed=true]'); if (on) center(on); edges(); }
    const set = (id, on, html) => { const b = $(id); b.classList.toggle('on', on); b.innerHTML = html; };
    set('#lang', !!st.lang, esc(st.lang || 'Language') + icon('chevron', 14));
    set('#upd', !!st.updated, (st.updated ? Stars.UPDATED.find(u => u[0] === st.updated)?.[1] : 'Last updated') + icon('chevron', 14));
    set('#arch', st.archived === 'hide', st.archived === 'hide' ? 'Archived hidden' : 'Hide archived'); $('#arch').setAttribute('aria-pressed', st.archived === 'hide');
    sortLabel();
    $('#count').textContent = r.items.length === r.total ? K.plural(r.total, 'repository', 'repositories') : `${r.items.length.toLocaleString('en-US')} of ${K.plural(r.total, 'repository', 'repositories')}`;
    $('#tokens').innerHTML = st.tag ? `<li><button class="token" aria-label="Remove tag ${esc(st.tag)}">${icon('tag', 14)}${esc(st.tag)}${icon('x', 14)}</button></li>` : '';
    $('#reset').hidden = !Stars.activeFilters.length;
    if (st.view === 'cards') K.closeAll(); if (changed && !changed.includes('view')) folded.clear();
    draw(); if (changed) K.toTop();
  });
})();
