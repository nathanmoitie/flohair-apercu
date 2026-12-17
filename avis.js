/* avis.js — les avis défilent un par un (amélioration progressive, sans bibliothèque).
   Lit les <figure> déjà présents dans #avis, les remplace par une scène animée.
   Sans JavaScript, ou avec ?edit, la section d'origine reste intacte. */
(() => {
  const section = document.getElementById('avis');
  if (!section || /[?&]edit\b/.test(location.search)) return;

  const sources = [...section.querySelectorAll('.quote, .voices figure')];
  const avis = sources.map((fig) => {
    const texte = fig.querySelector('blockquote')?.textContent.trim().replace(/^[“"]|[”"]$/g, '');
    const legende = fig.querySelector('figcaption')?.textContent.trim() || '';
    const [nom, ...reste] = legende.split(',');
    return { texte, nom: nom.trim(), meta: reste.join(',').trim() };
  }).filter((a) => a.texte);
  if (avis.length < 2) return;

  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duree = (a) => Math.min(4, Math.max(3, 2.6 + a.texte.length * 0.012)) * 1000;
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; };

  /* ---------- construction ---------- */
  const scene = el('div', 'avis');
  scene.setAttribute('role', 'region');
  scene.setAttribute('aria-roledescription', 'carrousel');
  scene.setAttribute('aria-label', 'Avis des clientes et clients');

  scene.append(el('span', 'avis__guillemet', '“'));
  const pile = el('div', 'avis__pile');

  const diapos = avis.map((a, i) => {
    const d = el('figure', 'avis__slide');
    d.setAttribute('aria-hidden', 'true');
    const etoiles = el('div', 'avis__etoiles');
    etoiles.setAttribute('aria-label', '5 étoiles sur 5');
    for (let k = 0; k < 5; k += 1) { const s = el('span', 'avis__etoile', '★'); s.style.setProperty('--k', k); s.setAttribute('aria-hidden', 'true'); etoiles.append(s); }
    const q = el('blockquote', 'avis__texte');
    a.texte.split(/\s+/).forEach((mot, j) => {
      const w = el('span', 'avis__mot'); w.append(el('span', null, mot));
      w.style.setProperty('--j', j); q.append(w, document.createTextNode(' '));
    });
    const cap = el('figcaption', 'avis__auteur');
    cap.append(el('span', 'avis__initiale', a.nom.charAt(0).toUpperCase()));
    const t = el('span', 'avis__nom'); t.append(el('strong', null, a.nom), el('span', null, a.meta));
    cap.append(t);
    d.append(etoiles, q, cap);
    d.dataset.i = i;
    return d;
  });
  pile.append(...diapos);

  const pied = el('div', 'avis__pied');
  const barres = el('div', 'avis__barres');
  const boutons = avis.map((a, i) => {
    const b = el('button', 'avis__barre'); b.type = 'button';
    b.setAttribute('aria-label', `Avis ${i + 1} sur ${avis.length}, ${a.nom}`);
    b.append(el('span', 'avis__remplissage'));
    b.addEventListener('click', () => aller(i, true));
    barres.append(b); return b;
  });
  const compteur = el('span', 'avis__compteur');
  compteur.setAttribute('aria-hidden', 'true');
  const nav = el('div', 'avis__nav');
  const prec = el('button', 'avis__fleche', '←'); prec.type = 'button'; prec.setAttribute('aria-label', 'Avis précédent');
  const suiv = el('button', 'avis__fleche', '→'); suiv.type = 'button'; suiv.setAttribute('aria-label', 'Avis suivant');
  prec.addEventListener('click', () => aller(courant - 1, true));
  suiv.addEventListener('click', () => aller(courant + 1, true));
  const sw = el('button', 'sw'); sw.type = 'button'; sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-label', 'Défilement automatique des avis'); sw.setAttribute('aria-checked', String(!calme));
  const piste = el('span', 'sw__piste'); piste.append(el('span', 'sw__bouton'));
  sw.append(piste, el('span', null, 'Auto'));
  sw.addEventListener('click', () => {
    auto = !auto; sw.setAttribute('aria-checked', String(auto));
    sw.classList.remove('ecrase'); void sw.offsetWidth; sw.classList.add('ecrase');
  });
  nav.append(sw, prec, suiv);
  pied.append(barres, compteur, nav);

  scene.append(pile, pied);
  const premier = sources[0];
  premier.parentNode.insertBefore(scene, premier);
  sources.forEach((s) => s.classList.add('avis-source'));
  section.classList.add('avis-actif');

  /* ---------- lecture ---------- */
  let courant = -1, depart = 0, restant = 0, raf = 0, enPause = false, visible = false, auto = !calme;

  const nombre = (n) => String(n + 1).padStart(2, '0') + ' / ' + String(avis.length).padStart(2, '0');

  const aller = (n, parUtilisateur = false) => {
    const i = (n + avis.length) % avis.length;
    const ancien = courant;
    courant = i;
    diapos.forEach((d, k) => {
      d.classList.toggle('est-actif', k === i);
      d.classList.toggle('est-sorti', k === ancien && k !== i);
      d.setAttribute('aria-hidden', k === i ? 'false' : 'true');
    });
    boutons.forEach((b, k) => {
      b.classList.toggle('est-lu', k < i);
      b.classList.toggle('est-actif', k === i);
      b.setAttribute('aria-current', k === i ? 'true' : 'false');
      b.firstChild.style.transform = k < i ? 'scaleX(1)' : 'scaleX(0)';
    });
    compteur.textContent = nombre(i);
    restant = duree(avis[i]);
    depart = performance.now();
    relancer();
  };

  const fige = () => enPause || !visible || document.hidden || !auto;
  const relancer = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  const tick = (t) => {
    if (fige()) { depart = t - (duree(avis[courant]) - restant); raf = requestAnimationFrame(tick); return; }
    const total = duree(avis[courant]);
    const ecoule = t - depart;
    restant = Math.max(0, total - ecoule);
    boutons[courant].firstChild.style.transform = `scaleX(${Math.min(1, ecoule / total)})`;
    if (ecoule >= total) { aller(courant + 1); return; }
    raf = requestAnimationFrame(tick);
  };

  /* pauses : survol, focus clavier, onglet caché, section hors écran */
  scene.addEventListener('pointerenter', () => { enPause = true; });
  scene.addEventListener('pointerleave', () => { enPause = false; });
  scene.addEventListener('focusin', () => { enPause = true; });
  scene.addEventListener('focusout', () => { enPause = false; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.35 }).observe(scene);

  /* geste : glisser à gauche / à droite sur téléphone */
  let x0 = null, y0 = 0;
  scene.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; enPause = true; }, { passive: true });
  scene.addEventListener('touchend', (e) => {
    enPause = false;
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) aller(courant + (dx < 0 ? 1 : -1), true);
    x0 = null;
  }, { passive: true });
  scene.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { aller(courant + 1, true); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { aller(courant - 1, true); e.preventDefault(); }
  });

  aller(0);
})();
