/* Ultraviolet: every filter is a pill, and one violet slides from the old choice to the new one. */
(() => {
  if (!window.Kit) return;
  const { $, $$, icon, esc, full } = Kit, S = Stars, arch = $('#arch');
  $('#glass').outerHTML = icon('search'); $('.sort').insertAdjacentHTML('beforeend', icon('chevron', 14));

  /* Each group is drawn twice. The violet copy is clipped to the chosen pill, so moving the clip moves the colour. */
  const groups = {};
  function group(key, list) {
    const box = $('#p-' + key); box.innerHTML = '<div class="pills__off"></div><div class="pills__on" aria-hidden="true"></div>';
    const [off, on] = box.children;
    const inner = x => (x.color ? `<i class="dot" style="--dot:${x.color}"></i>` : '') + esc(x.label) + (x.count == null ? '' : ` <span class="n">${full(x.count)}</span>`) + (x.menu ? icon('chevron', 12) : '');
    const draw = () => {
      const all = list(), at = off.contains(document.activeElement) ? [...off.children].indexOf(document.activeElement) : -1;
      off.innerHTML = all.map(x => `<button class="pill" type="button" ${x.menu ? 'data-more' : `data-key="${key}" data-value="${esc(x.value)}"`} ${key === 'topic' && x.value ? `data-topic="${esc(x.value)}"` : ''} aria-pressed="${x.on}" ${x.count === 0 && !x.on ? 'disabled' : ''}>${inner(x)}</button>`).join('');
      on.innerHTML = all.map(x => `<span class="pill">${inner(x)}</span>`).join('');
      if (at >= 0) off.children[at]?.focus({ preventScroll: true });
      move();
    };
    const move = () => { const b = $('[aria-pressed="true"]', off); if (!b) return;
      on.style.clipPath = `inset(${b.offsetTop}px ${off.offsetWidth - b.offsetLeft - b.offsetWidth}px ${off.offsetHeight - b.offsetTop - b.offsetHeight}px ${b.offsetLeft}px round 999px)`; };
    groups[key] = { draw, move, box };
  }
  const totals = new Map(); for (const s of S.all) if (s.language) totals.set(s.language, (totals.get(s.language) || 0) + 1);
  const common = [...totals].sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0]);
  group('topic', () => Kit.lists.topic().map((x, i) => i ? x : { ...x, label: 'All topics' }));
  group('lang', () => {
    const has = new Map(S.result.languages.map(l => [l.name, l])), colour = n => S.all.find(s => s.language === n).langColor, rest = S.state.lang && !common.includes(S.state.lang);
    return [{ value: '', label: 'All', on: !S.state.lang }, ...common.map(n => ({ value: n, label: n, count: has.get(n)?.count || 0, color: colour(n), on: S.state.lang === n })),
      { menu: true, label: rest ? S.state.lang : 'More', color: rest ? colour(S.state.lang) : '', on: rest }];
  });
  group('updated', Kit.lists.updated);

  /* The rest of the languages live in a menu opened from the last pill, which is redrawn with its group. */
  const lm = $('#m-lang');
  const more = () => Kit.lists.lang().slice(1).filter(x => !common.includes(x.value));
  lm.addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) { lm.hidePopover(); S.toggle('lang', b.dataset.v); $('[data-more]').focus({ preventScroll: true }); } });
  lm.addEventListener('keydown', e => { const all = $$('.opt', lm), i = all.indexOf(document.activeElement), to = e.key === 'ArrowDown' ? all[i + 1] || all[0] : e.key === 'ArrowUp' ? all[i - 1] || all.at(-1) : null; if (to) { e.preventDefault(); to.focus(); } });
  document.addEventListener('click', e => {
    const p = e.target.closest('.pill[data-key]'); if (p) return S.set({ [p.dataset.key]: p.dataset.value });
    const m = e.target.closest('[data-more]'); if (!m) return;
    $('[data-list]', lm).innerHTML = more().map(x => `<button class="opt" type="button" data-v="${esc(x.value)}" aria-pressed="${x.on}"><i class="dot" style="--dot:${x.color}"></i><span class="opt__t">${esc(x.label)}</span><span class="opt__n">${full(x.count)}</span></button>`).join('') || '<p class="loose">No other language in these results.</p>';
    lm.showPopover(); if (innerWidth >= 640) { const b = m.getBoundingClientRect(), up = b.top > innerHeight / 2; lm.style.left = Math.min(b.left, innerWidth - 268) + 'px'; lm.style.maxHeight = (up ? b.top : innerHeight - b.bottom) - 24 + 'px'; lm.style.top = up ? b.top - 6 - lm.offsetHeight + 'px' : b.bottom + 6 + 'px'; } else lm.style.cssText = '';
    ($('.opt[aria-pressed="true"]', lm) || $('.opt', lm))?.focus();
  });
  Kit.menu('m-sort', Kit.lists.sort, v => S.set({ sort: v }));
  arch.addEventListener('change', () => S.set({ archived: arch.checked ? 'hide' : 'show' }));

  Kit.start({
    head: () => innerWidth < 960 ? 64 : 72,
    shuffle: true, cards: { closed: 25 },
    entry: (s, b) => `<article class="entry" ${b.attrs}>${b.avatar}
      <div class="main">${b.name}${b.arch}${b.desc}${b.why}</div>
      <div class="side side--mid">${b.lang}${b.date}</div><div class="side side--num">${b.star}${b.fork}</div>
      ${b.more}${b.note}</article>`,
    note: (s, n) => `<section><h3>Our notes</h3>${n.summary}${n.ours}<p class="also">Filed under ${n.topic}</p></section>
      <section><h3>Topics on GitHub</h3>${n.theirs}${n.site ? `<p class="also">Website ${n.site}</p>` : ''}</section>`,
    change: (r, st, changed) => {
      $('#n').textContent = full(r.items.length); $('#of').textContent = r.items.length === r.total ? 'repositories' : `of ${full(r.total)}`;
      $('#loose').hidden = !r.loose; arch.checked = st.archived === 'hide'; $('#sortname').textContent = Kit.sortName();
      const c = Kit.chips({ skip: ['topic', 'lang', 'updated', 'archived'] }), any = S.activeFilters.length;
      $('#chips').innerHTML = c + (any ? '<button class="quiet" type="button" data-clear-all>Clear all</button>' : '');
      if (!changed || changed.some(k => k !== 'view' && k !== 'sort')) for (const k in groups) groups[k].draw();
      if (!changed) requestAnimationFrame(() => requestAnimationFrame(() => $$('.pills').forEach(p => p.classList.add('is-ready'))));
      if (innerWidth < 960 && changed?.includes('topic')) $('#p-topic [aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: Kit.still.matches ? 'auto' : 'smooth' });
    },
    resize: () => { for (const k in groups) groups[k].move(); },
  });
})();
