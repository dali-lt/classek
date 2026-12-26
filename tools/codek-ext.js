/* CODEK: one window (header + activity bar + code | result + status bar) and the extensions of the editor.
   The extensions are the ones of CLASSEK (a fixed list the student switches on and off, kept in this browser): no outside code runs.
   What the editor of the exercises already does (Tab, indentation, closing pairs) stays in chapters.js; this file adds what a real
   editor has on top: snippets and abbreviations, completion, find and replace, matching brackets, the status bar.

     codekShell({ header, card, win, files, lang, theme, x }) -> { el, attach(textarea, () => lang) }   */

var LS = "cl.codek.ext";
var LS_FS = "cl.codek.fs";
var FS = [12, 13, 13.5, 14, 15, 16, 18];

var TX = {
  fr: {
    ext: "Extensions",
    active: "actives",
    searchExt: "Rechercher une extension…",
    settings: "Réglages",
    theme: "Thème",
    light: "Clair",
    dark: "Sombre",
    size: "Taille du texte",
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
    none: "Aucun résultat",
    nExt: "{n} extensions actives",
    errs0: "0 erreur",
    errs: "{n} erreur(s)",
    auto: "Sauvegarde auto",
    spaces: "Espaces",
    cat: { edit: "Édition", view: "Affichage", tools: "Outils" },
  },
  ar: {
    ext: "الإضافات",
    active: "مفعّلة",
    searchExt: "ابحث عن إضافة…",
    settings: "الإعدادات",
    theme: "المظهر",
    light: "فاتح",
    dark: "داكن",
    size: "حجم الخط",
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
    none: "لا نتيجة",
    nExt: "{n} إضافات مفعّلة",
    errs0: "0 أخطاء",
    errs: "{n} أخطاء",
    auto: "حفظ تلقائي",
    spaces: "مسافات",
    cat: { edit: "تحرير", view: "عرض", tools: "أدوات" },
  },
};

