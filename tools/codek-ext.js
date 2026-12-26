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
var EXT_V = "1"; // bump with the files of tools/ext/

var TX = {
  fr: {
    ext: "Extensions",
    installed: "Installées",
    available: "Disponibles",
    none: "Aucune extension installée : installe seulement celles dont tu as besoin, l’éditeur reste léger.",
    install: "Installer",
    uninstall: "Désinstaller",
    installing: "…",
    searchExt: "Rechercher dans les extensions…",
    settings: "Réglages",
    theme: "Thème",
    light: "Clair",
    dark: "Sombre",
    size: "Taille du texte",
    pairs: "Fermeture automatique",
    lint: "Vérification en direct",
    files: "Fichiers",
    find: "Rechercher",
    extBtn: "Extensions",
    setBtn: "Réglages",
    findPh: "Rechercher",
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
    uninstall: "إلغاء التثبيت",
    installing: "…",
    searchExt: "ابحث في الإضافات…",
    settings: "الإعدادات",
    theme: "المظهر",
    light: "فاتح",
    dark: "داكن",
    size: "حجم الخط",
    pairs: "الإغلاق التلقائي",
    lint: "الفحص المباشر",
    files: "الملفات",
    find: "بحث",
    extBtn: "الإضافات",
    setBtn: "الإعدادات",
    findPh: "بحث",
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
  { id: "snippets", ic: "snippet", fr: ["Snippets et abréviations", "ul>li*3 puis Tab · for, def, log…"], ar: ["مقتطفات واختصارات", "ul>li*3 ثم Tab · for, def, log…"] },
  { id: "complete", ic: "list", fr: ["Autocomplétion", "Suggère les mots du langage et du fichier"], ar: ["الإكمال التلقائي", "يقترح كلمات اللغة والملف"] },
  { id: "find", ic: "search", fr: ["Rechercher et remplacer", "Ctrl+F · Ctrl+H"], ar: ["بحث واستبدال", "Ctrl+F · Ctrl+H"] },
  { id: "match", ic: "match", fr: ["Parenthèses jumelées", "Montre la parenthèse qui correspond"], ar: ["الأقواس المتقابلة", "يُظهر القوس المقابل"] },
];

var IC = {
  files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  puzzle: '<path d="M10 3h4v3a2 2 0 1 0 4 0h3v5h-3a2 2 0 1 0 0 4h3v5h-5v-3a2 2 0 1 0-4 0v3H4v-5h3a2 2 0 1 0 0-4H4V3h6z" transform="translate(1.2 1.2) scale(.9)"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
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

export function codekShell(o) {
  var lang = o.lang === "ar" ? "ar" : "fr";
  var tx = TX[lang];
  var inst = read(LS).installed || {}; // { id: { on: true|false } }
  var set = read(LS_SET); // { pairs: bool, lint: bool }
  var fsIndex = loadFs();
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
    return set[id] !== false;
  }
  function cur() {
    var c = o.win.current ? o.win.current() : null;
    return c && c.ta ? c : null;
  }
  function alive() {
    return document.body.contains(shell);
  }
  shell.setAttribute("data-ext-lint", flag("lint") ? "on" : "off");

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
    return import("./ext/" + id + ".js?v=" + EXT_V)
      .then(function (m) {
        loading[id] = false;
        if (active[id] || !inst[id] || inst[id].on === false) return;
        active[id] = m.default(ctx) || function () {};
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
  actBtn("files", tx.files, function () {
    var fx = o.win.win.querySelector(".fx-btn");
    if (fx) fx.click();
  });
  actBtn("search", tx.find, function () {
    if (shared.openFind) shared.openFind(false);
    else {
      openPanel(false);
      sr.value = tx.find;
      paintList();
    }
  });
  var extBtn = actBtn("puzzle", tx.extBtn, function () {
    togglePanel(false);
  });
  act.append(h("span", "cdk-ab-sp"));
  var setBtn = actBtn("gear", tx.setBtn, function () {
    togglePanel(true);
  });

  var panel = h("aside", "cdk-side");
  panel.hidden = true;
  var ph = h("div", "cdk-side-h");
  ph.append(h("b", "", tx.ext.toUpperCase()));
  var sr = h("input", "cdk-side-s");
  sr.type = "search";
  sr.placeholder = tx.searchExt;
  var list = h("div", "cdk-ext-list");
  var setH = h("div", "cdk-side-h cdk-side-h2");
  setH.append(h("b", "", tx.settings.toUpperCase()));
  var setBox = h("div", "cdk-set");
  panel.append(ph, sr, list, setH, setBox);

  function row(d, isInst) {
    var t = d[lang];
    var r = h("div", "cdk-ext" + (isInst && inst[d.id].on === false ? " is-off" : ""));
    var ic = h("span", "cdk-ext-i");
    ic.append(icon(d.ic, 16));
    var nm = h("span", "cdk-ext-n");
    nm.append(h("b", "", t[0]), h("em", "", t[1]));
    r.append(ic, nm);
    if (isInst) {
      var ctl = h("span", "cdk-ext-c");
      var sw = h("button", "cdk-sw" + (inst[d.id].on !== false ? " is-on" : ""));
      sw.type = "button";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", inst[d.id].on !== false ? "true" : "false");
      sw.setAttribute("aria-label", t[0]);
      sw.addEventListener("click", function () {
        setOn(d.id, inst[d.id].on === false);
        paintList();
      });
      var un = h("button", "cdk-ext-un", tx.uninstall);
      un.type = "button";
      un.addEventListener("click", function () {
        doUninstall(d.id);
      });
      ctl.append(sw, un);
      r.append(ctl);
    } else {
      var b = h("button", "cdk-ext-in", tx.install);
      b.type = "button";
      b.addEventListener("click", function () {
        doInstall(d.id, b);
      });
      r.append(b);
    }
    return r;
  }
  function paintList() {
    var q = sr.value.trim().toLowerCase();
    list.textContent = "";
    var ok = function (d) {
      var t = d[lang];
      return !q || (t[0] + " " + t[1]).toLowerCase().indexOf(q) >= 0;
    };
    var mine = DEFS.filter(function (d) {
      return inst[d.id] && ok(d);
    });
    var rest = DEFS.filter(function (d) {
      return !inst[d.id] && ok(d);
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
    var seg = h("span", "cdk-seg");
    ["light", "dark"].forEach(function (v) {
      var b = h("button", o.theme.get() === v ? "is-on" : "", tx[v]);
      b.type = "button";
      b.addEventListener("click", function () {
        o.theme.set(v);
      });
      seg.append(b);
    });
    line(tx.theme, seg);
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
    [["pairs", tx.pairs], ["lint", tx.lint]].forEach(function (f) {
      var sw = h("button", "cdk-sw" + (flag(f[0]) ? " is-on" : ""));
      sw.type = "button";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", flag(f[0]) ? "true" : "false");
      sw.setAttribute("aria-label", f[1]);
      sw.addEventListener("click", function () {
        set[f[0]] = !flag(f[0]);
        write(LS_SET, set);
        applyCore();
        paintSet();
      });
      line(f[1], sw);
    });
  }
  function applyCore() {
    shell.setAttribute("data-ext-lint", flag("lint") ? "on" : "off");
    metas.forEach(function (m) {
      if (flag("pairs")) delete m.ta.dataset.noPairs;
      else m.ta.dataset.noPairs = "1";
    });
  }
  function setFs(i) {
    fsIndex = Math.max(0, Math.min(FS.length - 1, i));
    try {
      window.localStorage.setItem(LS_FS, String(FS[fsIndex]));
    } catch (e) {}
    shell.style.setProperty("--cdk-fs", FS[fsIndex] + "px");
    paintSet();
    window.requestAnimationFrame(drawMarks);
  }
  window.addEventListener("cl-codetheme", function () {
    if (alive()) paintSet();
  });

  function openPanel(toSettings) {
    panel.hidden = false;
    shell.setAttribute("data-panel", toSettings ? "set" : "ext");
    extBtn.classList.toggle("is-on", !toSettings);
    setBtn.classList.toggle("is-on", !!toSettings);
    if (toSettings) setH.scrollIntoView({ block: "nearest" });
    window.requestAnimationFrame(drawMarks);
  }
  function togglePanel(toSettings) {
    var mode = shell.getAttribute("data-panel");
    if (!panel.hidden && (mode === "set") === !!toSettings) {
      panel.hidden = true;
      extBtn.classList.remove("is-on");
      setBtn.classList.remove("is-on");
      window.requestAnimationFrame(drawMarks);
    } else openPanel(toSettings);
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
  sR.append(sExt, sErr, h("span", "", tx.auto));
  status.append(sLang, sPos, sSp, h("span", "", "UTF-8"), sR);
  shell.append(o.header, body, status);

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
    if (!flag("pairs")) ta.dataset.noPairs = "1";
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
  // the installed extensions load when the window is open
  Object.keys(inst).forEach(function (id) {
    if (!DEFS.some(function (d) { return d.id === id; })) {
      delete inst[id];
      return;
    }
    activate(id).then(paintStatus, function () {});
  });
  return { el: shell, attach: attach, refresh: paintStatus };
}
