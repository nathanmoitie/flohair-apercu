// Effet "coupe au défilement" : un petit composant React, sans installation.
(async () => {
  const mount = document.getElementById('coupe');
  // Si le visiteur a demandé moins d'animations, on n'affiche rien.
  // Pas d'effet en mode édition (?edit), pour ne pas l'enregistrer dans la page.
  if (new URLSearchParams(location.search).has('edit')) return;
  if (!mount || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const React = await import('https://esm.sh/react@19.3.1');
  const { createRoot } = await import('https://esm.sh/react-dom@19.3.1/client?deps=react@19.3.1');
  const htm = (await import('https://esm.sh/htm@3')).default;
  const html = htm.bind(React.createElement); // permet d'écrire du "presque JSX"
  const { useState, useEffect, useRef } = React;

  // Garde un nombre entre 0 et 1
  const limiter = (n) => Math.min(1, Math.max(0, n));

  // Indique où on en est dans la section : 0 au début, 1 à la fin
  function useProgression(ref) {
    const [p, setP] = useState(0);
    useEffect(() => {
      const mesurer = () => {
        const r = ref.current.getBoundingClientRect();
        const ecran = ref.current.firstElementChild; // la partie qui reste fixe
        const haut = parseFloat(getComputedStyle(ecran).top) || 0;
        setP(limiter((haut - r.top) / (r.height - ecran.offsetHeight)));
      };
      mesurer();
      window.addEventListener('scroll', mesurer, { passive: true });
      window.addEventListener('resize', mesurer);
      return () => {
        window.removeEventListener('scroll', mesurer);
        window.removeEventListener('resize', mesurer);
      };
    }, []);
    return p;
  }

  // Les ciseaux en 3D, construits avec three.js
  const THREE = await import('https://esm.sh/three@0.180.0');
  const { RoomEnvironment } = await import('https://esm.sh/three@0.180.0/examples/jsm/environments/RoomEnvironment.js');

  function creerScene(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(260, 320, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const scene = new THREE.Scene();
    // Un "studio photo" virtuel : c'est lui qui donne les reflets au métal
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    const lampe = new THREE.DirectionalLight(0xffffff, 1.5);
    lampe.position.set(3, 4, 6);
    scene.add(lampe);

    const camera = new THREE.PerspectiveCamera(30, 260 / 320, 0.1, 100);
    camera.position.z = 18.7;

    const acier = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.22 });
    const dore = new THREE.MeshStandardMaterial({ color: 0xc89b52, metalness: 1, roughness: 0.28 });

    // Une moitié = une lame, une branche et un anneau
    function moitie(miroir) {
      const forme = new THREE.Shape();
      forme.moveTo(-0.08, 0.35);
      forme.lineTo(0.48, 0.1);
      forme.quadraticCurveTo(0.42, -2.2, 0.04, -4);
      forme.lineTo(-0.08, -0.3);
      const lame = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, {
        depth: 0.08, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3 }), acier);

      const courbe = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.05, 0.1, 0), new THREE.Vector3(-0.3, 1.5, 0), new THREE.Vector3(-0.95, 2.25, 0));
      const branche = new THREE.Mesh(new THREE.TubeGeometry(courbe, 30, 0.17, 16), dore);

      const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.19, 20, 60), dore);
      anneau.position.set(-1.35, 2.95, 0);
      anneau.scale.y = 1.12;

      const dessin = new THREE.Group();
      dessin.add(lame, branche, anneau);
      dessin.scale.x = miroir;
      const pivot = new THREE.Group();
      pivot.add(dessin);
      pivot.position.z = miroir * 0.1;
      return pivot;
    }

    const a = moitie(1);
    const b = moitie(-1);
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.6, 32), dore);
    vis.rotation.x = Math.PI / 2;
    const ciseaux = new THREE.Group();
    ciseaux.add(a, b, vis);
    scene.add(ciseaux);

    return {
      dessiner(snip, lacet) {
        const angle = 0.1 + 0.26 * Math.abs(Math.sin(snip * Math.PI * 4)); // clac, clac
        a.rotation.z = angle;
        b.rotation.z = -angle;
        ciseaux.rotation.y = lacet; // léger tour sur eux-mêmes
        ciseaux.rotation.x = -0.2;
        renderer.render(scene, camera);
      },
      detruire() { renderer.dispose(); },
    };
  }

  function Ciseaux({ snip, lacet, style }) {
    const canvas = useRef(null);
    const scene = useRef(null);
    useEffect(() => {
      scene.current = creerScene(canvas.current);
      return () => scene.current.detruire();
    }, []);
    useEffect(() => { scene.current.dessiner(snip, lacet); }, [snip, lacet]);
    return html`<canvas className="ciseaux" ref=${canvas} style=${style} aria-hidden="true" />`;
  }

  // Taille de l'écran collant, pour tout dessiner à la bonne échelle
  function useTaille(ref) {
    const [t, setT] = useState({ w: 1000, h: 700 });
    useEffect(() => {
      const mesurer = () => {
        const e = ref.current.firstElementChild;
        setT({ w: e.offsetWidth, h: e.offsetHeight });
      };
      mesurer();
      window.addEventListener('resize', mesurer);
      return () => window.removeEventListener('resize', mesurer);
    }, []);
    return t;
  }

  // Le contour du logo (relevé sur l'image du salon), en 420 points régulièrement espacés
  const LOGO = {"w":1011,"h":1016,"cx":0.5072,"cy":0.5835,"rmin":0.1798,"pts":[[0.314,0.0305],[0.3245,0.0308],[0.335,0.0316],[0.3453,0.033],[0.3555,0.035],[0.3654,0.0376],[0.3751,0.0407],[0.3845,0.0445],[0.3936,0.0488],[0.4023,0.0536],[0.4108,0.0587],[0.4189,0.0643],[0.4267,0.07],[0.4343,0.0759],[0.4417,0.0818],[0.449,0.0876],[0.4562,0.0931],[0.4634,0.0984],[0.4707,0.1033],[0.4781,0.1076],[0.4856,0.1115],[0.4933,0.1147],[0.5011,0.1173],[0.5091,0.1192],[0.5171,0.1204],[0.5253,0.1209],[0.5336,0.1207],[0.542,0.1197],[0.5504,0.118],[0.5589,0.1157],[0.5676,0.1128],[0.5763,0.1093],[0.5851,0.1054],[0.594,0.1011],[0.6031,0.0967],[0.6123,0.0921],[0.6217,0.0875],[0.6313,0.0831],[0.641,0.0788],[0.6509,0.0748],[0.661,0.0711],[0.6712,0.0679],[0.6816,0.065],[0.6921,0.0627],[0.7027,0.0608],[0.7133,0.0593],[0.7241,0.0584],[0.7348,0.0581],[0.7456,0.0582],[0.7563,0.0589],[0.767,0.0601],[0.7776,0.0619],[0.788,0.0641],[0.7984,0.0669],[0.8086,0.0703],[0.8186,0.0741],[0.8284,0.0785],[0.8379,0.0833],[0.8472,0.0887],[0.8562,0.0945],[0.865,0.1007],[0.8734,0.1074],[0.8815,0.1145],[0.8892,0.122],[0.8966,0.1298],[0.9036,0.138],[0.9103,0.1465],[0.9165,0.1553],[0.9224,0.1644],[0.9279,0.1738],[0.933,0.1834],[0.9376,0.1932],[0.9419,0.2032],[0.9458,0.2133],[0.9492,0.2237],[0.9522,0.2341],[0.9548,0.2447],[0.957,0.2554],[0.9588,0.2661],[0.9601,0.277],[0.9611,0.2878],[0.9616,0.2987],[0.9618,0.3096],[0.9615,0.3206],[0.9608,0.3315],[0.9597,0.3423],[0.9582,0.3531],[0.9563,0.3639],[0.954,0.3745],[0.9513,0.3851],[0.9482,0.3956],[0.9447,0.4059],[0.9408,0.4162],[0.9365,0.4262],[0.9319,0.4362],[0.9269,0.4459],[0.9216,0.4555],[0.916,0.465],[0.9101,0.4743],[0.9038,0.4834],[0.8974,0.4923],[0.8906,0.5011],[0.8836,0.5097],[0.8764,0.5181],[0.8691,0.5264],[0.8615,0.5346],[0.8538,0.5426],[0.8459,0.5506],[0.8379,0.5584],[0.8298,0.5661],[0.8216,0.5737],[0.8133,0.5812],[0.8049,0.5886],[0.7965,0.596],[0.788,0.6033],[0.7794,0.6106],[0.7708,0.6178],[0.7621,0.625],[0.7535,0.6321],[0.7447,0.6392],[0.736,0.6462],[0.7273,0.6533],[0.7185,0.6603],[0.7098,0.6673],[0.7011,0.6743],[0.6925,0.6813],[0.684,0.6884],[0.6756,0.6955],[0.6673,0.7026],[0.6594,0.7097],[0.6517,0.7169],[0.6444,0.7242],[0.6376,0.7315],[0.6313,0.7389],[0.6257,0.7464],[0.6207,0.7539],[0.6166,0.7615],[0.6132,0.7691],[0.6108,0.7768],[0.6092,0.7845],[0.6085,0.7921],[0.6086,0.7997],[0.6097,0.8072],[0.6116,0.8146],[0.6143,0.8217],[0.6178,0.8284],[0.6221,0.8348],[0.6271,0.8408],[0.6329,0.8462],[0.6394,0.8511],[0.6466,0.8554],[0.6544,0.8591],[0.6629,0.8623],[0.6718,0.8649],[0.6812,0.8671],[0.6911,0.8688],[0.7012,0.8701],[0.7117,0.8711],[0.7224,0.8718],[0.7332,0.8724],[0.7442,0.8728],[0.7552,0.8731],[0.7664,0.8733],[0.7775,0.8734],[0.7887,0.8735],[0.7999,0.8736],[0.8111,0.8737],[0.8223,0.8739],[0.8334,0.8741],[0.8444,0.8744],[0.8553,0.8749],[0.866,0.8755],[0.8765,0.8763],[0.8866,0.8774],[0.8964,0.8788],[0.9057,0.8806],[0.9144,0.8829],[0.9224,0.8856],[0.9295,0.8889],[0.9358,0.8927],[0.941,0.8971],[0.9452,0.902],[0.9483,0.9073],[0.9501,0.913],[0.9509,0.919],[0.9504,0.9251],[0.9488,0.9313],[0.946,0.9374],[0.9422,0.9433],[0.9374,0.9489],[0.9317,0.954],[0.9251,0.9587],[0.9177,0.9628],[0.9097,0.9664],[0.901,0.9695],[0.8918,0.972],[0.8821,0.9741],[0.8721,0.9757],[0.8617,0.977],[0.8511,0.9779],[0.8403,0.9787],[0.8294,0.9792],[0.8184,0.9795],[0.8072,0.9798],[0.7961,0.98],[0.7849,0.9801],[0.7737,0.9801],[0.7624,0.9801],[0.7512,0.9802],[0.7399,0.9802],[0.7287,0.9801],[0.7174,0.9801],[0.7061,0.9801],[0.6949,0.9801],[0.6836,0.9801],[0.6724,0.9801],[0.6611,0.9801],[0.6499,0.9801],[0.6386,0.98],[0.6273,0.98],[0.6161,0.98],[0.6048,0.98],[0.5936,0.98],[0.5823,0.98],[0.5711,0.98],[0.5598,0.9799],[0.5485,0.9799],[0.5373,0.9799],[0.526,0.9799],[0.5148,0.9799],[0.5035,0.9799],[0.4923,0.9799],[0.481,0.9798],[0.4697,0.9798],[0.4585,0.9798],[0.4472,0.9798],[0.436,0.9798],[0.4247,0.9798],[0.4135,0.9798],[0.4022,0.9797],[0.3909,0.9797],[0.3797,0.9797],[0.3684,0.9797],[0.3572,0.9797],[0.3459,0.9797],[0.3347,0.9797],[0.3234,0.9796],[0.3121,0.9796],[0.3009,0.9796],[0.2896,0.9796],[0.2784,0.9796],[0.2671,0.9796],[0.2559,0.9795],[0.2446,0.9795],[0.2334,0.9794],[0.2222,0.9793],[0.2111,0.9791],[0.2,0.9789],[0.189,0.9785],[0.1781,0.978],[0.1674,0.9772],[0.157,0.9762],[0.1468,0.9749],[0.1371,0.9732],[0.1278,0.9711],[0.119,0.9685],[0.111,0.9653],[0.1037,0.9615],[0.0973,0.9572],[0.0918,0.9524],[0.0874,0.9471],[0.0841,0.9414],[0.0819,0.9353],[0.081,0.9291],[0.0812,0.9229],[0.0827,0.9167],[0.0853,0.9108],[0.0891,0.9053],[0.0939,0.9001],[0.0998,0.8955],[0.1065,0.8914],[0.1141,0.8879],[0.1225,0.885],[0.1314,0.8825],[0.1409,0.8806],[0.1508,0.879],[0.1611,0.8778],[0.1717,0.8768],[0.1824,0.8761],[0.1933,0.8756],[0.2043,0.8751],[0.2154,0.8748],[0.2265,0.8745],[0.2376,0.8742],[0.2487,0.8738],[0.2597,0.8734],[0.2706,0.8728],[0.2814,0.8721],[0.2919,0.8712],[0.3023,0.87],[0.3123,0.8685],[0.322,0.8666],[0.3314,0.8642],[0.3403,0.8614],[0.3487,0.8581],[0.3566,0.8544],[0.364,0.8501],[0.371,0.8454],[0.3774,0.8403],[0.3834,0.8348],[0.3889,0.8291],[0.394,0.8232],[0.3986,0.817],[0.4028,0.8108],[0.4064,0.8045],[0.4094,0.7981],[0.4117,0.7916],[0.4133,0.7851],[0.4141,0.7784],[0.414,0.7716],[0.4129,0.7648],[0.4109,0.7577],[0.408,0.7506],[0.4042,0.7433],[0.3996,0.736],[0.3942,0.7285],[0.3883,0.721],[0.3818,0.7135],[0.3748,0.7059],[0.3675,0.6982],[0.3599,0.6906],[0.3521,0.683],[0.3442,0.6754],[0.3361,0.6678],[0.3279,0.6602],[0.3198,0.6525],[0.3115,0.6449],[0.3033,0.6373],[0.295,0.6297],[0.2868,0.622],[0.2786,0.6144],[0.2704,0.6067],[0.2623,0.599],[0.2542,0.5912],[0.2462,0.5834],[0.2382,0.5755],[0.2302,0.5676],[0.2224,0.5596],[0.2147,0.5515],[0.207,0.5434],[0.1995,0.5351],[0.1921,0.5268],[0.1848,0.5183],[0.1777,0.5098],[0.1707,0.5011],[0.1639,0.4924],[0.1573,0.4836],[0.1507,0.4748],[0.1443,0.466],[0.138,0.4571],[0.1317,0.4484],[0.1254,0.4398],[0.1192,0.4314],[0.1129,0.4231],[0.1065,0.4152],[0.1001,0.4075],[0.0937,0.4001],[0.0873,0.393],[0.0809,0.3861],[0.0747,0.3795],[0.0688,0.373],[0.0632,0.3666],[0.0582,0.3603],[0.0538,0.3539],[0.0502,0.3475],[0.0475,0.341],[0.0456,0.3344],[0.0448,0.3277],[0.0449,0.3209],[0.0459,0.3139],[0.0477,0.3069],[0.0503,0.2998],[0.0535,0.2925],[0.0571,0.2851],[0.0611,0.2776],[0.0652,0.2698],[0.0695,0.2617],[0.0738,0.2534],[0.078,0.2449],[0.0822,0.236],[0.0864,0.2269],[0.0905,0.2176],[0.0946,0.2081],[0.0988,0.1985],[0.1031,0.1888],[0.1076,0.1792],[0.1123,0.1695],[0.1172,0.1599],[0.1225,0.1505],[0.1281,0.1412],[0.134,0.1322],[0.1403,0.1234],[0.1469,0.1148],[0.1539,0.1065],[0.1612,0.0986],[0.1689,0.091],[0.1769,0.0837],[0.1852,0.0769],[0.1939,0.0704],[0.2028,0.0644],[0.212,0.0588],[0.2214,0.0536],[0.2311,0.049],[0.241,0.0448],[0.2511,0.0412],[0.2613,0.038],[0.2717,0.0354],[0.2822,0.0334],[0.2928,0.0319],[0.3034,0.0309]]};
  const POINTS = LOGO.pts.length;

  const adoucir = (x) => x * x * (3 - 2 * x);   // départ et arrivée en douceur
  const melange = (a, b, t) => a + (b - a) * t;

  const Photo = ({ n, place, titre, style }) => html`
    <figure className=${`cadre ${place}`} style=${style}>
      <img src=${`img/salon-${n}.jpg`} alt="" />
      <figcaption>${titre}</figcaption>
    </figure>`;

  // ---------- La scène qui apparaît après la coupe ----------
  const PHOTOS_ARCHES = [3, 2, 4, 5, 1];
  const FAITS = [
    ['Fauteuil massant', 'Au bac, pendant le shampoing.'],
    ['Serviette chaude', 'Le petit plus cité dans les avis.'],
    ['Le temps du conseil', 'On parle de vos cheveux avant de couper.'],
  ];
  const MOTS = ['Place', 'à', 'vos', 'envies.'];
  const alea = (() => { let n = 11; return () => (n = (n * 16807) % 2147483647) / 2147483647; })();
  const etincelles = Array.from({ length: 30 }, () => ({
    x: alea() * 100, y: alea() * 100, taille: 2 + alea() * 4, vitesse: 0.15 + alea() * 0.5, delai: alea() * 4,
  }));

  function Scene({ q, ouverture, w, h }) {
    const mobile = w < 640;
    const t1 = adoucir(limiter(q / 0.22));              // le titre monte
    const sous = limiter((q - 0.1) / 0.1);                // le sous-titre apparaît
    const defile = adoucir(limiter((q - 0.1) / 0.72));    // la file d'arches avance

    // Les arches : même forme que les miroirs du salon
    const hauteur = Math.min(h * (mobile ? 0.44 : 0.5), 460);
    const largeur = Math.min(hauteur / 1.3, w * 0.62);
    const ecart = largeur * 0.14;
    const total = PHOTOS_ARCHES.length * largeur + (PHOTOS_ARCHES.length - 1) * ecart;
    const decalage = w * 0.12 - defile * (total - w * 0.76);

    // Les 3 atouts, puis le bouton de réservation
    const faitActif = (i) => {
      const debut = 0.3 + i * 0.18, fin = debut + 0.18;
      return limiter(Math.min((q - debut) / 0.04, (fin - q) / 0.04));
    };
    const final = limiter((q - 0.84) / 0.06);

    return html`
      <div className="scene">
        ${etincelles.map((e, i) => html`
          <span key=${i} className="etincelle" style=${{
            left: `${e.x}%`, top: `${((e.y - q * 80 * e.vitesse) % 100 + 100) % 100}%`,
            width: `${e.taille}px`, height: `${e.taille}px`, animationDelay: `${e.delai}s`,
          }} />`)}

        <div className="scene__tete" style=${{
          top: `${h * melange(0.5, 0.14, t1)}px`,
          transform: `translate(-50%, -50%) scale(${melange(1, 0.62, t1)})`,
        }}>
          <h2>${MOTS.map((m, i) => html`<span key=${i} style=${{
            opacity: limiter(ouverture * 4 - i * 0.7), transform: `translateY(${(1 - limiter(ouverture * 4 - i * 0.7)) * 24}px)`,
          }}>${m} </span>`)}</h2>
          <p style=${{ opacity: sous, transform: `translateY(${(1 - sous) * 14}px)` }}>Coupe, couleur et soins chez Floriane, rue de Bruxelles 11.</p>
        </div>

        <div className="arches" style=${{ top: `${h * 0.33}px`, height: `${hauteur}px`, transform: `translateX(${decalage}px)`, gap: `${ecart}px` }}>
          ${PHOTOS_ARCHES.map((n, i) => {
            const centre = decalage + i * (largeur + ecart) + largeur / 2;
            const focus = limiter(1 - Math.abs(centre - w / 2) / (w * 0.5));
            const monte = 1 - adoucir(limiter(q * 6 - i * 0.35));
            return html`
              <figure key=${i} className="arche" style=${{
                width: `${largeur}px`, height: `${hauteur}px`,
                borderRadius: `${largeur / 2}px ${largeur / 2}px 14px 14px`,
                opacity: (0.55 + 0.45 * focus) * (1 - monte),
                transform: `translateY(${monte * h * 0.5 + Math.sin(i * 1.1 + q * 4) * h * 0.012}px) scale(${0.9 + 0.14 * focus})`,
              }}>
                <img src=${`img/salon-${n}.jpg`} alt="" style=${{ objectPosition: `${melange(25, 75, defile)}% 60%` }} />
              </figure>`;
          })}
        </div>

        <div className="regle" style=${{ width: `${adoucir(limiter(q / 0.3)) * Math.min(w * 0.6, 560)}px` }} />

        <div className="bas">
          ${FAITS.map(([titre, texte], i) => html`
            <p key=${i} className="fait" style=${{ opacity: faitActif(i) * (1 - final), transform: `translateY(${(1 - faitActif(i)) * 10}px)` }}>
              <strong>${titre}</strong><span>${texte}</span>
            </p>`)}
          <div className="final" style=${{ opacity: final, transform: `translateY(${(1 - final) * 14}px)`, pointerEvents: final > 0.5 ? 'auto' : 'none' }}>
            <a className="cta" href="https://salonkee.be/salon/flo-hair-artist?lang=fr" tabIndex=${final > 0.5 ? 0 : -1}>Prendre rendez-vous</a>
            <span className="preuve"><b>5/5</b> sur 35 avis vérifiés Salonkee</span>
          </div>
        </div>
      </div>`;
  }

  function Coupe() {
    const ref = useRef(null);
    const p = useProgression(ref);
    const { w, h } = useTaille(ref);
    const mobile = w < 640;

    // Les temps de l'animation
    const decoupe = limiter(p / 0.2);               // 1. les ciseaux font le tour du logo
    const chute = limiter((p - 0.2) / 0.07);        // 2. le logo découpé se détache et tombe
    const ouverture = limiter((p - 0.25) / 0.14);   // 3. l'ouverture grandit et révèle la scène
    const q = limiter((p - 0.39) / 0.61);           // 4. la scène se déploie

    // Le logo, au centre de l'écran
    const cote = Math.min(h * (mobile ? 0.5 : 0.58), w * (mobile ? 0.56 : 0.6), 560);
    const LW = cote * (LOGO.w / Math.max(LOGO.w, LOGO.h));
    const LH = cote * (LOGO.h / Math.max(LOGO.w, LOGO.h));
    const x0 = w / 2 - LW / 2;
    const y0 = h / 2 - LH / 2;
    const vers = ([x, y]) => [x0 + x * LW, y0 + y * LH];
    const trace = LOGO.pts.map((pt, i) => (i ? 'L' : 'M') + vers(pt).map((v) => v.toFixed(1)).join(' ')).join('') + 'Z';

    // Position et direction des ciseaux sur le contour (direction lissée sur quelques points)
    const i = Math.min(POINTS - 1, Math.floor(decoupe * POINTS));
    const [px, py] = vers(LOGO.pts[i]);
    const avant = vers(LOGO.pts[(i + 6) % POINTS]);
    const arriere = vers(LOGO.pts[(i - 6 + POINTS) % POINTS]);
    const angle = Math.atan2(avant[1] - arriere[1], avant[0] - arriere[0]);
    const echelleCiseaux = mobile ? 0.5 : 0.6;
    const lame = 128 * echelleCiseaux * 0.9;  // du centre du dessin à la pointe des lames
    const ox = px - Math.cos(angle) * lame;
    const oy = py - Math.sin(angle) * lame;

    // L'ouverture grandit à partir du centre du logo
    const [gx, gy] = vers([LOGO.cx, LOGO.cy]);
    const grandit = (Math.hypot(w, h) / (2 * LOGO.rmin * cote)) * 1.2;
    const echelle = Math.exp(ouverture * ouverture * Math.log(grandit));
    const sortie = limiter(ouverture * 1.6);
    const tombe = `translate(0 ${chute * chute * h * 0.7}) rotate(${chute * 12} ${gx} ${gy})`;

    // Les quatre photos autour du logo.
    // Sur ordinateur, elles restent dans les coins. Sur téléphone, elles se rangent
    // en deux paires, juste au-dessus et juste au-dessous du logo, à sa taille.
    const course = mobile ? [40, 20] : [60, 30];
    const quitte = (dx, dy, tourne = 0) => ({
      opacity: 1 - sortie,
      transform: `translate(${dx * sortie * course[0]}px, ${dy * sortie * course[1]}px) rotate(${tourne}deg)`,
    });
    const marge = 14, ecart = 10;
    const lc = Math.max(86, Math.min((w - 2 * marge - ecart) / 2, ((h - LH) / 2 - 80) / 0.75, 190));
    const hc = lc * 0.75 + 38;                                          // hauteur d'un cadre : photo 4/3 + marges + légende
    const jeu = Math.max(12, Math.min(34, (h - LH) / 2 - hc - 22));     // distance entre les cadres et le logo
    const haut = (y) => `${Math.max(8, Math.min(h - hc - 8, y)).toFixed(0)}px`;
    const bordsMobile = { width: `${lc.toFixed(0)}px`, bottom: 'auto' };
    const cadres = mobile ? [
      { n: '1', place: 'cadre--1', titre: 'La vitrine', style: { ...bordsMobile, left: `${marge}px`, right: 'auto', top: haut(y0 - jeu - hc - 12), ...quitte(-1, -1, -1.4) } },
      { n: '5', place: 'cadre--3', titre: 'L’accueil', style: { ...bordsMobile, right: `${marge}px`, left: 'auto', top: haut(y0 - jeu - hc + 6), ...quitte(1, -1, 1.2) } },
      { n: '3', place: 'cadre--2', titre: 'Le bac', style: { ...bordsMobile, left: `${marge}px`, right: 'auto', top: haut(y0 + LH + jeu + 6), ...quitte(-1, 1, 1.2) } },
      { n: '4', place: 'cadre--4', titre: 'Les postes', style: { ...bordsMobile, right: `${marge}px`, left: 'auto', top: haut(y0 + LH + jeu - 8), ...quitte(1, 1, -1.4) } },
    ] : [
      { n: '1', place: 'cadre--1', titre: 'La vitrine', style: quitte(-1, -1) },
      { n: '3', place: 'cadre--2', titre: 'Le bac', style: quitte(-1, 1) },
      { n: '5', place: 'cadre--3', titre: 'L’accueil', style: quitte(1, -1) },
      { n: '4', place: 'cadre--4', titre: 'Les postes', style: quitte(1, 1) },
    ];

    return html`
      <section className="coupe" ref=${ref}>
        <div className="coupe__ecran">
          <${Scene} q=${q} ouverture=${ouverture} w=${w} h=${h} />

          <svg className="feuille" viewBox=${`0 0 ${w} ${h}`} aria-hidden="true">
            <defs>
              <radialGradient id="papier" gradientUnits="userSpaceOnUse" cx=${w / 2} cy=${h * 0.45} r=${Math.max(w, h) * 0.75}>
                <stop offset="0.3" style=${{ stopColor: 'var(--pan)' }} />
                <stop offset="1" style=${{ stopColor: 'var(--color-paper-3)' }} />
              </radialGradient>
              <mask id="trou" maskUnits="userSpaceOnUse" x="0" y="0" width=${w} height=${h}>
                <rect width=${w} height=${h} fill="white" />
                <path d=${trace} fill="black" transform=${`translate(${gx} ${gy}) scale(${echelle}) translate(${-gx} ${-gy})`} />
              </mask>
              <filter id="relief" x="-20%" y="-20%" width="140%" height="150%">
                <feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#2b1208" flood-opacity="0.35" />
              </filter>
            </defs>
            <rect width=${w} height=${h} fill="url(#papier)" mask="url(#trou)" />
            <g transform=${tombe} filter=${chute > 0 ? 'url(#relief)' : undefined} opacity=${limiter(1 - (chute - 0.85) * 6.6)}>
              <path d=${trace} fill="url(#papier)" stroke="url(#papier)" stroke-width="3" stroke-linejoin="round" />
              <image href="img/logo-mark.png" x=${x0} y=${y0} width=${LW} height=${LH} />
            </g>
          </svg>

          ${cadres.map((c) => html`<${Photo} key=${c.n} n=${c.n} place=${c.place} titre=${c.titre} style=${c.style} />`)}

          <${Ciseaux} snip=${decoupe * 2.5} lacet=${0.4 * Math.sin(decoupe * Math.PI * 2)} style=${{
            width: `${260 * echelleCiseaux}px`, height: `${320 * echelleCiseaux}px`,
            left: `${ox - 130 * echelleCiseaux}px`, top: `${oy - 160 * echelleCiseaux}px`,
            transform: `rotate(${angle - Math.PI / 2}rad) scale(${1 - chute * 0.3})`,
            opacity: limiter(decoupe * 25) * limiter(1 - chute * 2.5),
          }} />
        </div>
      </section>`;
  }

  createRoot(mount).render(html`<${Coupe} />`);
})();
