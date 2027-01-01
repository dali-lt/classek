/* CODEK: one window (header + activity bar + code | result + status bar) and the extensions of the editor.
   Like in VS Code, an extension is INSTALLED (and can be uninstalled): its code (tools/ext/<id>.js) is only loaded when it is
   installed, so the editor stays light. The list is the one of CLASSEK (no outside code runs). The choice is kept in this browser.
   What the editor of the exercises already does (Tab, indentation, closing pairs) stays in chapters.js: two switches of the
   settings (closing pairs, live check) turn those on or off.

     codekShell({ header, card, win, lang, theme, x }) -> { el, attach(textarea, () => lang) }
   An extension is a module: export default function activate(ctx) { ...; return function dispose() {} }   */

var LS = "cl.codek.ext2";
var LS_SET = "cl.codek.set";
var LS_FS = "cl.codek.fs";
var FS = [12, 13, 13.5, 14, 15, 16, 18];
var EXT_V = "6"; // bump with the files of tools/ext/

var TX = {
  fr: {
    ext: "Extensions",
    installed: "Installées",
    available: "Disponibles",
    none: "Aucune extension installée : installe seulement celles dont tu as besoin, l’éditeur reste léger.",
    install: "Installer",
    mAuto: "Auto",
    mMan: "Manuel",
    mKey: "Manuel : {k}",
    uninstall: "Désinstaller",
    installing: "…",
    searchExt: "Rechercher dans les extensions…",
    settings: "Réglages",
    theme: "Thème",
    light: "Clair",
    dark: "Sombre",
    size: "Taille du texte",
    autosave: "Sauvegarde automatique",
    themeBtn: "Changer le thème (clair / sombre)",
    manual: "Sauvegarde manuelle",
    files: "Fichiers",
    find: "Rechercher",
    extBtn: "Extensions",
    setBtn: "Réglages",
    findPh: "Rechercher",
    palPh: "Rechercher un fichier ou du code…",
    palNone: "Aucun résultat",
    palFiles: "FICHIERS",
    palCode: "CODE",
    replPh: "Remplacer par",
    next: "Suivant",
    prev: "Précédent",
    repl: "Remplacer",
    replAll: "Tout remplacer",
    close: "Fermer",
    noRes: "Aucun résultat",
    nExt: "{n} extension(s) installée(s)",
    errs0: "0 erreur",
    errs: "{n} erreur(s)",
    auto: "Sauvegarde auto",
    spaces: "Espaces",
    fail: "Échec du chargement",
  },
  ar: {
    ext: "الإضافات",
    installed: "المثبّتة",
    available: "المتاحة",
    none: "لا توجد إضافات مثبّتة: ثبّت فقط ما تحتاجه ليبقى المحرر خفيفا.",
    install: "تثبيت",
    mAuto: "تلقائي",
    mMan: "يدوي",
    mKey: "يدوي : {k}",
    uninstall: "إلغاء التثبيت",
    installing: "…",
    searchExt: "ابحث في الإضافات…",
    settings: "الإعدادات",
    theme: "المظهر",
    light: "فاتح",
    dark: "داكن",
    size: "حجم الخط",
    autosave: "الحفظ التلقائي",
    themeBtn: "بدّل المظهر (فاتح / داكن)",
    manual: "حفظ يدوي",
    files: "الملفات",
    find: "بحث",
    extBtn: "الإضافات",
    setBtn: "الإعدادات",
    findPh: "بحث",
    palPh: "ابحث عن ملف أو كود…",
    palNone: "لا نتيجة",
    palFiles: "الملفات",
    palCode: "الكود",
    replPh: "استبدل بـ",
    next: "التالي",
    prev: "السابق",
    repl: "استبدال",
    replAll: "استبدال الكل",
    close: "إغلاق",
    noRes: "لا نتيجة",
    nExt: "{n} إضافة مثبّتة",
    errs0: "0 أخطاء",
    errs: "{n} أخطاء",
    auto: "حفظ تلقائي",
    spaces: "مسافات",
    fail: "تعذّر التحميل",
  },
};

