// Shooter's Log site: small helpers. Every page reads well without it.
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, rtl = root.dir === 'rtl', q = new URLSearchParams(location.search);
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (q.get('app')) root.classList.add('app');
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const num = (x, n = 2) => x.toLocaleString(root.lang, { minimumFractionDigits: n, maximumFractionDigits: n });

  // Another language, if the reader's system asks for it: offered, never forced.
  const bar = $('.suggest');
  if (bar && !keep('lang')) {
    const have = Object.fromEntries($$('#langs a').map(a => [a.lang, a]));
    const pick = (navigator.languages || []).map(l => l.slice(0, 2).replace('iw', 'he')).find(l => have[l]);
    if (pick && pick !== root.lang) {
      const a = $('a', bar);
      a.href = have[pick].href; a.lang = pick; a.textContent = have[pick].dataset.say;
      a.onclick = () => keep('lang', pick);
      $('button', bar).onclick = () => { keep('lang', root.lang); bar.hidden = true; };
      bar.hidden = false;
    }
  }
  $$('#langs a').forEach(a => a.addEventListener('click', () => { keep('lang', a.lang); if (location.hash) a.hash = location.hash; }));

  // The App Store on Apple devices, the APK on Android, both elsewhere.
  const mine = /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? 'apple' : '';
  if (mine) {
    $$('.get [data-for]').forEach(x => { x.hidden = x.dataset.for !== mine; });
    $$('a[data-apple]').forEach(a => { a.href = a.dataset[mine]; });
  }

  // An item of the menu that leads to a place on this page has to put the menu away itself.
  $('#menu')?.addEventListener('click', e => { if (e.target.closest('a')) $('#menu').hidePopover?.(); });

  // The bay: three targets, a timer, the IPSC count.
  let shots = [], wave = () => {};
  const timer = $('.timer');
  if (timer) {
    const say = JSON.parse(timer.dataset.say), out = $('output', timer), clock = $('.clock', timer), go = $('.go', timer), T = $$('.field button');
    const zone = b => ['A', 'C', 'D'].map((z, i) => [z, [$$('.lines polygon', b)[1], $$('.lines polygon', b)[0], $('.card polygon', b)][i]]);
    let state = 'idle', t0 = 0, wait, ac;
    const beep = () => { try { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 2100; g.gain.value = .05; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .28); } catch {} };
    const zones = () => { const k = { A: 0, C: 0, D: 0 }; shots.forEach(s => s.z && k[s.z]++); $('.bar', timer).innerHTML = Object.entries(k).filter(x => x[1]).map(([z, n]) => `<i style="flex:${n};background:${{ A: '#3dcb83', C: '#e2a33c', D: '#b5a58c' }[z]}">${n}${z}</i>`).join(''); };
    const tick = () => { if (state !== 'run') return; clock.textContent = ((performance.now() - t0) / 1000).toFixed(2); requestAnimationFrame(tick); };
    go.onclick = () => {
      clearTimeout(wait); try { ac ||= new AudioContext(); ac.resume(); } catch {}
      state = 'ready'; shots = []; zones(); T.forEach(b => $('.holes', b).replaceChildren()); clock.textContent = '0.00'; out.textContent = say.ready; go.textContent = say.again; wave();
      wait = setTimeout(() => { state = 'run'; t0 = performance.now(); beep(); out.textContent = say.fire; tick(); }, 1300 + Math.random() * 1500);
    };
    T.forEach((b, n) => b.onclick = e => {
      if (state === 'ready') { clearTimeout(wait); state = 'idle'; out.textContent = say.early; return; }
      if (state !== 'run') { out.textContent = state === 'idle' ? say.first : say.over; return; }
      const s = $('svg', b), p = e.detail ? new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()) : new DOMPoint(225 + (Math.random() - .5) * 170, 230 + (Math.random() - .5) * 220);
      const z = zone(b).find(([, g]) => g.isPointInFill(p))?.[0], t = (performance.now() - t0) / 1000;
      shots.push({ t, z, n });
      if (z) $('.holes', b).insertAdjacentHTML('beforeend', `<circle cx="${p.x}" cy="${p.y}" r="16"/>`);
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); zones(); wave();
      const of = i => shots.filter(s => s.n === i && s.z);
      if ([0, 1, 2].every(i => of(i).length >= 2)) {
        state = 'done'; clock.textContent = t.toFixed(2);
        const pts = [0, 1, 2].reduce((a, i) => a + of(i).map(s => ({ A: 5, C: 3, D: 1 })[s.z]).sort((x, y) => y - x).slice(0, 2).reduce((x, y) => x + y), 0);
        out.textContent = fill(say.done, { p: pts, h: num(pts / t) });
      } else out.textContent = shots.length > 1 ? fill(say.shot, { n: shots.length, t: num(t - shots.at(-2).t) }) : fill(say.one, { t: num(t) });
    });
  }

  // The tape: a peak for every section, or the visitor's own shots once there are some. The coloured part is the way read.
  const tape = $('.tape');
  if (tape) {
    const c = $('canvas', tape), links = $$('nav a', tape), parts = links.map(a => $(a.hash)), nav = $('nav', tape);
    let far = 0, cur = -1, asked = 0;
    wave = () => {
      const w = c.clientWidth, h = c.clientHeight, d = devicePixelRatio || 1; if (!w) return;
      c.width = w * d; c.height = h * d; const g = c.getContext('2d'), st = getComputedStyle(tape); g.scale(d, d); if (rtl) { g.translate(w, 0); g.scale(-1, 1); }
      const probe = links[0], was = probe.style.color; probe.style.color = 'var(--acc)'; const acc = getComputedStyle(probe).color; probe.style.color = 'var(--mut)'; const mut = getComputedStyle(probe).color; probe.style.color = was;
      const all = root.scrollHeight - innerHeight, mine = shots.length ? shots.map(s => Math.min(.98, .04 + s.t / Math.max(5, shots.at(-1).t * 1.08) * .92)) : parts.map(p => Math.min(.98, (p.getBoundingClientRect().top + scrollY - 90) / all));
      for (let x = 0; x < w; x += 4) {
        const u = x / w; let a = .05 + .05 * Math.abs(Math.sin(x * 1.7) * Math.sin(x * .31));
        for (const m of mine) { const k = u - m; if (k >= -.002) a = Math.max(a, Math.exp(-k * 90) * (.75 + .25 * Math.sin(x * 2.3))); }
        const y = Math.max(2, a * h * .92); g.fillStyle = u <= far ? acc : mut; g.globalAlpha = u <= far ? 1 : .55; g.fillRect(x, h - y, 2.4, y);
      }
    };
    const follow = () => {
      asked = 0; far = scrollY / Math.max(1, root.scrollHeight - innerHeight); wave();
      const i = parts.findLastIndex(p => p.getBoundingClientRect().top < innerHeight * .5);
      const last = parts.at(-1).getBoundingClientRect().bottom < innerHeight * .3 ? -1 : i;
      if (last === cur) return; cur = last;
      links.forEach((a, k) => k === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      if (cur >= 0 && nav.scrollWidth > nav.clientWidth) { const a = links[cur].getBoundingClientRect(), n = nav.getBoundingClientRect(); nav.scrollBy({ left: a.left + a.width / 2 - n.left - n.width / 2, behavior: calm ? 'instant' : 'smooth' }); }
    };
    const ask = () => asked ||= requestAnimationFrame(follow);
    addEventListener('scroll', ask, { passive: true }); new ResizeObserver(ask).observe(document.body);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ask); document.fonts.ready.then(ask);
  }

  // The day of a match: the alarm and the reminders keep their distance from the start.
  const day = $('.agenda');
  if (day) {
    let start = 9 * 60;
    const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const show = moved => $$('li', day).forEach(li => {
      $('time', li).textContent = li.dataset.off === 'eve' ? '20:00' : clock(start - li.dataset.off);
      if (moved && li.matches('.ring')) { li.classList.remove('go-ring'); void li.offsetWidth; li.classList.add('go-ring'); }
    });
    $$('.shift button', day).forEach(b => b.onclick = () => { start = Math.max(7 * 60, Math.min(14 * 60, start + +b.dataset.by)); show(true); });
    show();
  }

  // The stock.
  const box = $('.count');
  if (box) {
    const say = JSON.parse(box.dataset.say), n = $('.num', box), g = $('.gauge i', box), till = $('.till', box); let left = 502;
    const show = () => {
      n.textContent = left; const f = Math.min(1, left / 502); g.style.width = f * 100 + '%'; g.style.background = f < .2 ? 'var(--acc)' : '';
      till.textContent = left ? fill(say.till, { d: new Date(Date.now() + left / 10 * 864e5).toLocaleDateString(root.lang, { day: 'numeric', month: 'long' }) }) : say.none;
    };
    $$('button', box).forEach(b => b.onclick = () => { left = Math.max(0, Math.min(502, left + +b.dataset.n)); show(); });
    show();
  }

  // The guide: a list of chapters, then one at a time; which device; search down to the point.
  const chaps = $$('.chap');
  if (chaps.length) {
    const all = ['iphone', 'watch', 'ipad', 'mac', 'tv'], ua = navigator.userAgent, later = 'onbeforematch' in root;
    const fits = (x, d = root.dataset.dev) => { for (let y = x.closest('[data-devs]'); y; y = y.parentElement.closest('[data-devs]')) if (!y.dataset.devs.split(' ').includes(d)) return false; return true; };
    const tidy = s => s.replace(/\s+/g, ' ').trim(), low = s => s.toLocaleLowerCase(root.lang), title = c => tidy($('h2', c).textContent), toc = $$('.toc a'), seekbox = $('.tools input'), dress = $$('[data-devs]');
    let now = null;
    const open = c => {
      now = c; root.classList.toggle('open', !!c); chaps.forEach(x => x.classList.toggle('on', x === c));
      if (later) chaps.forEach(x => x === c ? x.removeAttribute('hidden') : x.setAttribute('hidden', 'until-found'));
      toc.forEach(a => c && a.hash.slice(1) === c.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      if (!c) return;
      const mine = chaps.filter(x => fits(x)), i = mine.indexOf(c);
      [['.back', mine[i - 1]], ['.next', mine[i + 1]]].forEach(([s, x]) => { const a = $('.turn ' + s); a.hidden = !x; if (x) { a.href = '#' + x.id; a.textContent = title(x); } });
    };
    const set = (d, save) => {
      root.dataset.dev = d; $$('[data-dev]', $('.seg')).forEach(b => b.setAttribute('aria-pressed', b.dataset.dev === d)); if (save) keep('dev', d);
      dress.forEach(x => { if (!x.matches('.chap')) x.hidden = !x.dataset.devs.split(' ').includes(d); });
      if (now) open(fits(now) ? now : null);
    };
    const clear = () => { root.classList.remove('seek'); $('.found').hidden = true; seekbox.value = ''; };
    const go = () => {
      const name = decodeURIComponent(location.hash.slice(1));
      if (name === 'apps') return; // the shelf under the page: the open chapter stays
      clear();
      if (all.includes(name)) { set(name, true); open(null); return; }
      const x = /^[a-z0-9-]+$/.test(name) && document.getElementById(name), c = x && x.closest('.chap');
      if (!c) return open(null);
      if (!fits(x)) set(all.find(d => fits(x, d)) || 'iphone');
      open(c); x === c ? scrollTo({ top: 0, behavior: 'instant' }) : x.scrollIntoView({ behavior: 'instant' });
    };
    const points = [];
    chaps.forEach(c => $$('.words li, .words > p:not(.seen), h3', c).forEach(x => {
      const part = x.closest('section'), full = tidy(x.textContent);
      points.push({ x, at: part?.id || c.id, full, head: x.matches('h3') ? full : tidy($('b', x)?.textContent || ''), where: title(c) + (part?.id && !x.matches('h3') ? ' › ' + $('h3', part).textContent : ''), low: low(full + ' ' + title(c)) });
    }));
    const lit = (s, words) => {
      const f = document.createDocumentFragment(), l = low(s); let i = 0;
      while (i < s.length) {
        let k = -1, len = 0; for (const w of words) { const n = l.indexOf(w, i); if (n >= 0 && (k < 0 || n < k)) { k = n; len = w.length; } }
        if (k < 0) break; const m = document.createElement('mark'); m.textContent = s.slice(k, k + len); f.append(s.slice(i, k), m); i = k + len;
      }
      f.append(s.slice(i)); return f;
    };
    const seek = () => {
      const whole = low(seekbox.value).split(/\s+/).filter(Boolean), words = whole.map(w => w.length > 5 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
      root.classList.toggle('seek', !!words.length); $('.found').hidden = !words.length; if (!words.length) return;
      const rate = p => (fits(p.x) ? 0 : 10) + (whole.every(w => p.low.includes(w)) ? 0 : 4) + (words.every(w => low(p.head).includes(w)) ? 0 : 2);
      const hits = points.filter(p => words.every(w => p.low.includes(w))).map(p => [rate(p), p]).sort((a, b) => a[0] - b[0]).slice(0, 40);
      $('.found ol').replaceChildren(...hits.map(([r, p]) => {
        const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small'), t = document.createElement('p');
        a.href = '#' + p.at; s.textContent = p.where + (r >= 10 ? ' · ' + all.filter(d => fits(p.x, d)).map(d => $(`.seg [data-dev=${d}]`).textContent).join(', ') : '');
        const k = Math.min(...words.map(w => low(p.full).indexOf(w)).filter(n => n >= 0), 1e9), from = k < 1e9 && k > 90 ? p.full.lastIndexOf(' ', k - 50) + 1 : 0;
        t.append(from ? '… ' : '', lit(p.full.slice(from, from + 190), words), from + 190 < p.full.length ? '…' : '');
        a.append(s, t); a.onclick = () => { if (a.hash === location.hash) go(); }; li.append(a); return li;
      }));
      $('.found .none').hidden = hits.length > 0;
    };
    seekbox.addEventListener('input', seek);
    seekbox.addEventListener('keydown', e => { if (e.key === 'Escape') clear(); if (e.key === 'Enter' && !e.isComposing) $('.found a')?.click(); });
    $('.seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set(b.dataset.dev, true); if (seekbox.value) seek(); } });
    chaps.forEach(c => c.addEventListener('beforematch', () => { clear(); if (!fits(c)) set(all.find(d => fits(c, d))); open(c); }));
    $('.up').addEventListener('click', e => { e.preventDefault(); try { history.pushState(null, '', location.pathname + location.search); } catch {} open(null); scrollTo({ top: 0, behavior: 'instant' }); });
    const h = location.hash.slice(1), s = keep('dev');
    set(all.includes(h) ? h : all.includes(s) ? s : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ipad' : /Macintosh/.test(ua) ? 'mac' : 'iphone');
    go(); addEventListener('hashchange', go); addEventListener('popstate', go); addEventListener('load', () => location.hash && go());
  }

  // Films: the cover stays clean until asked; one at a time.
  $$('.film video').forEach(v => {
    v.controls = false; if (!v.getAttribute('src')) return;
    const b = document.createElement('button'); b.className = 'play'; b.type = 'button'; b.setAttribute('aria-label', $('figcaption b', v.parentElement).textContent);
    b.onclick = () => { b.remove(); v.controls = true; v.focus(); v.play(); }; v.parentElement.append(b);
  });
  document.addEventListener('play', e => $$('video').forEach(v => v !== e.target && v.pause()), true);

  // The report: the app can put its words into the address.
  const form = $('.report');
  if (form) {
    ['what', 'report'].forEach(k => { if (q.get(k)) form[k].value = q.get(k); });
    form.onsubmit = e => {
      e.preventDefault(); const w = form.what.value.trim();
      location.href = form.action + '?' + new URLSearchParams({ template: 'problem.yml', labels: 'problem', title: w.split('\n')[0].slice(0, 80) || 'Problem', what: w, steps: form.steps.value.trim(), report: form.report.value.trim().slice(0, 5000) });
    };
  }

  if (root.classList.contains('move')) {
    const seen = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('seen-now'); seen.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.rise, .agenda, .more > div, .steps li, .faq details').forEach(x => { if (x.getBoundingClientRect().top > innerHeight) { x.classList.add('rv'); seen.observe(x); } });
  }

  // The holidays of the reader's language and country, from FestiveKit; nothing at all on an ordinary day.
  if (window.Festive && $('.range')) {
    const fest = Festive.start({ hero: $('.range'), caps: '.timer', words: 'h1, .lead, .facts', page: 'main section:not(.range) .wrap, .rail, footer > .wrap', holiday: q.get('holiday') || undefined });
    if (fest.holiday) {
      const keys = [$('.top .ghost'), null].map(before => {
        const b = document.createElement('button'); b.className = 'ghost fest'; b.type = 'button'; b.setAttribute('role', 'switch'); b.append(fest.label, document.createElement('i'));
        before ? before.before(b) : $('#menu').append(b); return b;
      });
      const show = () => keys.forEach(b => b.setAttribute('aria-checked', fest.on));
      keys.forEach(b => b.onclick = () => { fest.toggle(); show(); }); show();
    }
  }
}
