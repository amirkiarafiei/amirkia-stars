/* Dose: a pill organiser of topics. Choosing one lifts its lid, and every slip carries a tab in its topic's plastic. */
(() => {
  if (!window.Kit) return;
  const { $, $$, icon, esc, full } = Kit, S = Stars, org = $('#org'), arch = $('#arch'), bar = $('.bar'), upd = $('#k-updated');
  const TINTS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], names = S.result.topics.map(t => t.name);
  const tint = topic => `--t: var(--p-${TINTS[Math.max(0, names.indexOf(topic)) % 7]})`;
  $('#glass').outerHTML = icon('search', 18);
  ['lang', 'sort'].forEach(k => { $('#k-' + k).insertAdjacentHTML('beforeend', icon('chevron', 14)); Kit.menu('m-' + k, Kit.lists[k], v => S.set({ [k]: v })); });

  org.style.setProperty('--n', Math.ceil(names.length / 2));
  org.innerHTML = names.map(n => `<button class="bay" type="button" data-topic="${esc(n)}" style="${tint(n)}"><span class="t">${esc(n)}</span><span class="n"></span><i class="lid"></i></button>`).join('');
  org.addEventListener('click', e => { const b = e.target.closest('.bay'); if (b) S.toggle('topic', b.dataset.topic); });
  upd.innerHTML = S.UPDATED.map(([v, t]) => `<button class="key" type="button" data-u="${v}">${esc(t)}</button>`).join('');
  upd.addEventListener('click', e => { const b = e.target.closest('.key'); if (b) S.set({ updated: b.dataset.u }); });
  arch.addEventListener('change', () => S.set({ archived: arch.checked ? 'hide' : 'show' }));

  Kit.start({
    head: () => bar.offsetHeight + parseFloat(getComputedStyle(bar).top), lead: 72,
    shuffle: true, cards: { closed: 31 },
    entry: (s, b) => `<article class="entry" ${b.attrs} style="${tint(s.topic)}"><div class="tab">${b.avatar}</div>
      <div class="main">${b.name}${b.arch}${b.desc}${b.why}</div>
      <span class="topic">${esc(s.topic)}</span>
      <div class="side side--mid">${b.lang}${b.date}</div><div class="side side--num">${b.star}${b.fork}</div>
      ${b.more}${b.note}</article>`,
    note: (s, n) => `<section class="ours"><h2>Our notes</h2>${n.summary}${n.ours}<p class="also">Filed under ${n.topic}</p></section>
      <section class="hub"><h2>Topics on GitHub</h2>${n.theirs}${n.site ? `<p class="also">Website ${n.site}</p>` : ''}</section>`,
    change: (r, st, changed) => {
      const by = new Map(r.topics.map(t => [t.name, t.count]));
      $$('.bay', org).forEach(b => { const n = by.get(b.dataset.topic), on = b.dataset.topic === st.topic; $('.n', b).textContent = full(n); b.setAttribute('aria-pressed', on); b.disabled = !n && !on; });
      if (innerWidth < 960 && changed?.includes('topic')) $('[aria-pressed="true"]', org)?.scrollIntoView({ inline: 'center', block: 'nearest' });
      $$('.key', upd).forEach(b => b.setAttribute('aria-pressed', b.dataset.u === st.updated));
      $('#k-lang span').textContent = st.lang || 'All languages'; $('#k-lang').classList.toggle('is-on', !!st.lang); $('#k-sort span').textContent = Kit.sortName();
      $('#count').textContent = Kit.count(r); $('#loose').hidden = !r.loose; arch.checked = st.archived === 'hide';
      const any = S.activeFilters.length; $('#chips').hidden = !any; $('#chips').innerHTML = any ? Kit.chips() + '<button class="quiet" type="button" data-clear-all>Clear all</button>' : '';
    },
  });
})();