// the catalogue (each one has its own file in tools/ext/)
var DEFS = [
  { id: "snippets", ic: "snippet", dz: "تكتب اختصار صغير وتضغط Tab، والمحرر يكتبلك الكود الكامل. مثال: تكتب ul>li*3 وتضغط Tab، تطلعلك قائمة فيها 3 عناصر. تربّحك برشا وقت.", modes: "Ctrl+E", fr: ["Snippets et abréviations", "ul>li*3 puis Tab · for, def, log…"], ar: ["مقتطفات واختصارات", "ul>li*3 ثم Tab · for, def, log…"] },
  { id: "complete", ic: "list", dz: "وإنت تكتب، يقترحلك كلمات تكمّل بيها (كيما class ولا display). تختار بالأسهم وتضغط Tab. تنقص الغلطات في الكتابة.", modes: "Ctrl+Espace", fr: ["Autocomplétion", "Suggère les mots du langage et du fichier"], ar: ["الإكمال التلقائي", "يقترح كلمات اللغة والملف"] },
  { id: "find", ic: "search", dz: "تلوّج على كلمة في الملف اللي قدّامك وتبدّلها بكلمة أخرى مرة وحدة. تفتحها بالأيقونة 🔍 فوق المحرر ولا بـ Ctrl+F.", fr: ["Rechercher et remplacer", "Ctrl+F · Ctrl+H"], ar: ["بحث واستبدال", "Ctrl+F · Ctrl+H"] },
  { id: "match", ic: "match", dz: "كي تحط الـ curseur على قوس ( ولا { ولا [ يضوّيلك القوس اللي يسكّرو. تعاونك ما تنساش تسكّر قوس.", modes: "Ctrl+M", fr: ["Parenthèses jumelées", "Montre la parenthèse qui correspond"], ar: ["الأقواس المتقابلة", "يُظهر القوس المقابل"] },
];

