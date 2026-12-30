/* Werkstatt: one ruled sheet. Topics are cells down the left, facts sit in cells, and an opened card takes whole cells of the grid. */
(() => {
  if (!window.Kit) return;
  const { $, $$, icon, esc, full } = Kit, S = Stars, rail = $('#rail'), slots = $('.slots'), bar = $('.topbar');
  $('#glass').outerHTML = icon('search', 20);
  ['lang', 'updated', 'sort'].forEach(k => { $(`#s-${k} b`).insertAdjacentHTML('beforeend', icon('chevron')); Kit.menu('m-' + k, Kit.lists[k], v => S.set({ [k]: v })); });
  $('#s-archived').addEventListener('click', () => S.toggle('archived', 'hide'));

  /* The cells are built once, so choosing one only fills it; nothing is redrawn under the pointer. */
  rail.innerHTML = `<button class="cell" type="button" data-t="">All topics<b></b></button>` + S.result.topics.map(t => `<button class="cell" type="button" data-t="${esc(t.name)}" data-topic="${esc(t.name)}">${esc(t.name)}<b></b></button>`).join('');
  rail.addEventListener('click', e => { const c = e.target.closest('.cell'); if (c) S.set({ topic: c.dataset.t }); });

  Kit.start({
    head: () => innerWidth < 960 ? bar.offsetHeight - 55 : bar.offsetHeight + slots.offsetHeight,
    shuffle: true, cards: { closed: 1 },
    entry: (s, b) => `<article class="entry" ${b.attrs}>${b.avatar}
      <div class="main"><div class="title">${b.name}${b.arch}</div><div class="text">${b.desc}${b.why}</div></div>
      <div class="facts">${b.star}${b.fork}<div class="where">${b.lang}${b.date}</div></div>
      ${b.more}${b.note}</article>`,
    note: (s, n) => `<section class="ours"><h2>Our notes</h2><div class="pad">${n.summary}${n.ours}<p class="also">Filed under ${n.topic}</p></div></section>
      <section class="hub"><h2>Topics on GitHub</h2><div class="pad">${n.theirs}${n.site ? `<p class="also">Website ${n.site}</p>` : ''}</div></section>`,
    change: (r, st, changed) => {
      const count = new Map(r.topics.map(t => [t.name, t.count])), sum = r.topics.reduce((a, t) => a + t.count, 0);
      $$('.cell', rail).forEach(c => { const n = c.dataset.t ? count.get(c.dataset.t) : sum, on = c.dataset.t === st.topic; $('b', c).textContent = full(n); c.setAttribute('aria-pressed', on); c.disabled = !n && !on; });
      if (innerWidth < 960 && changed?.includes('topic')) $('[aria-pressed="true"]', rail)?.scrollIntoView({ inline: 'center', block: 'nearest' });
      $('#n').textContent = full(r.items.length); $('#of').textContent = r.items.length === r.total ? 'Repositories' : `Found in ${full(r.total)}`;
      const put = (k, text, on) => { const el = $('#s-' + k); $('b > span', el).textContent = text; el.classList.toggle('is-on', !!on); };
      put('lang', st.lang || 'All', st.lang); put('updated', S.UPDATED.find(u => u[0] === st.updated)?.[1] || 'Any time', st.updated);
      put('archived', st.archived === 'hide' ? 'Hidden' : 'Shown', st.archived === 'hide'); $('#s-archived').setAttribute('aria-pressed', st.archived === 'hide'); put('sort', Kit.sortName());
      const any = S.activeFilters.length; $('#strip').hidden = !any;
      $('#strip').innerHTML = any ? Kit.chips() + '<button class="quiet" type="button" data-clear-all>Clear all</button>' : '';
      $('#loose').hidden = !r.loose;
    },
  });
})();
