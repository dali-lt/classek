/* CODEK: the free workshop of CLASSEK. The student creates his own projects (a web page, a Python + Qt program), keeps them
   (in this browser, per account) and reaches the other tools of the family from one launcher:
     CODEK    the code editor (the playground of the exercises, without an exercise)
     DESIGNEK the Qt interface designer (.ui files)
     BASEK    the database (SQL)
   The editor, the files explorer, the live page, the Python runner and the two other tools are the ones of the exercises:
   this file only adds the projects, the home page, the header and the launcher. What it needs from the page is given in `host`:
     { lang: "fr" | "ar", uid, t(key), pyPanel(), home() } */

import { openPlayground, dbHandle, LANG_ICON } from "./codek-core.js?v=15";
import { localUsage, exportAll, importAll, signIn, signOut } from "./codek-cloud.js?v=1";
import { openDesigner } from "../JS/designer.js?v=3";
import { dbPanel } from "../JS/webdbui.js?v=15";
import { fsParse, fsToDraft, fsClone, fsApply, langOfName } from "../JS/webfiles.js?v=3";

var TX = {
  fr: {
    tools: "CLASSEK",
    homeTitle: "Chnowa t7eb ta3mel ?",
    homeText: "Un seul endroit pour coder : une page web, un programme Python, une interface Qt ou une base de données. Tes projets sont gardés ici.",
    web: "Page web",
    webText: "HTML, CSS et JavaScript, avec la page en direct.",
    qt: "Python + interface Qt",
    qtText: "Un programme PyQt5 et sa fenêtre dessinée dans DESIGNEK.",
    py: "Python seul",
    pyText: "Un fichier .py et une console, c’est tout.",
    dz: "DESIGNEK",
    dzText: "Dessiner une interface Qt (fichier .ui).",
    db: "BASEK",
    dbText: "Créer des tables et écrire du SQL.",
    recent: "Mes projets",
    none: "Pas encore de projet : choisis un modèle.",
    today: "modifié aujourd’hui",
    ago: "modifié il y a {n} j",
    del: "Supprimer",
    delAsk: "Supprimer ? Clique encore",
    close: "Fermer",
    launcher: "Les outils CLASSEK",
    toolCode: "Éditeur de code",
    toolUi: "Interface Qt",
    toolDb: "Base de données",
    back: "Retour à CLASSEK",
    saved: "Enregistré",
    unsaved: "Non enregistré",
    dirty: "Enregistrer",
    askSave: "Enregistrer les modifications avant de fermer ?",
    run: "Lancer",
    result: "Résultat",
    showResult: "Afficher le résultat",
    hideResult: "Masquer le résultat",
    resize: "Glisser pour redimensionner",
    name: "Nom du projet",
    full: "Tu as déjà 10 projets : supprime-en un pour en créer un nouveau.",
    newWeb: "Ma page",
    newQt: "Mon programme Qt",
    newPy: "Mon programme",
    newName: "Projet",
    signIn: "Se connecter",
    create: "Créer un compte",
    signOut: "Se déconnecter",
    synced: "Synchronisé",
    syncing: "Envoi…",
    syncErr: "Non synchronisé",
    noAcc: "Sans compte",
    noAccText: "Tes projets restent dans ce navigateur seulement. Crée un compte pour les garder partout.",
    dlgTitle: "Krée ton compte",
    dlgSub: "Choisis le type de compte, puis continue.",
    pupil: "ÉLÈVE",
    pupilT: "Compte Classek",
    pupilL: ["Cours, exercices et suivi Classek", "CODEK, DESIGNEK et BASEK", "Projets gardés dans ton compte"],
    pupilD: "للتلميذ: الدروس والتمارين + الأدوات كل، والمشاريع محفوظة.",
    pro: "PRO",
    proT: "Compte outils",
    proL: ["CODEK, DESIGNEK et BASEK seulement", "Sans cours ni exercices", "Projets gardés dans ton compte"],
    proD: "للي يحب الأدوات برك: الـ editors بلا دروس.",
    google: "Continuer avec Google",
    toClassek: "Continuer sur Classek",
    importF: "Importer un fichier .json",
    importBad: "Fichier non reconnu.",
    fail: "Connexion impossible. Réessaie.",
  },
  ar: {
    tools: "CLASSEK",
    homeTitle: "شنوة تحب تعمل؟",
    homeText: "بلاصة وحدة للكود: صفحة ويب، برنامج Python، واجهة Qt وألا قاعدة بيانات. مشاريعك تتحفظ هنا.",
    web: "صفحة ويب",
    webText: "HTML وCSS وJavaScript مع الصفحة مباشرة.",
    qt: "Python + واجهة Qt",
    qtText: "برنامج PyQt5 ونافذتو مرسومة في DESIGNEK.",
    py: "Python فقط",
    pyText: "ملف .py وconsole، وبركة.",
    dz: "DESIGNEK",
    dzText: "ارسم واجهة Qt (ملف .ui).",
    db: "BASEK",
    dbText: "اعمل جداول واكتب SQL.",
    recent: "مشاريعي",
    none: "ما عندكش مشاريع: اختار نموذج.",
    today: "تبدّل اليوم",
    ago: "تبدّل قبل {n} يوم",
    del: "حذف",
    delAsk: "تحذف؟ اضغط مرة أخرى",
    close: "سدّ",
    launcher: "أدوات CLASSEK",
    toolCode: "محرر الكود",
    toolUi: "واجهة Qt",
    toolDb: "قاعدة البيانات",
    back: "الرجوع إلى CLASSEK",
    saved: "تسجّل",
    unsaved: "ما تسجّلش",
    dirty: "سجّل",
    askSave: "تسجّل التعديلات قبل ما تسكّر؟",
    run: "لانسي",
    result: "النتيجة",
    showResult: "إظهار النتيجة",
    hideResult: "إخفاء النتيجة",
    resize: "اسحب لتغيير الحجم",
    name: "اسم المشروع",
    full: "عندك 10 مشاريع: امسح واحد باش تعمل جديد.",
    newWeb: "صفحتي",
    newQt: "برنامجي Qt",
    newPy: "برنامجي",
    newName: "مشروع",
    signIn: "دخول",
    create: "إنشاء حساب",
    signOut: "خروج",
    synced: "متزامن",
    syncing: "قاعد يتبعث…",
    syncErr: "ما تزامنش",
    noAcc: "بلا حساب",
    noAccText: "مشاريعك تبقى في هذا المتصفح برك. اعمل حساب باش تحفظها في كل بلاصة.",
    dlgTitle: "اعمل حسابك",
    dlgSub: "اختار نوع الحساب وكمّل.",
    pupil: "تلميذ",
    pupilT: "حساب Classek",
    pupilL: ["دروس وتمارين ومتابعة Classek", "CODEK وDESIGNEK وBASEK", "المشاريع محفوظة في حسابك"],
    pupilD: "للتلميذ: الدروس والتمارين + الأدوات كل، والمشاريع محفوظة.",
    pro: "PRO",
    proT: "حساب الأدوات",
    proL: ["CODEK وDESIGNEK وBASEK برك", "بلا دروس وبلا تمارين", "المشاريع محفوظة في حسابك"],
    proD: "للي يحب الأدوات برك: الـ editors بلا دروس.",
    google: "كمّل بـ Google",
    toClassek: "كمّل في Classek",
    importF: "استورد ملف .json",
    importBad: "الملف موش معروف.",
    fail: "ما نجمناش ندخلوك. عاود.",
  },
};
var MAX_PROJECTS = 10;
var NAME_MAX = 40;