var DEFS = [
  { id: "pairs", cat: "edit", ic: "brackets", fr: ["Fermeture automatique", "Ferme ( ) { } [ ] et les guillemets"], ar: ["الإغلاق التلقائي", "يغلق الأقواس وعلامات الاقتباس"] },
  { id: "snippets", cat: "edit", ic: "snippet", fr: ["Snippets et abréviations", "ul>li*3 puis Tab · for, def, log…"], ar: ["مقتطفات واختصارات", "ul>li*3 ثم Tab · for, def, log…"] },
  { id: "complete", cat: "edit", ic: "list", fr: ["Autocomplétion", "Suggère les mots du langage et du fichier"], ar: ["الإكمال التلقائي", "يقترح كلمات اللغة والملف"] },
  { id: "find", cat: "tools", ic: "search", fr: ["Rechercher et remplacer", "Ctrl+F · Ctrl+H"], ar: ["بحث واستبدال", "Ctrl+F · Ctrl+H"] },
  { id: "match", cat: "view", ic: "match", fr: ["Parenthèses jumelées", "Montre la parenthèse qui correspond"], ar: ["الأقواس المتقابلة", "يُظهر القوس المقابل"] },
  { id: "lint", cat: "tools", ic: "check", fr: ["Vérification en direct", "Signale les erreurs pendant que tu écris"], ar: ["الفحص المباشر", "ينبّه إلى الأخطاء أثناء الكتابة"] },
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

// ---------------------------------------------------------------- words the editor knows
var LANGN = { html: "HTML", htmlsrc: "HTML", css: "CSS", js: "JavaScript", python: "Python", php: "PHP", sql: "SQL" };
var W = {
  tags: "a abbr article aside audio b body br button canvas caption code div em fieldset figure footer form h1 h2 h3 h4 h5 h6 head header hr html i iframe img input label legend li link main meta nav ol option p pre script section select small span strong style sub summary sup table tbody td textarea tfoot th thead title tr u ul video".split(" "),
  attrs: "action alt autofocus charset checked class cols colspan content disabled for height href id lang max maxlength method min minlength name onclick onchange oninput onsubmit placeholder readonly rel required rows rowspan selected src style target title type value width".split(" "),
  css: "align-items animation background background-color background-image border border-bottom border-color border-radius border-top bottom box-shadow box-sizing color column-gap content cursor display flex flex-direction flex-wrap float font-family font-size font-weight gap grid grid-template-columns height justify-content left letter-spacing line-height list-style margin margin-bottom margin-left margin-right margin-top max-height max-width min-height min-width opacity overflow padding padding-bottom padding-left padding-right padding-top position right text-align text-decoration text-transform top transform transition visibility white-space width z-index".split(" "),
  js: "addEventListener alert async await break case catch class classList const console continue createElement default document else export false finally for function getElementById if import innerHTML innerText let localStorage log new null parseInt parseFloat querySelector querySelectorAll return setInterval setTimeout style switch textContent this throw true try typeof value var while window".split(" "),
  python: "and as break class continue def elif else except False finally for from if import in input int is len list None not or pass print range return self str True try while with float dict set tuple open append lower upper split join strip format enumerate zip sorted sum min max abs".split(" "),
  php: "array as break case catch class continue count die do echo else elseif empty exit false for foreach function header if include isset json_encode mysqli_connect null password_hash password_verify PDO prepare print_r require return session_start switch this true try unset while $_GET $_POST $_SESSION $_SERVER execute fetch fetchAll bindParam".split(" "),
  sql: "ALTER AND AS ASC AUTO_INCREMENT BETWEEN BY COUNT CREATE DATABASE DELETE DESC DISTINCT DROP FROM GROUP HAVING INSERT INTO JOIN KEY LEFT LIKE LIMIT NOT NULL ON OR ORDER PRIMARY REFERENCES SELECT SET TABLE UPDATE VALUES VARCHAR INT DATE WHERE FOREIGN AVG SUM MAX MIN".split(" "),
};
function wordsFor(lang, v, before) {
  var base;
  if (lang === "html" || lang === "htmlsrc") {
    var lt = before.lastIndexOf("<");
    var gt = before.lastIndexOf(">");
    if (lt > gt) base = /^<\/?\w*$/.test(before.slice(lt)) ? W.tags : W.attrs; // after "<": tags; inside a tag: attributes
    else base = [];
  } else if (lang === "css") base = W.css;
  else if (lang === "js") base = W.js;
  else if (lang === "python") base = W.python;
  else if (lang === "php") base = W.php;
  else if (lang === "sql") base = W.sql;
  else base = [];
  var seen = {};
  var out = [];
  base.forEach(function (w) {
    if (!seen[w]) {
      seen[w] = 1;
      out.push(w);
    }
  });
  var m;
  var re = /[$A-Za-z_][\w-]{2,}/g;
  while ((m = re.exec(v)) && out.length < 600) {
    if (!seen[m[0]]) {
      seen[m[0]] = 1;
      out.push(m[0]);
    }
  }
  return out;
}

// ---------------------------------------------------------------- snippets: "$0" is where the caret goes
var SN = {
  css: {
    df: "display: flex;", dg: "display: grid;", dn: "display: none;", jcc: "justify-content: center;", jcb: "justify-content: space-between;",
    aic: "align-items: center;", fdc: "flex-direction: column;", pa: "position: absolute;", pr: "position: relative;", w100: "width: 100%;",
    br: "border-radius: $0px;", bs: "box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);", tac: "text-align: center;",
    center: "display: flex;\n  justify-content: center;\n  align-items: center;",
    media: "@media (max-width: 760px) {\n  $0\n}",
  },
  js: {
    log: "console.log($0);", fn: "function $0() {\n  \n}", for: "for (let i = 0; i < $0; i++) {\n  \n}", if: "if ($0) {\n  \n}",
    qs: 'document.querySelector("$0")', qsa: 'document.querySelectorAll("$0")', id: 'document.getElementById("$0")',
    ael: 'addEventListener("click", function () {\n  $0\n});', arrow: "const $0 = () => {\n  \n};", try: "try {\n  $0\n} catch (e) {\n  console.log(e);\n}",
  },
  python: {
    def: "def $0():\n    ", for: "for i in range($0):\n    ", fori: "for i in range($0):\n    ", if: "if $0:\n    ", ife: "if $0:\n    \nelse:\n    ",
    while: "while $0:\n    ", class: "class $0:\n    def __init__(self):\n        ", main: 'if __name__ == "__main__":\n    $0', pr: "print($0)", try: "try:\n    $0\nexcept Exception as e:\n    print(e)",
  },
  php: {
    php: "<?php\n$0\n?>", echo: "echo $0;", if: "if ($0) {\n  \n}", foreach: "foreach ($0 as $item) {\n  \n}", fn: "function $0() {\n  \n}",
    pdo: '$pdo = new PDO("mysql:host=localhost;dbname=$0;charset=utf8", "root", "");\n$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);',
    post: '$_POST["$0"]',
  },
  sql: {
    sel: "SELECT * FROM $0;", ins: "INSERT INTO $0 () VALUES ();", upd: "UPDATE $0 SET  WHERE ;", del: "DELETE FROM $0 WHERE ;",
    crt: "CREATE TABLE $0 (\n  id INT PRIMARY KEY AUTO_INCREMENT,\n  \n);",
  },
};
var INLINE = { a: 1, span: 1, b: 1, i: 1, em: 1, strong: 1, small: 1, label: 1, button: 1, img: 1 };
var VOID = { br: 1, hr: 1, img: 1, input: 1, meta: 1, link: 1 };
var HTML_DEFAULT = { a: ' href="$H"', img: ' src="$H" alt=""', link: ' rel="stylesheet" href="$H"', input: ' type="text" name="$H"', form: ' action="$H" method="post"', script: ' src="$H"', label: ' for="$H"' };
// a small version of the abbreviations of Emmet: tag.class#id[attr=value]*3{text} with > (inside) and + (next to)
function emmet(abbr) {
  var re = /([>+])|([A-Za-z][\w-]*)?((?:[.#][\w-]+|\[[^\]]*\])*)(?:\*(\d+))?(?:\{([^}]*)\})?/y;
  var nodes = [];
  var cur = null;
  var stack = [];
  var pos = 0;
  var rootList = nodes;
  var list = rootList;
  var m;
  var any = false;
  while (pos < abbr.length) {
    re.lastIndex = pos;
    m = re.exec(abbr);
    if (!m || m[0] === "") return null;
    pos = re.lastIndex;
    if (m[1] === ">") {
      if (!cur) return null;
      stack.push(list);
      list = cur.kids;
      continue;
    }
    if (m[1] === "+") {
      if (!cur) return null;
      continue;
    }
    var name = m[2] || (m[3] ? "div" : "");
    if (!name) return null;
    var attrs = "";
    var cls = [];
    (m[3].match(/[.#][\w-]+|\[[^\]]*\]/g) || []).forEach(function (a) {
      if (a.charAt(0) === ".") cls.push(a.slice(1));
      else if (a.charAt(0) === "#") attrs = ' id="' + a.slice(1) + '"' + attrs;
      else attrs += " " + a.slice(1, -1).replace(/=([^"\s]+)/g, '="$1"');
    });
    var node = { name: name, cls: cls, attrs: attrs, n: m[4] ? Math.min(30, +m[4]) : 1, text: m[5] || "", kids: [] };
    list.push(node);
    cur = node;
    any = true;
  }
  if (!any) return null;
  var used = false;
  function render(ns, ind) {
    var out = [];
    ns.forEach(function (n) {
      for (var k = 0; k < n.n; k++) {
        var a = (n.cls.length ? ' class="' + n.cls.join(" ") + '"' : "") + n.attrs;
        if (!a.includes("href=") && !a.includes("src=") && HTML_DEFAULT[n.name] && !n.cls.length && !n.attrs) a = HTML_DEFAULT[n.name];
        else if (HTML_DEFAULT[n.name] && n.name === "a" && !/href=/.test(a)) a += ' href="$H"';
        var open = "<" + n.name + a + ">";
        if (VOID[n.name]) {
          out.push(ind + open.replace(/\$H/, function () { if (used) return ""; used = true; return "$0"; }).replace(/\$H/g, ""));
          continue;
        }
        var close = "</" + n.name + ">";
        if (n.kids.length === 1 && !n.kids[0].kids.length && n.kids[0].n === 1 && INLINE[n.kids[0].name] && !n.text) {
          out.push(ind + open + render(n.kids, "") + close); // li>a: the link stays on the line of the item
        } else if (n.kids.length) {
          out.push(ind + open);
          out.push(render(n.kids, ind + "  "));
          out.push(ind + close);
        } else {
          var t = n.text;
          if (!t && !used && !/\$H/.test(open)) {
            t = "$0";
            used = true;
          }
          out.push(ind + open + t + close);
        }
        if (/\$H/.test(out[out.length - 1])) {
          out[out.length - 1] = out[out.length - 1].replace(/\$H/, function () { if (used) return ""; used = true; return "$0"; }).replace(/\$H/g, "");
        }
      }
    });
    return out.join("\n");
  }
  return render(nodes, "");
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
var PAIR = { "(": ")", "[": "]", "{": "}" };
var BACK = { ")": "(", "]": "[", "}": "{" };

export function codekShell(o) {
  var lang = o.lang === "ar" ? "ar" : "fr";
  var tx = TX[lang];
  var state = loadState();
  var fsIndex = loadFs();
  var shell = h("div", "cdk-shell");
  shell.setAttribute("data-ext-lint", state.lint === false ? "off" : "on");
  var metas = [];

  function loadState() {
    try {
      return JSON.parse(window.localStorage.getItem(LS)) || {};
    } catch (e) {
      return {};
    }
  }
  function saveState() {
    try {
      window.localStorage.setItem(LS, JSON.stringify(state));
    } catch (e) {}
  }
  function loadFs() {
    try {
      var v = parseFloat(window.localStorage.getItem(LS_FS));
      var k = FS.indexOf(v);
      return k >= 0 ? k : 2;
    } catch (e) {
      return 2;
    }
  }
  function on(id) {
    return state[id] !== false;
  }
  function count() {
    return DEFS.filter(function (d) {
      return on(d.id);
    }).length;
  }
  function cur() {
    var c = o.win.current ? o.win.current() : null;
    return c && c.ta ? c : null;
  }
  function alive() {
    return document.body.contains(shell);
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
  var filesBtn = actBtn("files", tx.files, function () {
    var fx = o.win.win.querySelector(".fx-btn");
    if (fx) fx.click();
  });
  var findBtn = actBtn("search", tx.find, function () {
    openFind(false);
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
  var phT = h("b", "", tx.ext.toUpperCase());
  var phN = h("span", "cdk-side-n");
  ph.append(phT, phN);
  var sr = h("input", "cdk-side-s");
  sr.type = "search";
  sr.placeholder = tx.searchExt;
  var list = h("div", "cdk-ext-list");
  var setH = h("div", "cdk-side-h cdk-side-h2");
  setH.append(h("b", "", tx.settings.toUpperCase()));
  var set = h("div", "cdk-set");
  panel.append(ph, sr, list, setH, set);

  function paintList() {
    var q = sr.value.trim().toLowerCase();
    list.textContent = "";
    DEFS.forEach(function (d) {
      var t = d[lang];
      if (q && (t[0] + " " + t[1]).toLowerCase().indexOf(q) < 0) return;
      var row = h("div", "cdk-ext");
      var ic = h("span", "cdk-ext-i");
      ic.append(icon(d.ic, 16));
      var nm = h("span", "cdk-ext-n");
      nm.append(h("b", "", t[0]), h("em", "", t[1]), h("small", "", tx.cat[d.cat]));
      var sw = h("button", "cdk-sw" + (on(d.id) ? " is-on" : ""));
      sw.type = "button";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", on(d.id) ? "true" : "false");
      sw.setAttribute("aria-label", t[0]);
      sw.addEventListener("click", function () {
        state[d.id] = !on(d.id);
        saveState();
        applyAll();
        paintList();
      });
      row.append(ic, nm, sw);
      list.append(row);
    });
    var n = count();
    phN.textContent = n + " " + tx.active;
  }
  sr.addEventListener("input", paintList);

  function paintSet() {
    set.textContent = "";
    var r1 = h("div", "cdk-set-r");
    r1.append(h("span", "", tx.theme));
    var seg = h("span", "cdk-seg");
    ["light", "dark"].forEach(function (v) {
      var b = h("button", o.theme.get() === v ? "is-on" : "", tx[v]);
      b.type = "button";
      b.addEventListener("click", function () {
        o.theme.set(v);
      });
      seg.append(b);
    });
    r1.append(seg);
    var r2 = h("div", "cdk-set-r");
    r2.append(h("span", "", tx.size));
    var st = h("span", "cdk-step");
    var mi = h("button", "", "A−");
    var val = h("b", "", String(FS[fsIndex]));
    var pl = h("button", "", "A+");
    mi.type = pl.type = "button";
    mi.addEventListener("click", function () {
      setFs(fsIndex - 1);
    });
    pl.addEventListener("click", function () {
      setFs(fsIndex + 1);
    });
    st.append(mi, val, pl);
    r2.append(st);
    set.append(r1, r2);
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

  function togglePanel(toSettings) {
    var open = !panel.hidden;
    if (open && !toSettings && shell.getAttribute("data-panel") !== "set") {
      panel.hidden = true;
    } else if (open && toSettings && shell.getAttribute("data-panel") === "set") {
      panel.hidden = true;
    } else {
      panel.hidden = false;
      shell.setAttribute("data-panel", toSettings ? "set" : "ext");
      if (toSettings) setH.scrollIntoView({ block: "nearest" });
    }
    extBtn.classList.toggle("is-on", !panel.hidden && !toSettings);
    setBtn.classList.toggle("is-on", !panel.hidden && toSettings);
    window.requestAnimationFrame(drawMarks);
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
  var sEnc = h("span", "", "UTF-8");
  var sR = h("span", "cdk-status-r");
  var sErr = h("span", "cdk-s-err");
  var sExt = h("button", "cdk-schip is-btn");
  sExt.type = "button";
  sExt.addEventListener("click", function () {
    togglePanel(false);
  });
  var sAuto = h("span", "", tx.auto);
  sR.append(sExt, sErr, sAuto);
  status.append(sLang, sPos, sSp, sEnc, sR);

  shell.append(o.header, body, status);

  function paintStatus() {
    if (!alive()) return;
    var c = cur();
    sExt.textContent = "";
    sExt.append(icon("puzzle", 12), document.createTextNode(" " + tx.nExt.replace("{n}", String(count()))));
    if (!c) return;
    var l = c.lang || "html";
    sLang.textContent = LANGN[l] || String(l).toUpperCase();
    var v = c.ta.value;
    var p = c.ta.selectionStart;
    var lc = lineCol(v, p);
    sPos.textContent = "Ln " + (lc.ln + 1) + ", Col " + (lc.col + 1);
    sSp.textContent = tx.spaces + " : " + (l === "python" ? 4 : 2);
    var n = o.win.win.querySelectorAll(".pg-ln-err").length;
    sErr.textContent = n ? tx.errs.replace("{n}", String(n)) : tx.errs0;
    sErr.className = "cdk-s-err" + (n ? " is-bad" : "");
  }

  // ---- marks drawn over the text (matching brackets, search results): the coordinates of a monospace text
  var marksOf = null;
  function metrics(ta) {
    var cs = window.getComputedStyle(ta);
    var cv = metrics.cv || (metrics.cv = document.createElement("canvas").getContext("2d"));
    cv.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    var ts = parseInt(cs.tabSize, 10) || 4;
    return { cw: cv.measureText("M").width, lh: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.55, pl: parseFloat(cs.paddingLeft) || 0, pt: parseFloat(cs.paddingTop) || 0, tab: ts };
  }
  function layerOf(ta) {
    var l = ta.parentNode.querySelector(".cdk-marks");
    if (!l) {
      l = h("div", "cdk-marks");
      l.setAttribute("aria-hidden", "true");
      ta.parentNode.append(l);
    }
    return l;
  }
  var wanted = { bm: [], fm: [] };
  function drawMarks() {
    var c = cur();
    if (!c) return;
    var ta = c.ta;
    var layer = layerOf(ta);
    layer.textContent = "";
    var v = ta.value;
    var m = metrics(ta);
    var all = wanted.fm.concat(wanted.bm);
    all.forEach(function (r) {
      var a = lineCol(v, r.a);
      var lineEnd = v.indexOf("\n", r.a);
      if (lineEnd < 0) lineEnd = v.length;
      var lineText = v.slice(a.lineStart, Math.min(lineEnd, r.b));
      var x0 = visualCol(v.slice(a.lineStart, lineEnd), r.a - a.lineStart, m.tab);
      var x1 = visualCol(v.slice(a.lineStart, lineEnd), Math.min(r.b, lineEnd) - a.lineStart, m.tab);
      if (!lineText && x1 === x0) return;
      var e = h("i", "cdk-mk " + r.cls);
      e.style.left = m.pl + x0 * m.cw - ta.scrollLeft + "px";
      e.style.top = m.pt + a.ln * m.lh - ta.scrollTop + "px";
      e.style.width = Math.max(1, x1 - x0) * m.cw + "px";
      e.style.height = m.lh + "px";
      layer.append(e);
    });
  }
  function bracketMarks() {
    wanted.bm = [];
    var c = cur();
    if (!c || !on("match") || c.ta.selectionStart !== c.ta.selectionEnd) return;
    var v = c.ta.value;
    var p = c.ta.selectionStart;
    var idx = -1;
    var ch = "";
    if (p > 0 && (PAIR[v.charAt(p - 1)] || BACK[v.charAt(p - 1)])) {
      idx = p - 1;
    } else if (PAIR[v.charAt(p)] || BACK[v.charAt(p)]) {
      idx = p;
    }
    if (idx < 0) return;
    ch = v.charAt(idx);
    var dir = PAIR[ch] ? 1 : -1;
    var want = PAIR[ch] || BACK[ch];
    var depth = 0;
    for (var k = idx, n = 0; k >= 0 && k < v.length && n < 20000; k += dir, n++) {
      var t = v.charAt(k);
      if (t === ch) depth++;
      else if (t === want) {
        depth--;
        if (depth === 0) {
          wanted.bm = [
            { a: idx, b: idx + 1, cls: "bm" },
            { a: k, b: k + 1, cls: "bm" },
          ];
          return;
        }
      }
    }
  }
  function refreshMarks() {
    bracketMarks();
    drawMarks();
  }

  // ---- completion popup
  var pop = null;
  function closePop() {
    if (pop && pop.el.parentNode) pop.el.remove();
    pop = null;
  }
  function popOpen() {
    return !!pop;
  }
  function suggest(meta) {
    var ta = meta.ta;
    if (!on("complete") || ta.selectionStart !== ta.selectionEnd) return closePop();
    var v = ta.value;
    var p = ta.selectionStart;
    var before = v.slice(0, p);
    var mm = /[$A-Za-z_][\w-]*$/.exec(before);
    if (!mm || mm[0].length < 2) return closePop();
    var word = mm[0];
    var lg = meta.lang();
    var all = wordsFor(lg, v.slice(0, p - word.length) + v.slice(p), before);
    var lw = word.toLowerCase();
    var res = all
      .filter(function (w) {
        return w.length > word.length && w.toLowerCase().indexOf(lw) === 0;
      })
      .slice(0, 7);
    if (!res.length) return closePop();
    closePop();
    var el = h("div", "cdk-pop");
    el.setAttribute("role", "listbox");
    pop = { el: el, items: res, i: 0, from: p - word.length, to: p, ta: ta };
    res.forEach(function (w, i) {
      var it = h("div", "cdk-pop-i" + (i === 0 ? " is-on" : ""));
      it.setAttribute("role", "option");
      var b = h("b");
      b.append(h("span", "", w.slice(0, word.length)), document.createTextNode(w.slice(word.length)));
      it.append(b);
      it.addEventListener("mousedown", function (e) {
        e.preventDefault();
        pop.i = i;
        acceptPop();
      });
      el.append(it);
    });
    var m = metrics(ta);
    var a = lineCol(v, p - word.length);
    var lineEnd = v.indexOf("\n", a.lineStart);
    var vc = visualCol(v.slice(a.lineStart, lineEnd < 0 ? v.length : lineEnd), p - word.length - a.lineStart, m.tab);
    ta.parentNode.append(el);
    var x = m.pl + vc * m.cw - ta.scrollLeft;
    var y = m.pt + (a.ln + 1) * m.lh - ta.scrollTop + 2;
    var maxX = ta.parentNode.clientWidth - el.offsetWidth - 8;
    el.style.left = Math.max(4, Math.min(x, maxX)) + "px";
    el.style.top = y + "px";
  }
  function movePop(d) {
    if (!pop) return;
    var kids = pop.el.children;
    kids[pop.i].classList.remove("is-on");
    pop.i = (pop.i + d + pop.items.length) % pop.items.length;
    kids[pop.i].classList.add("is-on");
  }
  function acceptPop() {
    if (!pop) return;
    var w = pop.items[pop.i];
    var ta = pop.ta;
    var from = pop.from;
    var to = pop.to;
    closePop();
    put(ta, from, to, w);
  }

  // ---- snippets (Tab after an abbreviation)
  function expand(meta) {
    var ta = meta.ta;
    if (!on("snippets") || ta.selectionStart !== ta.selectionEnd) return false;
    var v = ta.value;
    var p = ta.selectionStart;
    var lc = lineCol(v, p);
    var lineBefore = v.slice(lc.lineStart, p);
    var indent = /^[ \t]*/.exec(lineBefore)[0];
    var tm = /[^\s]+$/.exec(lineBefore);
    if (!tm) return false;
    var tok = tm[0];
    if (tok.length === lineBefore.length - indent.length || /\s$/.test(lineBefore.slice(0, lineBefore.length - tok.length)) || true) {
      /* a token at the start of a word */
    }
    var lg = meta.lang();
    var out = null;
    if (lg === "html" || lg === "htmlsrc") {
      if (/[<]|>$/.test(tok) || /^[>+]/.test(tok)) return false;
      if (tok === "!" ) out = '<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <title>$0</title>\n</head>\n<body>\n  \n</body>\n</html>';
      else if (tok === "link:css") out = '<link rel="stylesheet" href="$0">';
      else if (tok === "script:src") out = '<script src="$0"></script>';
      else if (/^[A-Za-z][\w-]*$/.test(tok) && W.tags.indexOf(tok) < 0) return false;
      else out = emmet(tok);
    } else {
      var t = SN[lg] && SN[lg][tok];
      if (t == null && lg === "htmlsrc") t = null;
      out = t == null ? null : t;
    }
    if (out == null) return false;
    var text = out.replace(/\n/g, "\n" + indent);
    var at = text.indexOf("$0");
    var clean = text.replace("$0", "");
    var from = p - tok.length;
    put(ta, from, p, clean);
    var caret = from + (at < 0 ? clean.length : at);
    ta.setSelectionRange(caret, caret);
    return true;
  }

  // ---- find and replace
  var fb = h("div", "cdk-find");
  fb.hidden = true;
  var fIn = h("input", "cdk-find-in");
  fIn.type = "text";
  fIn.placeholder = tx.findPh;
  fIn.setAttribute("aria-label", tx.findPh);
  var rIn = h("input", "cdk-find-in");
  rIn.type = "text";
  rIn.placeholder = tx.replPh;
  rIn.setAttribute("aria-label", tx.replPh);
  var fCount = h("span", "cdk-find-n");
  function fbtn(txt, title, fn, ic) {
    var b = h("button", "cdk-find-b", ic ? "" : txt);
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    if (ic) b.append(icon(ic, 14));
    b.addEventListener("click", fn);
    return b;
  }
  var fCase = fbtn("Aa", "Aa", function () {
    fCase.classList.toggle("is-on");
    findAll(true);
  });
  var row1 = h("div", "cdk-find-r");
  row1.append(fIn, fCount, fCase, fbtn("", tx.prev, function () { step(-1); }, "up"), fbtn("", tx.next, function () { step(1); }, "down"), fbtn("", tx.close, closeFind, "x"));
  var row2 = h("div", "cdk-find-r");
  row2.append(rIn, fbtn(tx.repl, tx.repl, replaceOne), fbtn(tx.replAll, tx.replAll, replaceAll));
  fb.append(row1, row2);
  o.win.win.append(fb);
  var hits = [];
  var hitI = -1;
  function findAll(jump) {
    var c = cur();
    hits = [];
    hitI = -1;
    wanted.fm = [];
    var q = fIn.value;
    if (c && q) {
      var v = c.ta.value;
      var cs = fCase.classList.contains("is-on");
      var hay = cs ? v : v.toLowerCase();
      var nd = cs ? q : q.toLowerCase();
      for (var k = hay.indexOf(nd); k !== -1 && hits.length < 500; k = hay.indexOf(nd, k + Math.max(1, nd.length))) hits.push(k);
      if (hits.length) {
        var p = c.ta.selectionStart;
        hitI = 0;
        for (var j = 0; j < hits.length; j++)
          if (hits[j] >= p) {
            hitI = j;
            break;
          }
      }
    }
    paintHits(jump);
  }
  function paintHits(jump) {
    var c = cur();
    var q = fIn.value;
    wanted.fm = hits.map(function (a, i) {
      return { a: a, b: a + q.length, cls: "fm" + (i === hitI ? " is-on" : "") };
    });
    fCount.textContent = !q ? "" : hits.length ? hitI + 1 + "/" + hits.length : tx.none;
    fCount.className = "cdk-find-n" + (q && !hits.length ? " is-bad" : "");
    if (jump && c && hitI >= 0) reveal(c.ta, hits[hitI], hits[hitI] + q.length);
    drawMarks();
  }
  function reveal(ta, a, b) {
    var m = metrics(ta);
    var l = lineCol(ta.value, a).ln;
    var y = m.pt + l * m.lh;
    if (y < ta.scrollTop + m.lh || y > ta.scrollTop + ta.clientHeight - m.lh * 3) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    ta.setSelectionRange(a, b);
  }
  function step(d) {
    if (!hits.length) return findAll(true);
    hitI = (hitI + d + hits.length) % hits.length;
    paintHits(true);
  }
  function replaceOne() {
    var c = cur();
    if (!c || hitI < 0) return;
    var q = fIn.value;
    var a = hits[hitI];
    put(c.ta, a, a + q.length, rIn.value);
    findAll(true);
  }
  function replaceAll() {
    var c = cur();
    var q = fIn.value;
    if (!c || !q || !hits.length) return;
    var v = c.ta.value;
    var out = "";
    var last = 0;
    hits.forEach(function (a) {
      out += v.slice(last, a) + rIn.value;
      last = a + q.length;
    });
    out += v.slice(last);
    put(c.ta, 0, v.length, out);
    findAll(false);
  }
  function openFind(withReplace) {
    if (!on("find")) return;
    var c = cur();
    fb.hidden = false;
    var s = c && c.ta.selectionStart !== c.ta.selectionEnd ? c.ta.value.slice(c.ta.selectionStart, c.ta.selectionEnd) : "";
    if (s && s.indexOf("\n") < 0) fIn.value = s;
    findAll(true);
    (withReplace ? rIn : fIn).focus();
    (withReplace ? rIn : fIn).select();
  }
  function closeFind() {
    fb.hidden = true;
    wanted.fm = [];
    hits = [];
    drawMarks();
    var c = cur();
    if (c) c.ta.focus();
  }
  fIn.addEventListener("input", function () {
    findAll(true);
  });
  fb.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeFind();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.target === rIn) replaceOne();
      else step(e.shiftKey ? -1 : 1);
    }
  });

  // ---- the fields
  function attach(ta, getLang) {
    var meta = { ta: ta, lang: getLang };
    metas.push(meta);
    ta.addEventListener(
      "keydown",
      function (e) {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
          var k = e.key.toLowerCase();
          if (k === "f" && on("find")) {
            e.preventDefault();
            openFind(false);
            return;
          }
          if (k === "h" && on("find")) {
            e.preventDefault();
            openFind(true);
            return;
          }
        }
        if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        if (popOpen()) {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopImmediatePropagation();
            movePop(e.key === "ArrowDown" ? 1 : -1);
            return;
          }
          if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            e.stopImmediatePropagation();
            acceptPop();
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopImmediatePropagation();
            closePop();
            return;
          }
        }
        if (e.key === "Tab" && !e.shiftKey && expand(meta)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true
    );
    ta.addEventListener("input", function () {
      suggest(meta);
      paintStatusSoon();
      if (!fb.hidden) findAll(false);
      refreshMarks();
    });
    ta.addEventListener("scroll", function () {
      closePop();
      drawMarks();
    });
    ta.addEventListener("blur", function () {
      window.setTimeout(closePop, 120);
    });
    ta.addEventListener("click", function () {
      closePop();
    });
    applyPairs(meta);
  }
  function applyPairs(meta) {
    if (on("pairs")) delete meta.ta.dataset.noPairs;
    else meta.ta.dataset.noPairs = "1";
  }
  var tmr = 0;
  function paintStatusSoon() {
    window.clearTimeout(tmr);
    tmr = window.setTimeout(paintStatus, 80);
  }
  document.addEventListener("selectionchange", function () {
    if (!alive()) return;
    var c = cur();
    if (c && document.activeElement === c.ta) {
      paintStatusSoon();
      refreshMarks();
    }
  });
  o.win.win.addEventListener("click", function () {
    window.setTimeout(function () {
      paintStatus();
      if (!fb.hidden) findAll(false);
      refreshMarks();
    }, 30);
  });
  window.setInterval(function () {
    if (!alive()) return;
    paintStatus();
  }, 1200);

  function applyAll() {
    shell.setAttribute("data-ext-lint", on("lint") ? "on" : "off");
    metas.forEach(applyPairs);
    if (!on("complete")) closePop();
    if (!on("find") && !fb.hidden) closeFind();
    refreshMarks();
    paintStatus();
  }

  shell.style.setProperty("--cdk-fs", FS[fsIndex] + "px");
  paintList();
  paintSet();
  paintStatus();
  return { el: shell, attach: attach, refresh: paintStatus };
}
