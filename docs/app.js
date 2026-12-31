/* Gate board, table version: the column headings are the sort controls. Results are ranked. Change the order and every row on screen travels to its new position; what moved is marked once. */
import { Stars } from './core.js';
import { Kit } from './kit.js';
import { topicIcon } from './topic-icons.js';
document.querySelectorAll('[data-ico]').forEach(e => e.innerHTML = Stars.icon(e.dataset.ico, +e.dataset.size || 16));
const { $, $$, attrs, note, expander, name, desc, why, stars, forks, lang, updated, num } = Kit, { esc, icon } = Stars;
let rank = new Map(Stars.result.items.map((s, i) => [s.id, i])), moved = null;
const move = (s, i) => {
  if (!moved || !moved.has(s.id)) return ''; const d = moved.get(s.id) - i; if (!d) return '';
  return `<span class="move" data-dir="${d > 0 ? 'up' : 'down'}"><svg width="9" height="8" viewBox="0 0 9 8" fill="currentColor" aria-hidden="true"><path d="${d > 0 ? 'M4.5 0 9 8H0z' : 'M4.5 8 0 0h9z'}"/></svg>${num(Math.abs(d))}<span class="sr"> places ${d > 0 ? 'up' : 'down'}</span></span>`;
};

// Column headings sort. [arrow for the natural order, natural order in words, reversed order in words]
const ORDER = { name: ['up', 'A to Z', 'Z to A'], lang: ['up', 'A to Z', 'Z to A'], stars: ['down', 'most first', 'fewest first'], forks: ['down', 'most first', 'fewest first'], updated: ['down', 'newest first', 'oldest first'], starred: ['down', 'newest first', 'oldest first'] };
$$('.head [data-sort]').forEach(b => b.insertAdjacentHTML('beforeend', (b.dataset.sort === 'match' ? '' : '<svg class="arrow" width="10" height="8" viewBox="0 0 9 8" fill="currentColor" aria-hidden="true"><path d="M4.5 8 0 0h9z"/></svg>') + '<span class="sr"></span>'));
const starred = s => `<span class="f starred"><span class="sr">Starred </span><time datetime="${s.starred_at}" title="Starred ${s.starred_at.slice(0, 10)}">${s.starredText}</time></span>`;

// Menus: native popovers placed under their button.
const place = p => { const b = $(`[popovertarget="${p.id}"]`), r = b.getBoundingClientRect(); p.style.left = Math.max(12, Math.min(r.left, innerWidth - p.offsetWidth - 12)) + 'px'; p.style.top = r.bottom + 6 + 'px'; p.style.maxHeight = innerHeight - r.bottom - 22 + 'px'; };
$$('.pop').forEach(p => {
  p.addEventListener('toggle', e => { const on = e.newState === 'open'; $(`[popovertarget="${p.id}"]`).setAttribute('aria-expanded', on); if (on) { place(p); (p.querySelector('[aria-pressed=true]') || p.querySelector('button')).focus({ preventScroll: true }); } });
  p.addEventListener('click', e => { if (e.target.closest('button')) p.hidePopover(); });
  p.addEventListener('keydown', e => {
    const bs = $$('button', p), c = document.activeElement, i = bs.indexOf(c); let n;
    if (e.key === 'ArrowDown') n = bs[i + 1]; else if (e.key === 'ArrowUp') n = bs[i - 1]; else if (e.key === 'Home') n = bs[0]; else if (e.key === 'End') n = bs.at(-1);
    else if (/^Arrow(Left|Right)$/.test(e.key)) { const r = c.getBoundingClientRect(), s = e.key === 'ArrowRight' ? 1 : -1; n = bs.filter(b => (b.getBoundingClientRect().left - r.left) * s > 10).sort((a, b) => Math.hypot(a.getBoundingClientRect().left - r.left, 4 * (a.getBoundingClientRect().top - r.top)) - Math.hypot(b.getBoundingClientRect().left - r.left, 4 * (b.getBoundingClientRect().top - r.top)))[0]; }
    else if (e.key.length === 1 && /[a-z]/i.test(e.key)) n = [...bs.slice(i + 1), ...bs.slice(0, i + 1)].find(b => b.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase())); else return;
    e.preventDefault(); e.stopPropagation(); n?.focus();
  });
});
addEventListener('resize', () => $$('.pop:popover-open').forEach(p => p.hidePopover()));
addEventListener('keydown', e => { // T, L and U open the three menus
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.closest?.('.pop')) return;
  const id = { t: 'm-topic', l: 'm-lang', u: 'm-updated' }[e.key]; if (id) { e.preventDefault(); $('#' + id).showPopover({ source: $(`[popovertarget="${id}"]`) }); }
});

