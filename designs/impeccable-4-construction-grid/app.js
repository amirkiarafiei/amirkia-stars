/* Construction grid: one square unit sets every size on the page. Rows are one unit high, cards are six by four,
   and anything that opens grows by whole units. Switching view re-snaps the same entries to new cells. */
(() => {
  document.querySelectorAll('[data-ico]').forEach(e => e.innerHTML = Stars.icon(e.dataset.ico, +e.dataset.size || 16));
  const { $, $$, attrs, note, expander, name, desc, why, stars, forks, lang, updated } = Kit, { esc, icon } = Stars;
  $('[data-search]').placeholder = `Search ${Kit.num(Stars.all.length)} repositories`;
  const unit = () => $('.unit').getBoundingClientRect().width;
  $('.sheet').insertAdjacentHTML('beforeend', '<i class="unit" aria-hidden="true"></i>');
  $$('.heads button[data-sort]').forEach(b => b.insertAdjacentHTML('beforeend', icon('chevron', 14)));

  Kit.mount({
    topics: ts => ts.map(t => `<button type="button" class="cell" data-topic="${esc(t.name)}"><span>${esc(t.name)}</span><b data-count></b></button>`).join('') +
      `<button type="button" class="cell all" data-topic="" style="--rest:${(8 - ts.length % 8) % 8}"${ts.length % 8 ? '' : ' hidden'}><span>All topics</span><b data-count></b></button>`,
    item: s => `<article ${attrs(s)}><div class="face">
        <div class="c-name">${name(s)}</div><div class="c-desc">${desc(s)}${why(s)}</div>${lang(s)}${stars(s)}${forks(s)}${updated(s)}${expander(s)}</div>
      ${note(s)}</article>`,
    fit(li) { li.style.removeProperty('--k'); li.style.setProperty('--k', Math.ceil(($('.note-in', li).offsetHeight - 1) / unit())); },
    lock: li => Kit.growDown(li),
    switchView: change => Kit.flip(change, { all: true, dur: 260 }),
    update(r, st) {
      document.documentElement.dataset.sort = r.sort;
      $$('.heads [data-sort]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === r.sort));
      const def = $('.h-def'), q = !!st.q.trim(); def.dataset.sort = q ? 'match' : 'starred'; def.firstChild.data = q ? 'Best match' : 'Recently starred'; def.setAttribute('aria-pressed', def.dataset.sort === r.sort);
    },
  });
})();
