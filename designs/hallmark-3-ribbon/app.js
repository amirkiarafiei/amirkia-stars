/* Ribbon: everything you press sits in one machined bar at the bottom of the screen. Its trays rise out of it. */
(() => {
  if (!window.Kit) return;
  const { $, $$, icon, full } = Kit, S = Stars, dock = $('#dock'), arch = $('#arch'), upd = $('#updated');
  $('#glass').outerHTML = icon('search', 18);
  $('[data-view="list"]').insertAdjacentHTML('afterbegin', icon('list')); $('[data-view="cards"]').insertAdjacentHTML('afterbegin', icon('grid'));
  $$('.part').forEach(b => b.insertAdjacentHTML('beforeend', icon('chevron', 14)));

  /* Grain: one small noise tile, made once. */
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);

  /* The fader runs from no limit to the strictest one. */
  const STEPS = [...S.UPDATED].sort((a, b) => (+b[0] || 1e9) - (+a[0] || 1e9));
  upd.max = STEPS.length - 1;
  upd.addEventListener('input', () => S.set({ updated: STEPS[+upd.value][0] }));
  arch.addEventListener('change', () => S.set({ archived: arch.checked ? 'hide' : 'show' }));
  for (const k of ['topic', 'lang', 'sort']) Kit.menu('m-' + k, Kit.lists[k], v => S.set({ [k]: v }));

  Kit.start({
    dock: () => innerHeight - dock.getBoundingClientRect().top + 8,
    place: (btn, panel) => { const b = dock.getBoundingClientRect(), small = panel.id === 'm-sort' && innerWidth > 640;
      panel.style.bottom = innerHeight - b.top + 8 + 'px'; panel.style.width = small ? '14rem' : b.width + 'px';
      if (small) panel.style.right = document.documentElement.clientWidth - b.right + 'px'; else panel.style.left = b.left + 'px'; },
    shuffle: true, cards: { closed: 2, wide: true },
    entry: (s, b) => `<article class="entry" ${b.attrs}>${b.avatar}
      <div class="main"><div class="title">${b.name}${b.arch}</div><div class="text">${b.desc}${b.why}</div></div>
      <div class="facts">${b.star}<div class="meta">${b.lang}<span class="pair">${b.date}${b.fork}</span></div></div>
      ${b.more}${b.note}</article>`,
    note: (s, n) => `<section class="ours"><h2>Our notes</h2>${n.summary}${n.ours}<p class="also">Filed under ${n.topic}</p></section>
      <section class="hub"><h2>Topics on GitHub</h2>${n.theirs}${n.site ? `<p class="also">Website ${n.site}</p>` : ''}</section>`,
    change: (r, st) => {
      $('#count').textContent = r.items.length === r.total ? full(r.total) : `${full(r.items.length)} of ${full(r.total)}`;
      $('#loose').hidden = !r.loose; arch.checked = st.archived === 'hide';
      $('#chips').innerHTML = Kit.chips({ skip: ['topic', 'lang', 'updated', 'archived'] });
      $('#clear').hidden = !S.activeFilters.length && !st.q;
      const show = (k, text, on) => { const v = $('#v-' + k); v.textContent = text; v.parentElement.classList.toggle('is-on', !!on); };
      show('topic', st.topic || 'All topics', st.topic); show('lang', st.lang || 'All languages', st.lang); show('sort', Kit.sortName());
      const i = Math.max(0, STEPS.findIndex(x => x[0] === st.updated)); upd.value = i; upd.style.setProperty('--at', i / (STEPS.length - 1) * 100 + '%'); upd.setAttribute('aria-valuetext', STEPS[i][1]); show('updated', STEPS[i][1], i);
    },
  });
})();