var ICON = {
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  ui: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 9h18M7 14h5"/>',
  db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  grid: '<circle cx="6" cy="6" r="1.7"/><circle cx="12" cy="6" r="1.7"/><circle cx="18" cy="6" r="1.7"/><circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/><circle cx="6" cy="18" r="1.7"/><circle cx="12" cy="18" r="1.7"/><circle cx="18" cy="18" r="1.7"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
};
var TOOL = {
  code: { color: "#0464de", icon: "code" },
  ui: { color: "#5cae2a", icon: "ui" },
  db: { color: "#e64d6b", icon: "db" },
};

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
// icons are fixed paths of ours, never text from the student
function svg(name, fill) {
  var s = el("span", "cdk-ico");
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"' + (fill ? ' class="is-fill"' : "") + ">" + ICON[name] + "</svg>";
  return s;
}
function iconBtn(name, title, cls) {
  var b = el("button", "cdk-ib" + (cls ? " " + cls : ""));
  b.type = "button";
  b.title = title;
  b.setAttribute("aria-label", title);
  b.append(svg(name));
  return b;
}
// CLASSEK is written with the real logo of the site
function classekLogo() {
  var by = el("button", "cdk-by");
  by.type = "button";
  by.title = "CLASSEK";
  by.addEventListener("click", leaveAll);
  var im = el("img");
  im.src = new URL("../Images/logo-wordmark.svg", import.meta.url).href;
  im.alt = "CLASSEK";
  by.append(im);
  return by;
}
// the logo takes you straight back to the dashboard: every window of CODEK is closed the normal way (saving, cleaning up)
function leaveAll() {
  var sel = [".pg-modal.is-codek .pg-modal-x", ".qd-modal.is-codek .qd-x", ".cdk-tool .cdk-x", ".cdk-home .cdk-x"];
  for (var n = 0; n < 8; n++) {
    var b = null;
    for (var k = 0; k < sel.length && !b; k++) b = document.querySelector(sel[k]);
    if (!b) break;
    b.click();
  }
}
// where the student is, kept in the address (#k=...) so a reload opens the same window again
var prevHash = null;
var placeWatch = null;
function whereNow() {
  if (document.querySelector(".cdk-tool")) return "db";
  if (document.querySelector(".qd-modal.is-codek")) return "ui";
  var pr = document.querySelector(".pg-modal.is-codek");
  if (pr) return "p:" + (pr.getAttribute("data-cdk-id") || "");
  if (document.querySelector(".cdk-home")) return "home";
  return "";
}
var ADDR = /^#(k=|codek|designek|basek)/;
// the address shows the tool: #codek/<project>, #codek, #designek, #basek (old #k=... links still open)
function placeToHash(v) {
  if (v === "ui") return "designek";
  if (v === "db") return "basek";
  if (v === "home") return "codek";
  return "codek/" + encodeURIComponent(v.replace(/^p:/, ""));
}
function hashToPlace(h) {
  var m = /^#k=(.+)$/.exec(h || "");
  if (m) return decodeURIComponent(m[1]);
  if (/^#designek/.test(h || "")) return "ui";
  if (/^#basek/.test(h || "")) return "db";
  m = /^#codek\/(.+)$/.exec(h || "");
  if (m) return "p:" + decodeURIComponent(m[1]);
  return /^#codek$/.test(h || "") ? "home" : "";
}
function syncPlace() {
  try {
    var v = whereNow();
    var h = window.location.hash || "";
    if (v) {
      if (prevHash === null && !ADDR.test(h)) prevHash = h;
      window.history.replaceState(null, "", window.location.pathname + window.location.search + "#" + placeToHash(v));
    } else {
      if (prevHash !== null || ADDR.test(h)) window.history.replaceState(null, "", window.location.pathname + window.location.search + (prevHash || ""));
      prevHash = null;
      if (placeWatch) {
        placeWatch.disconnect();
        placeWatch = null;
      }
    }
  } catch (e) {}
}
function watchPlace() {
  if (placeWatch || !window.MutationObserver) return;
  placeWatch = new MutationObserver(syncPlace);
  placeWatch.observe(document.body, { childList: true });
  syncPlace();
}
function wordmark(tx) {
  var w = el("span", "cdk-logo");
  w.append(el("b", "", "CODEK"), classekLogo());
  return w;
}
function dotsNode() {
  var d = el("span", "cdk-dots");
  d.setAttribute("aria-hidden", "true");
  d.append(el("i"), el("i"), el("i"));
  return d;
}

// ---------------------------------------------------------------- the projects (kept in this browser, one list per account)
function store(uid, cloud) {
  var key = "cl.codek." + (uid || "x");
  function read() {
    try {
      var d = JSON.parse(window.localStorage.getItem(key) || "{}");
      if (d && Array.isArray(d.projects)) return d.projects;
    } catch (e) {}
    return [];
  }
  var list = read();
  function write() {
    try {
      window.localStorage.setItem(key, JSON.stringify({ v: 1, projects: list }));
      return true;
    } catch (e) {
      return false;
    }
  }
  return {
    list: function () {
      return list.slice().sort(function (a, b) {
        return b.updated - a.updated;
      });
    },
    get: function (id) {
      return list.filter(function (p) {
        return p.id === id;
      })[0] || null;
    },
    add: function (p) {
      list.push(p);
      if (cloud) cloud.push(p);
      return write();
    },
    touch: function (p) {
      p.updated = Date.now();
      if (cloud) cloud.push(p);
      return write();
    },
    remove: function (id) {
      list = list.filter(function (p) {
        return p.id !== id;
      });
      if (cloud) cloud.del(id);
      write();
    },
    full: function () {
      return list.length >= MAX_PROJECTS;
    },
    uiKey: key + ".ui",
  };
}
function newId() {
  return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}
var WEB_INDEX =
  '<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <title>{t}</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>{t}</h1>\n  <script src="script.js"></script>\n</body>\n</html>\n';
function makeProject(kind, tx) {
  var p = { id: newId(), kind: kind, updated: Date.now(), data: {} };
  if (kind === "web") {
    p.name = tx.newWeb;
    p.data["0"] = WEB_INDEX.replace(/\{t\}/g, tx.newWeb.replace(/[<>&]/g, ""));
    p.data["#fs"] = fsToDraft(fsParse("", ["style.css", "script.js"]));
  } else {
    p.name = kind === "qt" ? tx.newQt : tx.newPy;
    p.names = kind === "qt" ? ["main.py", "interface.ui"] : ["main.py"];
    if (kind === "py") p.data.py0 = 'print("Bonjour")\n';
  }
  return p;
}
function ago(p, tx) {
  var days = Math.floor((Date.now() - p.updated) / 86400000);
  return days < 1 ? tx.today : tx.ago.replace("{n}", String(days));
}
var QT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#41cd52"/><text x="12" y="16.4" font-size="11.5" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">Qt</text></svg>';
function chipOf(svgText, name) {
  var i = el("i", "cdk-chip");
  i.title = name;
  i.innerHTML = svgText; // our own icons, never text from the student
  return i;
}
function chipsOf(p) {
  var box = el("span", "cdk-chips");
  if (p.kind === "web") box.append(chipOf(LANG_ICON.html, "HTML"), chipOf(LANG_ICON.css, "CSS"), chipOf(LANG_ICON.js, "JavaScript"));
  else {
    box.append(chipOf(LANG_ICON.python, "Python"));
    if (p.kind === "qt") box.append(chipOf(QT_ICON, "Qt"));
  }
  return box;
}

// ---------------------------------------------------------------- the tools of the family
var current = null; // the home page that is open (one at a time)
function closeHome() {
  if (current) {
    current.remove();
    current = null;
  }
}
function launcher(host, anchor, at, extra) {
  var tx = TX[host.lang === "ar" ? "ar" : "fr"];
  var old = document.querySelector(".cdk-launch");
  if (old) {
    old.remove();
    return;
  }
  var box = el("div", "cdk-launch");
  box.append(el("span", "cdk-lab", tx.launcher));
  var grid = el("div", "cdk-apps");
  [
    ["code", "CODEK", tx.toolCode, function () { toolCode(host); }],
    ["ui", "DESIGNEK", tx.toolUi, function () { toolUi(host); }],
    ["db", "BASEK", tx.toolDb, function () { toolDb(host); }],
  ].forEach(function (a) {
    var b = el("button", "cdk-app" + (a[0] === at ? " is-cur" : ""));
    b.type = "button";
    var ic = el("span", "cdk-app-ic");
    ic.style.background = TOOL[a[0]].color;
    ic.append(svg(TOOL[a[0]].icon));
    b.append(ic, el("b", "", a[1]), el("small", "", a[2]));
    b.addEventListener("click", function () {
      box.remove();
      if (a[0] !== at) {
        if (extra && extra.beforeSwitch) extra.beforeSwitch();
        a[3]();
      }
    });
    grid.append(b);
  });
  var back = el("button", "cdk-back", "← " + tx.back);
  back.type = "button";
  back.addEventListener("click", function () {
    box.remove();
    if (extra && extra.beforeSwitch) extra.beforeSwitch();
    closeHome();
    if (host.home) host.home();
  });
  box.append(grid, back);
  document.body.append(box);
  var r = anchor.getBoundingClientRect();
  box.style.top = Math.round(r.bottom + 10) + "px";
  box.style.right = Math.max(10, Math.round(window.innerWidth - r.right)) + "px";
  var off = function (e) {
    if (box.contains(e.target) || anchor.contains(e.target)) return;
    box.remove();
    document.removeEventListener("pointerdown", off, true);
  };
  window.setTimeout(function () {
    document.addEventListener("pointerdown", off, true);
  }, 0);
}
// DESIGNEK on its own: one .ui file kept in this account's list
function toolUi(host) {
  var s = store(host.uid, host.cloud);
  var xml = "";
  try {
    xml = window.localStorage.getItem(s.uiKey) || "";
  } catch (e) {}
  var tx = TX[host.lang === "ar" ? "ar" : "fr"];
  var lbtn = iconBtn("grid", tx.launcher, "cdk-grid");
  var dz = openDesigner({
    xml: xml,
    lang: host.lang,
    fileName: "interface.ui",
    codek: { logo: classekLogo(), launcher: lbtn },
    onChange: function (x) {
      window.localStorage.setItem(s.uiKey, x);
    },
  });
  lbtn.addEventListener("click", function () {
    launcher(host, lbtn, "ui", { beforeSwitch: dz.close });
  });
}
// BASEK on its own: the database panel in a window of its own
function toolDb(host) {
  var tx = TX[host.lang === "ar" ? "ar" : "fr"];
  var ov = el("div", "cdk-tool");
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  var bar = el("div", "cdk-bar");
  var x = iconBtn("x", tx.close, "cdk-x");
  var logo = el("span", "cdk-logo");
  logo.append(el("b", "", "BASEK"), classekLogo());
  var lbtn = iconBtn("grid", tx.launcher, "cdk-grid");
  bar.append(dotsNode(), logo, el("span", "cdk-sp"), lbtn, x);
  var win = el("div", "pg-win cdk-dbwin");
  ov.append(bar, win);
  var prev = document.body.style.overflow;
  var shut = function () {
    ov.remove();
    document.body.style.overflow = prev;
    window.removeEventListener("keydown", onKey, true);
  };
  var onKey = function (e) {
    if (e.key === "Escape") {
      e.stopPropagation(); // only this window closes, not the editor under it
      shut();
    }
  };
  x.addEventListener("click", shut);
  lbtn.addEventListener("click", function () {
    launcher(host, lbtn, "db", { beforeSwitch: shut });
  });
  window.addEventListener("keydown", onKey, true);
  document.body.append(ov);
  document.body.style.overflow = "hidden";
  var h = dbHandle("codek:free");
  var p = dbPanel({ lang: host.lang, getEngine: h.get });
  p.mount(win);
  p.open();
}
function toolCode(host) {
  openCodek(host);
}

// ---------------------------------------------------------------- the result: drag the edge to resize it, drag it away (or click) to hide it
function splitter(card, tx, viewBtn) {
  var kids = card ? Array.prototype.filter.call(card.children, function (k) { return !k.classList.contains("pg-m3"); }) : [];
  var side = kids.length > 1 ? kids[1] : null; // [the code, the result]
  if (!side) {
    viewBtn.hidden = true;
    return null;
  }
  var wide = window.matchMedia("(min-width: 761px)");
  var ratio = 0.5;
  var hidden = false;
  var handle = el("div", "cdk-split");
  handle.setAttribute("role", "separator");
  handle.setAttribute("aria-orientation", "vertical");
  handle.tabIndex = 0;
  handle.title = tx.resize;
  var grip = el("span", "cdk-split-grip");
  handle.append(grip);
  var rtl = !!card.closest("[dir=rtl]");
  side.before(handle);
  function paint() {
    viewBtn.setAttribute("aria-pressed", hidden ? "false" : "true");
    viewBtn.title = hidden ? tx.showResult : tx.hideResult;
    handle.classList.toggle("is-closed", hidden);
    if (!wide.matches) {
      card.style.gridTemplateColumns = "";
      card.style.gap = "";
      side.style.display = "";
      return;
    }
    card.style.gap = "0";
    side.style.display = hidden ? "none" : "";
    card.style.gridTemplateColumns = hidden ? "minmax(0, 1fr) 26px" : "minmax(0, " + ratio + "fr) 14px minmax(0, " + (1 - ratio) + "fr)";
  }
  function toggle() {
    hidden = !hidden;
    if (!hidden && ratio > 0.8) ratio = 0.5;
    paint();
  }
  handle.addEventListener("pointerdown", function (e) {
    if (!wide.matches || hidden) return;
    e.preventDefault();
    var moved = false;
    handle.setPointerCapture(e.pointerId);
    card.classList.add("is-dragging");
    function move(ev) {
      moved = true;
      var r = card.getBoundingClientRect();
      var f = rtl ? (r.right - ev.clientX) / r.width : (ev.clientX - r.left) / r.width;
      if (f > 0.9) {
        hidden = true; // pushed to the edge: the result goes away
      } else {
        hidden = false;
        ratio = Math.min(0.78, Math.max(0.22, f));
      }
      paint();
    }
    function up() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      card.classList.remove("is-dragging");
      if (moved) {
        dragged = true; // the click that follows a drag must not undo it
        window.setTimeout(function () { dragged = false; }, 0);
      } else toggle();
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  });
  var dragged = false;
  handle.addEventListener("click", function () {
    if (hidden && !dragged) toggle();
  });
  handle.addEventListener("keydown", function (e) {
    var step = rtl ? -0.04 : 0.04;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      if (hidden) return;
      ratio = Math.min(0.78, Math.max(0.22, ratio + (e.key === "ArrowRight" ? step : -step)));
      paint();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  });
  if (wide.addEventListener) wide.addEventListener("change", paint);
  paint();
  return { toggle: toggle };
}

// ---------------------------------------------------------------- the editor of a project
function openProject(host, s, p, onBack) {
  var tx = TX[host.lang === "ar" ? "ar" : "fr"];
  var bar = el("div", "cdk-bar");
  var name = el("button", "cdk-name");
  name.type = "button";
  name.title = tx.name;
  var nameText = el("span", "", p.name);
  name.append(nameText, svg("pen"));
  name.addEventListener("click", function () {
    var inp = el("input", "cdk-name-in");
    inp.type = "text";
    inp.maxLength = NAME_MAX;
    inp.value = p.name;
    inp.setAttribute("aria-label", tx.name);
    name.replaceWith(inp);
    inp.focus();
    inp.select();
    var done = function () {
      var v = inp.value.trim().slice(0, NAME_MAX) || p.name;
      p.name = v;
      nameText.textContent = v;
      inp.replaceWith(name);
      stamp();
    };
    inp.addEventListener("blur", done);
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") inp.blur();
      if (e.key === "Escape") {
        inp.value = p.name;
        inp.blur();
      }
    });
  });
  var chip = el("span", "cdk-saved");
  var okSave = true;
  var dirty = false;
  var snap = JSON.stringify({ n: p.name, d: p.data });
  function autoOn() {
    try {
      return (JSON.parse(window.localStorage.getItem("cl.codek.set")) || {}).autosave !== false;
    } catch (e) {
      return true;
    }
  }
  function paintChip() {
    chip.className = "cdk-saved" + (dirty ? " is-dirty" : okSave ? "" : " is-bad");
    chip.textContent = "";
    chip.append(svg(dirty ? "pen" : "check"), el("b", "", dirty ? tx.dirty : okSave ? tx.saved : tx.unsaved));
    chip.title = dirty ? "Ctrl+S" : "";
  }
  paintChip();
  var timer = 0;
  function saveNow() {
    clearTimeout(timer);
    okSave = s.touch(p);
    dirty = false;
    snap = JSON.stringify({ n: p.name, d: p.data });
    paintChip();
  }
  function stamp() {
    clearTimeout(timer);
    if (!autoOn()) {
      dirty = true;
      paintChip();
      return;
    }
    timer = window.setTimeout(saveNow, 300);
  }
  chip.addEventListener("click", function () {
    if (dirty) saveNow();
  });
  function onKey(e) {
    if (!document.body.contains(bar)) return window.removeEventListener("keydown", onKey, true);
    if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
      e.preventDefault();
      if (dirty) saveNow();
    }
  }
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("cl-codek-autosave", function () {
    if (document.body.contains(bar) && dirty && autoOn()) saveNow();
  });
  var ctl = { run: function () {} }; // no "Lancer" button: the page shows itself while you type, Python has its own Exécuter
  var lbtn = iconBtn("grid", tx.launcher, "cdk-grid");
  lbtn.addEventListener("click", function () {
    launcher(host, lbtn, "code");
  });
  var slot = el("span");
  slot.setAttribute("data-cdk-x", "");
  var viewBtn = iconBtn("monitor", tx.result, "cdk-view");
  viewBtn.setAttribute("aria-pressed", "true");
  var split = null;
  viewBtn.addEventListener("click", function () {
    if (split) split.toggle();
  });
  bar.append(dotsNode(), wordmark(tx), name, chip, el("span", "cdk-sp"));
  bar.append(viewBtn, lbtn, slot);
  var opts = {
    title: p.name,
    tone: "bac",
    headerEl: bar,
    onReady: function (c) {
      ctl = c;
      window.requestAnimationFrame(function () {
        var ovp = c.card && c.card.closest(".pg-modal");
        if (ovp) {
          ovp.setAttribute("data-cdk-id", p.id);
          syncPlace();
        }
        split = splitter(c.card, tx, viewBtn);
      });
    },
    onClose: function () {
      if (dirty) {
        if (window.confirm(tx.askSave)) saveNow();
        else {
          var o = JSON.parse(snap);
          p.name = o.n;
          p.data = o.d;
        }
      } else okSave = s.touch(p);
      if (onBack) onBack();
    },
  };
  if (p.kind === "web") {
    var fsm = fsParse(typeof p.data["#fs"] === "string" ? p.data["#fs"] : "", ["style.css", "script.js"]);
    var files = [{ id: 0, name: "index.html", lang: "html", value: typeof p.data["0"] === "string" ? p.data["0"] : "" }].concat(
      fsm.files.map(function (f) {
        return { id: f.id, name: f.path, lang: langOfName(f.path), value: typeof p.data[String(f.id)] === "string" ? p.data[String(f.id)] : "" };
      })
    );
    opts.files = files;
    opts.fs = fsClone(fsm);
    opts.mediaScope = "codek:" + p.id;
    opts.dbScope = "codek:" + p.id; // BASEK: the button is in the window of every web project
    opts.onChange = function (v, id) {
      p.data[String(id)] = v;
      stamp();
    };
    opts.onStructure = function (evt) {
      fsApply(fsm, evt);
      if (evt.t === "del")
        evt.ids.forEach(function (id) {
          delete p.data[String(id)];
        });
      p.data["#fs"] = fsToDraft(fsm);
      stamp();
    };
  } else {
    var names = p.names && p.names.length ? p.names : ["main.py"];
    opts.files = names.map(function (n, i) {
      return { id: i, name: n, lang: "python", value: typeof p.data["py" + i] === "string" ? p.data["py" + i] : "" };
    });
    var panel = host.pyPanel();
    var running = false;
    opts.py = true;
    opts.pyPanel = panel;
    opts.onRun = function (fl, main) {
      if (running) return;
      running = true;
      panel.clear();
      panel.host.replaceChildren();
      panel.info("▶ " + main);
      import("../JS/pyrun.js?v=1")
        .then(function (m) {
          return m.runPython({
            files: fl,
            main: main,
            host: panel.host,
            onOut: panel.write,
            setStatus: function (k) {
              panel.info(host.t(k === "loadPython" ? "pyLoading" : k));
            },
          });
        })
        .catch(function (e) {
          panel.write(String((e && e.message) || e) + "\n", true);
        })
        .then(function () {
          running = false;
        });
    };
    opts.onChange = function (v, id) {
      p.data["py" + id] = v;
      stamp();
    };
  }
  openPlayground(opts);
}


