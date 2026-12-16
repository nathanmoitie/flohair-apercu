/* Flo Hair Artist: mode édition.
 * Ouvrir la page avec ?edit à la fin de l'adresse (index.html?edit) pour l'activer.
 * Les visiteurs ne voient rien de tout ça. */
(() => {
  if (!new URLSearchParams(location.search).has('edit')) return;

  const KEY = 'flohair-edit-v1';
  const REGIONS = ['header.nav', 'main', 'footer.footer'];
  const TEXT_SEL = 'h1, h2, h3, p, .svc, .eur, figcaption, blockquote, dt, dd, th, td, .proof__n, .brand span';
  let current = null;
  let saveTimer = 0;

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'editor.css';
  css.dataset.edCss = '';
  document.head.append(css);

  /* ---------- brouillon ---------- */
  const readDraft = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const regions = () => REGIONS.map((s) => document.querySelector(s));

  const cleanNode = (root) => {
    root.querySelectorAll('[contenteditable]').forEach((n) => { n.removeAttribute('contenteditable'); n.removeAttribute('spellcheck'); });
    root.querySelectorAll('[data-ed-text], [data-ed-link], [data-ed-img]').forEach((n) => { delete n.dataset.edText; delete n.dataset.edLink; delete n.dataset.edImg; });
    root.querySelectorAll('.ed-selected').forEach((n) => n.classList.remove('ed-selected'));
    root.querySelectorAll('.is-today').forEach((n) => n.classList.remove('is-today'));
    root.querySelectorAll('[class=""]').forEach((n) => n.removeAttribute('class'));
    return root;
  };

  const saveDraft = () => {
    const data = {};
    regions().forEach((r, i) => { if (r) data[REGIONS[i]] = cleanNode(r.cloneNode(true)).innerHTML; });
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      status('Brouillon enregistré dans ce navigateur.');
    } catch {
      status('Brouillon trop lourd pour ce navigateur : téléchargez la page pour ne rien perdre.');
    }
  };
  const queueSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 600); };

  const draft = readDraft();
  if (draft) {
    regions().forEach((r, i) => { if (r && draft[REGIONS[i]] != null) r.innerHTML = draft[REGIONS[i]]; });
    const first = document.querySelector('[role="tab"]');
    if (first) document.querySelectorAll('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== first.getAttribute('aria-controls'); });
    const today = document.querySelector(`.hours tr[data-day="${new Date().getDay()}"]`);
    if (today) today.classList.add('is-today');
  }

  /* ---------- marquage ---------- */
  const annotate = () => {
    document.querySelectorAll(TEXT_SEL).forEach((el) => {
      if (el.closest('.ed-bar, .ed-panel, [role="tab"], .visually-hidden')) return;
      if (el.parentElement && el.parentElement.closest('[data-ed-text]')) return;
      if (el.querySelector('h1, h2, h3, p, ul, ol, table, dl, figure, div')) return;
      el.dataset.edText = '';
      el.contentEditable = 'true';
      el.spellcheck = true;
    });
    document.querySelectorAll('main a[href], header a[href], footer a[href]').forEach((a) => { a.dataset.edLink = ''; });
    document.querySelectorAll('main img, header img, footer img').forEach((im) => { im.dataset.edImg = ''; });
  };
  annotate();

  /* ---------- barre ---------- */
  const bar = document.createElement('div');
  bar.className = 'ed-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Mode édition');
  bar.innerHTML = `
    <strong>Mode édition</strong>
    <span class="ed-status" role="status" aria-live="polite">Cliquez sur un texte pour l’écrire, sur une image ou un bouton pour le régler.</span>
    <button type="button" class="ed-btn" data-act="download">Télécharger la page</button>
    <button type="button" class="ed-btn ed-btn--ghost" data-act="view">Voir sans l’éditeur</button>
    <button type="button" class="ed-btn ed-btn--danger" data-act="reset">Tout annuler</button>`;
  document.body.append(bar);
  document.body.classList.add('is-editing');
  const status = (msg) => { bar.querySelector('.ed-status').textContent = msg; };
  const fitBar = () => {
    const h = bar.offsetHeight;
    document.documentElement.style.setProperty('--ed-bar-h', h + 'px');
    document.body.style.paddingBottom = h + 'px';
  };
  fitBar();
  new ResizeObserver(fitBar).observe(bar);
  if (draft) status('Brouillon rechargé. Vos dernières modifications sont là.');

  /* ---------- panneau ---------- */
  const panel = document.createElement('aside');
  panel.className = 'ed-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Réglages');
  document.body.append(panel);

  const select = (el) => {
    document.querySelectorAll('.ed-selected').forEach((n) => n.classList.remove('ed-selected'));
    current = el;
    if (el) el.classList.add('ed-selected');
  };
  const closePanel = () => { panel.hidden = true; panel.innerHTML = ''; select(null); };
  const open = (html, el) => {
    select(el);
    panel.innerHTML = html + '<div class="ed-row"><button type="button" class="ed-btn ed-btn--ghost" data-close style="color: var(--color-ink)">Fermer</button></div>';
    panel.hidden = false;
    panel.querySelector('[data-close]').addEventListener('click', closePanel);
    const first = panel.querySelector('input, textarea, button');
    if (first) first.focus();
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* lien ou bouton */
  const editLink = (a) => {
    const inText = !!a.closest('[data-ed-text]');
    open(`
      <h2>Lien</h2>
      ${inText ? '' : `<label>Texte affiché<input type="text" data-f="text" value="${esc(a.textContent.trim())}"></label>`}
      <label>Adresse du lien<input type="text" data-f="href" value="${esc(a.getAttribute('href'))}" spellcheck="false"></label>
      <p class="ed-help">Une page web (https://…), un téléphone (tel:+32471273664), un e-mail (mailto:…) ou une section de la page (#carte, #avis, #infos).</p>
      <label class="ed-check"><input type="checkbox" data-f="blank" ${a.target === '_blank' ? 'checked' : ''}> Ouvrir dans un nouvel onglet</label>
      <div class="ed-row"><button type="button" class="ed-btn" data-f="test" style="box-shadow: inset 0 0 0 1px var(--color-ink)">Tester le lien</button></div>`, a);
    const f = (n) => panel.querySelector(`[data-f="${n}"]`);
    if (f('text')) f('text').addEventListener('input', (e) => { a.textContent = e.target.value; queueSave(); });
    f('href').addEventListener('input', (e) => { a.setAttribute('href', e.target.value.trim()); queueSave(); });
    f('blank').addEventListener('change', (e) => {
      if (e.target.checked) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
      queueSave();
    });
    f('test').addEventListener('click', () => window.open(a.href, '_blank', 'noopener'));
  };

  /* image */
  const compress = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const im = new Image();
      im.onerror = reject;
      im.onload = () => {
        const max = 2000;
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k);
        c.height = Math.round(im.naturalHeight * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const png = file.type === 'image/png';
        resolve({ src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.84), w: c.width, h: c.height });
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  const editImage = (img) => {
    const inSlot = !!img.closest('[data-slot]');
    const pos = (img.style.objectPosition || '50% 50%').split(' ').map((v) => parseFloat(v) || 50);
    const zoom = parseFloat(img.dataset.zoom || '1');
    open(`
      <h2>Image</h2>
      <img class="ed-preview" src="${esc(img.currentSrc || img.src)}" alt="">
      <label>Remplacer par une photo de votre ordinateur<input type="file" accept="image/*" data-f="file"></label>
      ${inSlot ? `
      <label>Cadrage horizontal<input type="range" min="0" max="100" value="${pos[0]}" data-f="x"></label>
      <label>Cadrage vertical<input type="range" min="0" max="100" value="${pos[1] ?? 50}" data-f="y"></label>
      <label>Zoom<input type="range" min="100" max="200" value="${Math.round(zoom * 100)}" data-f="z"></label>` : ''}
      <label>Description de l’image (pour Google et l’accessibilité)<textarea rows="2" data-f="alt">${esc(img.alt)}</textarea></label>`, img);
    const f = (n) => panel.querySelector(`[data-f="${n}"]`);
    const applyFrame = () => {
      const x = f('x').value, y = f('y').value, z = f('z').value / 100;
      img.style.objectPosition = `${x}% ${y}%`;
      img.dataset.zoom = z;
      img.style.transformOrigin = `${x}% ${y}%`;
      img.style.transform = z > 1 ? `scale(${z})` : '';
      queueSave();
    };
    if (inSlot) ['x', 'y', 'z'].forEach((n) => f(n).addEventListener('input', applyFrame));
    f('alt').addEventListener('input', (e) => { img.alt = e.target.value; queueSave(); });
    f('file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      status('Préparation de l’image…');
      try {
        const r = await compress(file);
        img.removeAttribute('srcset');
        img.src = r.src;
        img.width = r.w;
        img.height = r.h;
        panel.querySelector('.ed-preview').src = r.src;
        saveDraft();
      } catch {
        status('Cette image n’a pas pu être lue. Essayez un fichier JPG ou PNG.');
      }
    });
  };

  /* ligne de tarif ou avis */
  const editRow = (li) => {
    open(`
      <h2>Ligne de tarif</h2>
      <p class="ed-help">Écrivez directement le nom et le prix dans la carte.</p>
      <div class="ed-row">
        <button type="button" class="ed-btn" data-f="add" style="box-shadow: inset 0 0 0 1px var(--color-ink)">Ajouter une ligne dessous</button>
        <button type="button" class="ed-btn ed-btn--danger" data-f="del">Supprimer cette ligne</button>
      </div>`, li);
    panel.querySelector('[data-f="add"]').addEventListener('click', () => {
      const copy = li.cloneNode(true);
      copy.classList.remove('ed-selected');
      copy.querySelector('.svc').textContent = 'Nouvelle prestation';
      copy.querySelector('.eur').textContent = '0 €';
      li.after(copy);
      closePanel();
      queueSave();
      copy.querySelector('.svc').focus();
    });
    panel.querySelector('[data-f="del"]').addEventListener('click', () => {
      if (li.parentElement.children.length < 2) { status('Gardez au moins une ligne par onglet.'); return; }
      li.remove();
      closePanel();
      queueSave();
    });
  };

  /* onglet */
  const showTab = (tab) => {
    const tabs = [...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
    tabs.forEach((b) => {
      const on = b === tab;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      const p = document.getElementById(b.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
    });
  };
  const editTab = (tab) => {
    showTab(tab);
    const panelEl = document.getElementById(tab.getAttribute('aria-controls'));
    const h3 = panelEl && panelEl.querySelector('h3');
    open(`<h2>Onglet</h2><label>Nom de l’onglet<input type="text" data-f="t" value="${esc(tab.textContent.trim())}"></label>`, tab);
    panel.querySelector('[data-f="t"]').addEventListener('input', (e) => {
      tab.textContent = e.target.value;
      if (h3) h3.textContent = e.target.value;
      queueSave();
    });
  };

  /* ---------- clics ---------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('.ed-bar, .ed-panel')) return;
    const tab = e.target.closest('[role="tab"]');
    if (tab) { e.preventDefault(); editTab(tab); return; }
    const img = e.target.closest('img[data-ed-img]');
    if (img) { e.preventDefault(); editImage(img); return; }
    const a = e.target.closest('a[data-ed-link]');
    if (a) { e.preventDefault(); editLink(a); return; }
    const li = e.target.closest('.rows li');
    if (li) { editRow(li); return; }
    if (!e.target.closest('[data-ed-text]')) closePanel();
  }, true);

  document.addEventListener('input', (e) => { if (e.target.closest('[data-ed-text]')) queueSave(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { closePanel(); return; }
    /* Entrée valide un titre ou un prix au lieu de créer un bloc */
    if (e.key === 'Enter' && !e.shiftKey && e.target.matches && e.target.matches('h1, h2, h3, .svc, .eur, dt, th, td, .proof__n, .brand span')) { e.preventDefault(); e.target.blur(); }
  });
  /* coller du texte sans la mise en forme d'origine */
  document.addEventListener('paste', (e) => {
    if (!e.target.closest || !e.target.closest('[data-ed-text]')) return;
    e.preventDefault();
    document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
  });

  /* ---------- actions de la barre ---------- */
  const exportHtml = () => {
    const doc = document.documentElement.cloneNode(true);
    doc.querySelectorAll('.ed-bar, .ed-panel, link[data-ed-css]').forEach((n) => n.remove());
    const body = doc.querySelector('body');
    body.classList.remove('is-editing');
    if (!body.className) body.removeAttribute('class');
    body.style.removeProperty('padding-bottom');
    if (!body.getAttribute('style')) body.removeAttribute('style');
    doc.style.removeProperty('--ed-bar-h');
    if (!doc.getAttribute('style')) doc.removeAttribute('style');
    cleanNode(doc);
    doc.querySelectorAll('[role="tabpanel"]').forEach((p) => p.removeAttribute('hidden'));
    doc.querySelectorAll('[role="tab"]').forEach((t, i) => { t.setAttribute('aria-selected', i === 0); if (i === 0) t.removeAttribute('tabindex'); else t.setAttribute('tabindex', '-1'); });
    return '<!doctype html>\n' + doc.outerHTML;
  };

  bar.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'download') {
      const blob = new Blob([exportHtml()], { type: 'text/html' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'index.html';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      status('Page téléchargée : remplacez l’ancien index.html par celui-ci (gardez les dossiers img et les fichiers .css à côté).');
    }
    if (act === 'view') {
      saveDraft();
      const u = new URL(location.href);
      u.searchParams.delete('edit');
      window.open(u.toString(), '_blank', 'noopener');
      status('Aperçu ouvert : il montre le fichier d’origine tant que vous n’avez pas remplacé index.html.');
    }
    if (act === 'reset') {
      if (!confirm('Effacer toutes les modifications non téléchargées et revenir à la page d’origine ?')) return;
      try { localStorage.removeItem(KEY); } catch {}
      location.reload();
    }
  });

  window.addEventListener('beforeunload', saveDraft);
})();
