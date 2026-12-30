(() => {
  const K = Kit, { $, $$ } = K, { esc, icon } = Stars;
  const input = $('[data-search]'), list = $('#list'), tokens = $('#tokens'), comp = $('#comp'), hint = $('#hint');
  $('#glass').innerHTML = icon('search', 26); $('#wipe').innerHTML = icon('x', 20);
  $('[data-view=list]').innerHTML = icon('list') + '<span class="vh">List</span>'; $('[data-view=cards]').innerHTML = icon('grid') + '<span class="vh">Cards</span>';

  /* ---- facets: built once, then only counts change, so nothing jumps while typing ---- */
  const topLangs = Stars.result.languages.length > 7 ? Stars.result.languages.slice(0, 7) : [...new Map(Stars.all.filter(s => s.language).map(s => [s.language, { name: s.language, color: s.langColor }])).values()].slice(0, 7);
  const chip = (k, v, label, color, extra = '') => `<li><button class="chip ${extra}" data-k="${k}" data-v="${esc(v)}"${k === 'topic' ? ` data-topic="${esc(v)}"` : ''}>${color ? `<i class="dot" style="--c:${color}"></i>` : ''}<span>${esc(label)}</span>${k === 'topic' || k === 'lang' ? '<small></small>' : ''}</button></li>`;
  const row = (t, html) => `<div class="row"><h2>${t}</h2><ul>${html}</ul></div>`;
  $('#facets').innerHTML =
    row('Topic', Stars.result.topics.map(t => chip('topic', t.name, t.name)).join('')) +
    row('Language', topLangs.map(l => chip('lang', l.name, l.name, l.color)).join('') + `<li><button class="chip" id="morelang"><span>All languages</span>${icon('chevron', 14)}</button></li>`) +
    row('Updated', Stars.UPDATED.slice(1).map(u => chip('updated', u[0], u[1])).join('') + chip('archived', 'hide', 'Hide archived', '', 'gap'));
  K.menu($('#morelang'), { items: K.langItems, value: () => Stars.state.lang, pick: v => fly('lang', v, $('#morelang'), () => Stars.set({ lang: v })) });
  K.menu($('#sort'), { items: K.sortItems, value: () => Stars.result.sort, pick: K.pickSort, end: true });

  /* ---- signature: a filter travels between its chip and the search line ---- */
  const chipOf = (k, v) => $$('.chip').find(c => c.dataset.k === k && c.dataset.v === v);
  function travel(el, a, b) {   // el is already at b; play it in from a
    if (K.calm.matches || !a.width || !b.width) return;
    el.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.height / b.height})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 240, easing: K.EASE });
  }
  function fly(k, v, src, change) {
    const a = src.getBoundingClientRect(); change();
    const t = $(`.token[data-k="${k}"]`, tokens); if (t && v) travel(t, a, t.getBoundingClientRect());
  }
  function land(tokenEl, k, v) {
    const a = tokenEl.getBoundingClientRect(), ghost = tokenEl.cloneNode(true); Stars.set({ [k]: Stars.DEFAULTS[k] });
    const c = chipOf(k, v); if (!c || K.calm.matches) return; const b = c.getBoundingClientRect(); if (b.bottom < 0) return;
    ghost.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;margin:0;z-index:9;pointer-events:none;transform-origin:0 0`; ghost.inert = true; document.body.append(ghost);
    ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.height / a.height})`, opacity: .15 }], { duration: 220, easing: K.EASE }).finished.finally(() => ghost.remove());
  }
  const press = (k, v, src) => {
    if (Stars.state[k] === v) land($(`.token[data-k="${k}"]`, tokens), k, v); else fly(k, v, src, () => Stars.set({ [k]: v }));
  };
  $('#facets').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k, b.dataset.v, b); });
  tokens.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const t = b.closest('.token'); land(t, t.dataset.k, t.dataset.v); input.focus(); });

  /* ---- completions: the last word you type can become a filter ---- */
  const tagCount = new Map(); Stars.all.forEach(s => new Set([...s.topics, ...(s.note?.tags || [])]).forEach(t => tagCount.set(t, (tagCount.get(t) || 0) + 1)));
  const tagList = [...tagCount].filter(t => t[1] > 1).sort((a, b) => b[1] - a[1]);
  let found = [], dismissed = false;
  function complete() {
    const last = (input.value.match(/\S+$/)?.[0] || '').toLowerCase(), st = Stars.state; if (last.length < 2 || dismissed) return [];
    const starts = t => t.toLowerCase().split(/[\s,-]+/).some(w => w.startsWith(last));
    const L = Stars.result.languages.concat(topLangs).filter((l, i, a) => a.findIndex(x => x.name === l.name) === i && l.name.toLowerCase().startsWith(last)).slice(0, 2).map(l => ['lang', l.name, l.name, l.color]);
    const T = Stars.result.topics.filter(t => t.name !== 'Others' && starts(t.name)).slice(0, 2).map(t => ['topic', t.name, t.name]);
    const U = 'updated recently last'.split(' ').some(w => w.startsWith(last)) ? Stars.UPDATED.slice(1).map(u => ['updated', u[0], u[1]]) : [];
    const A = 'archived'.startsWith(last) && last.length > 2 ? [['archived', 'hide', 'Hide archived']] : [];
    const G = tagList.filter(t => t[0].toLowerCase().startsWith(last)).slice(0, 4).map(t => ['tag', t[0], t[0]]);
    return [...L, ...T, ...A, ...U, ...G].filter(c => st[c[0]] !== c[1]).slice(0, 6);
  }
  const take = (c, src) => fly(c[0], c[1], src, () => Stars.set({ [c[0]]: c[1], q: input.value.replace(/\S+$/, '').trimEnd() }));
  comp.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { take(found[b.dataset.n], b); input.focus(); } });
  input.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey && found.length && input.selectionStart === input.value.length) { e.preventDefault(); take(found[0], $('button', comp)); }
    else if (e.key === 'Escape' && found.length) { e.preventDefault(); dismissed = true; suggest(); }
    else if (e.key === 'Backspace' && !input.value) { const t = tokens.lastElementChild; if (t) land(t, t.dataset.k, t.dataset.v); }
  });
  input.addEventListener('input', () => { dismissed = false; });
  function suggest() {
    found = complete(); hint.hidden = found.length > 0;
    comp.innerHTML = found.map((c, i) => `<li><button class="comp" data-n="${i}" tabindex="-1"><em>${K.kind[c[0]]}</em>${c[3] ? `<i class="dot" style="--c:${c[3]}"></i>` : ''}<b>${esc(c[2])}</b>${i ? '' : '<kbd>Tab</kbd>'}</button></li>`).join('');
    hint.textContent = Stars.state.q ? 'Press Enter to go to the first result.' : innerWidth < 640 ? 'Type what it does, or its name.' : 'Type what it does or what it is called. Filters join the line above.';
  }
  $('.slab').addEventListener('mousedown', e => { if (!e.target.closest('button,input')) { e.preventDefault(); input.focus(); } });

  /* ---- entries ---- */
  const rowHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)}><div class="head">${K.avatar(s)}<h2 class="h">${K.link(s)}</h2><div class="meta">${K.archived(s)}${K.lang(s)}${K.forks(s)}${K.updated(s)}${K.stars(s)}</div>${K.expander(s)}<div class="say">${K.desc(s)}${K.why(s)}</div></div>${K.note(s)}</article>`;
  const cardHtml = (s, i) => `<article class="item${K.cls(s)}" ${K.attrs(s, i)}><div class="head"><div class="top">${K.avatar(s, 32)}<h2 class="h">${K.link(s)}</h2>${K.expander(s)}</div>${K.desc(s)}${K.why(s)}<div class="meta">${K.stars(s)}${K.lang(s)}${K.forks(s)}${K.updated(s)}${K.archived(s)}</div></div>${K.note(s)}</article>`;
  const cols = () => getComputedStyle(list).gridTemplateColumns.split(' ').length;
  K.hooks.before = (it, on, apply) => {
    if (Stars.state.view !== 'cards') return apply();
    const top = it.getBoundingClientRect().top;
    K.flip(() => $$('.item', list), () => {
      $$('.item.is-open', list).forEach(o => { if (o !== it) { K.apply(o, false); o.style.gridRow = ''; } });
      apply(); it.style.gridRow = on ? Math.floor(it.dataset.i / cols()) + 1 : '';
      scrollBy({ top: it.getBoundingClientRect().top - top, behavior: 'instant' });
    });
  };
  addEventListener('resize', () => { const o = $('.cards .is-open'); if (o) o.style.gridRow = Math.floor(o.dataset.i / cols()) + 1; });

  K.bindSearch(input); K.bindViews();
  Stars.subscribe((r, st, changed) => {
    const act = Stars.activeFilters, only = changed && changed.every(k => k === 'view');
    if (!only) {
      tokens.innerHTML = act.map(f => `<li class="token" data-k="${f.key}" data-v="${esc(f.value)}"><span>${esc(K.label[f.key](f.value))}</span><button aria-label="Remove ${esc(K.kind[f.key])} filter">${icon('x')}</button></li>`).join('');
      input.placeholder = act.length ? 'and…' : innerWidth < 640 ? 'Search repositories' : `Search ${r.total.toLocaleString('en-US')} repositories`;
      $('#wipe').hidden = !(st.q || act.length);
      const n = { topic: new Map(r.topics.map(t => [t.name, t.count])), lang: new Map(r.languages.map(t => [t.name, t.count])) };
      $$('.chip[data-k]').forEach(c => { const { k, v } = c.dataset, m = n[k]; c.setAttribute('aria-pressed', st[k] === v); if (m) { const x = m.get(v) || 0; $('small', c).textContent = x; c.classList.toggle('zero', !x); } });
      suggest();
      $('#count').textContent = r.items.length === r.total ? K.plural(r.total, 'repository', 'repositories') : `${r.items.length.toLocaleString('en-US')} of ${K.plural(r.total, 'repository', 'repositories')}`;
      $('#sort').innerHTML = icon('sort') + K.sortName();
    }
    if (st.view === 'cards') K.closeAll();
    list.className = r.items.length ? st.view : '';
    if (!r.items.length) { list._io?.disconnect(); list.innerHTML = K.empty(); }
    else Stars.paint(list, r.items, st.view === 'cards' ? cardHtml : rowHtml);
    $('.loose')?.remove(); if (r.loose) list.insertAdjacentHTML('beforebegin', K.loose());
    if (changed) K.toTop();
  });
  if (matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true });
})();
