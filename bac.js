/* bac.js — « Le shampoing se prend allongé » devient un petit parcours au défilement :
   la photo reste en place pendant que chaque atout s'allume à son tour, et la photo zoome
   sur le détail concerné (le fauteuil, les serviettes, les produits).
   Amélioration progressive : sans JavaScript, avec ?edit ou « réduire les animations », la section reste statique. */
(() => {
  const sec = document.getElementById('bac');
  if (!sec || /[?&]edit\b/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cadre = sec.querySelector('.photo__frame');
  const faits = [...sec.querySelectorAll('.facts > div')];
  if (!cadre || faits.length !== 3) return;

  /* couche d'effets : elle suit le zoom de la photo, ses positions sont en % de l'image */
  const fx = document.createElement('div');
  fx.className = 'bac__fx'; fx.setAttribute('aria-hidden', 'true'); fx.setAttribute('data-keep', '');
  fx.innerHTML = `
    <span class="bac__onde" style="--d:0s"></span><span class="bac__onde" style="--d:.9s"></span><span class="bac__onde" style="--d:1.8s"></span>
    <span class="bac__chaleur"></span>
    <svg class="bac__repere" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="1" y="12.5" width="25.5" height="13.5" rx="1.2" pathLength="1"/></svg>`;
  const puce = document.createElement('span');
  puce.className = 'bac__puce'; puce.setAttribute('aria-hidden', 'true'); puce.setAttribute('data-keep', '');
  cadre.append(fx, puce);

  const noms = faits.map((f) => f.querySelector('dt').textContent.trim());
  let etape = -1;
  const regle = (n) => {
    if (n === etape) return;
    etape = n; sec.dataset.etape = n;
    faits.forEach((f, i) => f.classList.toggle('est-actif', i === n - 1));
    if (n) puce.textContent = `0${n}  ${noms[n - 1]}`;
    puce.classList.toggle('visible', n > 0);
  };

  /* quelle étape ? celle dont le centre est le plus proche de la ligne de lecture */
  let raf = 0;
  const calcule = () => {
    raf = 0;
    const vh = innerHeight, mobile = matchMedia('(max-width: 60rem)').matches;
    const ligne = vh * (mobile ? 0.74 : 0.5);
    const r = sec.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    let meilleur = 0, ecart = Infinity;
    faits.forEach((f, i) => {
      const b = f.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - ligne);
      if (d < ecart) { ecart = d; meilleur = i + 1; }
    });
    const premier = faits[0].getBoundingClientRect();
    const photo = sec.querySelector('.split > .photo').getBoundingClientRect();
    const enIntro = mobile ? photo.top > parseFloat(getComputedStyle(sec.querySelector('.split > .photo')).top) + 30
                           : premier.top + premier.height / 2 > ligne + vh * 0.12;
    regle(enIntro ? 0 : meilleur);
  };
  const planifie = () => { if (!raf) raf = requestAnimationFrame(calcule); };
  addEventListener('scroll', planifie, { passive: true });
  addEventListener('resize', planifie);

  sec.classList.add('bac-actif');
  regle(0);
  planifie();
})();
