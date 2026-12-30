/* Record bins: each topic is a bin with two inks. An open entry is a sleeve with its liner notes pulled out. */
(() => {
  document.querySelectorAll('[data-ico]').forEach(e => e.innerHTML = Stars.icon(e.dataset.ico));
  // [sleeve ink, print ink]. Every pair is at least 4.5:1.
  const INKS = [['#c22b18', '#ffe8dd'], ['#1d46b8', '#cfe2ff'], ['#f2b01e', '#3d1a00'], ['#0c6245', '#c9f58c'], ['#b3175c', '#ffd3e4'], ['#87cdf0', '#0b2a5b'], ['#ef7a1f', '#2e0f00'], ['#54309c', '#e3d6ff'], ['#00717d', '#c4f7ee'], ['#f4a3bd', '#560a2a'], ['#5d6b16', '#f6f8c6'], ['#7a1b33', '#ffc9ba'], ['#b7d64a', '#1d3300'], ['#3a3f47', '#e2e6ec']];
  const names = Stars.result.topics.map(t => t.name);
  const inks = t => { const i = names.indexOf(t), last = i === names.length - 1; return last ? INKS.at(-1) : INKS[i % (INKS.length - 1)]; };
  const vars = t => { const [c, k] = inks(t); return `--c:${c};--k:${k}`; };

  // Sleeve print: six simple figures, picked by the repository id, so a sleeve always looks the same.
  const ART = [
    '<circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="29" class="g"/><circle cx="50" cy="50" r="14"/>',
    '<path d="M0 0h100L0 100zM100 34v66H34z"/>',
    '<path d="M0 100a50 50 0 0 1 100 0zM0 50a50 50 0 0 1 100 0z"/>',
    '<path d="M0 6h100v14H0zM0 32h100v14H0zM0 58h100v14H0zM0 84h100v14H0z"/>',
    '<path d="M0 0h50v50H0zM50 50h50v50H50z"/><circle cx="75" cy="25" r="20"/><circle cx="25" cy="75" r="20"/>',
    '<path d="M0 0a100 100 0 0 1 100 100H66A66 66 0 0 0 0 34z"/><path d="M0 60a40 40 0 0 1 40 40H0z"/>',
  ];
  const art = s => `<svg class="art" viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${ART[(s.id >> 3) % ART.length]}</svg>`;
  const { attrs, note, expander, name, desc, why, stars, forks, lang, updated, esc } = Object.assign({ esc: Stars.esc }, Kit);

  Kit.mount({
    topics: ts => `<button type="button" class="bin all" data-topic=""><span>All topics</span><b data-count></b></button>` +
      ts.map(t => `<button type="button" class="bin" data-topic="${esc(t.name)}" style="${vars(t.name)}"><span>${esc(t.name)}</span><b data-count></b></button>`).join(''),
    item: s => `<article ${attrs(s)} style="${vars(s.topic)}">
      <div class="sleeve"><span class="thumb"><i class="disc"></i>${art(s)}</span>
        <div class="txt">${name(s)}${desc(s)}${why(s)}</div>
        <div class="facts">${lang(s)}${stars(s)}${forks(s)}${updated(s)}</div>${expander(s)}</div>
      ${note(s)}</article>`,
    lock: li => Kit.lock(li, n => n >= 4 ? 3 : n),
    onCard(li, on) { // the liner notes come out from behind the sleeve
      if (!on || Kit.calm.matches) return;
      const side = Kit.cols() > 1;
      Kit.$('.note-in', li).animate([{ transform: side ? 'translateX(-55%)' : 'translateY(-40%)' }, { transform: 'none' }], { duration: 260, easing: Kit.EASE });
    },
  });
})();
