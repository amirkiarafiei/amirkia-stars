/* Shared engine for all design prototypes. No visual code lives here.
   Load order: data.js, minisearch.js, core.js. Works from file:// and from any static server. */
(() => {
  const D = window.STARS_DATA;
  const params = new URLSearchParams(location.search);
  const topicSet = params.get('set') === 'compact' ? 'compact' : 'detailed';
  const nf = n => n < 1000 ? String(n) : n < 1e6 ? (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '') + 'k' : (n / 1e6).toFixed(1) + 'M';
  const now = Date.parse(D.generated_at);
  const ago = iso => {
    const d = Math.max(0, Math.floor((now - Date.parse(iso)) / 864e5));
    if (d < 1) return 'today'; if (d < 2) return 'yesterday'; if (d < 30) return d + ' days ago';
    const m = Math.floor(d / 30.4); if (m < 12) return m <= 1 ? 'last month' : m + ' months ago';
    const y = Math.floor(d / 365); return y <= 1 ? 'last year' : y + ' years ago';
  };
  const all = D.items.map(s => ({
    ...s, topic: s.topic[topicSet], description: s.description || '',
    starsText: nf(s.stars), forksText: nf(s.forks), updatedText: ago(s.updated_at), starredText: ago(s.starred_at),
    langColor: D.languages[s.language] || 'currentColor', note: s.note || null,
  }));
  const byId = new Map(all.map(s => [s.id, s]));

  // Search: names split on case and punctuation; hidden keywords count, visible fields count more.
  const split = t => String(t).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
  const STOP = new Set('a an and are for from how in into is it my of on or that the this to tool tools with after when which'.split(' '));
  const words = q => { const w = q.split(/\s+/), k = w.filter((x, i) => !STOP.has(x.toLowerCase()) || (i === w.length - 1 && w.length === 1)); return (k.length ? k : w).join(' '); };
  const mini = new MiniSearch({
    fields: ['name', 'owner', 'description', 'tags', 'keywords', 'topics', 'summary', 'language', 'topic'],
    tokenize: t => { const p = split(t), w = String(t).trim(); return /\s/.test(w) || p.length < 2 ? p : [...p, w]; },
    extractField: (s, f) => {
      if (f === 'id') return s.id;
      const v = f === 'tags' ? s.note?.tags : f === 'summary' ? s.note?.summary
        : f === 'keywords' ? [...(s.note?.keywords || []), ...(s.note?.similar_tools || [])] : s[f];
      return [v ?? ''].flat().join(' ');
    },
    searchOptions: { prefix: t => t.length > 1, fuzzy: t => t.length > 4 ? 0.18 : 0, combineWith: 'AND',
      boost: { name: 6, tags: 4, keywords: 2.5, topics: 2.5, description: 2, owner: 2, summary: 1.5 } },
  });
  mini.addAll(all);

  const DEFAULTS = { q: '', topic: '', lang: '', tag: '', updated: '', archived: 'show', sort: 'starred', dir: '', view: 'list' }; // dir: '' natural order, 'asc' reversed, 'desc' natural and chosen by hand
  const SORTS = [['starred', 'Recently starred'], ['match', 'Best match'], ['stars', 'Most stars'], ['updated', 'Recently updated'], ['forks', 'Most forks'], ['name', 'Name']];
  const UPDATED = [['', 'Any time'], ['30', 'Last 30 days'], ['180', 'Last 6 months'], ['365', 'Last year']];
  let state = { ...DEFAULTS };
  for (const k in DEFAULTS) if (params.has(k)) state[k] = params.get(k);
  const subs = new Set();
  const cmp = {
    starred: (a, b) => b.starred_at.localeCompare(a.starred_at), stars: (a, b) => b.stars - a.stars,
    updated: (a, b) => b.updated_at.localeCompare(a.updated_at), forks: (a, b) => b.forks - a.forks,
    name: (a, b) => a.name.localeCompare(b.name), lang: (a, b) => a.language.localeCompare(b.language),
  };
  const pass = (s, st, skip) =>
    (skip === 'topic' || !st.topic || s.topic === st.topic) && (skip === 'lang' || !st.lang || s.language === st.lang) &&
    (!st.tag || s.topics.includes(st.tag) || s.note?.tags.includes(st.tag)) &&
    (!st.updated || now - Date.parse(s.updated_at) <= +st.updated * 864e5) && (st.archived !== 'hide' || !s.archived);
  const tally = (list, key) => { const m = new Map(); for (const s of list) if (s[key]) m.set(s[key], (m.get(s[key]) || 0) + 1); return m; };

  function compute() {
    const t0 = performance.now(), q = words(state.q.trim());
    let base = all, hits = null, loose = false;
    if (q) {
      let r = mini.search(q);
      if (!r.length && /\s/.test(q)) { 
        // No entry has every word: rank by how many of the words match, then by score.
        r = mini.search(q, { combineWith: 'OR' }).sort((a, b) => b.queryTerms.length - a.queryTerms.length || b.score - a.score); loose = r.length > 0; }
      hits = new Map(r.map(h => [h.id, h])); base = r.map(h => byId.get(h.id));
    }
    const items = base.filter(s => pass(s, state));
    // While searching, relevance is the default order; without a query there is nothing to match.
    const sort = q ? (state.sort === 'starred' && !state.dir ? 'match' : state.sort) : state.sort === 'match' ? 'starred' : state.sort;
    const flip = state.dir === 'asc' ? -1 : 1;
    if (sort === 'lang') items.sort((a, b) => !a.language - !b.language || (a.language ? flip * cmp.lang(a, b) : 0)); // no language: always last
    else if (cmp[sort]) items.sort((a, b) => flip * cmp[sort](a, b));
    const tc = tally(base.filter(s => pass(s, state, 'topic')), 'topic'), lc = tally(base.filter(s => pass(s, state, 'lang')), 'language');
    return {
      items, total: all.length, sort, loose, ms: performance.now() - t0,
      topics: D.topics[topicSet].map(name => ({ name, count: tc.get(name) || 0 })),
      languages: [...lc].map(([name, count]) => ({ name, count, color: D.languages[name] || 'currentColor' })).sort((a, b) => b.count - a.count),
      // Why an entry matched when the matching word is not visible: returns the hidden keyword, or null.
      hiddenMatch: s => {
        const h = hits?.get(s.id); if (!h || !s.note) return null;
        const seen = (s.full_name + ' ' + s.description).toLowerCase(), terms = h.queryTerms.map(t => t.toLowerCase());
        if (terms.every(t => seen.includes(t))) return null;
        return [...s.note.tags, ...s.note.keywords].find(k => terms.some(t => !seen.includes(t) && k.toLowerCase().includes(t))) || null;
      },
    };
  }
  let result = compute();
  function sync() {
    const p = new URLSearchParams(); if (topicSet === 'compact') p.set('set', 'compact');
    for (const k in DEFAULTS) if (state[k] !== DEFAULTS[k]) p.set(k, state[k]);
    try { history.replaceState(null, '', p.size ? '?' + p : location.pathname); } catch { /* file:// in some browsers */ }
  }
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  window.Stars = {
    all, topicSet, SORTS, UPDATED, DEFAULTS, esc, format: nf,
    get state() { return state; }, get result() { return result; },
    /** Change state. Subscribers get (result, state, changedKeys). */
    set(patch) {
      const changed = Object.keys(patch).filter(k => k in DEFAULTS && state[k] !== patch[k]); if (!changed.length) return;
      state = { ...state, ...patch }; if (changed.some(k => k !== 'view')) result = compute(); sync();
      subs.forEach(f => f(result, state, changed));
    },
    /** Set a filter, or clear it if it already has this value. */
    toggle(key, value) { this.set({ [key]: state[key] === value ? DEFAULTS[key] : value }); },
    clear() { this.set({ ...DEFAULTS, view: state.view, sort: state.sort, dir: state.dir }); },
    get activeFilters() { return ['topic', 'lang', 'tag', 'updated', 'archived'].filter(k => state[k] !== DEFAULTS[k]).map(k => ({ key: k, value: state[k] })); },
    /** Subscribe; the callback also runs once immediately with changedKeys = null. */
    subscribe(f) { subs.add(f); f(result, state, null); return () => subs.delete(f); },
    /** Escaped HTML with the query words wrapped in <mark>. */
    highlight(text) {
      const terms = split(state.q).filter(t => t.length > 1).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).map(t => t.length > 3 ? t : `(?<![a-z0-9])${t}|${t}(?![a-z0-9])`); // short words only at the edge of a word: "ui" in "opentui", not in "build"
      const t = String(text ?? '');
      if (!terms.length) return esc(t); const re = new RegExp('(' + terms.join('|') + ')', 'ig');
      return t.split(re).map((x, i) => i % 2 ? '<mark>' + esc(x) + '</mark>' : esc(x)).join('');
    },
    /** Append items to `el` in pages of `size` as the reader scrolls. `html(item, index)` returns a string. Call again to replace. */
    paint(el, items, html, size = 48) {
      el._io?.disconnect(); let i = 0; el.innerHTML = '';
      const more = () => { el._end?.remove(); el.insertAdjacentHTML('beforeend', items.slice(i, i + size).map((s, k) => html(s, i + k)).join('')); i += size;
        if (i < items.length) { el._end = document.createElement('span'); el._end.setAttribute('aria-hidden', 'true'); el._end.style.cssText = 'display:block;height:1px;grid-column:1/-1'; el.append(el._end); el._io.observe(el._end); } };
      el._io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { el._io.unobserve(el._end); more(); } }, { rootMargin: '1200px' });
      more();
    },
    /** Octicons (MIT), 16px grid, fill = currentColor. */
    icon(name, size = 16) { return `<svg class="i i-${name}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`; },
  };
  const ICONS = {"star":"M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z","fork":"M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z","search":"M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z","chevron":"M12.78 5.22a.749.749 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.06 0L3.22 6.28a.749.749 0 1 1 1.06-1.06L8 8.939l3.72-3.719a.749.749 0 0 1 1.06 0Z","list":"M5.75 2.5h8.5a.75.75 0 0 1 0 1.5h-8.5a.75.75 0 0 1 0-1.5Zm0 5h8.5a.75.75 0 0 1 0 1.5h-8.5a.75.75 0 0 1 0-1.5Zm0 5h8.5a.75.75 0 0 1 0 1.5h-8.5a.75.75 0 0 1 0-1.5ZM2 14a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm1-6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM2 4a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z","grid":"M1.5 3.25c0-.966.784-1.75 1.75-1.75h2.5c.966 0 1.75.784 1.75 1.75v2.5A1.75 1.75 0 0 1 5.75 7.5h-2.5A1.75 1.75 0 0 1 1.5 5.75Zm7 0c0-.966.784-1.75 1.75-1.75h2.5c.966 0 1.75.784 1.75 1.75v2.5a1.75 1.75 0 0 1-1.75 1.75h-2.5A1.75 1.75 0 0 1 8.5 5.75Zm-7 7c0-.966.784-1.75 1.75-1.75h2.5c.966 0 1.75.784 1.75 1.75v2.5a1.75 1.75 0 0 1-1.75 1.75h-2.5a1.75 1.75 0 0 1-1.75-1.75Zm7 0c0-.966.784-1.75 1.75-1.75h2.5c.966 0 1.75.784 1.75 1.75v2.5a1.75 1.75 0 0 1-1.75 1.75h-2.5a1.75 1.75 0 0 1-1.75-1.75ZM3.25 3a.25.25 0 0 0-.25.25v2.5c0 .138.112.25.25.25h2.5A.25.25 0 0 0 6 5.75v-2.5A.25.25 0 0 0 5.75 3Zm7 0a.25.25 0 0 0-.25.25v2.5c0 .138.112.25.25.25h2.5a.25.25 0 0 0 .25-.25v-2.5a.25.25 0 0 0-.25-.25Zm-7 7a.25.25 0 0 0-.25.25v2.5c0 .138.112.25.25.25h2.5a.25.25 0 0 0 .25-.25v-2.5a.25.25 0 0 0-.25-.25Zm7 0a.25.25 0 0 0-.25.25v2.5c0 .138.112.25.25.25h2.5a.25.25 0 0 0 .25-.25v-2.5a.25.25 0 0 0-.25-.25Z","x":"M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z","clock":"M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Zm7-3.25v2.992l2.028.812a.75.75 0 0 1-.557 1.392l-2.5-1A.751.751 0 0 1 7 8.25v-3.5a.75.75 0 0 1 1.5 0Z","filter":"M.75 3h14.5a.75.75 0 0 1 0 1.5H.75a.75.75 0 0 1 0-1.5ZM3 7.75A.75.75 0 0 1 3.75 7h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 3 7.75Zm3 4a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z","link":"M3.75 2h3.5a.75.75 0 0 1 0 1.5h-3.5a.25.25 0 0 0-.25.25v8.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-3.5a.75.75 0 0 1 1.5 0v3.5A1.75 1.75 0 0 1 12.25 14h-8.5A1.75 1.75 0 0 1 2 12.25v-8.5C2 2.784 2.784 2 3.75 2Zm6.854-1h4.146a.25.25 0 0 1 .25.25v4.146a.25.25 0 0 1-.427.177L13.03 4.03 9.28 7.78a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042l3.75-3.75-1.543-1.543A.25.25 0 0 1 10.604 1Z","archive":"M0 2.75C0 1.784.784 1 1.75 1h12.5c.966 0 1.75.784 1.75 1.75v1.5A1.75 1.75 0 0 1 14.25 6H1.75A1.75 1.75 0 0 1 0 4.25ZM1.75 7a.75.75 0 0 1 .75.75v5.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-5.5a.75.75 0 0 1 1.5 0v5.5A1.75 1.75 0 0 1 13.25 15H2.75A1.75 1.75 0 0 1 1 13.25v-5.5A.75.75 0 0 1 1.75 7Zm0-4.5a.25.25 0 0 0-.25.25v1.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25v-1.5a.25.25 0 0 0-.25-.25ZM6.25 8h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1 0-1.5Z","tag":"M1 7.775V2.75C1 1.784 1.784 1 2.75 1h5.025c.464 0 .91.184 1.238.513l6.25 6.25a1.75 1.75 0 0 1 0 2.474l-5.026 5.026a1.75 1.75 0 0 1-2.474 0l-6.25-6.25A1.752 1.752 0 0 1 1 7.775Zm1.5 0c0 .066.026.13.073.177l6.25 6.25a.25.25 0 0 0 .354 0l5.025-5.025a.25.25 0 0 0 0-.354l-6.25-6.25a.25.25 0 0 0-.177-.073H2.75a.25.25 0 0 0-.25.25ZM6 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z","law":"M8.75.75V2h.985c.304 0 .603.08.867.231l1.29.736c.038.022.08.033.124.033h2.234a.75.75 0 0 1 0 1.5h-.427l2.111 4.692a.75.75 0 0 1-.154.838l-.53-.53.529.531-.001.002-.002.002-.006.006-.006.005-.01.01-.045.04c-.21.176-.441.327-.686.45C14.556 10.78 13.88 11 13 11a4.498 4.498 0 0 1-2.023-.454 3.544 3.544 0 0 1-.686-.45l-.045-.04-.016-.015-.006-.006-.004-.004v-.001a.75.75 0 0 1-.154-.838L12.178 4.5h-.162c-.305 0-.604-.079-.868-.231l-1.29-.736a.245.245 0 0 0-.124-.033H8.75V13h2.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5h2.5V3.5h-.984a.245.245 0 0 0-.124.033l-1.289.737c-.265.15-.564.23-.869.23h-.162l2.112 4.692a.75.75 0 0 1-.154.838l-.53-.53.529.531-.001.002-.002.002-.006.006-.016.015-.045.04c-.21.176-.441.327-.686.45C4.556 10.78 3.88 11 3 11a4.498 4.498 0 0 1-2.023-.454 3.544 3.544 0 0 1-.686-.45l-.045-.04-.016-.015-.006-.006-.004-.004v-.001a.75.75 0 0 1-.154-.838L2.178 4.5H1.75a.75.75 0 0 1 0-1.5h2.234a.249.249 0 0 0 .125-.033l1.288-.737c.265-.15.564-.23.869-.23h.984V.75a.75.75 0 0 1 1.5 0Zm2.945 8.477c.285.135.718.273 1.305.273s1.02-.138 1.305-.273L13 6.327Zm-10 0c.285.135.718.273 1.305.273s1.02-.138 1.305-.273L3 6.327Z","sort":"M0 4.25a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5H.75A.75.75 0 0 1 0 4.25Zm0 4a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5H.75A.75.75 0 0 1 0 8.25Zm0 4a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5H.75a.75.75 0 0 1-.75-.75ZM13.5 10h2.25a.25.25 0 0 1 .177.427l-3 3a.25.25 0 0 1-.354 0l-3-3A.25.25 0 0 1 9.75 10H12V3.75a.75.75 0 0 1 1.5 0V10Z","sparkle":"M7.53 1.282a.5.5 0 0 1 .94 0l.478 1.306a7.492 7.492 0 0 0 4.464 4.464l1.305.478a.5.5 0 0 1 0 .94l-1.305.478a7.492 7.492 0 0 0-4.464 4.464l-.478 1.305a.5.5 0 0 1-.94 0l-.478-1.305a7.492 7.492 0 0 0-4.464-4.464L1.282 8.47a.5.5 0 0 1 0-.94l1.306-.478a7.492 7.492 0 0 0 4.464-4.464Z","check":"M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z","sun":"M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-1.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm5.657-8.157a.75.75 0 0 1 0 1.061l-1.061 1.06a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l1.06-1.06a.75.75 0 0 1 1.06 0Zm-9.193 9.193a.75.75 0 0 1 0 1.06l-1.06 1.061a.75.75 0 1 1-1.061-1.06l1.06-1.061a.75.75 0 0 1 1.061 0ZM8 0a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0V.75A.75.75 0 0 1 8 0ZM3 8a.75.75 0 0 1-.75.75H.75a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 3 8Zm13 0a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 16 8Zm-8 5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 8 13Zm3.536-1.464a.75.75 0 0 1 1.06 0l1.061 1.06a.75.75 0 0 1-1.06 1.061l-1.061-1.06a.75.75 0 0 1 0-1.061ZM2.343 2.343a.75.75 0 0 1 1.061 0l1.06 1.061a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018l-1.06-1.06a.75.75 0 0 1 0-1.06Z","moon":"M9.598 1.591a.749.749 0 0 1 .785-.175 7.001 7.001 0 1 1-8.967 8.967.75.75 0 0 1 .961-.96 5.5 5.5 0 0 0 7.046-7.046.75.75 0 0 1 .175-.786Zm1.616 1.945a7 7 0 0 1-7.678 7.678 5.499 5.499 0 1 0 7.678-7.678Z"};
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey ? e.key.toLowerCase() !== 'k' || e.altKey : e.key !== '/' || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const i = document.querySelector('[data-search]'); if (i) { e.preventDefault(); i.focus(); i.select?.(); }
  });
})();