// ---------------------------------------------------------------- the account in the header, the sign-in window, the space warning
function deco() {
  var d = el("div", "cdk-deco");
  d.setAttribute("aria-hidden", "true");
  d.innerHTML =
    '<svg class="cdk-squig" viewBox="0 0 330 70" fill="none"><path d="M6 50 C40 62 52 6 84 30 S120 62 150 30 S190 6 214 34 S250 60 276 22 S312 8 324 30" stroke="#c8ff3d" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '<i class="cdk-gl c1">&lt;/&gt;</i><i class="cdk-gl c2">{ }</i><i class="cdk-gl c3">print("Bac")</i><i class="cdk-gl c4">SELECT *</i>';
  return d;
}
function roleLabel(r) {
  return r === "student" ? "ÉLÈVE" : r === "teacher" ? "PROF" : "PRO";
}
function accountBits(host, tx, bar) {
  if (host.cloud) {
    var sync = el("span", "cdk-sync");
    var paint = function (st) {
      sync.className = "cdk-sync" + (st === "error" ? " is-bad" : st === "saving" ? " is-wait" : "");
      sync.textContent = st === "error" ? tx.syncErr : st === "saving" ? tx.syncing : "✓ " + tx.synced;
    };
    paint(host.cloud.state());
    host.cloud.onState(paint);
    bar.append(sync);
  }
  var acc = host.account;
  if (!acc) return;
  if (acc.user) {
    var me = el("button", "cdk-me");
    me.type = "button";
    var nm = (acc.user.displayName || acc.user.email || "?").trim();
    me.append(el("span", "cdk-av", nm.charAt(0).toUpperCase()), el("b", "", nm.split(" ")[0] + " · " + roleLabel(acc.role)));
    var menu = null;
    me.addEventListener("click", function () {
      if (menu) {
        menu.remove();
        menu = null;
        return;
      }
      menu = el("div", "cdk-menu");
      var out = el("button", "", tx.signOut);
      out.type = "button";
      out.addEventListener("click", function () {
        signOut(acc.acc).then(function () {
          window.location.reload();
        });
      });
      menu.append(out);
      me.append(menu);
    });
    bar.append(me);
    return;
  }
  var a = el("button", "cdk-btn", tx.signIn);
  a.type = "button";
  a.addEventListener("click", function () {
    signIn(acc.acc).then(
      function () {
        window.location.reload();
      },
      function (e) {
        if (e && /popup-closed|cancelled/.test(e.code || "")) return;
        var er = document.querySelector(".cdk-home .cdk-err");
        if (er) {
          er.textContent = tx.fail;
          er.hidden = false;
        }
      },
    );
  });
  var b = el("button", "cdk-btn is-lime", tx.create);
  b.type = "button";
  b.addEventListener("click", function () {
    accountDialog(host, tx);
  });
  bar.append(a, b);
}
function accountDialog(host, tx) {
  var ov = el("div", "cdk-dlg-ov");
  var dlg = el("div", "cdk-dlg");
  dlg.setAttribute("role", "dialog");
  dlg.setAttribute("aria-modal", "true");
  var pick = "pupil";
  dlg.append(el("h3", "", tx.dlgTitle), el("p", "cdk-dlg-s", tx.dlgSub));
  var row = el("div", "cdk-dlg-ch");
  var go = el("button", "cdk-dlg-go");
  go.type = "button";
  function kind(id, tag, title, lines, dz) {
    var c = el("button", "cdk-ac" + (pick === id ? " is-sel" : ""));
    c.type = "button";
    c.append(el("span", "cdk-ac-tag", tag), el("b", "", title));
    var ul = el("ul");
    lines.forEach(function (l) {
      ul.append(el("li", "", l));
    });
    c.append(ul, el("p", "cdk-ac-dz", dz));
    c.addEventListener("click", function () {
      pick = id;
      paint();
    });
    c.dataset.id = id;
    row.append(c);
  }
  kind("pupil", tx.pupil, tx.pupilT, tx.pupilL, tx.pupilD);
  kind("pro", tx.pro, tx.proT, tx.proL, tx.proD);
  function paint() {
    Array.prototype.forEach.call(row.children, function (c) {
      c.classList.toggle("is-sel", c.dataset.id === pick);
    });
    go.textContent = pick === "pupil" ? tx.toClassek : tx.google;
  }
  paint();
  go.addEventListener("click", function () {
    if (pick === "pupil") {
      window.location.href = "./"; // the lessons account is created on the home page of CLASSEK
      return;
    }
    signIn(host.account.acc).then(
      function () {
        window.location.reload();
      },
      function (e) {
        if (e && /popup-closed|cancelled/.test(e.code || "")) return;
        go.textContent = tx.fail;
      },
    );
  });
  dlg.append(row, go);
  ov.append(dlg);
  function shut() {
    ov.remove();
    document.removeEventListener("keydown", key, true);
  }
  function key(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      shut();
    }
  }
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.addEventListener("keydown", key, true);
  document.body.append(ov);
}
// only for people without an account: their projects live in the browser, which can be cleared
function spaceWarning(host) {
  if (host.cloud) return null;
  var used = 0;
  try {
    used = localUsage();
  } catch (e) {}
  if (used < 0.8) return null;
  var pct = Math.min(100, Math.round(used * 100));
  var w = el("div", "cdk-warn");
  w.setAttribute("role", "alert");
  w.setAttribute("dir", "rtl");
  var ic = el("span", "cdk-warn-ic", "!");
  var t = el("div", "cdk-warn-t");
  t.append(el("b", "", "المساحة قريت تتعبى · " + pct + "%"), el("p", "", "هبّط مشاريعك في أقرب وقت وإلا باش تتفسخ."));
  var m = el("div", "cdk-meter");
  var mi = el("i");
  mi.style.width = pct + "%";
  m.append(mi);
  t.append(m);
  var b = el("button", "cdk-warn-b", "هبّط مشاريعي");
  b.type = "button";
  b.addEventListener("click", function () {
    exportAll(host.uid);
  });
  w.append(ic, t, b);
  return w;
}
function noAccNote(tx) {
  var n = el("div", "cdk-note");
  n.append(el("i", "", tx.noAcc), document.createTextNode(tx.noAccText));
  return n;
}

