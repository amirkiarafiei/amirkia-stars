(() => {
  const K = Kit, { $, $$ } = K, { esc, icon } = Stars;
  const list = $('#list'), cursor = $('#cursor'), side = $('#side'), input = $('[data-search]');
  $('#glass').innerHTML = icon('search'); $('#shut').innerHTML = icon('x', 20);
  $('#filt').innerHTML = icon('filter', 18) + '<span>Filters</span>'; $('#filt').setAttribute('aria-label', 'Filters');
  $('[data-view=list]').innerHTML = icon('list') + '<span class="vh">List</span>'; $('[data-view=cards]').innerHTML = icon('grid') + '<span class="vh">Cards</span>';

  /* ---- sidebar ---- */
  const f = (k, v, label, color) => `<button class="f" data-k="${k}" data-v="${esc(v)}"${k === 'topic' ? ` data-topic="${esc(v)}"` : ''} title="${esc(label)}">${color ? `<i class="dot" style="--c:${color}"></i>` : ''}<span>${esc(label)}</span>${k === 'updated' ? '' : '<small></small>'}</button>`;
  $('#topics').innerHTML = '<i class="pill"></i>' + Stars.result.topics.map(t => f('topic', t.name, t.name)).join('');
  const langs = new Map(); Stars.all.forEach(s => s.language && langs.set(s.language, [(langs.get(s.language)?.[0] || 0) + 1, s.langColor]));
  const top = [...langs].sort((a, b) => b[1][0] - a[1][0]).slice(0, 7);
  $('#langs').innerHTML = '<i class="pill"></i>' + top.map(([n, x]) => f('lang', n, n, x[1])).join('');
  $('#upd').innerHTML = Stars.UPDATED.map(u => f('updated', u[0], u[1])).join('');
  side.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) b.dataset.k === 'updated' ? Stars.set({ updated: b.dataset.v }) : Stars.toggle(b.dataset.k, b.dataset.v); });
  $('#arch').onclick = () => Stars.toggle('archived', 'hide');
  K.menu($('#morelang'), { items: K.langItems, value: () => Stars.state.lang, pick: v => Stars.set({ lang: v }) });
  K.menu($('#sort'), { items: K.sortItems, value: () => Stars.result.sort, pick: K.pickSort, end: true });
  const drawer = on => { side.classList.toggle('on', on); $('#filt').setAttribute('aria-expanded', on); if (on) $('#shut').focus(); else $('#filt').focus(); };
  $('#filt').onclick = () => drawer(true); $('#shut').onclick = $('#scrim').onclick = () => drawer(false);
  addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('on')) { e.preventDefault(); drawer(false); } }, true);

  /* ---- signature: the gliding cursor ---- */
  let at = null, glide = null, box = null;
  const measure = it => { const a = cursor.parentElement.getBoundingClientRect(), b = it.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; };
  const put = m => { cursor.style.transform = `translate(${m.x}px,${m.y}px)`; cursor.style.width = m.w + 'px'; cursor.style.height = m.h + 'px'; };
  const follow = new ResizeObserver(() => { if (at?.isConnected) { box = measure(at); put(box); } });   // keeps wrapping the entry while it grows
  function point(it, kb) {
    cursor.classList.toggle('kb', !!kb); if (it === at) return;
    if (at) follow.unobserve(at);
    const from = at?.isConnected ? cursor.getBoundingClientRect() : null, p = cursor.parentElement.getBoundingClientRect();
    glide?.cancel(); at = it; if (!it) { cursor.classList.remove('on'); return; }
    box = measure(it); put(box); cursor.classList.add('on'); follow.observe(it);
    if (from && !K.calm.matches && Math.abs(from.top - p.top - box.y) < innerHeight)
      glide = cursor.animate([{ transform: `translate(${from.left - p.left}px,${from.top - p.top}px)`, width: from.width + 'px', height: from.height + 'px' }, { transform: `translate(${box.x}px,${box.y}px)`, width: box.w + 'px', height: box.h + 'px' }], { duration: 130, easing: K.EASE });
  }
  let mx = 0, my = 0;
  list.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || (e.clientX === mx && e.clientY === my)) return; mx = e.clientX; my = e.clientY; const it = e.target.closest('[data-item]'); if (it) point(it, false); });
  list.addEventListener('focusin', e => { const it = e.target.closest('[data-item]'); if (it) point(it, e.target.matches(':focus-visible')); });
  list.addEventListener('focusout', () => cursor.classList.remove('kb'));
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input') || e.target.closest('[popover]')) return;
    if (e.key === 'v') Stars.set({ view: Stars.state.view === 'list' ? 'cards' : 'list' });
    if (e.key === 'o' && at?.isConnected) $('a.repo', at).click();
  });

  /* ---- entries ---- */
  const meta = s => `${K.lang(s)}${K.stars(s)}${K.forks(s)}<span class="upd" title="Last updated ${K.day(s.updated_at)}"><span class="vh">Updated </span>${s.updatedText}</span>`;
  const rowHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)}><div class="head">${K.avatar(s, 28)}<div class="main"><h2 class="h">${K.link(s)}${K.archived(s)}</h2><div class="say">${K.desc(s)}${K.why(s)}</div></div><div class="meta">${meta(s)}</div>${K.expander(s)}</div>${K.note(s)}</article>`;
  const cardHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)}><div class="t">${K.avatar(s, 24)}<h2>${K.link(s)}</h2>${K.expander(s)}</div>${K.desc(s)}${K.why(s)}<div class="meta">${K.stars(s)}${K.lang(s)}${K.forks(s)}${K.updated(s)}${K.archived(s)}</div>${K.note(s)}</article>`;
  const guess = s => 96 + Math.ceil((s.description.length || 26) / 44) * 20;
  const cols = () => Math.max(1, Math.min(5, Math.floor((list.clientWidth + 10) / 290)));
  let shown = 0;
  const draw = () => {
    const { items } = Stars.result, view = Stars.state.view; point(null);
    list.className = items.length ? view === 'cards' ? 'cards masonry' : 'list' : '';
    if (!items.length) { list._io?.disconnect(); list._end?.remove(); list.innerHTML = K.empty(); }
    else if (view === 'cards') K.masonry(list, items, cardHtml, shown = cols(), guess);
    else Stars.paint(list, items, rowHtml, 60);
    $('.loose')?.remove(); if (Stars.result.loose) $('.stage').insertAdjacentHTML('beforebegin', K.loose());
  };
  addEventListener('resize', () => { if (Stars.state.view === 'cards' && Stars.result.items.length && cols() !== shown) draw(); });

  K.bindSearch(input); K.bindViews();
  Stars.subscribe((r, st, changed) => {
    const act = Stars.activeFilters, n = { topic: new Map(r.topics.map(t => [t.name, t.count])), lang: new Map(r.languages.map(t => [t.name, t.count])) };
    $$('[data-k]', side).forEach(b => { const { k, v } = b.dataset, m = n[k]; b.setAttribute('aria-pressed', st[k] === v); if (m) { const x = m.get(v) || 0; $('small', b).textContent = x; b.classList.toggle('zero', !x); } });
    for (const g of ['#topics', '#langs']) { const p = $('.pill', $(g)), on = $('[aria-pressed=true]', $(g)); if (on) { if (p.style.opacity !== '1') { p.style.transition = 'opacity 120ms'; p.offsetTop; } p.style.transform = `translateY(${on.offsetTop}px)`; p.style.opacity = 1; requestAnimationFrame(() => p.style.transition = ''); } else p.style.opacity = 0; }
    $('#arch').setAttribute('aria-checked', st.archived === 'hide'); $('#reset').hidden = !act.length; $('#filt').classList.toggle('has', act.length > 0);
    $('#sort').innerHTML = icon('sort') + `<span>${K.sortName()}</span>`; $('#sort').setAttribute('aria-label', 'Sort: ' + K.sortName());
    $('#count').textContent = r.items.length === r.total ? K.plural(r.total, 'repository', 'repositories') : `${r.items.length.toLocaleString('en-US')} of ${K.plural(r.total, 'repository', 'repositories')}`;
    $('#tokens').innerHTML = act.map(x => `<li><button class="token" data-off="${x.key}" aria-label="Remove filter ${esc(K.label[x.key](x.value))}">${esc(K.label[x.key](x.value))}${icon('x', 13)}</button></li>`).join('');
    $('#state').classList.toggle('plain', st.view === 'cards' || !r.items.length); $$('[data-sort]').forEach(b => b.setAttribute('aria-pressed', r.sort === b.dataset.sort));
    draw(); if (changed) K.toTop();
  });
  $$('[data-sort]').forEach(b => { b.onclick = () => Stars.toggle('sort', b.dataset.sort); });
  $('#tokens').addEventListener('click', e => { const b = e.target.closest('[data-off]'); if (b) Stars.set({ [b.dataset.off]: Stars.DEFAULTS[b.dataset.off] }); });
})();
