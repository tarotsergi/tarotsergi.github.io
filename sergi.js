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
    const [gelenek, yorum] = $$(".not dd", o).map(x => x.textContent);
    G[o.id] = { ad: $(".gad", o).textContent, no: $(".no", o), gelenek, yorum, stil: o.getAttribute("style") };
  });
  const E = $$(".eser").map(f => {
    const a = $("a[data-e]", f), im = $("img", a), ad = $("cite", f);
    return {
      s: a.dataset.e, g: f.closest(".oda").id, k: $("b", f).textContent, a: ad ? ad.textContent : "", alt: im.alt, im,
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
  const BOLGE = ".oda,.acilis,.kilim,.giris,.dizin a,.eller,.kunye";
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

  /* ---------- çark ---------- */
  const kap = $(".cark-kap"), cark = $(".cark"), o = $(".o"), simdi = $(".simdi");
  const ck = $$(".ck"), aci = ck.map(x => +x.dataset.a), kc = ck.map(x => E[yer.get(x.dataset.e)]);
  const HIZ = -1.5;                       // kendi halindeki dönüş (derece/saniye)
  let don = 0, hiz = 0, odak = -1, tutus = null, cevrim = null, ustunde = false, secildi = false, ekranda = true, dongu = 0, onceki = 0, renkAni = 0, durdu = false;
  const fark = i => ((aci[i] + don) % 360 + 540) % 360 - 180;

  function ciz(t = 0) {
    cark.style.transform = `rotate(${don.toFixed(3)}deg)`;
    o.style.transform = `rotate(${don.toFixed(3)}deg)`;
    let en = 0, enf = 999;
    for (let i = 0; i < ck.length; i++) {
      const f = Math.abs(fark(i));
      if (f < enf) { enf = f; en = i; }
      const k = f < 8 ? (Math.cos(f / 8 * Math.PI) + 1) / 2 : 0;
      if (k !== ck[i].k) { ck[i].k = k; ck[i].style.setProperty("--k", k.toFixed(3)); ck[i].style.zIndex = k > .5 ? 1 : ""; }
      if (f < 42 && !ck[i].net && !acilisSuruyor) { ck[i].net = true; const im = ck[i].firstElementChild; im.sizes = "30vh"; }
    }
    if (en !== odak && (!cevrim || t - renkAni > 170)) { odak = en; renkAni = t; odakla(); }
  }
  function odakla() {
    const e = kc[odak];
    acilis.style.setProperty("--d", ck[odak].dataset.d);
    $("b", simdi).textContent = G[e.g].ad;
    $("span", simdi).textContent = e.k;
    $("a", simdi).href = "#/" + e.s;
    temaRengi();
  }
  function adim(t) {
    dongu = 0;
    const dt = Math.min(.05, (t - onceki) / 1000 || .016);
    onceki = t;
    if (cevrim) {
      const p = Math.min(1, (t - (cevrim.bas ??= t)) / cevrim.sure);
      don = cevrim.ilk + (cevrim.son - cevrim.ilk) * (1 - (1 - p) ** 4);
      if (p === 1) { const c = cevrim; cevrim = null; hiz = 0; secildi = true; ciz(t); acilis.classList.remove("doniyor"); setTimeout(c.bitince, 420); }
    } else if (!tutus) {
      const hedef = sakin.matches || ustunde || secildi || durdu || dlg.open ? 0 : HIZ;
      hiz += (hedef - hiz) * (1 - Math.exp(-dt * (Math.abs(hiz) > 6 ? 1.7 : 3.2)));
      if (Math.abs(hiz) < .01 && !hedef) hiz = 0;
      don += hiz * dt;
    }
    ciz(t);
    iste();
  }
  function iste() {
    const hareket = cevrim || tutus || hiz || !(sakin.matches || ustunde || secildi || durdu || dlg.open);
    if (!dongu && !acilisSuruyor && ekranda && !document.hidden && hareket) dongu = requestAnimationFrame(adim);
  }
  let acilisSuruyor = false, acilisBit = null;

  if (acilis) {
    // elle çevirme
    const yaricap = () => ck[0].offsetHeight * parseFloat(getComputedStyle(acilis).getPropertyValue("--rk"));
    acilis.addEventListener("pointerdown", ol => {
      if (ol.button || cevrim || ol.target.closest(".alt, .simdi")) return;
      tutus = { x: ol.clientX, don, son: ol.clientX, t: performance.now(), hiz: 0, tasindi: false, id: ol.pointerId, R: yaricap() };
      hiz = 0;
    });
    addEventListener("pointermove", ol => {
      if (!tutus || ol.pointerId !== tutus.id) return;
      const dx = ol.clientX - tutus.x, t = performance.now();
      if (!tutus.tasindi && Math.abs(dx) > 6) { tutus.tasindi = true; acilis.classList.add("suruyor"); }
      if (!tutus.tasindi) return;
      don = tutus.don + dx / tutus.R * 57.2958;
      const v = (ol.clientX - tutus.son) / tutus.R * 57.2958 / Math.max(.004, (t - tutus.t) / 1000);
      tutus.hiz = tutus.hiz * .6 + v * .4; tutus.son = ol.clientX; tutus.t = t;
      iste();
    });
    const birak = () => {
      if (!tutus) return;
      if (tutus.tasindi) { hiz = performance.now() - tutus.t < 90 ? sinirla(tutus.hiz, -160, 160) : 0; tasindi = true; setTimeout(() => { tasindi = false; }, 60); }
      tutus = null; acilis.classList.remove("suruyor"); iste();
    };
    let tasindi = false;
    addEventListener("pointerup", birak);
    addEventListener("pointercancel", birak);
    kap.addEventListener("click", ol => { if (tasindi || cevrim) { ol.preventDefault(); ol.stopPropagation(); } }, true);
    kap.addEventListener("dragstart", ol => ol.preventDefault());
    // fare kartların hizasındayken çark bekler
    const uzeri = v => { if (v !== ustunde) { ustunde = v; iste(); } };
    acilis.addEventListener("pointermove", ol => {
      if (ol.pointerType !== "mouse") return;
      const y = ol.clientY - acilis.getBoundingClientRect().top;
      uzeri(y > ust.offsetHeight && y < simdi.offsetTop + simdi.offsetHeight);
    });
    acilis.addEventListener("pointerleave", () => uzeri(false));
    new IntersectionObserver(l => { ekranda = l[0].isIntersecting; iste(); }).observe(acilis);
    document.addEventListener("visibilitychange", () => { onceki = 0; iste(); });

    // durdur / sürdür
    const dur = $("[data-dur]");
    if (dur && !sakin.matches) {
      dur.hidden = false;
      dur.addEventListener("click", () => { durdu = !durdu; dur.setAttribute("aria-pressed", durdu); dur.setAttribute("aria-label", durdu ? "Çarkı sürdür" : "Çarkı durdur"); iste(); });
    }

    // çarkı çevir: rastgele bir kartta durur ve o kartı açar
    const cekilen = new Set();
    $$("[data-cevir]").forEach(d => {
      d.hidden = false;
      d.addEventListener("click", () => {
        if (cevrim) return;
        if (cekilen.size >= ck.length) cekilen.clear();
        const kalan = ck.map((_, i) => i).filter(i => !cekilen.has(i) && i !== odak);
        const i = kalan[Math.floor(Math.random() * kalan.length)] ?? 0;
        cekilen.add(i);
        const ac = () => { kaynak = ck[i].firstElementChild; icerden = true; location.hash = "#/" + ck[i].dataset.e; };
        if (sakin.matches) { don = -aci[i]; ciz(); ac(); return; }
        acilisiBitir();
        const kalanAci = (((don + aci[i]) % 360) + 360) % 360;
        cevrim = { ilk: don, son: don - kalanAci - 360, sure: 4300, bitince: ac };
        acilis.classList.add("doniyor");
        iste();
      });
    });
    ciz();

    // açılış: bütün çark uzaktan görünür, dönerek yaklaşır
    acilis.classList.add("hazir");
    if (!sakin.matches && !location.hash && scrollY < 10 && !document.hidden) acilisiOynat(); else iste();
  }

  function acilisiBitir() { if (acilisBit) acilisBit(); }
  function acilisiOynat() {
    const kh = ck[0].offsetHeight, R = kh * parseFloat(getComputedStyle(acilis).getPropertyValue("--rk"));
    const Yc = kap.offsetTop, H = acilis.offsetHeight;
    const s0 = Math.min(innerWidth, H) * .455 / (R + kh / 2), t0 = H / 2 - s0 * R, t1 = Yc - R;
    const son = don, SURE = 1900;
    // başlık da çemberin ortasında doğar, çark yaklaşırken yerine iner
    const h1 = $("h1", acilis), hy = H / 2 - (h1.offsetTop + h1.offsetHeight / 2), hs = Math.min(.62, 1.42 * s0 * (R - kh / 2) / $(".levha").offsetWidth);
    acilisSuruyor = true;
    acilis.classList.add("perde");
    let bas = 0, bitti = false, kare = 0;
    const kur = p => {
      const e = p < .5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2;
      const s = s0 ** (1 - e), ust = t0 + (t1 - t0) * e;
      kap.style.transform = p === 1 ? "" : `translateY(${(ust + s * R - Yc).toFixed(1)}px) scale(${s.toFixed(5)})`;
      don = son + 150 * (1 - p) ** 2.2;
      cark.style.transform = o.style.transform = `rotate(${don.toFixed(3)}deg)`;
      h1.style.transform = p === 1 ? "" : `translateY(${(hy * (1 - e)).toFixed(1)}px) scale(${(hs ** (1 - e)).toFixed(4)})`;
      if (p > .66) acilis.classList.remove("perde");
    };
    const bitir = acilisBit = () => {
      if (bitti) return;
      bitti = true; acilisBit = null; cancelAnimationFrame(kare);
      ["wheel", "touchstart", "keydown", "pointerdown"].forEach(x => removeEventListener(x, bitir));
      acilisSuruyor = false; acilis.classList.remove("perde");
      don = son; kur(1); don = son; ciz(); iste();
    };
    const oynat = t => {
      const p = Math.min(1, (t - (bas = bas || t)) / SURE);
      if (p === 1) { bitir(); return; }
      kur(p); kare = requestAnimationFrame(oynat);
    };
    kur(0);
    // kartların çoğu gelmeden başlama, ama bekletme de
    const hazir = Promise.all(ck.map(x => x.firstElementChild.decode ? x.firstElementChild.decode().catch(() => {}) : 0));
    Promise.race([hazir, new Promise(r => setTimeout(r, 1400))]).then(() => { if (!bitti) kare = requestAnimationFrame(oynat); });
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(x => addEventListener(x, bitir, { passive: true }));
    setTimeout(bitir, 5200);
  }

  /* ---------- üst satır ve kadran: altlarındaki duvarın rengini alır ---------- */
  const parcalar = $$(".ust > *"), odalar = $$(".oda");
  const boya = (el, b) => {
    if (!b || el.bolge === b) return;
    el.bolge = b;
    const c = getComputedStyle(b);
    ["--d", "--y", "--s"].forEach(a => el.style.setProperty(a, c.getPropertyValue(a)));
    el.classList.toggle("saydam", b === acilis);
  };

  const kadran = yap("nav"), tekerlek = yap("div");
  kadran.className = "kadran"; kadran.setAttribute("aria-hidden", "true"); kadran.append(tekerlek);
  const ADIM = 360 / Math.max(21, odalar.length);
  odalar.forEach((od, i) => {
    const a = yap("a", $(".no", od).cloneNode(true));
    a.href = "#" + od.id; a.tabIndex = -1; a.title = G[od.id].ad;
    a.style.setProperty("--i", -i * ADIM + "deg");
    tekerlek.append(a);
  });
  document.body.append(kadran);

  let sonY = scrollY, bekleyen = false, sira = -1;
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
    // kadran: ekranın ortasındaki duvar
    const orta = innerHeight / 2;
    let en = -1, enf = Infinity;
    odalar.forEach((od, i) => {
      const k = od.getBoundingClientRect();
      if (k.top <= orta && k.bottom > orta) { const f = Math.abs(k.left + k.width / 2 - innerWidth / 2); if (f < enf) { enf = f; en = i; } }
    });
    kadran.classList.toggle("acik", en >= 0);
    if (en >= 0) {
      boya(kadran, altinda(innerWidth - 4, orta));
      if (en !== sira) { sira = en; tekerlek.style.transform = `rotate(${en * ADIM}deg)`; [...tekerlek.children].forEach((a, i) => a.classList.toggle("bu", i === en)); }
    }
  }
  const kaydirIste = () => { if (!bekleyen) { bekleyen = true; requestAnimationFrame(kaydir); } };
  addEventListener("scroll", kaydirIste, { passive: true });
  addEventListener("resize", () => { parcalar.concat(kadran).forEach(p => { p.bolge = null; }); kaydirIste(); });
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

  const kucuk = (baslik, l) => yap("section", yap("h3", baslik), yap("ul", ...l.map(e => {
    const im = new Image(Math.round(110 * e.r), 110), a = yap("a", im);
    im.alt = `${G[e.g].ad}, ${e.k}`; im.src = kart(e, "s");
    a.href = "#/" + e.s; a.dataset.git = a.dataset.e = e.s;
    return yap("li", a);
  })));
  const en = e => e.boy[e.boy.length - 1][1];
  // sütun ekrana sığmıyorsa alt ucu solar, aşağıda devamı olduğu görünür
  const etiket = $(".etiket", dlg);
  const surer = () => etiket.classList.toggle("surer", etiket.scrollHeight - etiket.clientHeight - etiket.scrollTop > 12);
  etiket.addEventListener("scroll", surer, { passive: true });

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
    $(".k-kisi", dlg).replaceChildren(yap("b", e.k), ...(e.a ? [" ", yap("cite", e.a)] : []));
    $(".k-gelenek", dlg).textContent = g.gelenek;
    $(".k-yorum", dlg).textContent = g.yorum;
    $(".sayac", dlg).textContent = `${i + 1} / ${E.length}`;
    const ayni = E.filter(x => x.g === e.g && x !== e), diger = E.filter(x => x.k === e.k && x.g !== e.g);
    $(".oteki", dlg).replaceChildren(
      ...(ayni.length ? [kucuk("Bu kartın diğer yorumları", ayni)] : []),
      ...(diger.length ? [kucuk("Tasarımcının diğer kartları", diger)] : []));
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
      const e = E[bu], hedef = [kaynak && kaynak.closest("[data-e]")?.dataset.e === e.s ? kaynak : null, e.im].find(x => x && gorunur(x));
      sifirla();
      gecis("kart", tam, () => { dlg.close(); kilitle(); kaynak = null; }, () => hedef);
      return;
    }
    if (dlg.open) {
      goster(i);
      dlg.scrollTop = 0; etiket.scrollTop = 0; surer();
      if (yon && !sakin.matches && baski.animate) baski.animate([{ transform: `translateX(${yon * 56}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      yon = 0;
    } else {
      const k = kaynak && gorunur(kaynak) ? kaynak : null;
      gecis("kart", k, () => { if (menu.open) menu.close(); dlg.showModal(); goster(i); kilitle(); dlg.scrollTop = 0; etiket.scrollTop = 0; surer(); }, () => k ? tam : null);
    }
    $("#k-ad").focus({ preventScroll: true });
  }
  const git = (i, y) => { yon = y; location.replace("#/" + E[(i + E.length) % E.length].s); };
  const kapat = () => { if (icerden) { icerden = false; history.back(); } else location.replace("#/"); };

  document.addEventListener("click", ol => {
    if (ol.ctrlKey || ol.metaKey || ol.shiftKey) return;
    const d = ol.target.closest("a[data-git]");
    if (d) { ol.preventDefault(); git(yer.get(d.dataset.git), 1); return; }
    const a = ol.target.closest('a[href^="#/"]');
    if (a) { icerden = true; kaynak = $("img", a) || (odak >= 0 ? ck[odak].firstElementChild : null); }
  });
  dlg.addEventListener("cancel", ol => { ol.preventDefault(); if (Z.s > 1) sifirla(true); else kapat(); });
  dlg.addEventListener("close", () => {
    // tarayıcı pencereyi kendi kapattıysa adres de temizlensin
    if (location.hash.startsWith("#/") && location.hash.length > 2) kapat();
    secildi = false; iste();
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
  addEventListener("resize", () => { if (dlg.open) { sifirla(); surer(); } });

  addEventListener("hashchange", yonlendir);
  addEventListener("popstate", () => { if (menu.open && !location.hash.startsWith("#/")) { kaldigi = null; menu.close(); kilitle(); } });
  yonlendir();
})();