// ---------------------------------------------------------------- the home page
export function openCodek(host) {
  var tx = TX[host.lang === "ar" ? "ar" : "fr"];
  closeHome();
  var s = store(host.uid, host.cloud);
  var ov = el("div", "cdk-home");
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", "CODEK");
  if (host.lang === "ar") ov.setAttribute("dir", "rtl");
  current = ov;
  var bar = el("div", "cdk-bar");
  var lbtn = iconBtn("grid", tx.launcher, "cdk-grid");
  lbtn.addEventListener("click", function () {
    launcher(host, lbtn, "code");
  });
  var x = iconBtn("x", tx.close, "cdk-x");
  bar.append(dotsNode(), wordmark(tx), el("span", "cdk-sp"));
  accountBits(host, tx, bar);
  bar.append(lbtn, x);
  var body = el("div", "cdk-body");
  var left = el("div", "cdk-left");
  var hero = el("h2", "");
  tx.homeTitle.split(" ").forEach(function (w, i) {
    if (i) hero.append(document.createTextNode(" "));
    hero.append(i === 1 ? el("em", "", w) : document.createTextNode(w));
  });
  left.append(hero, el("p", "cdk-sub", tx.homeText), deco());
  var cards = el("div", "cdk-cards");
  var err = el("p", "cdk-err");
  err.hidden = true;
  function card(kind, title, text, chips, on) {
    var c = el("button", "cdk-card" + (on ? " is-hi" : ""));
    c.type = "button";
    c.append(chips, el("b", "", title), el("span", "", text));
    return c;
  }
  function makeCard(kind, title, text) {
    var c = card(kind, title, text, chipsOf({ kind: kind }), kind === "web");
    c.addEventListener("click", function () {
      if (s.full()) {
        err.textContent = tx.full;
        err.hidden = false;
        return;
      }
      var p = makeProject(kind, tx);
      s.add(p);
      start(p);
    });
    cards.append(c);
  }
  makeCard("web", tx.web, tx.webText);
  makeCard("qt", tx.qt, tx.qtText);
  makeCard("py", tx.py, tx.pyText);
  [["ui", tx.dz, tx.dzText, function () { toolUi(host); }], ["db", tx.db, tx.dbText, function () { toolDb(host); }]].forEach(function (a) {
    var chips = el("span", "cdk-chips");
    var ic = el("span", "cdk-app-ic is-sm");
    ic.style.background = TOOL[a[0]].color;
    ic.append(svg(TOOL[a[0]].icon));
    chips.append(ic);
    var c = card(a[0], a[1], a[2], chips, false);
    c.addEventListener("click", a[3]);
    cards.append(c);
  });
  left.append(cards, err);
  var right = el("div", "cdk-right");
  right.append(el("span", "cdk-lab", tx.recent));
  var rec = el("div", "cdk-rec");
  right.append(rec);
  function paintList() {
    rec.textContent = "";
    var list = s.list();
    if (!list.length) rec.append(el("p", "cdk-none", tx.none));
    list.forEach(function (p) {
      var row = el("div", "cdk-item");
      var open = el("button", "cdk-item-main");
      open.type = "button";
      var t = el("span", "cdk-item-t");
      t.append(el("b", "", p.name), el("small", "", ago(p, tx)));
      open.append(t, chipsOf(p));
      open.addEventListener("click", function () {
        start(p);
      });
      var del = iconBtn("trash", tx.del, "cdk-del");
      var armed = false;
      del.addEventListener("click", function () {
        if (!armed) {
          armed = true;
          del.classList.add("is-armed");
          del.title = tx.delAsk;
          window.setTimeout(function () {
            armed = false;
            del.classList.remove("is-armed");
            del.title = tx.del;
          }, 3000);
          return;
        }
        s.remove(p.id);
        paintList();
      });
      row.append(open, del);
      rec.append(row);
    });
  }
  paintList();
  if (!host.cloud) {
    var imp = el("label", "cdk-imp", tx.importF);
    var inp = el("input");
    inp.type = "file";
    inp.accept = ".json,application/json";
    inp.hidden = true;
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          importAll(host.uid, String(rd.result));
          window.location.reload();
        } catch (e) {
          err.textContent = tx.importBad;
          err.hidden = false;
        }
      };
      rd.readAsText(f);
    });
    imp.append(inp);
    right.append(imp);
  }
  body.append(left, right);
  ov.append(bar);
  var warn = spaceWarning(host);
  if (warn) ov.append(warn);
  ov.append(body);
  if (!host.cloud && host.account) ov.append(noAccNote(tx));
  var prev = document.body.style.overflow;
  function shut() {
    closeHome();
    document.body.style.overflow = prev;
    document.removeEventListener("keydown", onKey);
    if (host.onExit) host.onExit(); // the public page leaves to the home page of CLASSEK
  }
  function onKey(e) {
    if (e.key === "Escape" && !document.querySelector(".pg-modal, .qd-modal, .cdk-tool")) shut();
  }
  function start(p) {
    openProject(host, s, p, paintList);
  }
  x.addEventListener("click", shut);
  document.addEventListener("keydown", onKey);
  document.body.append(ov);
  document.body.style.overflow = "hidden";
  watchPlace();
  return {
    close: shut,
    openProject: function (id) {
      var q = s.list().filter(function (z) {
        return z.id === id;
      })[0];
      if (q) start(q);
    },
  };
}

// after a reload: the same window again (home, a project, DESIGNEK or BASEK)
export function restoreCodek(host) {
  var where = hashToPlace(window.location.hash);
  if (!where) return false;
  var h = openCodek(host);
  if (where === "ui") toolUi(host);
  else if (where === "db") toolDb(host);
  else if (where.indexOf("p:") === 0) h.openProject(where.slice(2));
  return true;
}