var IC = {
  files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  puzzle: '<path d="M10 3h4v3a2 2 0 1 0 4 0h3v5h-3a2 2 0 1 0 0 4h3v5h-5v-3a2 2 0 1 0-4 0v3H4v-5h3a2 2 0 1 0 0-4H4V3h6z" transform="translate(1.2 1.2) scale(.9)"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  brackets: '<path d="M8 4H6a2 2 0 0 0-2 2v3a2 2 0 0 1-2 2 2 2 0 0 1 2 2v3a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2 2 2 0 0 0-2 2v3a2 2 0 0 1-2 2h-2"/>',
  snippet: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  list: '<path d="M4 6h16M4 12h10M4 18h13"/>',
  match: '<path d="M9 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h2M15 4h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2"/><circle cx="12" cy="12" r="1.2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
};
function icon(name, size) {
  var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", String(size || 18));
  s.setAttribute("height", String(size || 18));
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.9");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = IC[name] || ""; // static, trusted SVG
  return s;
}
function h(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// ---------------------------------------------------------------- text helpers
function put(ta, from, to, text) {
  ta.focus();
  ta.setSelectionRange(from, to);
  var ok = false;
  try {
    ok = document.execCommand("insertText", false, text);
  } catch (e) {}
  if (!ok) {
    ta.setRangeText(text, from, to, "end");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
function lineCol(v, i) {
  var a = v.lastIndexOf("\n", i - 1);
  var ln = 0;
  for (var k = v.indexOf("\n"); k !== -1 && k < i; k = v.indexOf("\n", k + 1)) ln++;
  return { ln: ln, col: i - (a + 1), lineStart: a + 1 };
}
function visualCol(text, upTo, tab) {
  var c = 0;
  for (var k = 0; k < upTo; k++) c += text.charAt(k) === "\t" ? tab - (c % tab) : 1;
  return c;
}
var LANGN = { html: "HTML", htmlsrc: "HTML", css: "CSS", js: "JavaScript", python: "Python", php: "PHP", sql: "SQL" };

var catalog = {};
var catalogP = null;
function loadCatalog() {
  if (catalogP) return catalogP;
  catalogP = new Promise(function (ok) {
    try {
      fetch(new URL("./ext/catalog.json", import.meta.url).href, { cache: "no-cache" })
        .then(function (r) {
          return r.ok ? r.json() : {};
        })
        .then(function (j) {
          if (j && typeof j === "object") catalog = j;
          ok();
        })
        .catch(ok);
    } catch (e) {
      ok();
    }
  });
  return catalogP;
}
// the extensions of the editor: the ones of the code + the ones the admin added in catalog.json (with their own code)
function allDefs() {
  var out = DEFS.slice();
  Object.keys(catalog).forEach(function (id) {
    var c = catalog[id];
    if (!c || typeof c.code !== "string" || DEFS.some(function (d) { return d.id === id; })) return;
    if (!/^[a-z0-9-]{1,40}$/.test(id)) return;
    out.push({
      id: id,
      ic: IC[c.ic] ? c.ic : "bolt",
      modes: typeof c.modes === "string" ? c.modes : "",
      fr: c.fr && c.fr.length === 2 ? c.fr : [id, ""],
      ar: c.ar && c.ar.length === 2 ? c.ar : [id, ""],
      dz: typeof c.dz === "string" ? c.dz : "",
    });
  });
  return out;
}
var blobs = {};
function codeUrl(code) {
  if (!blobs[code]) blobs[code] = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  return blobs[code];
}

export function codekShell(o) {
  var lang = o.lang === "ar" ? "ar" : "fr";
  var tx = TX[lang];
  var inst = read(LS).installed || {}; // { id: { on: true|false } }
  var set = read(LS_SET); // { pairs: bool, lint: bool }
  var fsIndex = loadFs();
  var cat = {}; // tools/ext/catalog.json: what the admin shows / renames (the editor works without it)
  var shell = h("div", "cdk-shell");
  var metas = [];
  var hooks = []; // extensions waiting for the fields: { make, ds: Map(meta -> dispose) }
  var active = {}; // id -> dispose
  var loading = {};
  var shared = {};

  function read(k) {
    try {
      return JSON.parse(window.localStorage.getItem(k)) || {};
    } catch (e) {
      return {};
    }
  }
  function write(k, v) {
    try {
      window.localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  function loadFs() {
    try {
      var k = FS.indexOf(parseFloat(window.localStorage.getItem(LS_FS)));
      return k >= 0 ? k : 2;
    } catch (e) {
      return 2;
    }
  }
  function flag(id) {
    return id === "autosave" ? set.autosave !== false : true; // closing pairs and live check are always on
  }
  function cur() {
    var c = o.win.current ? o.win.current() : null;
    return c && c.ta ? c : null;
  }
  function alive() {
    return document.body.contains(shell);
  }

  // ---- what an extension can use
  var marksData = {};
  var ctx = {
    tx: tx,
    lang: lang,
    shared: shared,
    win: o.win,
    shell: shell,
    icon: icon,
    cur: cur,
    put: put,
    lineCol: lineCol,
    visualCol: visualCol,
    metrics: metrics,
    onField: function (make) {
      var item = { make: make, ds: new Map() };
      hooks.push(item);
      metas.forEach(function (m) {
        item.ds.set(m, make(m));
      });
      return function () {
        var i = hooks.indexOf(item);
        if (i >= 0) hooks.splice(i, 1);
        item.ds.forEach(function (d) {
          if (d) d();
        });
        item.ds.clear();
      };
    },
    onSelect: function (fn) {
      var f = function () {
        if (!alive()) return;
        var c = cur();
        if (c && document.activeElement === c.ta) fn(c);
      };
      document.addEventListener("selectionchange", f);
      return function () {
        document.removeEventListener("selectionchange", f);
      };
    },
    marks: {
      set: function (key, list) {
        if (list && list.length) marksData[key] = list;
        else delete marksData[key];
        drawMarks();
      },
      draw: drawMarks,
    },
  };

  // ---- install / uninstall: the file of the extension is only loaded when it is installed
  function activate(id) {
    if (active[id] || loading[id] || !inst[id] || inst[id].on === false) return Promise.resolve();
    loading[id] = true;
    var ov = catalog[id] && typeof catalog[id].code === "string" && catalog[id].code ? catalog[id].code : "";
    return import(ov ? codeUrl(ov) : "./ext/" + id + ".js?v=" + EXT_V)
      .then(function (m) {
        loading[id] = false;
        if (active[id] || !inst[id] || inst[id].on === false) return;
        var mc = Object.create(ctx);
        mc.mode = function () {
          return inst[id] && inst[id].mode === "manual" ? "manual" : "auto";
        };
        active[id] = m.default(mc) || function () {};
      })
      .catch(function () {
        loading[id] = false;
        throw new Error("load");
      });
  }
  function deactivate(id) {
    if (active[id]) {
      active[id]();
      delete active[id];
    }
  }
  function save() {
    write(LS, { installed: inst });
  }
  function doInstall(id, btn) {
    btn.disabled = true;
    btn.textContent = tx.installing;
    inst[id] = { on: true };
    activate(id)
      .then(function () {
        save();
        paintList();
        paintStatus();
      })
      .catch(function () {
        delete inst[id];
        btn.disabled = false;
        btn.textContent = tx.fail;
      });
  }
  function doUninstall(id) {
    deactivate(id);
    delete inst[id];
    save();
    paintList();
    paintStatus();
    drawMarks();
  }
  function setOn(id, v) {
    inst[id].on = v;
    save();
    if (v) activate(id).then(paintStatus, function () {});
    else deactivate(id);
    paintStatus();
  }
  function count() {
    return Object.keys(inst).length;
  }

  // ---- the window: header, activity bar, side panel, card, status bar
  var body = h("div", "cdk-wbody");
  var act = h("div", "cdk-act");
  function actBtn(name, title, fn) {
    var b = h("button", "cdk-ab");
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.append(icon(name, 20));
    b.addEventListener("click", fn);
    act.append(b);
    return b;
  }
  // one tool at a time: files drawer, search, extensions or settings (opening one closes the others)
  function fxBtn() {
    return o.win.win.querySelector(".pg-fx-toggle") || o.win.win.querySelector(".fx-btn");
  }
  function fxOpen() {
    var f = fxBtn();
    return !!f && f.getAttribute("aria-expanded") === "true";
  }
  function closeOthers(keep) {
    if (keep !== "files" && fxOpen()) fxBtn().click();
    if (keep !== "find" && shared.closeFind) shared.closeFind();
    if (keep !== "search" && !pal.hidden) togglePal(false, true);
    if (keep !== "set" && !setBox.hidden) togglePop(false);
    if (keep !== "ext" && !panel.hidden) closePanel();
  }
  shared.closeOthers = closeOthers;
  var fxWas = false;
  // the drawer closes itself on any click outside it (the folder button of the activity bar is outside): remember its state first
  window.addEventListener(
    "pointerdown",
    function (e) {
      if (alive() && filesBtn && filesBtn.contains(e.target)) fxWas = fxOpen();
    },
    true
  );
  var filesBtn = actBtn("files", tx.files, function () {
    var f = fxBtn();
    if (!f) return;
    if (fxWas) {
      fxWas = false; // it was open: the outside click already closed it
      return;
    }
    closeOthers("files");
    f.click();
  });
  window.setTimeout(function () {
    var f = fxBtn();
    if (!f || !window.MutationObserver) return;
    new MutationObserver(function () {
      filesBtn.classList.toggle("is-on", fxOpen());
    }).observe(f, { attributes: true, attributeFilter: ["aria-expanded"] });
  }, 0);
  var searchBtn = actBtn("search", tx.find, function () {
    togglePal();
  });
  var extBtn = actBtn("puzzle", tx.extBtn, function () {
    togglePanel(false);
  });
  act.append(h("span", "cdk-ab-sp"));
  var themeBtn = actBtn("sun", tx.themeBtn, function () {
    o.theme.set(o.theme.get() === "dark" ? "light" : "dark");
  });
  function paintTheme() {
    themeBtn.textContent = "";
    themeBtn.append(icon(o.theme.get() === "dark" ? "sun" : "moon", 20));
  }
  paintTheme();
  var setBtn = actBtn("cog", tx.setBtn, function () {
    togglePop();
  });

  var panel = h("aside", "cdk-side");
  panel.hidden = true;
  var ph = h("div", "cdk-side-h");
  ph.append(h("b", "", tx.ext.toUpperCase()));
  var sr = h("input", "cdk-side-s");
  sr.type = "search";
  sr.placeholder = tx.searchExt;
  var list = h("div", "cdk-ext-list");
  var setBox = h("div", "cdk-set cdk-pop");
  setBox.hidden = true;
  panel.append(ph, sr, list);

  var TINT = { snippets: "#0464de", complete: "#3f8a1c", find: "#2b3a8f", match: "#7b5cd6" };
  function row(d, isInst) {
    var t = d[lang];
    var on = isInst && inst[d.id].on !== false;
    var r = h("div", "cdk-ext" + (isInst && !on ? " is-off" : ""));
    r.style.setProperty("--ext-c", TINT[d.id] || "#0464de");
    var hd = h("div", "cdk-ext-h");
    var ic = h("span", "cdk-ext-i");
    ic.append(icon(d.ic, 16));
    var nm = h("span", "cdk-ext-n");
    nm.append(h("b", "", t[0]), h("em", "", t[1]));
    hd.append(ic, nm);
    r.append(hd);
    if (d.dz) {
      var dz = h("div", "cdk-ext-dzb");
      dz.append(h("u", "", "بالدارجة"), h("span", "cdk-ext-dz", d.dz));
      r.append(dz);
    }
    var ft = h("div", "cdk-ext-f");
    if (isInst) {
      var sw = h("button", "cdk-sw" + (on ? " is-on" : ""));
      sw.type = "button";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", on ? "true" : "false");
      sw.setAttribute("aria-label", t[0]);
      sw.addEventListener("click", function () {
        setOn(d.id, inst[d.id].on === false);
        paintList();
      });
      hd.append(sw);
      if (d.modes) {
        var md = h("span", "cdk-mode");
        var cur0 = inst[d.id].mode === "manual" ? "manual" : "auto";
        var seg = h("span", "cdk-seg");
        [["auto", tx.mAuto], ["manual", tx.mMan]].forEach(function (m) {
          var mb = h("button", cur0 === m[0] ? "is-on" : "", m[1]);
          mb.type = "button";
          mb.addEventListener("click", function () {
            inst[d.id].mode = m[0];
            save();
            if (d.id === "match") ctx.marks.set("match", []);
            paintList();
          });
          seg.append(mb);
        });
        md.append(seg, h("i", "", cur0 === "manual" ? "تخدم كي تضغط " + d.modes : "تخدم وحدها"));
        ft.append(md);
      } else ft.append(h("span", "cdk-mode"));
      var un = h("button", "cdk-ext-un", tx.uninstall);
      un.type = "button";
      un.addEventListener("click", function () {
        doUninstall(d.id);
      });
      ft.append(un);
    } else {
      ft.classList.add("is-end");
      var b = h("button", "cdk-ext-in", tx.install);
      b.type = "button";
      b.addEventListener("click", function () {
        doInstall(d.id, b);
      });
      ft.append(b);
    }
    r.append(ft);
    return r;
  }
  function paintList() {
    allDefs().forEach(function (d) {
      var c = catalog[d.id];
      if (c) {
        if (c.fr && c.fr.length === 2) d.fr = c.fr;
        if (c.ar && c.ar.length === 2) d.ar = c.ar;
        if (typeof c.dz === "string") d.dz = c.dz;
        cat[d.id] = c.show !== false;
      }
    });
    var q = sr.value.trim().toLowerCase();
    list.textContent = "";
    var ok = function (d) {
      var t = d[lang];
      return !q || (t[0] + " " + t[1]).toLowerCase().indexOf(q) >= 0;
    };
    var defsNow = allDefs();
    var mine = defsNow.filter(function (d) {
      return inst[d.id] && ok(d);
    });
    var rest = defsNow.filter(function (d) {
      return !inst[d.id] && cat[d.id] !== false && ok(d);
    });
    var g1 = h("div", "cdk-grp", tx.installed.toUpperCase() + " (" + count() + ")");
    list.append(g1);
    if (!count()) list.append(h("p", "cdk-ext-none", tx.none));
    mine.forEach(function (d) {
      list.append(row(d, true));
    });
    if (rest.length) {
      list.append(h("div", "cdk-grp", tx.available.toUpperCase()));
      rest.forEach(function (d) {
        list.append(row(d, false));
      });
    }
  }
  sr.addEventListener("input", paintList);

  function paintSet() {
    setBox.textContent = "";
    function line(label, ctl) {
      var r = h("div", "cdk-set-r");
      r.append(h("span", "", label), ctl);
      setBox.append(r);
    }
    var st = h("span", "cdk-step");
    var mi = h("button", "", "A−");
    var pl = h("button", "", "A+");
    mi.type = pl.type = "button";
    mi.addEventListener("click", function () {
      setFs(fsIndex - 1);
    });
    pl.addEventListener("click", function () {
      setFs(fsIndex + 1);
    });
    st.append(mi, h("b", "", String(FS[fsIndex])), pl);
    line(tx.size, st);
    var sw = h("button", "cdk-sw" + (flag("autosave") ? " is-on" : ""));
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-checked", flag("autosave") ? "true" : "false");
    sw.setAttribute("aria-label", tx.autosave);
    sw.addEventListener("click", function () {
      set.autosave = !flag("autosave");
      write(LS_SET, set);
      paintSet();
      paintAuto();
      window.dispatchEvent(new CustomEvent("cl-codek-autosave"));
    });
    line(tx.autosave, sw);
  }
  function paintAuto() {
    if (sAuto) sAuto.textContent = flag("autosave") ? tx.auto : tx.manual;
  }
  function togglePop(force) {
    var on = typeof force === "boolean" ? force : setBox.hidden;
    if (on) closeOthers("set");
    setBox.hidden = !on;
    setBtn.classList.toggle("is-on", on);
    if (on) paintSet();
  }
  document.addEventListener("mousedown", function (e) {
    if (!setBox.hidden && alive() && !setBox.contains(e.target) && !setBtn.contains(e.target)) togglePop(false);
  });
  window.addEventListener(
    "keydown",
    function (e) {
      if (e.key === "Escape" && alive() && !setBox.hidden) {
        e.stopPropagation();
        togglePop(false);
      }
    },
    true
  );
  function setFs(i) {
    fsIndex = Math.max(0, Math.min(FS.length - 1, i));
    try {
      window.localStorage.setItem(LS_FS, String(FS[fsIndex]));
    } catch (e) {}
    shell.style.setProperty("--cdk-fs", FS[fsIndex] + "px");
    if (!setBox.hidden) paintSet();
    window.requestAnimationFrame(drawMarks);
  }
  window.addEventListener("cl-codetheme", function () {
    if (alive()) paintTheme();
  });

  function closePanel() {
    panel.hidden = true;
    extBtn.classList.remove("is-on");
    window.requestAnimationFrame(drawMarks);
  }
  function openPanel(toSettings) {
    closeOthers("ext");
    panel.hidden = false;
    shell.setAttribute("data-panel", toSettings ? "set" : "ext");
    extBtn.classList.toggle("is-on", !toSettings);
    window.requestAnimationFrame(drawMarks);
  }
  function togglePanel(toSettings) {
    var mode = shell.getAttribute("data-panel");
    if (!panel.hidden && (mode === "set") === !!toSettings) closePanel();
    else openPanel(toSettings);
  }
  // phones: the activity bar goes away, the header gets one button for the panel
  var hb = h("button", "cdk-ib cdk-extbtn");
  hb.type = "button";
  hb.title = tx.extBtn;
  hb.setAttribute("aria-label", tx.extBtn);
  hb.append(icon("puzzle", 18));
  hb.addEventListener("click", function () {
    togglePanel(false);
  });
  if (o.x && o.x.parentNode === o.header) o.header.insertBefore(hb, o.x);
  else o.header.append(hb);

  var main = h("div", "cdk-main");
  main.append(o.card);
  body.append(act, panel, main);

  // ---- status bar
  var status = h("div", "cdk-status");
  var sLang = h("span", "cdk-schip");
  var sPos = h("span");
  var sSp = h("span");
  var sR = h("span", "cdk-status-r");
  var sErr = h("span", "cdk-s-err");
  var sExt = h("button", "cdk-schip is-btn");
  sExt.type = "button";
  sExt.addEventListener("click", function () {
    togglePanel(false);
  });
  var sAuto = h("span", "", "");
  sR.append(sExt, sErr, sAuto);
  paintAuto();
  status.append(sLang, sPos, sSp, h("span", "", "UTF-8"), sR);
  // ---- search palette: file names and code of every file, opens at the line
  var pal = h("div", "cdk-pal");
  pal.hidden = true;
  var palIn = h("input", "cdk-pal-in");
  palIn.type = "search";
  palIn.placeholder = tx.palPh;
  palIn.setAttribute("aria-label", tx.palPh);
  var palList = h("div", "cdk-pal-list");
  pal.append(palIn, palList);
  var palItems = [];
  var palSel = 0;
  function palGo(it) {
    togglePal(false);
    if (!it) return;
    o.win.showFile(it.f);
    var ta = it.f.ta;
    window.setTimeout(function () {
      ta.focus();
      if (it.at >= 0) {
        ta.setSelectionRange(it.at, it.at + it.len);
        ta.scrollTop = Math.max(0, it.ln * metrics(ta).lh - ta.clientHeight / 3);
      }
      paintStatus();
      drawMarks();
    }, 30);
  }
  function palPaint() {
    var q = palIn.value.trim();
    var ql = q.toLowerCase();
    palList.textContent = "";
    palItems = [];
    var files = o.win.files ? o.win.files() : [];
    var byName = files.filter(function (f) {
      return !q || f.name.toLowerCase().indexOf(ql) >= 0;
    });
    function grp(t) {
      palList.append(h("div", "cdk-pal-g", t));
    }
    function add(it, main, sub, ic) {
      var b = h("button", "cdk-pal-r");
      b.type = "button";
      var m = h("span", "cdk-pal-m");
      m.append(main);
      if (sub) m.append(sub);
      b.append(icon(ic, 15), m);
      b.addEventListener("click", function () {
        palGo(it);
      });
      b.addEventListener("mousemove", function () {
        palSel = palItems.indexOf(it);
        palMark();
      });
      it.el = b;
      palItems.push(it);
      palList.append(b);
    }
    if (byName.length) {
      grp(tx.palFiles);
      byName.forEach(function (f) {
        add({ f: f, at: -1, len: 0, ln: 0 }, h("b", "", f.name), null, "files");
      });
    }
    if (q) {
      var found = [];
      files.forEach(function (f) {
        var v = f.ta.value;
        var lo = v.toLowerCase();
        var from = 0;
        var at;
        while (found.length < 60 && (at = lo.indexOf(ql, from)) >= 0) {
          var ls = v.lastIndexOf("\n", at - 1) + 1;
          var le = v.indexOf("\n", at);
          if (le < 0) le = v.length;
          found.push({ f: f, at: at, len: q.length, ln: v.slice(0, at).split("\n").length - 1, ls: ls, le: le });
          from = le + 1; // one hit per line
        }
      });
      if (found.length) {
        grp(tx.palCode);
        found.forEach(function (r) {
          var line = r.f.ta.value.slice(r.ls, r.le);
          var rel = r.at - r.ls;
          var lead = line.slice(0, rel).replace(/^\s+/, "");
          if (lead.length > 24) lead = "…" + lead.slice(-24);
          var mk = h("span", "cdk-pal-l");
          mk.append(document.createTextNode(lead), h("mark", "", line.substr(rel, q.length)), document.createTextNode(line.slice(rel + q.length, rel + q.length + 70)));
          var sub = h("em", "", r.f.name + " : " + (r.ln + 1));
          add(r, mk, sub, "snippet");
        });
      }
    }
    if (!palItems.length) palList.append(h("p", "cdk-pal-none", tx.palNone));
    palSel = 0;
    palMark();
  }
  function palMark() {
    palItems.forEach(function (it, k) {
      it.el.classList.toggle("is-on", k === palSel);
    });
    if (palItems[palSel]) palItems[palSel].el.scrollIntoView({ block: "nearest" });
  }
  palIn.addEventListener("input", palPaint);
  palIn.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (palItems.length) palSel = (palSel + (e.key === "ArrowDown" ? 1 : -1) + palItems.length) % palItems.length;
      palMark();
    } else if (e.key === "Enter") {
      e.preventDefault();
      palGo(palItems[palSel]);
    }
  });
  function togglePal(force, quiet) {
    var on = typeof force === "boolean" ? force : pal.hidden;
    pal.hidden = !on;
    searchBtn.classList.toggle("is-on", on);
    if (on) {
      closeOthers("search");
      palIn.value = "";
      palPaint();
      palIn.focus();
    } else if (!quiet) {
      var c = cur();
      if (c) c.ta.focus();
    }
  }
  document.addEventListener("mousedown", function (e) {
    if (!pal.hidden && alive() && !pal.contains(e.target) && !searchBtn.contains(e.target)) togglePal(false);
  });
  window.addEventListener(
    "keydown",
    function (e) {
      if (!alive()) return;
      if (e.key === "Escape" && !pal.hidden) {
        e.stopPropagation();
        togglePal(false);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "F" || e.key === "f")) {
        e.preventDefault();
        togglePal(true);
      }
    },
    true
  );
  shell.append(o.header, body, status, setBox, pal);

  function paintStatus() {
    if (!alive()) return;
    var n = Object.keys(inst).filter(function (k) {
      return inst[k].on !== false;
    }).length;
    sExt.textContent = "";
    sExt.append(icon("puzzle", 12), document.createTextNode(" " + tx.nExt.replace("{n}", String(n))));
    var c = cur();
    if (!c) return;
    var l = c.lang || "html";
    sLang.textContent = LANGN[l] || String(l).toUpperCase();
    var lc = lineCol(c.ta.value, c.ta.selectionStart);
    sPos.textContent = "Ln " + (lc.ln + 1) + ", Col " + (lc.col + 1);
    sSp.textContent = tx.spaces + " : " + (l === "python" ? 4 : 2);
    var e = o.win.win.querySelectorAll(".pg-ln-err").length;
    sErr.textContent = e ? tx.errs.replace("{n}", String(e)) : tx.errs0;
    sErr.className = "cdk-s-err" + (e ? " is-bad" : "");
  }
  var tmr = 0;
  function paintStatusSoon() {
    window.clearTimeout(tmr);
    tmr = window.setTimeout(paintStatus, 80);
  }

  // ---- marks drawn over the text (matching brackets, search results): the coordinates of a monospace text
  function metrics(ta) {
    var cs = window.getComputedStyle(ta);
    var cv = metrics.cv || (metrics.cv = document.createElement("canvas").getContext("2d"));
    cv.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    return { cw: cv.measureText("M").width, lh: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.55, pl: parseFloat(cs.paddingLeft) || 0, pt: parseFloat(cs.paddingTop) || 0, tab: parseInt(cs.tabSize, 10) || 4 };
  }
  function drawMarks() {
    var c = cur();
    if (!c || !alive()) return;
    var ta = c.ta;
    var layer = ta.parentNode.querySelector(".cdk-marks");
    var all = [];
    Object.keys(marksData).forEach(function (k) {
      all = all.concat(marksData[k]);
    });
    if (!all.length) {
      if (layer) layer.textContent = "";
      return;
    }
    if (!layer) {
      layer = h("div", "cdk-marks");
      layer.setAttribute("aria-hidden", "true");
      ta.parentNode.append(layer);
    }
    layer.textContent = "";
    var v = ta.value;
    var m = metrics(ta);
    all.forEach(function (r) {
      var a = lineCol(v, r.a);
      var lineEnd = v.indexOf("\n", r.a);
      if (lineEnd < 0) lineEnd = v.length;
      var line = v.slice(a.lineStart, lineEnd);
      var x0 = visualCol(line, r.a - a.lineStart, m.tab);
      var x1 = visualCol(line, Math.min(r.b, lineEnd) - a.lineStart, m.tab);
      var e = h("i", "cdk-mk " + r.cls);
      e.style.left = m.pl + x0 * m.cw - ta.scrollLeft + "px";
      e.style.top = m.pt + a.ln * m.lh - ta.scrollTop + "px";
      e.style.width = Math.max(1, x1 - x0) * m.cw + "px";
      e.style.height = m.lh + "px";
      layer.append(e);
    });
  }

  // ---- the fields (one textarea per file)
  function attach(ta, getLang) {
    var meta = { ta: ta, lang: getLang };
    metas.push(meta);
    hooks.forEach(function (item) {
      item.ds.set(meta, item.make(meta));
    });
    ta.addEventListener("input", function () {
      paintStatusSoon();
      drawMarks();
    });
    ta.addEventListener("scroll", drawMarks);
  }
  document.addEventListener("selectionchange", function () {
    if (!alive()) return;
    var c = cur();
    if (c && document.activeElement === c.ta) paintStatusSoon();
  });
  o.win.win.addEventListener("click", function () {
    window.setTimeout(function () {
      paintStatus();
      drawMarks();
    }, 30);
  });
  window.setInterval(function () {
    if (alive()) paintStatus();
  }, 1200);

  shell.style.setProperty("--cdk-fs", FS[fsIndex] + "px");
  paintList();
  paintSet();
  paintStatus();
  // the installed extensions load when the window is open (after the catalog: the admin may have changed their code)
  loadCatalog().then(function () {
    if (!alive()) return;
    var known = allDefs();
    Object.keys(inst).forEach(function (id) {
      if (!known.some(function (d) { return d.id === id; })) {
        delete inst[id];
        return;
      }
      activate(id).then(paintStatus, function () {});
    });
    paintList();
    paintStatus();
  });
  return { el: shell, attach: attach, refresh: paintStatus };
}
