/* Tarot Kartları E-Sergisi: kart çarkı, dizin, büyük eser görünümü.
   Sayfa bu dosya olmadan da okunur; bağlantılar o zaman kart görselini açar. */
(() => {
  "use strict";
  const $ = (s, k = document) => k.querySelector(s);
  const $$ = (s, k = document) => [...k.querySelectorAll(s)];
  const yap = (ad, ...ic) => { const x = document.createElement(ad); x.append(...ic); return x; };
  const sinirla = (x, a, b) => Math.min(b, Math.max(a, x));
  const sakin = matchMedia("(prefers-reduced-motion: reduce)");
  const dlg = $("#kart"), menu = $("#menu"), acilis = $(".acilis"), ust = $(".ust");

  /* kilim bordüründe her ilmek, ekran ölçeği ne olursa olsun aynı sayıda noktaya oturur */
  function ilmekBoyu() {
    const kok = document.documentElement, d = devicePixelRatio || 1;
    kok.style.removeProperty("--kc");
    kok.style.setProperty("--kc", Math.max(1, Math.ceil(parseFloat(getComputedStyle(kok).getPropertyValue("--kc")) * d - .5)) / d + "px");
  }
  ilmekBoyu();
  addEventListener("resize", ilmekBoyu);

  if (!dlg || !dlg.showModal) return;

  /* ---------- bilgiler sayfanın kendisinden okunur: index.html'de değişen metin burada da değişir ---------- */
  const G = {};
  $$(".oda").forEach(o => {
    G[o.id] = { ad: $(".gad", o).textContent, no: $(".no", o), bilgi: $(".not", o).textContent, stil: o.getAttribute("style") };
  });
  const E = $$(".eser").map(f => {
    const a = $("a[data-e]", f), im = $("img", a);
    return {
      s: a.dataset.e, g: f.closest(".oda").id, k: $("figcaption", f).textContent, alt: im.alt, im,
      r: im.getAttribute("width") / im.getAttribute("height"),
      boy: a.dataset.boy.split(" ").map(x => [x[0], +x.slice(1)])
    };
  });
  const yer = new Map(E.map((e, i) => [e.s, i]));
  const kart = (e, b) => `img/kart/${e.s}-${b}.jpg`;
  // duvardan çıkarılan kart çarkta ve tasarımcılarda da görünmez
  $$("[data-e]").filter(x => !yer.has(x.dataset.e)).forEach(x => (x.closest("li") || x).remove());
  // bağlantılar görsel dosyası yerine kart görünümünü açsın
  $$("a[data-e]").forEach(a => { a.href = "#/" + a.dataset.e; });

  /* Görünüm geçişi: tarayıcı destekliyorsa kart duvardan büyüyerek açılır, desteklemiyorsa doğrudan açılır. */
  let suren = null;
  function gecis(ad, eski, is, yeni) {
    if (!document.startViewTransition || sakin.matches || document.hidden) { is(); return; }
    if (suren) suren.skipTransition();
    if (eski) eski.style.viewTransitionName = ad;
    const g = suren = document.startViewTransition(() => {
      if (eski) eski.style.viewTransitionName = "";
      is();
      const y = yeni && yeni();
      if (y) { y.style.viewTransitionName = ad; g.yeni = y; }
    });
    g.ready.catch(() => {});
    g.finished.catch(() => {}).then(() => { if (g.yeni) g.yeni.style.viewTransitionName = ""; if (suren === g) suren = null; });
  }
  // ekranın bir noktasındaki bölüm; telefonda adres çubuğu da onun rengini alır
  const BOLGE = ".oda,.acilis,.kilim,.dizin a,.eller,.kunye";
  const altinda = (x, y) => document.elementsFromPoint(x, y).map(e => e.closest(BOLGE)).find(Boolean);
  const tema = $('meta[name="theme-color"]'), BASLIK = document.title;
  function temaRengi() {
    const b = dlg.open ? dlg : menu.open ? null : altinda(innerWidth / 2, 1);
    const r = b ? getComputedStyle(b).getPropertyValue("--d").trim() : "#fff";
    if (tema && r && tema.content !== r) tema.content = r;
  }
  // pencere açıkken sayfa kaymaz, kapanınca kaldığı yerde durur
  let kaldigi = null;
  const kilitle = () => {
    const kok = document.documentElement, acik = dlg.open || menu.open;
    if (acik) kaldigi ??= scrollY;
    kok.classList.toggle("kilit", acik);
    kok.classList.toggle("dizinde", menu.open);
    if (!acik && kaldigi !== null) { scrollTo({ top: kaldigi, behavior: "instant" }); kaldigi = null; }
    if (!dlg.open) document.title = BASLIK;
    temaRengi();
  };
  [dlg, menu].forEach(d => d.addEventListener("close", kilitle));
  const gorunur = el => {
    const k = el.getBoundingClientRect();
    return k.width > 0 && k.bottom > 0 && k.top < innerHeight && k.right > 0 && k.left < innerWidth;
  };

  /* ---------- çark ----------
     Kart kart ilerler: bir kart ortada dik durur, adı altında yazar, sonra sıradaki gelir. Dönerken ad gizlenir,
     zemin rengini korur, hız kartların tek tek seçilebildiği sınırda kalır. Hareketi tarayıcının kendi canlandırması
     yürütür; sayfa o sırada başka bir iş yapsa da çark takılmaz. */
  const kap = $(".cark-kap"), cark = $(".cark"), o = $(".o"), simdi = $(".simdi");
  const ck = $$(".ck"), aci = ck.map(x => +x.dataset.a), kc = ck.map(x => E[yer.get(x.dataset.e)]), N = ck.length;
  const rk = parseFloat(getComputedStyle(acilis).getPropertyValue("--rk"));   // çarkın yarıçapı, kart yüksekliği cinsinden
  const DURMA = 1700, GECIS = 850;         // kartın ortada durma ve bir sonrakine geçme süresi (ms)
  let bekleme = 0;                         // elle çevirince ya da kart kapanınca çark bu ana kadar bekler
  let don = 0, odak = 0, hareket = null, tutus = null, sayac = 0, acma = 0, ustunde = false, durdu = false, ekranda = 1, tasindi = false;
  let acilisi = null;                      // açılış hareketi sürerken onu bitiren işlev

  const cevre = (x, m) => (x % m + m) % m, enKisa = a => cevre(a + 180, 360) - 180;
  const dondur = a => `rotate(${a.toFixed(3)}deg)`;
  const enYakin = a => aci.reduce((en, x, i) => Math.abs(enKisa(x + a)) < Math.abs(enKisa(aci[en] + a)) ? i : en, 0);
  const yumusak = p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
  const yavasla = p => 1 - (1 - p) ** 3;
  // çevirme: çabuk hızlanır, yavaşlayarak durur
  const HA = .22, HN = 1.7, HS = (1 - HA) / (HN + 1), HT = HA / 2 + HS;
  const cevirme = p => (p < HA ? p * p / HA / 2 : HT - HS * ((1 - p) / (1 - HA)) ** (HN + 1)) / HT;

  const koy = a => { don = a; cark.style.transform = o.style.transform = dondur(a); };
  const buyut = i => ck.forEach((x, j) => x.classList.toggle("bu", j === i));
  const renklendir = i => { acilis.style.setProperty("--d", ck[i].dataset.d); temaRengi(); };
  function adYaz(i) {
    $("b", simdi).textContent = G[kc[i].g].ad;
    $("span", simdi).textContent = kc[i].k;
    $("a", simdi).href = "#/" + kc[i].s;
    acilis.classList.remove("doniyor");
  }

  // süren hareketi olduğu yerde keser
  function kes() {
    clearTimeout(sayac); clearTimeout(acma); acma = 0;
    if (!hareket) return;
    const h = hareket, p = sinirla((h.an.currentTime || 0) / h.sure, 0, 1);
    hareket = null;
    h.zaman.forEach(clearTimeout);
    h.an.onfinish = null; h.an.cancel(); h.ao.cancel();
    koy(h.ilk + (h.son - h.ilk) * h.egri(p));
  }
  // çarkı i. kart ortaya gelecek biçimde "son" açısına götürür
  function gotur(i, son, sure, egri, cevrildi) {
    kes();
    if (sakin.matches || !cark.animate) { yerlesti(i, cevrildi); return; }
    const ilk = don, n = Math.ceil(sure / 40), kare = [];
    for (let j = 0; j <= n; j++) kare.push({ transform: dondur(ilk + (son - ilk) * egri(j / n)) });
    acilis.classList.add("doniyor");
    const h = hareket = { ilk, son, sure, egri, cevrildi, an: cark.animate(kare, sure), ao: o.animate(kare, sure), zaman: [] };
    koy(son);
    // tek kartlık geçişte renk kartla birlikte gelir; çevirmede çark durmaya yaklaşana kadar değişmez
    if (cevrildi) { buyut(-1); h.zaman.push(setTimeout(() => { buyut(i); renklendir(i); }, sure - 900)); } else { buyut(i); renklendir(i); }
    h.zaman.push(setTimeout(() => adYaz(i), sure - 250));
    h.an.onfinish = () => { hareket = null; yerlesti(i, cevrildi); };
  }
  // kart ortada: ad, renk ve keskin görsel yerine konur, sıradaki geçiş kurulur
  function yerlesti(i, cevrildi) {
    odak = i; koy(-aci[i]);
    buyut(i); renklendir(i); adYaz(i); keskin();
    if (!cevrildi) { planla(); return; }
    // çevirmeyle gelen kart adıyla birlikte biraz durur, sonra açılır; bu sırada başka yere geçildiyse açılmaz
    clearTimeout(sayac);
    acma = setTimeout(() => {
      acma = 0;
      if (dlg.open || menu.open || document.hidden || ekranda < .6) { planla(); return; }
      kaynak = ck[i].firstElementChild; icerden = true; location.hash = "#/" + kc[i].s;
    }, sakin.matches ? 0 : 600);
  }
  const serbest = () => !(sakin.matches || durdu || ustunde || tutus || hareket || acma || acilisi || ekranda < .35 || document.hidden || dlg.open || menu.open);
  function planla() {
    clearTimeout(sayac);
    if (serbest()) sayac = setTimeout(() => {
      if (!serbest()) return;
      if (!ck[(odak + 4) % N].firstElementChild.complete) { planla(); return; }   // görünecek kart henüz gelmedi
      const i = (odak + 1) % N;
      gotur(i, don - cevre(aci[i] + don, 360), GECIS, yumusak);
    }, Math.max(DURMA, bekleme - performance.now()));
  }
  const cekilen = new Set();
  function cevir() {
    if (hareket && hareket.cevrildi) return;
    if (acilisi) acilisi();
    kes();
    // 14 ile 22 kart ilerisinden, daha önce gelmemiş bir kart
    const bas = enYakin(don), onde = [14, 15, 16, 17, 18, 19, 20, 21, 22].map(n => (bas + n) % N), yeni = onde.filter(i => !cekilen.has(i)), l = yeni.length ? yeni : onde;
    const i = l[Math.floor(Math.random() * l.length)], yol = cevre(aci[i] + don, 360);
    cekilen.add(i);
    if (cekilen.size > N - 9) cekilen.clear();
    gotur(i, don - yol, 1500 + yol * 7, cevirme, true);
  }

  /* keskin görseller yalnız çark dururken, ekrandaki kartlara konur; hareket sırasında hiçbir görsel değişmez */
  const gelenler = new Set();
  function keskin() {
    gelenler.forEach(im => { im.sizes = "540px"; }); gelenler.clear();
    const kh = ck[0].offsetHeight * 1.06 * Math.min(devicePixelRatio || 1, 2);
    [0, 1, -1, 2, -2, 3, -3, 4].forEach(n => {
      const i = cevre(odak + n, N), e = kc[i], im = ck[i].firstElementChild;
      if ((n < 0 || n > 2) && !gorunur(im)) return;       // görünmeyenlerden yalnız sıradaki ikisi
      if (im.istendi || kh * e.r <= e.boy.find(x => x[0] === "s")[1]) return;
      im.istendi = true;
      const on = new Image(), tamam = () => { if (hareket || tutus) gelenler.add(im); else im.sizes = "540px"; };
      on.src = kart(e, "o");
      if (on.decode) on.decode().then(tamam, () => { im.istendi = false; }); else on.onload = tamam;
    });
  }

  // elle çevirme: bırakılınca en yakın kart ortaya gelir
  acilis.addEventListener("pointerdown", ol => {
    if (ol.button || tutus && tutus.id !== ol.pointerId || ol.target.closest(".alt, .simdi")) return;
    const doner = !!(hareket && hareket.cevrildi);
    kes();
    tutus = { x: ol.clientX, don, son: ol.clientX, t: performance.now(), hiz: 0, tasindi: false, doner, id: ol.pointerId, R: ck[0].offsetHeight * rk };
  });
  addEventListener("pointermove", ol => {
    if (!tutus || ol.pointerId !== tutus.id) return;
    if (ol.pointerType === "mouse" && !ol.buttons) { birak(ol); return; }       // düğme pencerenin dışında bırakılmış
    const dx = ol.clientX - tutus.x, t = performance.now();
    if (!tutus.tasindi) {
      if (Math.abs(dx) <= 6) return;
      tutus.tasindi = true; acilis.classList.add("suruyor", "doniyor"); buyut(-1);
    }
    koy(tutus.don + dx / tutus.R * 57.2958);
    const v = (ol.clientX - tutus.son) / tutus.R * 57.2958 / Math.max(.004, (t - tutus.t) / 1000);
    tutus.hiz = tutus.hiz * .6 + v * .4; tutus.son = ol.clientX; tutus.t = t;
  });
  const birak = ol => {
    if (!tutus || ol.pointerId !== tutus.id) return;
    const h = tutus;
    tutus = null; bekleme = performance.now() + 4000; acilis.classList.remove("suruyor");
    if (h.tasindi || h.doner) { tasindi = true; setTimeout(() => { tasindi = false; }, 60); }   // bu bırakış tıklama sayılmaz
    const v = h.tasindi && performance.now() - h.t < 90 ? sinirla(h.hiz, -200, 200) : 0;
    const p = don + v * .4, i = enYakin(p), son = p - enKisa(aci[i] + p), yol = son - don;
    if (Math.abs(yol) < .05) { yerlesti(i); return; }
    if (v * yol > 0) gotur(i, son, sinirla(3000 * yol / v, 350, 1200), yavasla); else gotur(i, son, 380, yumusak);
  };
  addEventListener("pointerup", birak);
  addEventListener("pointercancel", birak);
  kap.addEventListener("click", ol => { if (tasindi) { ol.preventDefault(); ol.stopPropagation(); } }, true);
  kap.addEventListener("dragstart", ol => ol.preventDefault());

  // fare kartların üstünde gezinirken çark bekler, fare durunca yeniden ilerler
  let fare = 0;
  const uzeri = v => { clearTimeout(fare); if (v) fare = setTimeout(uzeri, 1200, false); if (v !== ustunde) { ustunde = v; planla(); } };
  acilis.addEventListener("pointermove", ol => { if (ol.pointerType === "mouse") uzeri(ol.clientY > ust.offsetHeight && ol.clientY < simdi.getBoundingClientRect().bottom); });
  acilis.addEventListener("pointerleave", () => uzeri(false));
  new IntersectionObserver(l => { ekranda = l[l.length - 1].intersectionRatio; planla(); }, { threshold: [0, .35, .6, 1] }).observe(acilis);
  document.addEventListener("visibilitychange", planla);
  [dlg, menu].forEach(d => d.addEventListener("close", () => { bekleme = performance.now() + 3000; planla(); }));

  // durdur / sürdür, çevir
  const dur = $("[data-dur]"), cevirD = $("[data-cevir]");
  if (!sakin.matches) {
    dur.hidden = false;
    dur.addEventListener("click", () => { durdu = !durdu; dur.setAttribute("aria-pressed", durdu); dur.setAttribute("aria-label", durdu ? "Çarkı sürdür" : "Çarkı durdur"); planla(); });
  }
  cevirD.hidden = false;
  cevirD.addEventListener("click", cevir);

  /* açılış: kartların hepsi çabuk geldiyse çark önce uzaktan bütünüyle görünür, sonra yaklaşır; bağlantı yavaşsa doğrudan yakından açılır */
  (function basla(t0) {
    const gelen = ck.filter(x => x.firstElementChild.complete).length, gecen = performance.now() - t0;
    // betik geç geldiyse açılış zaten görünmüştür, baştan oynatılmaz
    if (sakin.matches || !cark.animate || getComputedStyle(kap).visibility === "visible" || location.hash || scrollY > 10 || document.hidden || gecen > 1200 || gecen > 350 && gelen < N / 3) {
      acilis.classList.add("hazir"); yerlesti(0);
    } else if (gelen < N) setTimeout(basla, 50, t0);
    else Promise.race([Promise.all(ck.map(x => x.firstElementChild.decode().catch(() => {}))), new Promise(r => setTimeout(r, 500))]).then(() => { acilis.classList.add("hazir"); acilisiOynat(); });
  })(performance.now());
  function acilisiOynat() {
    const kh = ck[0].offsetHeight, R = kh * rk, Yc = kap.offsetTop, H = acilis.offsetHeight, h1 = $("h1", acilis);
    const s0 = Math.min(innerWidth, H) * .455 / (R + kh / 2), t0 = H / 2 - s0 * R, t1 = Yc - R;
    // başlık da çemberin ortasında doğar, çark yaklaşırken yerine iner
    const hy = H / 2 - (h1.offsetTop + h1.offsetHeight / 2), hs = Math.min(.62, 1.42 * s0 * (R - kh / 2) / $(".levha").offsetWidth);
    const SURE = 1800, n = 45, kK = [], kD = [], kH = [];
    for (let j = 0; j <= n; j++) {
      const e = yumusak(j / n), s = s0 ** (1 - e);
      kK.push({ transform: `translateY(${(t0 + (t1 - t0) * e + s * R - Yc).toFixed(1)}px) scale(${s.toFixed(5)})` });
      kD.push({ transform: dondur(40 * (1 - e)) });
      kH.push({ transform: `translateY(${(hy * (1 - e)).toFixed(1)}px) scale(${(hs ** (1 - e)).toFixed(4)})` });
    }
    acilis.classList.add("perde");
    const an = [kap.animate(kK, SURE), cark.animate(kD, SURE), o.animate(kD, SURE), h1.animate(kH, SURE)];
    const z = setTimeout(() => { acilis.classList.remove("perde"); buyut(0); }, SURE * .68), OLAY = ["wheel", "touchstart", "keydown", "pointerdown"];
    acilisi = () => {
      acilisi = null; clearTimeout(z); an.forEach(a => { a.onfinish = null; a.cancel(); });
      OLAY.forEach(x => removeEventListener(x, bitir));
      acilis.classList.remove("perde"); yerlesti(0);
    };
    const bitir = () => { if (acilisi) acilisi(); };
    an[0].onfinish = bitir;
    OLAY.forEach(x => addEventListener(x, bitir, { passive: true }));
  }

  /* ---------- üst satır: altındaki duvarın rengini alır ---------- */
  const parcalar = $$(".ust > *");
  const boya = (el, b) => {
    if (!b || el.bolge === b) return;
    el.bolge = b;
    const c = getComputedStyle(b);
    ["--d", "--y", "--s"].forEach(a => el.style.setProperty(a, c.getPropertyValue(a)));
    el.classList.toggle("saydam", b === acilis);
  };

  let sonY = scrollY, bekleyen = false;
  function kaydir() {
    bekleyen = false;
    const y = scrollY, dy = y - sonY;
    if (Math.abs(dy) > 4 || y < 10) {
      ust.classList.toggle("sakla", dy > 0 && y > innerHeight * .7);
      sonY = y;
    }
    ust.classList.toggle("basta", y < acilis.offsetHeight - 80);
    parcalar.forEach(p => { const k = p.getBoundingClientRect(); boya(p, altinda(sinirla(k.left + k.width / 2, 2, innerWidth - 2), ust.offsetHeight / 2)); });
    temaRengi();
  }
  const kaydirIste = () => { if (!bekleyen) { bekleyen = true; requestAnimationFrame(kaydir); } };
  addEventListener("scroll", kaydirIste, { passive: true });
  addEventListener("resize", () => { parcalar.forEach(p => { p.bolge = null; }); kaydirIste(); });
  document.addEventListener("focusin", ol => { if (ol.target.closest(".ust")) ust.classList.remove("sakla"); });
  kaydir();

  /* ---------- sayfa içi bağlantılar: dizindeki renk karesi duvara açılır, uzak yerlere sayfa kaymadan geçilir ---------- */
  function yereGit(bag) {
    const yer = document.getElementById(bag.hash.slice(1));
    if (!yer) return;
    const kare = bag.closest(".dizin") ? bag : null, uzak = Math.abs(yer.getBoundingClientRect().top) > innerHeight * 2.4;
    const kay = nasil => yer.scrollIntoView({ behavior: nasil, block: "start" });
    const varis = () => {
      if (menu.open) { menu.close(); kilitle(); }
      const b = $("h2", yer) || yer;
      b.setAttribute("tabindex", "-1");
      b.focus({ preventScroll: true });
    };
    history.pushState(null, "", bag.hash);
    if (!kare && !uzak && !menu.open && !sakin.matches) { varis(); kay("smooth"); return; }
    gecis("duvar", kare, () => { varis(); kay("instant"); sonY = scrollY; kaydir(); ust.classList.add("sakla"); }, () => kare ? yer : null);
  }
  const liste = $(".dizin ul");
  if (menu && liste) {
    const kopya = yap("div", liste.cloneNode(true));
    kopya.className = "dizin";
    menu.append(kopya);
    $$("[data-menu]").forEach(d => d.addEventListener("click", ol => { ol.preventDefault(); menu.showModal(); kilitle(); }));
    $(".kapat", menu).addEventListener("click", () => menu.close());
  }
  document.addEventListener("click", ol => {
    if (ol.ctrlKey || ol.metaKey || ol.shiftKey || ol.button || ol.defaultPrevented) return;
    const b = ol.target.closest('a[href^="#"]');
    if (b && !b.hash.startsWith("#/") && b.hash.length > 1) { ol.preventDefault(); yereGit(b); }
  });

  /* ---------- büyük eser görünümü ---------- */
  const sahne = $(".sahne", dlg), baski = $(".baski", dlg), tam = $(".tam", dlg);
  let bu = -1, icerden = false, kaynak = null, yon = 0;

  const en = e => e.boy[e.boy.length - 1][1], etiket = $(".etiket", dlg);

  function goster(i) {
    const e = E[i], g = G[e.g];
    bu = i;
    sifirla();
    dlg.style.cssText = g.stil;
    document.documentElement.style.setProperty("--pencere", dlg.style.getPropertyValue("--d"));
    document.title = `${g.ad}, ${e.k} | ${BASLIK}`;
    temaRengi();
    dlg.style.setProperty("--r", e.r);
    dlg.style.setProperty("--w", en(e));
    baski.dataset.e = e.s;
    $(".k-no", dlg).replaceChildren(g.no.cloneNode(true));
    $("#k-ad").textContent = g.ad;
    $(".k-kisi", dlg).textContent = e.k;
    $(".not", dlg).textContent = g.bilgi;
    $(".sayac", dlg).textContent = `${i + 1} / ${E.length}`;
    // duvardaki görsel zaten yüklüyse onunla başla, sonra keskinini getir
    tam.alt = e.alt;
    tam.removeAttribute("srcset");
    tam.src = e.im.complete && e.im.naturalWidth ? e.im.currentSrc : kart(e, "o");
    netlestir(1);
    [i + 1, i - 1].forEach(n => { const k = E[(n + E.length) % E.length]; new Image().src = kart(k, k.boy.some(x => x[0] === "m") ? "m" : "o"); });
  }
  function netlestir(s) {
    const e = E[bu], gerek = baski.offsetWidth * s * Math.min(devicePixelRatio || 1, 2);
    // orta boy ancak ekrana bol geliyorsa yeter, yoksa bir büyüğü daha net durur
    const b = e.boy.find(x => x[0] !== "s" && x[1] >= gerek * (x[0] === "o" ? 1.15 : .92)) || e.boy[e.boy.length - 1];
    if (b[1] <= (tam.genislik || 0) && tam.kartI === bu) return;
    const im = new Image(), i = bu, u = kart(e, b[0]);
    im.src = u;
    const koy = () => { if (bu === i && !(tam.kartI === i && tam.genislik >= b[1])) { tam.src = u; tam.genislik = b[1]; tam.kartI = i; } };
    if (im.decode) im.decode().then(koy, () => {}); else im.onload = koy;
  }

  // adres çubuğu: her kartın kendi bağlantısı var (#/gunes-rana-vurmaz)
  function yonlendir() {
    const m = /^#\/(.+)$/.exec(location.hash);
    let ad = ""; try { ad = m ? decodeURIComponent(m[1]) : ""; } catch { /* bozuk adres */ }
    const i = yer.get(ad);
    if (i === undefined) {
      if (!dlg.open) return;
      const e = E[bu], c = kc.indexOf(e);
      if (ekranda > .35) { kes(); yerlesti(c); }        // çark, son bakılan kart ortada olarak bekler
      const hedef = [ck[c].firstElementChild, kaynak && kaynak.closest("[data-e]")?.dataset.e === e.s ? kaynak : null, e.im].find(x => x && gorunur(x));
      sifirla();
      gecis("kart", tam, () => { dlg.close(); kilitle(); kaynak = null; }, () => hedef);
      return;
    }
    if (dlg.open) {
      goster(i);
      dlg.scrollTop = 0; etiket.scrollTop = 0;
      if (yon && !sakin.matches && baski.animate) baski.animate([{ transform: `translateX(${yon * 56}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      yon = 0;
    } else {
      const k = kaynak && gorunur(kaynak) ? kaynak : null;
      gecis("kart", k, () => { if (menu.open) menu.close(); dlg.showModal(); goster(i); kilitle(); dlg.scrollTop = 0; etiket.scrollTop = 0; }, () => k ? tam : null);
    }
    $("#k-ad").focus({ preventScroll: true });
  }
  const git = (i, y) => { yon = y; location.replace("#/" + E[(i + E.length) % E.length].s); };
  const kapat = () => { if (icerden) { icerden = false; history.back(); } else location.replace("#/"); };

  document.addEventListener("click", ol => {
    if (ol.ctrlKey || ol.metaKey || ol.shiftKey) return;
    const a = ol.target.closest('a[href^="#/"]');
    if (a) { icerden = true; kaynak = $("img", a) || ck[odak].firstElementChild; }
  });
  dlg.addEventListener("cancel", ol => { ol.preventDefault(); if (Z.s > 1) sifirla(true); else kapat(); });
  dlg.addEventListener("close", () => {
    // tarayıcı pencereyi kendi kapattıysa adres de temizlensin
    if (location.hash.startsWith("#/") && location.hash.length > 2) kapat();
  });
  $(".kapat", dlg).addEventListener("click", kapat);
  $(".onceki", dlg).addEventListener("click", () => git(bu - 1, -1));
  $(".sonraki", dlg).addEventListener("click", () => git(bu + 1, 1));
  dlg.addEventListener("keydown", ol => {
    if (ol.altKey || ol.ctrlKey || ol.metaKey) return;
    const orta = () => { const k = sahne.getBoundingClientRect(); return [k.left + k.width / 2, k.top + k.height / 2]; };
    if (ol.key === "ArrowRight") { ol.preventDefault(); git(bu + 1, 1); }
    if (ol.key === "ArrowLeft") { ol.preventDefault(); git(bu - 1, -1); }
    if (ol.key === "+" || ol.key === "=") yakinlas(Z.s * 1.5, ...orta(), true);
    if (ol.key === "-") yakinlas(Z.s / 1.5, ...orta(), true);
  });

  /* ---------- yakınlaştırma: tıkla, tekerlek, iki parmak; büyükken sürükle ---------- */
  const Z = { s: 1, x: 0, y: 0 };
  const enCok = () => sinirla(en(E[bu]) / baski.offsetWidth, 2.2, 5);
  function uygula(yumusak) {
    baski.style.transition = yumusak && !sakin.matches ? "transform .34s cubic-bezier(.2,.8,.2,1)" : "none";
    baski.style.transform = Z.s === 1 && !Z.x ? "" : `translate(${Z.x}px,${Z.y}px) scale(${Z.s})`;
    dlg.classList.toggle("yakin", Z.s > 1);
  }
  function sifirla(yumusak) { Z.s = 1; Z.x = Z.y = 0; uygula(yumusak); }
  function sinirlaKonum(k) {
    const g = baski.offsetWidth * Z.s, y = baski.offsetHeight * Z.s, mx = k.left + k.width / 2, my = k.top + k.height / 2, P = 28;
    const tut = (v, boy, m, ekran) => boy + 2 * P > ekran ? sinirla(v, ekran - P - boy / 2 - m, P + boy / 2 - m) : sinirla(v, P + boy / 2 - m, ekran - P - boy / 2 - m);
    Z.x = tut(Z.x, g, mx, innerWidth); Z.y = tut(Z.y, y, my, innerHeight);
  }
  function yakinlas(s, cx, cy, yumusak) {
    s = sinirla(s, 1, enCok());
    if (s < 1.04) { sifirla(true); return; }
    const k = sahne.getBoundingClientRect(), mx = k.left + k.width / 2, my = k.top + k.height / 2;
    const u = (cx - mx - Z.x) / Z.s, v = (cy - my - Z.y) / Z.s;
    Z.s = s; Z.x = cx - mx - u * s; Z.y = cy - my - v * s;
    sinirlaKonum(k); uygula(yumusak); netlestir(s);
  }
  sahne.addEventListener("wheel", ol => {
    if (Z.s === 1 && ol.deltaY > 0) return;
    ol.preventDefault();
    yakinlas(Z.s * Math.exp(-ol.deltaY * (ol.deltaMode ? .05 : .0022)), ol.clientX, ol.clientY);
  }, { passive: false });

  const par = new Map(); let el = null;
  const ikili = () => { const [a, b] = [...par.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  sahne.addEventListener("pointerdown", ol => {
    if (ol.button) return;
    par.set(ol.pointerId, { x: ol.clientX, y: ol.clientY });
    if (par.size === 1) el = { x: ol.clientX, y: ol.clientY, zx: Z.x, zy: Z.y, tasindi: false, tip: ol.pointerType, kartta: !!ol.target.closest(".baski") };
    else if (par.size === 2) el = { ...el, ...{ iki: ikili(), s: Z.s, tasindi: true } };
    try { sahne.setPointerCapture(ol.pointerId); } catch { /* bitmiş dokunuş */ }
  });
  sahne.addEventListener("pointermove", ol => {
    if (!el || !par.has(ol.pointerId)) return;
    par.set(ol.pointerId, { x: ol.clientX, y: ol.clientY });
    if (par.size === 2 && el.iki) {
      const n = ikili();
      Z.x += n.x - (el.iki.sx ?? el.iki.x); Z.y += n.y - (el.iki.sy ?? el.iki.y);
      el.iki.sx = n.x; el.iki.sy = n.y;
      yakinlas(el.s * n.d / el.iki.d, n.x, n.y);
      return;
    }
    if (el.iki) return;
    const dx = ol.clientX - el.x, dy = ol.clientY - el.y;
    if (Math.hypot(dx, dy) > 6) el.tasindi = true;
    if (Z.s > 1) { if (el.tasindi) { Z.x = el.zx + dx; Z.y = el.zy + dy; sinirlaKonum(sahne.getBoundingClientRect()); uygula(); dlg.classList.add("tut"); } }
    else if (el.tip === "touch" && Math.abs(dx) > Math.abs(dy)) baski.style.transform = `translateX(${dx * .8}px)`;
  });
  const bitti = ol => {
    if (!par.delete(ol.pointerId) || !el) return;
    dlg.classList.remove("tut");
    if (par.size) return;
    const t = el, dx = ol.clientX - t.x, dy = ol.clientY - t.y;
    el = null;
    if (t.iki) { if (Z.s < 1.04) sifirla(true); return; }
    if (ol.type === "pointercancel") { if (Z.s === 1) sifirla(true); return; }
    if (!t.tasindi) { if (t.kartta) { if (Z.s > 1) sifirla(true); else yakinlas(Math.min(2.6, enCok()), ol.clientX, ol.clientY, true); } return; }
    if (Z.s === 1 && t.tip === "touch") {
      if (Math.abs(dx) > 56 && Math.abs(dx) > 1.4 * Math.abs(dy)) git(bu + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); else sifirla(true);
    }
  };
  sahne.addEventListener("pointerup", bitti);
  sahne.addEventListener("pointercancel", bitti);
  sahne.addEventListener("dragstart", ol => ol.preventDefault());
  addEventListener("resize", () => { if (dlg.open) sifirla(); });

  addEventListener("hashchange", yonlendir);
  addEventListener("popstate", () => { if (menu.open && !location.hash.startsWith("#/")) { kaldigi = null; menu.close(); kilitle(); } });
  yonlendir();
})();
