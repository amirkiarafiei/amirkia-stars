/* Bookshelf: every topic is one volume of a series. The volume you pick turns from its spine to its cover. */
(() => {
  document.querySelectorAll('[data-ico]').forEach(e => e.innerHTML = Stars.icon(e.dataset.ico));
  // Uncoated cover inks. White type is at least 4.5:1 on each.
  const INKS = ['#8f2f2b', '#23427a', '#8a5a12', '#33603f', '#7c3459', '#1c6c8f', '#a04a22', '#4d4585', '#586b80', '#93404f', '#5c6426', '#3b4a58', '#14756b', '#5f6468'];
  const T = Stars.result.topics, names = T.map(t => t.name), most = Math.max(...T.map(t => t.count));
  const ink = t => { const i = names.indexOf(t); return i === names.length - 1 ? INKS.at(-1) : INKS[i % (INKS.length - 1)]; };
  const { attrs, note, expander, name, desc, why, stars, forks, lang, updated } = Kit, { esc } = Stars;
  const TALL = [0, 10, 4, 14, 7, 2, 12];
  const book = (label, topic, style) => `<button type="button" class="book" data-topic="${esc(topic)}" style="${style}">
      <span class="spine"><span class="t">${esc(label)}</span><span class="n" data-count></span></span>
      <span class="cover" aria-hidden="true"><span class="t">${esc(label)}</span><span class="n"><b data-count></b> repositories</span></span></button>`;

  Kit.mount({
    // Thickness follows how many repositories the volume holds.
    topics: ts => book('All topics', '', '--c:#1c2a35;--w:50;--h:0px') + ts.map((t, i) => book(t.name, t.name, `--c:${ink(t.name)};--w:${Math.round(44 + 34 * Math.sqrt(t.count / most))};--h:${TALL[i % TALL.length]}px`)).join(''),
    item: s => `<article ${attrs(s)} style="--c:${ink(s.topic)}">
      <div class="page"><div class="head"><p class="series">${esc(s.topic)}</p>${name(s)}</div><div class="body">${desc(s)}${why(s)}</div>
        <div class="facts">${stars(s)}${lang(s)}${forks(s)}${updated(s)}</div>${expander(s)}</div>
      ${note(s)}</article>`,
    lock: li => Kit.growDown(li),
  });
})();
