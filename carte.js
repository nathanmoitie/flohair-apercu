/* La carte : des sièges de salon qui défilent, un par catégorie de prestations.
 *
 * Principe : on part de la carte classique (onglets + panneaux de prix, déjà dans index.html)
 * et on l'améliore. La section se fige pendant le défilement ; à chaque étape un siège
 * roule vers le centre et les prix de la catégorie s'affichent à côté.
 * Les onglets restent cliquables (ils font défiler la page jusqu'à l'étape voulue).
 *
 * Sans JavaScript, avec « réduire les animations » ou dans l'éditeur (?edit),
 * la carte classique reste telle quelle.
 *
 * Aucune librairie externe : du JavaScript simple et des dessins SVG.
 */
(() => {
  'use strict';

  const root = document.querySelector('[data-switch]');
  if (!root) return;
  if (/[?&]edit\b/.test(location.search)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const anciensOnglets = [...root.querySelectorAll('[role="tab"]')];
  const N = anciensOnglets.length;
  if (N !== 5) return; // si les catégories changent, on garde la carte classique

  const limiter = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lisse = (x) => x * x * (3 - 2 * x);

  // ---------- Les sièges (dessins vectoriels, vue de face, sol à y = 400) ----------

  const DEFS = `
    <svg class="scene__defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
      <linearGradient id="cg-cuir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--cuir-hi)"/><stop offset="1" style="stop-color:var(--cuir)"/></linearGradient>
      <linearGradient id="cg-cuir-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--cuir-lo)"/><stop offset=".3" style="stop-color:var(--cuir)"/><stop offset=".58" style="stop-color:var(--cuir-hi)"/><stop offset="1" style="stop-color:var(--cuir-lo)"/></linearGradient>
      <linearGradient id="cg-noir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--noir-hi)"/><stop offset="1" style="stop-color:var(--noir)"/></linearGradient>
      <linearGradient id="cg-noir-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--noir-lo)"/><stop offset=".35" style="stop-color:var(--noir-hi)"/><stop offset=".7" style="stop-color:var(--noir)"/><stop offset="1" style="stop-color:var(--noir-lo)"/></linearGradient>
      <linearGradient id="cg-chrome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--chrome-lo)"/><stop offset=".3" style="stop-color:var(--chrome-hi)"/><stop offset=".58" style="stop-color:var(--chrome)"/><stop offset="1" style="stop-color:var(--chrome-lo)"/></linearGradient>
      <linearGradient id="cg-ceram" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ceram)"/><stop offset="1" style="stop-color:var(--ceram-lo)"/></linearGradient>
      <radialGradient id="cg-sol"><stop offset="0" stop-color="#3a1d0e" stop-opacity=".34"/><stop offset="1" stop-color="#3a1d0e" stop-opacity="0"/></radialGradient>
    </defs></svg>`;

  const OR = 'var(--color-gold)';

  // Pied commun des fauteuils : disque chromé, cloche, anneau repose-pieds
  const pied = (reposePieds = 'anneau') => `
    <ellipse cx="0" cy="397" rx="108" ry="15" fill="url(#cg-sol)"/>
    <ellipse cx="0" cy="394" rx="92" ry="13" fill="var(--chrome-lo)"/>
    <ellipse cx="0" cy="391" rx="92" ry="13" fill="url(#cg-chrome)"/>
    ${reposePieds === 'anneau' ? '<path d="M-72 352 A72 11 0 0 1 72 352" fill="none" stroke="var(--chrome-lo)" stroke-width="5" stroke-linecap="round"/>' : ''}
    <path d="M-38 389 Q-14 362 -13 322 L13 322 Q14 362 38 389 Z" fill="url(#cg-chrome)"/>
    ${reposePieds === 'anneau'
      ? `<path d="M-70 356 L-30 381 M70 356 L30 381" stroke="var(--chrome-lo)" stroke-width="4" stroke-linecap="round"/>
         <path d="M-72 352 A72 11 0 0 0 72 352" fill="none" stroke="url(#cg-chrome)" stroke-width="6" stroke-linecap="round"/>`
      : `<path d="M-96 378 L-76 346 H76 L96 378 Z" fill="url(#cg-chrome)"/>
         <path d="M-96 378 H96 L92 384 H-92 Z" fill="var(--chrome-lo)"/>`}`;

  const fourreau = `
    <rect x="-17" y="294" width="34" height="38" rx="7" fill="url(#cg-chrome)"/>
    <rect x="-17" y="294" width="34" height="5" rx="2" fill="var(--chrome-lo)" opacity=".5"/>`;

  // Le fauteuil beige du salon : dossier arrondi, piqûres, liseré doré
  const fauteuil = ({ u = 'url(#cg-cuir)', uh = 'url(#cg-cuir-h)', extra = '', lift = -14 } = {}) => `
    ${pied()}
    <g class="leve" style="--lift:${lift}px">
      <rect x="-10" y="258" width="20" height="72" fill="url(#cg-chrome)"/>
      <path d="M-76 240 L-80 128 Q-82 62 0 62 Q82 62 80 128 L76 240 Z" fill="${uh}"/>
      <path d="M-58 228 L-60 130 Q-60 82 0 82 Q60 82 60 130 L58 228 Z" fill="${u}" stroke="${OR}" stroke-width="1.6" stroke-opacity=".9"/>
      <path d="M-30 102 V214 M0 94 V220 M30 102 V214" stroke="var(--cuir-lo)" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round" opacity=".8"/>
      <rect x="-114" y="184" width="46" height="18" rx="9" fill="${uh}"/><rect x="-100" y="198" width="16" height="52" rx="5" fill="var(--cuir-lo)"/>
      <rect x="68" y="184" width="46" height="18" rx="9" fill="${uh}"/><rect x="84" y="198" width="16" height="52" rx="5" fill="var(--cuir-lo)"/>
      <path d="M-80 274 H80 Q90 274 86 283 Q80 294 0 294 Q-80 294 -86 283 Q-90 274 -80 274 Z" fill="var(--cuir-lo)"/>
      <rect x="-92" y="226" width="184" height="48" rx="23" fill="${u}"/>
      <rect x="-76" y="231" width="152" height="8" rx="4" fill="var(--cuir-hi)" opacity=".6"/>
      ${extra}
    </g>
    ${fourreau}`;

  // Poste couleur : chariot avec bol, pinceau, feuilles d'aluminium et flacons
  const chariot = `
    <ellipse cx="0" cy="398" rx="64" ry="8" fill="url(#cg-sol)"/>
    <rect x="-46" y="268" width="6" height="124" rx="3" fill="url(#cg-chrome)"/>
    <rect x="40" y="268" width="6" height="124" rx="3" fill="url(#cg-chrome)"/>
    <rect x="-50" y="348" width="100" height="8" rx="3" fill="url(#cg-chrome)"/>
    <circle cx="-43" cy="394" r="6" fill="var(--noir)"/><circle cx="43" cy="394" r="6" fill="var(--noir)"/>
    <g>
      <rect x="-36" y="318" width="15" height="30" rx="4" fill="oklch(40% .08 45)"/><rect x="-32" y="310" width="7" height="9" rx="2" fill="var(--noir)"/><rect x="-35" y="328" width="13" height="8" rx="1.5" fill="${OR}" opacity=".85"/>
      <rect x="-12" y="322" width="15" height="26" rx="4" fill="oklch(58% .13 55)"/><rect x="-8" y="315" width="7" height="8" rx="2" fill="var(--noir)"/><rect x="-11" y="331" width="13" height="8" rx="1.5" fill="${OR}" opacity=".85"/>
      <rect x="12" y="320" width="15" height="28" rx="4" fill="oklch(82% .1 88)"/><rect x="16" y="313" width="7" height="8" rx="2" fill="var(--noir)"/><rect x="13" y="330" width="13" height="8" rx="1.5" fill="${OR}" opacity=".85"/>
    </g>
    <rect x="-58" y="258" width="116" height="12" rx="4" fill="url(#cg-ceram)" stroke="var(--chrome-lo)" stroke-width="1"/>
    <path d="M-44 244 H-2 Q-4 258 -23 258 Q-42 258 -44 244 Z" fill="oklch(50% .12 48)"/>
    <ellipse cx="-23" cy="244" rx="21" ry="4.5" fill="oklch(36% .09 45)"/>
    <g class="brosse"><path d="M-16 240 L8 206" stroke="var(--noir)" stroke-width="4" stroke-linecap="round"/><path d="M-20 244 L-14 236" stroke="${OR}" stroke-width="5" stroke-linecap="round"/></g>
    <g transform="translate(14 246) rotate(-7)"><rect width="36" height="9" rx="2" fill="url(#cg-chrome)" stroke="var(--chrome-lo)" stroke-width=".8"/></g>
    <g transform="translate(18 237) rotate(5)"><rect width="34" height="9" rx="2" fill="url(#cg-chrome)" stroke="var(--chrome-lo)" stroke-width=".8"/></g>`;

  // Le fauteuil barbier : noir, tête repose-nuque, boutons dorés, accoudoirs chromés
  const barbier = () => {
    const boutons = [[-36, 142], [0, 142], [36, 142], [-18, 174], [18, 174], [-36, 206], [0, 206], [36, 206]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${OR}"/>`).join('');
    return `
    ${pied('plateforme')}
    <g class="leve" style="--lift:-10px"><g class="pompe">
      <rect x="-10" y="258" width="20" height="72" fill="url(#cg-chrome)"/>
      <rect x="-7" y="90" width="14" height="22" fill="url(#cg-chrome)"/>
      <rect x="-52" y="34" width="104" height="60" rx="22" fill="url(#cg-noir-h)"/>
      <path d="M-34 54 Q0 46 34 54" stroke="var(--noir-hi)" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>
      <path d="M-92 246 L-94 130 Q-94 102 -66 102 H66 Q94 102 94 130 L92 246 Z" fill="url(#cg-noir-h)"/>
      <path d="M-72 234 L-73 134 Q-73 118 -58 118 H58 Q73 118 73 134 L72 234 Z" fill="url(#cg-noir)" stroke="var(--noir-hi)" stroke-width="1.4"/>
      ${boutons}
      <rect x="-134" y="176" width="66" height="24" rx="12" fill="url(#cg-chrome)"/><rect x="-110" y="196" width="20" height="54" rx="6" fill="url(#cg-chrome)"/>
      <rect x="68" y="176" width="66" height="24" rx="12" fill="url(#cg-chrome)"/><rect x="90" y="196" width="20" height="54" rx="6" fill="url(#cg-chrome)"/>
      <path d="M-84 276 H84 Q96 276 92 286 Q86 298 0 298 Q-86 298 -92 286 Q-96 276 -84 276 Z" fill="var(--noir-lo)"/>
      <rect x="-102" y="228" width="204" height="52" rx="17" fill="url(#cg-noir-h)"/>
      <rect x="-88" y="233" width="176" height="7" rx="3.5" fill="var(--noir-hi)" opacity=".7"/>
    </g></g>
    ${fourreau}`;
  };

  // Le bac à shampoing, vu de profil : le dossier se couche, le repose-jambes se lève
  const bac = `
    <ellipse cx="200" cy="398" rx="184" ry="12" fill="url(#cg-sol)"/>
    <ellipse cx="338" cy="394" rx="44" ry="8" fill="var(--chrome-lo)"/><ellipse cx="338" cy="392" rx="44" ry="8" fill="url(#cg-chrome)"/>
    <rect x="329" y="262" width="18" height="128" rx="6" fill="url(#cg-chrome)"/>
    <ellipse cx="100" cy="394" rx="64" ry="10" fill="var(--chrome-lo)"/><ellipse cx="100" cy="391" rx="64" ry="10" fill="url(#cg-chrome)"/>
    <path d="M68 388 Q90 362 92 322 L108 322 Q110 362 132 388 Z" fill="url(#cg-chrome)"/>
    <rect x="91" y="296" width="18" height="34" rx="5" fill="url(#cg-chrome)"/>
    <path d="M282 212 H384 Q389 212 389 218 V236 Q389 264 356 268 H314 Q282 264 280 236 Z" fill="url(#cg-ceram)" stroke="var(--chrome-lo)" stroke-width="1"/>
    <path d="M292 216 H380 Q381 216 381 222 V232 Q368 244 336 244 Q304 244 292 232 Z" fill="var(--ceram-lo)"/>
    <path d="M372 214 V168 Q372 156 360 156 H350 Q342 156 342 166 V180" fill="none" stroke="url(#cg-chrome)" stroke-width="7" stroke-linecap="round"/>
    <circle class="goutte g1" cx="342" cy="190" r="2.8" fill="var(--color-gold-2)"/>
    <circle class="goutte g2" cx="342" cy="190" r="2.8" fill="var(--color-gold-2)"/>
    <path class="vapeur v1" d="M318 196 Q312 186 318 178 Q324 170 318 160" fill="none" stroke="${OR}" stroke-width="2" stroke-linecap="round"/>
    <path class="vapeur v2" d="M300 198 Q294 188 300 180 Q306 172 300 164" fill="none" stroke="${OR}" stroke-width="2" stroke-linecap="round"/>
    <rect x="44" y="296" width="124" height="14" rx="7" fill="var(--cuir-lo)"/>
    <g class="jambes"><rect x="22" y="284" width="34" height="86" rx="15" fill="url(#cg-cuir-h)"/><rect x="12" y="362" width="52" height="12" rx="6" fill="url(#cg-chrome)"/></g>
    <rect x="34" y="262" width="146" height="36" rx="17" fill="url(#cg-cuir)"/>
    <rect x="46" y="266" width="112" height="6" rx="3" fill="var(--cuir-hi)" opacity=".6"/>
    <g class="dossier">
      <rect x="148" y="112" width="44" height="172" rx="21" fill="url(#cg-cuir-h)"/>
      <rect x="157" y="124" width="26" height="148" rx="13" fill="none" stroke="${OR}" stroke-width="1.5" stroke-opacity=".9"/>
      <rect x="152" y="102" width="36" height="28" rx="13" fill="var(--cuir-hi)"/>
    </g>
    <circle cx="170" cy="272" r="7" fill="url(#cg-chrome)"/>`;

  const SIEGES = [
    { nom: 'Le fauteuil de coupe', svg: `<g transform="translate(200 0)">${fauteuil()}</g>` },
    { nom: 'Le poste couleur', svg: `<g transform="translate(128 0)">${fauteuil({ lift: -12 })}</g><g transform="translate(306 0)">${chariot}</g>` },
    { nom: 'Le bac et son fauteuil massant', svg: `<g transform="translate(38 50) scale(.88)">${bac}</g>` },
    { nom: 'Le fauteuil barbier', svg: `<g transform="translate(200 0)">${barbier()}</g>` },
    {
      nom: 'Le siège rehaussé',
      svg: `<g transform="translate(236 400) scale(.86) translate(0 -400)">${fauteuil({
        lift: -10,
        extra: `<g class="rehausseur"><rect x="-64" y="204" width="128" height="30" rx="14" fill="var(--sable)"/><rect x="-64" y="204" width="128" height="30" rx="14" fill="none" stroke="${OR}" stroke-width="1.6"/><path d="M-44 219 H44" stroke="var(--cuir-lo)" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round" opacity=".7"/></g>`,
      })}</g>
      <g transform="translate(70 0)"><ellipse cx="0" cy="398" rx="44" ry="7" fill="url(#cg-sol)"/><path d="M-30 400 V374 Q-30 368 -24 368 H24 Q30 368 30 374 V400 Z" fill="var(--cuir-lo)"/><rect x="-34" y="358" width="68" height="14" rx="7" fill="url(#cg-cuir)"/></g>`,
    },
  ];

  // ---------- Mise en place du décor autour de la carte existante ----------

  const onglets = anciensOnglets.map((o) => {
    const neuf = o.cloneNode(true); // on retire l'ancien comportement des onglets (clone sans écouteurs)
    o.replaceWith(neuf);
    return neuf;
  });
  const panneaux = onglets.map((o) => document.getElementById(o.getAttribute('aria-controls')));
  const barre = root.querySelector('.tabs');
  const puits = root.querySelector('.well');
  const pied_ = root.querySelector('.carte__foot');

  const piste = document.createElement('div');
  piste.className = 'carte-pin';
  piste.style.setProperty('--etapes', N);
  root.parentNode.insertBefore(piste, root);
  piste.appendChild(root);
  root.classList.add('carte--pin');

  // le bas de page (téléphone du salon + lien de réservation) : dans la carte sur ordinateur,
  // sous la section figée sur téléphone, faute de place
  const petit = window.matchMedia('(max-width: 60rem)');
  const placerPied = () => {
    if (!pied_) return;
    if (petit.matches) piste.after(pied_); else puits.appendChild(pied_);
  };
  petit.addEventListener('change', placerPied);

  const scene = document.createElement('div');
  scene.className = 'scene-sieges';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `
    ${DEFS}
    <div class="scene__miroir"></div>
    <div class="scene__sol"></div>
    ${SIEGES.map((s, i) => `<figure class="siege" data-i="${i}"><svg viewBox="0 0 400 440" focusable="false">${s.svg}</svg></figure>`).join('')}
    <div class="scene__legende">
      <span class="scene__num"><b>01</b> / 0${N}</span>
      <span class="scene__noms">${SIEGES.map((s) => `<span>${s.nom}</span>`).join('')}</span>
    </div>`;
  root.insertBefore(scene, puits);
  placerPied();

  panneaux.forEach((p) => {
    p.hidden = false;
    const lignes = p.querySelectorAll('.rows li');
    lignes.forEach((li, k) => li.style.setProperty('--i', k));
    p.style.setProperty('--n', lignes.length);
  });

  const figures = [...scene.querySelectorAll('.siege')];
  const noms = [...scene.querySelectorAll('.scene__noms span')];
  const numero = scene.querySelector('.scene__num b');

  // ---------- Le défilement ----------

  let haut = 0, plage = 1, largeur = 1, actif = -1, attente = false, libre = false, choix = 0;

  // Si les prix ne tiennent pas dans la hauteur de la fenêtre, on resserre la carte
  // (espacements puis tailles de texte) jusqu'à ce que tout rentre, sans chevauchement.
  const tientDedans = () => root.scrollHeight <= root.clientHeight + 1;
  const ajuster = () => {
    let niveau = 0;
    piste.classList.remove('carte-libre');
    root.removeAttribute('data-serre');
    while (!tientDedans() && niveau < 3) {
      niveau += 1;
      root.setAttribute('data-serre', niveau);
    }
    // dernier recours (fenêtre minuscule) : la section ne se fige plus et les onglets choisissent le siège
    libre = !tientDedans();
    piste.classList.toggle('carte-libre', libre);
  };

  const mesurer = () => {
    ajuster();
    haut = parseFloat(getComputedStyle(root).top) || 0;
    plage = Math.max(1, piste.offsetHeight - root.offsetHeight);
    largeur = scene.clientWidth;
  };

  const activer = (i) => {
    if (i === actif) return;
    actif = i;
    onglets.forEach((o, k) => {
      const on = k === i;
      o.setAttribute('aria-selected', on);
      o.tabIndex = on ? 0 : -1;
    });
    panneaux.forEach((p, k) => {
      p.classList.toggle('is-active', k === i);
      p.setAttribute('aria-hidden', k === i ? 'false' : 'true');
    });
    figures.forEach((f, k) => f.classList.toggle('is-on', k === i));
    noms.forEach((n, k) => n.classList.toggle('is-on', k === i));
    numero.textContent = `0${i + 1}`;
    // sur téléphone, la rangée d'onglets défile pour garder l'onglet actif visible
    const o = onglets[i];
    if (barre.scrollWidth > barre.clientWidth + 2) {
      barre.scrollTo({ left: o.offsetLeft - (barre.clientWidth - o.offsetWidth) / 2, behavior: 'smooth' });
    }
  };

  const dessiner = () => {
    attente = false;
    const r = piste.getBoundingClientRect();
    const p = limiter((haut - r.top) / plage);
    if (libre) { rendre(choix); return; }

    // chaque catégorie a un temps d'arrêt (le siège reste en place), puis une transition
    const brut = limiter(p * N - 0.5, 0, N - 1);
    const i0 = Math.min(N - 2, Math.floor(brut));
    rendre(i0 + lisse(limiter((brut - i0 - 0.2) / 0.6)));
  };

  const rendre = (pos) => {
    figures.forEach((f, i) => {
      const d = i - pos;
      const ad = Math.min(1, Math.abs(d));
      const a = lisse(1 - ad);
      f.style.setProperty('--a', a.toFixed(3));
      f.style.opacity = (1 - Math.pow(ad, 1.4)).toFixed(3);
      f.style.visibility = ad >= 1 ? 'hidden' : 'visible';
      f.style.transform =
        `translateX(-50%) perspective(1100px) translateX(${(d * largeur * 0.62).toFixed(1)}px) ` +
        `rotateY(${(-d * 36).toFixed(1)}deg) scale(${(1 - 0.12 * ad).toFixed(3)})`;
    });
    activer(Math.round(pos));
  };

  const planifier = () => {
    if (attente) return;
    attente = true;
    requestAnimationFrame(dessiner);
  };

  const aller = (i) => {
    if (libre) { choix = i; planifier(); return; }
    const r = piste.getBoundingClientRect();
    const y = window.scrollY + r.top - haut + ((i + 0.5) / N) * plage;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  onglets.forEach((o, i) => {
    o.addEventListener('click', () => aller(i));
    o.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!k) return;
      e.preventDefault();
      const suivant = (i + k + N) % N;
      onglets[suivant].focus();
      aller(suivant);
    });
  });

  window.addEventListener('scroll', planifier, { passive: true });
  // sur téléphone, la barre d'adresse qui se replie déclenche des « resize » : on ne remesure que si la largeur change
  let largeurVue = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === largeurVue && matchMedia('(pointer: coarse)').matches) return;
    largeurVue = window.innerWidth;
    mesurer(); planifier();
  });
  window.addEventListener('load', () => { mesurer(); planifier(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { mesurer(); planifier(); });

  mesurer();
  dessiner();
})();
