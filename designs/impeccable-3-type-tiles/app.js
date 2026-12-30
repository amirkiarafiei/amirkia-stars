/* Type and tiles: the topic names are the navigation. Picking one slides the names and the results the same way. */
(() => {
  document.querySelectorAll('[data-ico]').forEach(e => e.innerHTML = Stars.icon(e.dataset.ico, +e.dataset.size || 16));
  // [flat field, type on it]
  const FLAT = [['#d3122b', '#fff'], ['#1c9ad6', '#000'], ['#f2a900', '#000'], ['#15803a', '#fff'], ['#d0006a', '#fff'], ['#00a59b', '#000'], ['#f06a00', '#000'], ['#6a3be4', '#fff'], ['#57707e', '#fff'], ['#f07ac0', '#000'], ['#a3c014', '#000'], ['#1450e0', '#fff'], ['#a04c18', '#fff'], ['#4c4c4c', '#fff']];
  const names = Stars.result.topics.map(t => t.name);
  const flat = t => { const i = names.indexOf(t), [c, k] = i === names.length - 1 ? FLAT.at(-1) : FLAT[i % (FLAT.length - 1)]; return `--c:${c};--k:${k}`; };
  const { $, $$, attrs, note, expander, name, desc, why, stars, forks, lang, updated, calm } = Kit, { esc } = Stars;
  const run = $('.run');

  let raf;
  const slideTo = el => {
    const from = run.scrollLeft, to = Math.min(el.offsetLeft - run.firstElementChild.offsetLeft, run.scrollWidth - run.clientWidth), t0 = performance.now(); cancelAnimationFrame(raf);
    if (calm.matches || !Stars.ready) { run.scrollLeft = to; return; }
    const tick = t => { const p = Math.min(1, (t - t0) / 250), e = 1 - (1 - p) ** 4; run.scrollLeft = from + (to - from) * e; if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  };
  run.addEventListener('pointerdown', () => cancelAnimationFrame(raf));
  const order = ['', ...names];
  const turn = d => { const i = order.indexOf(Stars.state.topic) + d; if (i >= 0 && i < order.length) Stars.set({ topic: order[i] }); };
  $$('[data-turn]').forEach(b => b.addEventListener('click', () => turn(+b.dataset.turn)));
  run.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); turn(d); $('[aria-pressed=true]', run).focus({ preventScroll: true }); });

  let last = 0, slides = [];
  Kit.mount({
    words: { lang: 'Any language' },
    topics: ts => `<button type="button" class="pv" data-topic="">all<sup data-count></sup></button>` + ts.map(t => `<button type="button" class="pv" data-topic="${esc(t.name)}" style="${flat(t.name)}">${esc(t.name)}<sup data-count></sup></button>`).join(''),
    item: s => `<article ${attrs(s)} style="${flat(s.topic)}">
      <div class="face"><span class="tile"><img src="${esc(s.avatar)}&s=64" width="40" height="40" loading="lazy" alt=""></span>
        <div class="txt">${name(s)}${desc(s)}${why(s)}</div>
        <div class="facts">${stars(s)}${lang(s)}${forks(s)}${updated(s)}</div>${expander(s)}</div>
      ${note(s)}</article>`,
    lock: li => Kit.lock(li, n => Math.min(n, 2)),
    update(r, st, changed) {
      const i = order.indexOf(st.topic);
      if (!changed || changed.includes('topic')) requestAnimationFrame(() => slideTo($(`[data-topic="${CSS.escape(st.topic)}"]`, run)));
      $('[data-turn="-1"]').disabled = i <= 0; $('[data-turn="1"]').disabled = i === order.length - 1;
    },
    repaint(go, changed, st) {
      go(); const i = order.indexOf(st.topic), d = Math.sign(i - last); last = i;
      slides.forEach(a => a.cancel()); slides = [];
      if (!changed.includes('topic') || !d || calm.matches) return;
      let n = 0;
      for (const li of $$('[data-item]', Kit.list)) { if (li.getBoundingClientRect().top > innerHeight) break;
        slides.push(li.animate([{ transform: `translateX(${d * 90}px)`, opacity: .25 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: Math.min(n++ * 9, 70), easing: Kit.EASE, fill: 'backwards' })); }
    },
  });
  last = order.indexOf(Stars.state.topic); requestAnimationFrame(() => requestAnimationFrame(() => Stars.ready = true));
  document.fonts?.ready.then(() => { const on = $('[aria-pressed=true]', run); if (on) run.scrollLeft = on.offsetLeft - run.firstElementChild.offsetLeft; });
})();