const opt = (attr, v, label, count, on, dot = '') => `<button type="button" class="opt" data-${attr}="${esc(v)}" aria-pressed="${on}">${dot}<span>${esc(label)}</span>${count == null ? '' : `<b data-count>${count}</b>`}</button>`;
Kit.mount({
  topics: ts => opt('topic', '', 'All topics', '', true, topicIcon('')) + ts.map(t => opt('topic', t.name, t.name, '', false, topicIcon(t.name))).join(''),
  item: (s, i) => `<article ${attrs(s)}><div class="face">
      <span class="rank">${num(i + 1)}</span><span class="slot">${move(s, i)}</span><img src="${esc(s.avatar)}&s=64" width="32" height="32" loading="lazy" alt="">
      <div class="txt">${name(s)}${desc(s)}${why(s)}</div>
      <div class="facts">${lang(s)}${stars(s)}${forks(s)}${updated(s)}${starred(s)}</div>${expander(s)}</div>
    ${note(s)}</article>`,
  lock: li => Kit.growDown(li),
  update(r, st) {
    document.documentElement.dataset.sort = r.sort;
    const btn = (k, text, on, ico = '') => { const b = $(`[data-menu=${k}]`); b.innerHTML = `${ico}<span>${esc(text)}</span>${on ? '' : `<kbd>${{ topic: 'T', lang: 'L', updated: 'U' }[k]}</kbd>`}${icon('chevron', 14)}`; b.classList.toggle('on', on); };
    btn('topic', st.topic || 'All topics', !!st.topic, topicIcon(st.topic || '')); btn('lang', st.lang || 'All languages', !!st.lang);
    btn('updated', st.updated ? 'Updated: ' + Stars.UPDATED.find(u => u[0] === st.updated)?.[1].toLowerCase() : 'Updated any time', !!st.updated);
    $('#m-lang').innerHTML = (st.lang ? opt('lang', st.lang, 'All languages', null, false) : '') + r.languages.map(l => opt('lang', l.name, l.name, num(l.count), l.name === st.lang, `<i class="dot" style="background:${l.color}"></i>`)).join('');
    $('#m-updated').innerHTML = Stars.UPDATED.map(([v, t]) => opt('updated', v, t, null, v === st.updated)).join('');
    const q = !!st.q.trim(), rev = st.dir === 'asc';
    $('.h-label').hidden = q; $('.head [data-sort=match]').hidden = !q;
    $$('.head [data-sort]').forEach(b => {
      const k = b.dataset.sort, on = k === r.sort, up = ORDER[k] && (ORDER[k][0] === 'up') !== rev;
      b.setAttribute('aria-pressed', on); b.dataset.dir = up ? 'up' : 'down';
      $('.sr', b).textContent = on && ORDER[k] ? `, sorted ${ORDER[k][rev ? 2 : 1]}` : '';
      b.title = !ORDER[k] ? 'Closest match first' : `Sort ${ORDER[k][on && !rev ? 2 : 1]}`;
    });
  },
  repaint(go, changed, st, r) {
    const before = rank, H = innerHeight; rank = new Map(r.items.map((s, i) => [s.id, i]));
    if (changed.includes('q')) { moved = null; return go(); }          // typing: results simply change
    moved = changed.includes('sort') || changed.includes('dir') ? before : null;
    Kit.flip(go, { dur: 260, enter: li => { // came from off screen: travel in from the side it was on
      const id = +li.dataset.id, was = before.get(id), d = was == null ? 0 : Math.sign(was - rank.get(id));
      return d ? [{ transform: `translateY(${d * H * .55}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }] : [{ opacity: .15 }, { opacity: 1 }];
    } });
    moved = null;
  },
});
