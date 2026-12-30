/* Behaviour shared by the page: filter wiring, expand in place, keyboard, FLIP. No visual decisions here. */
(() => {
  const { esc, icon } = Stars;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = new Map(Stars.all.map(s => [String(s.id), s]));
  const open = new Set();
  const EASE = 'cubic-bezier(.16,1,.3,1)';
  const num = n => n.toLocaleString('en-US');
  let list, opts, running = [];

  const tagBtn = (t, kind) => `<button type="button" class="tag ${kind}" data-tag="${esc(t)}" aria-pressed="${Stars.state.tag === t}" title="Show every repository tagged ${esc(t)}">${Stars.highlight(t)}</button>`;
  const noteInner = s => {
    const n = s.note;
    return `<section class="ours"><h4>Agent's summary</h4>${n
      ? `<p class="summary">${Stars.highlight(n.summary)}</p><h4>Agent's tags</h4><div class="tags">${n.tags.map(t => tagBtn(t, 'our')).join('')}</div>`
      : `<p class="summary pending">The agent has not written a summary for this repository yet.</p>`}</section>
    <section class="theirs"><h4>GitHub topics</h4>${s.topics.length
      ? `<div class="tags">${s.topics.map(t => tagBtn(t, 'gh')).join('')}</div>`
      : `<p class="none">The owner has not set any topics.</p>`}${s.homepage || s.license
      ? `<p class="extra">${s.homepage && /^https?:/.test(s.homepage) ? `<a href="${esc(s.homepage)}" target="_blank" rel="noopener">${icon('link', 14)}Website</a>` : ''}${s.license && s.license !== 'NOASSERTION' ? `<span>${icon('law', 14)}${esc(s.license)}</span>` : ''}</p>` : ''}</section>`;
  };

  const Kit = {
    $, $$, calm, open, EASE, num, byId,
    get list() { return list; },
    attrs: (s, cls = '') => `data-item data-id="${s.id}" class="item ${cls}${open.has(String(s.id)) ? ' open' : ''}${s.archived ? ' is-archived' : ''}"`,
    note: s => `<div class="note" data-note><div class="note-in">${open.has(String(s.id)) ? noteInner(s) : ''}</div></div>`,
    expander: s => `<button type="button" class="exp" data-expand aria-expanded="${open.has(String(s.id))}" aria-label="Notes for ${esc(s.name)}">${icon('chevron')}</button>`,
    name: s => `<h3 class="name"><a href="${esc(s.url)}" target="_blank" rel="noopener"><span class="owner">${Stars.highlight(s.owner)}<i>/</i></span><span class="repo">${Stars.highlight(s.name)}</span></a>${s.archived ? `<span class="badge">${icon('archive', 12)}Archived</span>` : ''}</h3>`,
    desc: s => `<p class="desc">${s.description ? Stars.highlight(s.description) : '<span class="none">No description on GitHub.</span>'}</p>`,
    why: s => { const k = Stars.result.hiddenMatch(s); return k ? `<p class="why">Matched the keyword <b>${Stars.highlight(k)}</b></p>` : ''; },
    stars: s => `<span class="f stars" title="${num(s.stars)} stars">${icon('star')}<b>${s.starsText}</b><span class="sr"> stars</span></span>`,
    forks: s => `<span class="f forks" title="${num(s.forks)} forks">${icon('fork')}<b>${s.forksText}</b><span class="sr"> forks</span></span>`,
    lang: s => `<span class="f lang">${s.language ? `<i class="dot" style="background:${s.langColor}"></i>${esc(s.language)}` : '<span class="none">No language</span>'}</span>`,
    updated: s => `<span class="f updated"><span class="sr">Updated </span><time datetime="${s.updated_at}" title="Last updated ${s.updated_at.slice(0, 10)}">${s.updatedText}</time></span>`,

    /** Move entries from where they are to where `mutate` puts them. Only what is near the viewport animates. Interruptible. */
    flip(mutate, { dur = 230, grow = null, enter = null, reach = 1, all = false } = {}) {
      if (calm.matches) { mutate(); return; }
      const H = innerHeight, before = new Map();
      for (const n of $$('[data-item]', list)) { const r = n.getBoundingClientRect(); if (r.bottom > -H * reach && r.top < H * (1 + reach)) before.set(n.dataset.id, r); }
      running.forEach(a => a.cancel()); running = [];
      mutate();
      const jobs = [];
      for (const n of $$('[data-item]', list)) {
        const r = n.getBoundingClientRect(), b = before.get(n.dataset.id);
        if (r.top > H * 2) { if (!b) break; }
        const seen = r.bottom > 0 && r.top < H, was = b && b.bottom > 0 && b.top < H;
        if (!seen && !was) continue;
        if (!b) { if (enter && seen) jobs.push([n, enter(n, r), dur]); continue; }
        const dx = b.left - r.left, dy = b.top - r.top;
        if (n === grow || all) {
          const w = Math.max(0, r.width - b.width), h = Math.max(0, r.height - b.height), left = Math.max(0, dx), rest = Math.max(0, w - left);
          jobs.push([n, [{ clipPath: `inset(0 ${rest}px ${h}px ${left}px)`, transform: `translate(${dx - left}px,${dy}px)` }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], dur, all ? 0 : 3]);
        } else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) jobs.push([n, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], dur]);
      }
      for (const [n, frames, d, z] of jobs) {
        if (z) n.style.zIndex = z;
        const a = n.animate(frames, { duration: d, easing: EASE }); running.push(a);
        a.onfinish = a.oncancel = () => { if (z) n.style.zIndex = ''; };
      }
    },

    cols: () => getComputedStyle(list).gridTemplateColumns.split(' ').length,
    /** Pin an open card to the cell it was in and give it whole cells, so the rest of the grid flows around it without holes. */
    lock(li, span) {
      const cs = getComputedStyle(list), N = Kit.cols(), i = $$('[data-item]', list).indexOf(li), S = Math.min(span(N), N);
      const rowH = parseFloat(cs.gridAutoRows), gap = parseFloat(cs.rowGap) || 0;
      li.style.setProperty('--span', S); li.style.gridColumn = `${Math.min(i % N, N - S) + 1} / span ${S}`; li.style.gridRow = 'auto'; li.style.height = 'max-content';
      const h = li.offsetHeight; li.style.height = '';
      li.style.gridRow = `${Math.floor(i / N) + 1} / span ${Math.ceil((h + gap - 1) / (rowH + gap))}`;
    },
    /** Keep the card in its column and let it grow down in whole row units. */
    growDown(li) {
      const cs = getComputedStyle(list), rowH = parseFloat(cs.gridAutoRows), pad = parseFloat(cs.getPropertyValue('--card-gap')) || 0;
      li.style.height = 'max-content'; const h = li.offsetHeight; li.style.height = '';
      li.style.gridRow = `span ${Math.ceil((h + pad - 1) / rowH)}`;
    },
    unlock(li) { li.style.gridColumn = li.style.gridRow = li.style.height = ''; },

    toggle(li, want = !open.has(li.dataset.id)) {
      const cards = Stars.state.view === 'cards';
      const put = (n, on) => {
        const id = n.dataset.id; on ? open.add(id) : open.delete(id);
        if (on) $('.note-in', n).innerHTML = noteInner(byId.get(id));
        n.classList.toggle('open', on); $('[data-expand]', n).setAttribute('aria-expanded', on);
      };
      if (!cards) { put(li, want); if (want) opts.fit?.(li); return; }
      Kit.flip(() => {
        for (const o of $$('[data-item].open', list)) if (o !== li) { put(o, false); Kit.unlock(o); }
        put(li, want); want ? opts.lock?.(li) : Kit.unlock(li);
      }, { grow: want ? li : null, dur: want ? 250 : 180 });
      opts.onCard?.(li, want);
      const r = li.getBoundingClientRect(), top = parseFloat(getComputedStyle(li).scrollMarginTop) || 0;
      if (want && (r.top < top || r.bottom > innerHeight)) scrollBy({ top: r.top < top || r.height > innerHeight - top ? r.top - top : r.bottom - innerHeight + 16, behavior: calm.matches ? 'auto' : 'smooth' });
    },

    paint() { Stars.paint(list, Stars.result.items, opts.item); $$('[data-item].open', list).forEach(n => Stars.state.view === 'cards' ? opts.lock?.(n) : opts.fit?.(n)); },

    mount(o) {
      opts = o; list = $('#list');
      const search = $('[data-search]'), empty = $('#empty');
      const topicsEl = $('[data-topics]');
      topicsEl.innerHTML = o.topics(Stars.result.topics);
      search.addEventListener('input', () => Stars.set({ q: search.value, ...(!search.value.trim() && Stars.state.sort === 'match' ? { sort: 'starred', dir: '' } : {}) }));
      document.addEventListener('click', e => {
        const t = e.target, hit = s => t.closest(s);
        let b;
        if (b = hit('[data-view]')) return Stars.set({ view: b.dataset.view });
        if (b = hit('[data-topic]')) return b.dataset.topic ? Stars.toggle('topic', b.dataset.topic) : Stars.set({ topic: '' });
        if (b = hit('[data-tag]')) return Stars.toggle('tag', b.dataset.tag);
        if (b = hit('[data-lang]')) return Stars.toggle('lang', b.dataset.lang);
        if (b = hit('[data-updated]')) return Stars.set({ updated: b.dataset.updated });
        if (b = hit('button[data-sort]')) { // same heading again reverses the order
          const k = b.dataset.sort, st = Stars.state, natural = k === 'starred' && st.q.trim() ? 'desc' : '';
          return Stars.set({ sort: k, dir: k !== 'match' && k === Stars.result.sort && st.dir !== 'asc' ? 'asc' : natural });
        }
        if (hit('[data-archived]')) return Stars.set({ archived: Stars.state.archived === 'hide' ? 'show' : 'hide' });
        if (hit('[data-clear-tag]')) return Stars.set({ tag: '' });
        if (hit('[data-clear]')) { Stars.clear(); if (hit('#empty')) search.focus(); return; }
        const li = hit('[data-item]');
        if (li && !hit('a, input, select') && (hit('[data-expand]') || (!hit('[data-note]') && !String(getSelection())))) Kit.toggle(li);
      });
      $$('select[data-select]').forEach(s => s.addEventListener('change', () => Stars.set({ [s.dataset.select]: s.value })));
      let was = innerWidth; addEventListener('resize', () => { if (innerWidth === was) return; was = innerWidth; $$('[data-item].open', list).forEach(n => { if (Stars.state.view !== 'cards') return opts.fit?.(n); Kit.unlock(n); opts.lock?.(n); }); });

      Stars.subscribe((r, st, changed) => {
        document.documentElement.dataset.mode = st.view;
        $$('[data-view]').forEach(b => b.tagName === 'BUTTON' && b.setAttribute('aria-pressed', b.dataset.view === st.view));
        if (search.value !== st.q) search.value = st.q;
        for (const t of r.topics) { const el = $(`[data-topic="${CSS.escape(t.name)}"]`, topicsEl); if (!el) continue;
          el.setAttribute('aria-pressed', st.topic === t.name); el.classList.toggle('zero', !t.count); $$('[data-count]', el).forEach(c => c.textContent = num(t.count)); }
        const allBtn = $('[data-topic=""]', topicsEl); if (allBtn) { allBtn.setAttribute('aria-pressed', !st.topic); $$('[data-count]', allBtn).forEach(c => c.textContent = num(r.topics.reduce((a, t) => a + t.count, 0))); }
        const langs = r.languages.some(l => l.name === st.lang) || !st.lang ? r.languages : [{ name: st.lang, count: 0 }, ...r.languages];
        const fill = (k, html, v) => $$(`select[data-select="${k}"]`).forEach(s => { s.innerHTML = html; s.value = v; s.classList.toggle('on', k !== 'sort' && !!v); });
        fill('lang', `<option value="">${o.words?.lang || 'All languages'}</option>` + langs.map(l => `<option value="${esc(l.name)}">${esc(l.name)} (${num(l.count)})</option>`).join(''), st.lang);
        fill('updated', Stars.UPDATED.map(([v, t]) => `<option value="${v}">${v ? 'Updated: ' + t.toLowerCase() : o.words?.updated || 'Updated any time'}</option>`).join(''), st.updated);
        Kit.sorts = Stars.SORTS.filter(([k]) => st.q.trim() ? k !== 'starred' : k !== 'match');
        fill('sort', Kit.sorts.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''), Kit.sorts.some(([k]) => k === r.sort) ? r.sort : 'starred');
        $$('[data-archived]').forEach(b => b.setAttribute('aria-pressed', st.archived === 'hide'));
        const q = st.q.trim(), n = r.items.length;
        $$('[data-status]').forEach(el => el.textContent = !n ? 'No repositories' : r.loose ? `No repository has every word. Showing the ${num(n)} closest.` : q || Stars.activeFilters.length ? `${num(n)} of ${num(r.total)} repositories` : `${num(n)} repositories`);
        $$('[data-clear-tag]').forEach(b => { b.hidden = !st.tag; b.innerHTML = `${icon('tag', 14)}<span>${esc(st.tag)}</span>${icon('x', 14)}<span class="sr">Remove this tag filter</span>`; });
        $$('[data-clear]').forEach(b => { if (!b.closest('#empty')) b.hidden = !n || !(q || Stars.activeFilters.length); });
        o.update?.(r, st, changed);

        const onlyView = changed && changed.every(k => k === 'view');
        if (onlyView) {
          const m = parseFloat(getComputedStyle(list).scrollMarginTop) || 0, anchor = scrollY > 40 && $$('[data-item]', list).find(n => n.getBoundingClientRect().bottom > m + 8);
          const change = () => { for (const n of $$('[data-item].open', list)) { Kit.unlock(n); n.classList.remove('open'); $('[data-expand]', n).setAttribute('aria-expanded', false); } open.clear(); list.dataset.layout = st.view; if (anchor) scrollBy({ top: anchor.getBoundingClientRect().top - m, behavior: 'instant' }); };
          o.switchView ? o.switchView(change) : change();
          return;
        }
        list.dataset.layout = st.view; empty.hidden = !!n; list.hidden = !n;
        if (!n) { const bits = [q && `“${q}”`, st.topic && `the topic ${st.topic}`, st.tag && `the tag ${st.tag}`, st.lang && st.lang, st.updated && 'that update date'].filter(Boolean);
          $('[data-empty-text]').textContent = `No repository matches ${bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits.at(-1) : bits[0] || 'these filters'}.`; }
        const go = () => { Kit.paint(); if (changed) { const m = parseFloat(getComputedStyle(list).scrollMarginTop) || 0; if (list.getBoundingClientRect().top < m - 2) list.scrollIntoView({ block: 'start', behavior: 'instant' }); } };
        o.repaint && changed ? o.repaint(go, changed, st, r) : go();
      });

      // Keyboard: j/k or arrows move, Enter opens (native button), Escape closes or clears.
      const focus = li => { if (!li) return; $('[data-expand]', li).focus({ preventScroll: true }); li.scrollIntoView({ block: 'nearest' }); };
      addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
        const t = e.target, inSearch = t.matches?.('[data-search]'), li = t.closest?.('[data-item]'), k = e.key;
        if (k === 'Escape') { if (inSearch) { if (t.value) Stars.set({ q: '' }); else t.blur(); } else if (li && open.has(li.dataset.id)) { Kit.toggle(li, false); $('[data-expand]', li).focus({ preventScroll: true }); } return; }
        if (/^(SELECT|TEXTAREA)$/.test(t.tagName) || (t.tagName === 'INPUT' && !inSearch)) return;
        if (inSearch) { if (k === 'ArrowDown' || k === 'Enter') { e.preventDefault(); focus($('[data-item]', list)); } return; }
        const cards = Stars.state.view === 'cards';
        const step = { j: 1, k: -1 }[k] || (li ? { ArrowDown: 1, ArrowUp: -1, ...(cards ? { ArrowRight: .5, ArrowLeft: -.5 } : {}) }[k] : 0);
        if (!step) return; e.preventDefault();
        const all = $$('[data-item]', list), i = all.indexOf(li);
        if (i < 0) { const m = parseFloat(getComputedStyle(list).scrollMarginTop) || 0; return focus(all.find(n => n.getBoundingClientRect().top >= m - 8) || all[0]); }
        if (!cards || Math.abs(step) < 1) { const n = all[i + Math.sign(step)]; return n ? focus(n) : step < 0 && search.focus(); }
        const c = li.getBoundingClientRect(), pool = all.slice(Math.max(0, i - 40), i + 40).map(n => [n, n.getBoundingClientRect()]).filter(([, r]) => step > 0 ? r.top >= c.bottom - 4 : r.bottom <= c.top + 4);
        pool.sort((a, b) => (Math.abs(a[1].top - c.top) + Math.abs(a[1].left - c.left) * 2) - (Math.abs(b[1].top - c.top) + Math.abs(b[1].left - c.left) * 2));
        pool.length ? focus(pool[0][0]) : step < 0 && search.focus();
      });
    },
  };
  window.Kit = Kit;
})();
