/* Behaviour shared by the five "frontend" designs: expanding, keyboard, menus, masonry, FLIP. No visual decisions here. */
window.Kit = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  const { esc, icon, highlight } = Stars;
  const open = new Set();
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
  const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const label = {
    topic: v => v, lang: v => v, tag: v => v,
    updated: v => 'Updated: ' + (Stars.UPDATED.find(u => u[0] === v)?.[1].toLowerCase() ?? v), archived: () => 'Archived hidden',
  };
  const kind = { topic: 'Topic', lang: 'Language', tag: 'Tag', updated: 'Last updated', archived: 'Archived' };

  /* ---- pieces of an entry ---- */
  const avatar = (s, px = 40) => `<img class="av" src="${esc(s.avatar)}&s=${px > 40 ? 96 : 64}" width="${px}" height="${px}" loading="lazy" decoding="async" alt="">`;
  const stat = (name, text, full, noun) => `<span class="stat stat-${name}" title="${full.toLocaleString('en-US')} ${noun}">${icon(name)}<b>${text}</b><span class="vh"> ${noun}</span></span>`;
  const stars = s => stat('star', s.starsText, s.stars, 'stars');
  const forks = s => stat('fork', s.forksText, s.forks, 'forks');
  const lang = s => `<span class="lang">${s.language ? `<i class="dot" style="--c:${s.langColor}"></i>${esc(s.language)}` : '<span class="none">No language</span>'}</span>`;
  const updated = s => `<span class="upd" title="Last updated ${day(s.updated_at)}">Updated ${s.updatedText}</span>`;
  const archived = s => s.archived ? `<span class="arch">${icon('archive', 13)}Archived</span>` : '';
  const link = (s, br = '') => `<a class="repo" href="${esc(s.url)}" target="_blank" rel="noopener"><span class="own">${highlight(s.owner)}<span class="sl">/</span></span>${br}<span class="nm">${highlight(s.name)}</span></a>`;
  const desc = s => s.description ? `<p class="desc">${highlight(s.description)}</p>` : '<p class="desc none">No description on GitHub.</p>';
  const why = s => { const k = Stars.result.hiddenMatch(s); return k ? `<p class="why">Matches the keyword <q>${highlight(k)}</q></p>` : ''; };
  const expander = s => `<button class="exp" data-expand aria-expanded="${open.has(s.id)}" aria-controls="n${s.id}" aria-label="Details for ${esc(s.full_name)}">${icon('chevron')}</button>`;
  const tagBtn = t => `<li><button class="tag" data-tag="${esc(t)}" aria-pressed="${Stars.state.tag === t}">${highlight(t)}</button></li>`;
  const note = s => {
    const n = s.note, site = s.homepage && /^https?:/.test(s.homepage) ? s.homepage : '';
    return `<div class="note" data-note id="n${s.id}"${open.has(s.id) ? '' : ' inert'}><div class="note-clip"><div class="note-in">
      <div class="ours"><h3>Our agent's summary</h3>${n ? `<p class="sum">${highlight(n.summary)}</p>` : '<p class="sum none">The summary for this repository is not written yet.</p>'}
      ${n?.tags.length ? `<h3>Our agent's tags</h3><ul class="tags">${n.tags.map(tagBtn).join('')}</ul>` : ''}</div>
      <div class="theirs"><h3>Topics on GitHub</h3>${s.topics.length ? `<ul class="tags gh">${s.topics.map(tagBtn).join('')}</ul>` : '<p class="none">This repository has no topics on GitHub.</p>'}
      <p class="facts"><span>Starred ${day(s.starred_at)}</span>${s.license && s.license !== 'NOASSERTION' ? `<span>${icon('law', 14)}${esc(s.license)}</span>` : ''}${site ? `<a href="${esc(site)}" target="_blank" rel="noopener">${icon('link', 14)}Website</a>` : ''}</p></div>
    </div></div></div>`;
  };
  const attrs = (s, i) => `data-item data-id="${s.id}" data-i="${i}"`;
  const cls = s => open.has(s.id) ? ' is-open' : '';

  /* ---- expand ---- */
  const hooks = { before: null };            // hooks.before(item, willOpen, apply) may wrap the change in a FLIP
  function apply(it, on) {
    const id = +it.dataset.id; on ? open.add(id) : open.delete(id);
    it.classList.toggle('is-open', on); $('[data-expand]', it).setAttribute('aria-expanded', on);
    $('[data-note]', it).inert = !on;
  }
  function toggle(it, on = !it.classList.contains('is-open')) { hooks.before ? hooks.before(it, on, () => apply(it, on)) : apply(it, on); }
  const closeAll = () => { $$('[data-item].is-open').forEach(x => apply(x, false)); open.clear(); };

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tag]'); if (t) { Stars.toggle('tag', t.dataset.tag); return; }
    if (e.target.closest('[data-clear]')) { Stars.clear(); $('[data-search]').focus(); return; }
    const v = e.target.closest('[data-view]'); if (v) { Stars.set({ view: v.dataset.view }); return; }
    const it = e.target.closest('[data-item]'); if (!it) return;
    if (e.target.closest('[data-expand]')) return toggle(it);
    if (e.target.closest('a,button,[data-note]') || String(getSelection())) return;
    toggle(it);
  });

  /* ---- keyboard: j/k or arrows walk the entries, Enter or Space opens, Escape steps back ---- */
  const focusItem = n => { $('[data-expand]', n).focus({ preventScroll: true, focusVisible: true }); n.scrollIntoView({ block: 'nearest' }); return true; };
  const inOrder = () => $$('[data-item]').filter(x => x.offsetParent).sort((x, y) => x.dataset.i - y.dataset.i);   // columns and folded groups change DOM order
  const go = i => { const n = inOrder().find(x => +x.dataset.i >= i); return !!n && focusItem(n); };
  const step = (it, d) => { const l = inOrder(), n = l[l.indexOf(it) + d]; if (n) focusItem(n); else if (d < 0) $('[data-search]').focus(); };
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = document.activeElement, field = a?.matches('input,select,textarea'), it = a?.closest('[data-item]'), search = $('[data-search]');
    if (a?.closest('[popover],dialog')) return;
    const down = e.key === 'ArrowDown' || (e.key === 'j' && !field), up = e.key === 'ArrowUp' || (e.key === 'k' && !field);
    if (e.key === 'Escape') {
      if (it?.classList.contains('is-open')) toggle(it, false);
      else if (a === search) { if (Stars.state.q) { Stars.set({ q: '' }); } else a.blur(); }
      return;
    }
    if (!down && !up) return;
    if (field && a !== search) return;
    if (!it && a !== search && e.key.startsWith('Arrow')) return;      // plain arrows keep scrolling the page
    if (it) { e.preventDefault(); step(it, down ? 1 : -1); }
    else if (down) { const n = a === search ? inOrder()[0] : inOrder().find(x => x.getBoundingClientRect().bottom > 160); if (n && focusItem(n)) e.preventDefault(); }
  });

  /* ---- search box ---- */
  function bindSearch(input) {
    input.addEventListener('input', () => Stars.set({ q: input.value }));
    Stars.subscribe((r, st) => { if (input.value !== st.q) input.value = st.q; });
    // Enter goes to the first result, so "type, Enter, Enter" opens it.
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); go(0); } });
  }
  const bindViews = () => Stars.subscribe((r, st) => $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === st.view)));

  /* ---- menu: a popover list of single choices ---- */
  function menu(btn, { items, value, pick, end }) {
    const pop = document.createElement('div'); pop.popover = 'auto'; pop.className = 'menu'; pop.setAttribute('role', 'menu'); document.body.append(pop);
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.popoverTargetElement = pop;
    pop.addEventListener('beforetoggle', e => {
      if (e.newState !== 'open') return;
      pop.innerHTML = items().map(o => `<button role="menuitemradio" aria-checked="${o.value === value()}" data-v="${esc(o.value)}">${o.color ? `<i class="dot" style="--c:${o.color}"></i>` : ''}<span>${esc(o.label)}</span>${o.count != null ? `<small>${o.count}</small>` : ''}${icon('check', 14)}</button>`).join('');
    });
    pop.addEventListener('toggle', e => {
      const on = e.newState === 'open'; btn.setAttribute('aria-expanded', on); if (!on) return;
      const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      const below = innerHeight - r.bottom - 12, up = below < Math.min(h, 260) && r.top > below;
      pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, end ? r.right - w : r.left)) + 'px';
      pop.style.top = up ? 'auto' : r.bottom + 6 + 'px'; pop.style.bottom = up ? innerHeight - r.top + 6 + 'px' : 'auto';
      pop.style.maxHeight = Math.min(440, up ? r.top - 14 : below) + 'px';
      ($('[aria-checked="true"]', pop) || pop.firstElementChild)?.focus({ preventScroll: false });
    });
    pop.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { pop.hidePopover(); pick(b.dataset.v); } });
    pop.addEventListener('keydown', e => {
      const l = $$('button', pop), i = l.indexOf(document.activeElement);
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key];
      if (to != null) { e.preventDefault(); l[(to + l.length) % l.length].focus(); }
      else if (e.key.length === 1 && /\S/.test(e.key)) { const n = [...l.slice(i + 1), ...l].find(b => $('span', b).textContent.toLowerCase().startsWith(e.key.toLowerCase())); if (n) { e.preventDefault(); n.focus(); } }
    });
    return pop;
  }
  const langItems = () => [{ value: '', label: 'Any language' }, ...Stars.result.languages.map(l => ({ value: l.name, label: l.name, count: l.count, color: l.color }))];
  const updItems = () => Stars.UPDATED.map(([value, label]) => ({ value, label }));
  const sortItems = () => Stars.SORTS.filter(s => s[0] !== 'match' || Stars.state.q).map(([value, label]) => ({ value, label }));
  const sortName = () => Stars.SORTS.find(s => s[0] === Stars.result.sort)[1];
  const pickSort = v => Stars.set({ sort: v === 'match' ? 'starred' : v });   // while searching, the engine reads "starred" as best match

  /* ---- masonry in real columns: an open card only pushes its own column ---- */
  function masonry(el, items, html, cols, guess, size = 48) {
    el._io?.disconnect(); el.innerHTML = Array.from({ length: cols }, () => '<div class="col"></div>').join('');
    const col = [...el.children]; let i = 0;
    const end = document.createElement('span'); end.setAttribute('aria-hidden', 'true'); end.className = 'end';
    const more = () => {
      const h = col.map(c => c.offsetHeight), out = col.map(() => '');
      for (const s of items.slice(i, i + size)) { const k = h.indexOf(Math.min(...h)); out[k] += html(s, i++); h[k] += guess(s); }
      col.forEach((c, k) => c.insertAdjacentHTML('beforeend', out[k]));
      if (i < items.length) { el.after(end); el._io.observe(end); } else end.remove();
    };
    el._end?.remove(); el._end = end;
    el._io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { el._io.unobserve(end); more(); } }, { rootMargin: '1400px' });
    more();
  }

  /* ---- FLIP: measure, change, play the difference. Reads live rects, so it can be interrupted at any point. ---- */
  function flip(els, change, { ms = 240, ease = EASE, max = 1e4 } = {}) {
    if (calm.matches) return change();
    const near = r => r.bottom > -300 && r.top < innerHeight + 300, was = new Map();
    for (const el of els()) was.set(el, el.getBoundingClientRect());
    for (const el of was.keys()) el._flip?.cancel();
    change();
    const now = els().map(el => [el, el.getBoundingClientRect()]);
    for (const [el, b] of now) {
      const a = was.get(el); if (!a || !(near(a) || near(b))) continue;
      const dx = a.left - b.left, far = Math.abs(a.top - b.top) > max, dy = far ? Math.sign(a.top - b.top) * max : a.top - b.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el._flip = el.animate([{ transform: `translate(${dx}px,${dy}px)`, opacity: far ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: ease });
    }
  }

  const empty = () => `<div class="empty"><h2>No repository matches</h2><p>${Stars.state.q ? `Nothing found for <q>${esc(Stars.state.q)}</q>${Stars.activeFilters.length ? ' with these filters' : ''}.` : 'No repository has this combination of filters.'} Clear everything to start again.</p><button data-clear class="clear-big">${Stars.activeFilters.length ? 'Clear search and filters' : 'Clear search'}</button></div>`;
  const loose = () => Stars.result.loose ? '<p class="loose">No repository has all of these words. The closest ones are first.</p>' : '';
  const toTop = (y = 0) => { if (scrollY > y) scrollTo({ top: y, behavior: 'instant' }); };

  return { calm, EASE, open, $, $$, plural, day, label, kind, avatar, stars, forks, lang, updated, archived, link, desc, why, expander, note, attrs, cls, hooks, apply, toggle, closeAll, go, bindSearch, bindViews, menu, langItems, updItems, sortItems, sortName, pickSort, masonry, flip, empty, loose, toTop, tagBtn };
})();
