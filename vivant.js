/* vivant.js — micro-interactions du site (sans bibliothèque). Chaque bloc est indépendant et
   ne fait rien si l'élément visé n'existe pas. Ignoré avec ?edit. */
(() => {
  if (/[?&]edit\b/.test(location.search)) return;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));

  /* 1. Squelette de photo : un reflet passe tant que l'image charge, puis elle apparaît en fondu. */
  $$('[data-slot] > img').forEach((img) => {
    const cadre = img.parentElement;
    if (img.complete && img.naturalWidth) return;
    cadre.classList.add('sk');
    const secours = setTimeout(() => cadre.classList.remove('sk'), 8000);
    img.addEventListener('load', () => {
      clearTimeout(secours);
      cadre.classList.add('sk-fini');
      requestAnimationFrame(() => requestAnimationFrame(() => cadre.classList.remove('sk')));
      setTimeout(() => cadre.classList.remove('sk-fini'), 1000);
    }, { once: true });
    img.addEventListener('error', () => { clearTimeout(secours); cadre.classList.remove('sk'); }, { once: true });
  });

  if (reduit) { menuMobile(); return; }

  /* 2. Bouton magnétique : le bouton se laisse attirer par le curseur, avec un léger retard. */
  if (souris) {
    const aimants = $$('.btn').map((el) => ({ el, tx: 0, ty: 0, x: 0, y: 0 }));
    let raf = 0;
    const boucle = () => {
      let actif = false;
      aimants.forEach((a) => {
        a.x += (a.tx - a.x) * 0.16; a.y += (a.ty - a.y) * 0.16;
        if (Math.abs(a.tx - a.x) > 0.05 || Math.abs(a.ty - a.y) > 0.05) actif = true; else { a.x = a.tx; a.y = a.ty; }
        a.el.style.setProperty('--mx', a.x.toFixed(2) + 'px');
        a.el.style.setProperty('--my', a.y.toFixed(2) + 'px');
      });
      raf = actif ? requestAnimationFrame(boucle) : 0;
    };
    addEventListener('pointermove', (e) => {
      aimants.forEach((a) => {
        const r = a.el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const dehors = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
        if (dehors < 70 && !a.el.classList.contains('is-progress')) { a.tx = borne(dx * 0.28, -10, 10); a.ty = borne(dy * 0.34, -8, 8); }
        else { a.tx = 0; a.ty = 0; }
      });
      if (!raf) raf = requestAnimationFrame(boucle);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { aimants.forEach((a) => { a.tx = 0; a.ty = 0; }); if (!raf) raf = requestAnimationFrame(boucle); });
  }

  /* 3. Bouton → progression : le bouton de réservation se remplit avant d'ouvrir Salonkee. */
  $$('a.btn[href*="salonkee"]:not(.btn--line)').forEach((a) => {
    const txt = document.createElement('span');
    txt.className = 'btn__txt';
    txt.append(...a.childNodes);
    const fill = document.createElement('span');
    fill.className = 'btn__fill'; fill.setAttribute('aria-hidden', 'true');
    a.append(fill, txt);
    const initial = txt.textContent;
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (a.classList.contains('is-progress')) return;
      a.classList.add('is-progress');
      a.setAttribute('aria-busy', 'true');
      txt.textContent = 'Ouverture de Salonkee…';
      setTimeout(() => { location.href = a.href; }, 900);
    });
    addEventListener('pageshow', (e) => {
      if (!e.persisted) return;
      a.classList.remove('is-progress'); a.removeAttribute('aria-busy'); txt.textContent = initial;
    });
  });

  /* 4. Pilule qui glisse : la sélection des onglets de la carte se déplace d'un onglet à l'autre. */
  $$('.tabs').forEach((tabs) => {
    const pilule = document.createElement('span');
    pilule.className = 'tabs__pill sans-anim'; pilule.setAttribute('aria-hidden', 'true');
    tabs.classList.add('has-pill');
    tabs.prepend(pilule);
    const place = (anime) => {
      const actif = tabs.querySelector('[aria-selected="true"]');
      if (!actif) return;
      pilule.classList.toggle('sans-anim', !anime);
      pilule.style.width = actif.offsetWidth + 'px';
      pilule.style.height = actif.offsetHeight + 'px';
      pilule.style.translate = `${actif.offsetLeft}px ${actif.offsetTop}px`;
      if (!anime) { void pilule.offsetWidth; pilule.classList.remove('sans-anim'); }
    };
    place(false);
    new MutationObserver(() => place(true)).observe(tabs, { attributes: true, attributeFilter: ['aria-selected'], subtree: true });
    new ResizeObserver(() => place(false)).observe(tabs);
    document.fonts?.ready.then(() => place(false));
    addEventListener('load', () => place(false));
  });

  /* 5. Inclinaison selon la vitesse : les photos se penchent légèrement quand on défile vite. */
  const cadres = $$('.photo__frame');
  if (cadres.length) {
    let y0 = scrollY, v = 0, raf = 0;
    const boucle = () => {
      const y = scrollY; v += ((y - y0) - v) * 0.16; y0 = y;
      const t = Math.abs(v) < 0.05 ? 0 : borne(v * 0.08, -3, 3);
      cadres.forEach((c) => c.style.setProperty('--tilt', t.toFixed(2)));
      raf = t === 0 && Math.abs(v) < 0.05 ? 0 : requestAnimationFrame(boucle);
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(boucle); }, { passive: true });
  }

  menuMobile();

  /* 6. Menu qui s'ouvre depuis son bouton (téléphone et tablette). */
  function menuMobile() {
    const nav = document.querySelector('.nav');
    const liens = nav?.querySelector('.nav__links');
    if (!nav || !liens || !document.getElementById('carte')) return;
    const bouton = document.createElement('button');
    bouton.type = 'button'; bouton.className = 'menu-btn';
    bouton.setAttribute('aria-label', 'Menu'); bouton.setAttribute('aria-expanded', 'false'); bouton.setAttribute('aria-controls', 'menu-pop');
    bouton.innerHTML = '<i></i><i></i>';
    liens.insertBefore(bouton, liens.lastElementChild);
    const pop = document.createElement('div');
    pop.id = 'menu-pop'; pop.className = 'menu-pop'; pop.setAttribute('role', 'menu');
    [['#carte', 'La carte', 'Les prix'], ['#avis', 'Avis', '5/5'], ['#infos', 'Venir', 'Rue de Bruxelles'], ['tel:+32471273664', 'Appeler', '0471 27 36 64']].forEach(([h, t, s], i) => {
      const a = document.createElement('a'); a.href = h; a.setAttribute('role', 'menuitem'); a.style.setProperty('--i', i);
      a.innerHTML = `${t}<small>${s}</small>`; pop.append(a);
    });
    nav.append(pop);
    const ouvert = () => bouton.getAttribute('aria-expanded') === 'true';
    const ouvre = () => {
      const b = bouton.getBoundingClientRect(), n = nav.getBoundingClientRect();
      pop.style.setProperty('--ox', (b.left - n.left + b.width / 2 - pop.offsetLeft) + 'px'); // l'origine est le centre du bouton
      pop.classList.add('is-open'); bouton.setAttribute('aria-expanded', 'true');
    };
    const ferme = (rendFocus) => { pop.classList.remove('is-open'); bouton.setAttribute('aria-expanded', 'false'); if (rendFocus) bouton.focus(); };
    bouton.addEventListener('click', () => (ouvert() ? ferme() : ouvre()));
    pop.addEventListener('click', (e) => { if (e.target.closest('a')) ferme(); });
    document.addEventListener('pointerdown', (e) => { if (ouvert() && !pop.contains(e.target) && !bouton.contains(e.target)) ferme(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert()) ferme(true); });
    matchMedia('(min-width: 60.01rem)').addEventListener('change', (e) => { if (e.matches) ferme(); });
  }
})();
