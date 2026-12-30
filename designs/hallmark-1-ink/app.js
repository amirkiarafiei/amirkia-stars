/* Ink: a table whose head filters. When a filter or a sort changes, the rows that stay slide to their new places. */
(() => {
  if (!window.Kit) return;
  const { $, $$, icon, esc } = Kit, bar = $('.bar'), arch = $('#arch'), head = $('#head');
  $('#glass').outerHTML = icon('search');
  $$('[popovertarget], [data-sort]', head).forEach(b => b.insertAdjacentHTML('beforeend', b.dataset.sort ? `<span class="down">${icon('chevron', 14)}</span>` : icon('chevron', 14)));
  $('.sort').insertAdjacentHTML('beforeend', icon('chevron', 14));
  for (const k of ['topic', 'lang', 'updated', 'sort']) Kit.menu('m-' + k, Kit.lists[k], v => Stars.set({ [k]: v }));
  head.addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (b) Stars.toggle('sort', b.dataset.sort); });
  arch.addEventListener('change', () => Stars.set({ archived: arch.checked ? 'hide' : 'show' }));

  Kit.start({
    head: () => bar.offsetHeight + parseFloat(getComputedStyle(bar).top),
    shuffle: true, cards: { closed: 31 },
    entry: (s, b) => `<article class="entry" ${b.attrs}>
      <div class="c-name">${b.avatar}<div>${b.name}${b.arch}</div></div>
      <div class="c-desc">${b.desc}${b.why}</div>
      <span class="topic">${esc(s.topic)}</span>
      <div class="facts">${b.lang}${b.date}${b.star}${b.fork}</div>
      ${b.more}${b.note}</article>`,
    note: (s, n) => `<section><h2>Our notes</h2>${n.summary}${n.ours}<p class="also">Filed under ${n.topic}</p></section>
      <section><h2>Topics on GitHub</h2>${n.theirs}${n.site ? `<p class="also">Website ${n.site}</p>` : ''}</section>`,
    change: (r, st) => {
      $('#count').textContent = Kit.count(r); $('#loose').hidden = !r.loose;
      const c = Kit.chips(); $('#chips').innerHTML = c + (c ? '<button class="quiet" type="button" data-clear-all>Clear all</button>' : '');
      $('#sortname').textContent = Kit.sortName(); arch.checked = st.archived === 'hide'; head.dataset.for = st.view;
      $$('[data-key]', head).forEach(b => b.classList.toggle('is-on', !!st[b.dataset.key]));
      $$('[data-sort]', head).forEach(b => { b.classList.toggle('is-on', r.sort === b.dataset.sort); b.setAttribute('aria-pressed', r.sort === b.dataset.sort); });
    },
  });
})();
