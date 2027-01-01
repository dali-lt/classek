/* CODEK core: the code windows, the editor, the live preview and the playground (moved out of chapters.js, same behaviour).
   Everything it needs from the page (language, answers, saving...) comes through the host object given to bindHost(). */

import { codekShell } from "./codek-ext.js?v=12";
import { kindForCode, algoTitle, openAlgoViz } from "../JS/algoviz.js?v=70";
import { lintWeb } from "../JS/weblint.js?v=2";
import { loadSql, createEngine } from "../JS/webdb.js?v=3";
import { mediaStore, applyMedia, snippetOf } from "../JS/webmedia.js?v=1";
import { assembleWeb, fsClone, fileExplorer, langOfName } from "../JS/webfiles.js?v=3";
import { dbPanel } from "../JS/webdbui.js?v=15";

var H = {};
export function bindHost(h) {
  H = h;
}

// code blocks: ```algo and ```python written one after the other become one block with two tabs
// (Algorithme is the default, the choice is remembered); a block with no language stays as it is (traces, outputs)
export var CODE_LABEL = { algo: "Algorithme", python: "Python", html: "HTML", htmlsrc: "HTML", css: "CSS", js: "JavaScript", php: "PHP", sql: "SQL" };
export var codeLang = "algo";
try {
  var savedLang = window.localStorage.getItem("cl.codeLang");
  if (savedLang === "python" || savedLang === "algo") codeLang = savedLang;
} catch (e) {}

function setCodeLang(l) {
  codeLang = l;
  try {
    window.localStorage.setItem("cl.codeLang", l);
  } catch (e) {}
  Array.prototype.forEach.call(document.querySelectorAll(".code-pair"), function (p) {
    p.setAttribute("data-lang", l);
    Array.prototype.forEach.call(p.querySelectorAll(".code-tab"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-l") === l ? "true" : "false");
    });
  });
}

function wordSet(list) {
  var o = Object.create(null);
  list.split(" ").forEach(function (w) {
    o[w] = true;
  });
  return o;
}
var KEYWORDS = {
  algo: wordSet("Fonction Procédure DEBUT FIN Si Alors Sinon FinSi Pour de à Faire FinPour Tant que FinTantQue Répéter Jusqu'à Vrai Faux div mod ET OU NON Retourner Lire Écrire"),
  python: wordSet("def if elif else return for while in range and or not True False None break continue pass import from as print len input int float str abs max min is class"),
};
// algorithm keywords are recognised whatever the case or accents the student types (fonction, FONCTION, procedure...)
function plain(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
var ALGO_CANON = (function () {
  var o = Object.create(null);
  "Fonction Procédure DEBUT FIN Si Alors Sinon FinSi Pour Faire FinPour Tant FinTantQue Répéter Jusqu'à Vrai Faux ET OU NON Retourner Lire Écrire".split(" ").forEach(function (w) {
    o[plain(w)] = w;
  });
  return o;
})();
var ALGO_LOWER = wordSet("de que div mod"); // written in lowercase in the manual: coloured, never rewritten
function lineAround(code, i) {
  var a = code.lastIndexOf("\n", i - 1) + 1;
  var b = code.indexOf("\n", i);
  if (b < 0) b = code.length;
  return code.slice(a, b).trim();
}
// is this word a keyword? DEBUT and FIN only when alone on their line (fin can be a variable)
function isKeyword(lang, kw, w, code, idx) {
  if (kw[w]) return true;
  if (lang !== "algo") return false;
  var p = plain(w);
  if (ALGO_LOWER[p]) return true;
  if (!ALGO_CANON[p]) return false;
  if (p === "fin" || p === "debut") return plain(lineAround(code, idx)) === p;
  return true;
}
// the text of one line with its keywords written like the manual (finsi -> FinSi); comments and strings are left alone
export function fixAlgoCase(line) {
  var re = /(\{[^}]*\})|("[^"\n]*")|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g;
  var out = "";
  var m;
  while ((m = re.exec(line))) {
    if (m[3]) {
      var p = plain(m[3]);
      var c = ALGO_CANON[p];
      if (c && (p !== "fin" && p !== "debut" ? true : plain(line.trim()) === p)) out += c;
      else out += m[3];
    } else out += m[0];
  }
  return out;
}
// light colouring (keywords, comments) built with DOM nodes only; the text itself is never changed
export function codeBlock(code, lang) {
  var pre = H.el("pre", "test-code" + (lang ? " code-" + lang : ""));
  var kw = KEYWORDS[lang];
  if (!kw) {
    pre.textContent = code;
    return pre;
  }
  var re =
    lang === "python"
      ? /(#[^\n]*)|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g
      : /(\{[^}]*\})|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g;
  pre.classList.add("has-ln"); // line numbers (CSS counter on .cl)
  var runKind = kindForCode(code);
  if (runKind) {
    // "Run" opposite the three dots: opens the animation of this very function
    var row = H.el("span", "code-run-row");
    var run = H.el("button", "code-run");
    run.type = "button";
    run.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
    run.append(H.el("span", "", H.ctx.getLang() === "ar" ? "تشغيل" : "Run"));
    run.title = (H.ctx.getLang() === "ar" ? "عرض بالرسم المتحرك · " : "Voir l’animation · ") + algoTitle(runKind, H.ctx.getLang());
    run.addEventListener("click", function () {
      openAlgoViz(runKind, vizOpts());
    });
    row.append(run);
    pre.append(row);
  }
  var line = H.el("span", "cl");
  pre.append(line);
  var m;
  while ((m = re.exec(code))) {
    if (m[1]) line.append(H.el("span", "tk-com", m[1]));
    else if (m[2] && kw[m[2]]) line.append(H.el("span", "tk-kw", m[2]));
    else if (m[0] === "\n") {
      pre.append(document.createTextNode("\n"));
      line = H.el("span", "cl");
      pre.append(line);
    } else line.append(document.createTextNode(m[0]));
  }
  return pre;
}
// one coloured line of code, for the animations
function codeLine(text, lang) {
  var frag = document.createDocumentFragment();
  var kw = KEYWORDS[lang];
  var re =
    lang === "python"
      ? /(#[^\n]*)|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g
      : /(\{[^}]*\})|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g;
  var m;
  while ((m = re.exec(text))) {
    if (m[1]) frag.append(H.el("span", "tk-com", m[1]));
    else if (m[2] && kw[m[2]]) frag.append(H.el("span", "tk-kw", m[2]));
    else frag.append(document.createTextNode(m[0]));
  }
  return frag;
}
// an algorithm / Python block of a lesson: the same dark code window as the web code (file tab with its logo,
// line numbers, colours), with the animation button when the function has one, and a copy icon
export function progWindow(code, lang, noCopy) {
  var win = codeWindow(lang);
  win.showStatic(code);
  win.win.classList.add("code-" + lang); // the Algorithme / Python tabs above still show one and hide the other
  var runKind = kindForCode(code);
  if (runKind) {
    var run = runButton();
    run.querySelector(".pg-run-t").textContent = H.t("animBtn");
    run.title = (H.ctx.getLang() === "ar" ? "عرض بالرسم المتحرك · " : "Voir l’animation · ") + algoTitle(runKind, H.ctx.getLang());
    run.setAttribute("aria-label", run.title);
    run.addEventListener("click", function () {
      openAlgoViz(runKind, vizOpts());
    });
    win.bar.append(run);
  }
  win.bar.append(expandButton(function () {
    openCodeFull({ code: code, lang: lang, readOnly: true });
  }));
  if (!noCopy) win.bar.append(copyButton(code));
  return win.win;
}
export function codePair(a, b) {
  var wrap = H.el("div", "code-pair");
  wrap.setAttribute("data-lang", codeLang);
  var tabs = H.el("div", "code-tabs");
  tabs.setAttribute("role", "group");
  ["algo", "python"].forEach(function (l) {
    var btn = H.el("button", "code-tab", CODE_LABEL[l]);
    btn.type = "button";
    btn.setAttribute("data-l", l);
    btn.setAttribute("aria-pressed", codeLang === l ? "true" : "false");
    btn.addEventListener("click", function () {
      setCodeLang(l);
    });
    tabs.append(btn);
  });
  wrap.append(tabs, progWindow(a.v, a.lang), progWindow(b.v, b.lang));
  return wrap;
}

export function vizOpts() {
  return {
    el: H.el,
    codeLine: codeLine,
    lang: function () {
      return H.ctx.getLang();
    },
    codeLang: function () {
      return codeLang;
    },
    setCodeLang: setCodeLang,
  };
}

/* ---------------- web code: coloured blocks, and a live result frame for HTML ---------------- */
var WEB_KW = {
  js: wordSet("function var let const if else for while return new class this true false null undefined switch case break continue try catch typeof document window alert console"),
  php: wordSet("echo if else elseif foreach for while function return isset empty true false null include require array die exit as"),
  sql: wordSet("SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE DATABASE ALTER DROP ADD PRIMARY KEY FOREIGN REFERENCES NOT NULL AUTO_INCREMENT DEFAULT UNIQUE JOIN INNER LEFT ON GROUP BY ORDER ASC DESC AVG COUNT SUM MAX MIN AND OR LIKE IN AS DISTINCT HAVING INT VARCHAR CHAR DATE DATETIME DECIMAL LIMIT"),
};
function webBlock(code, lang) {
  var pre = H.el("pre", "test-code code-web-" + lang);
  var add = function (cls, txt) {
    pre.append(cls ? H.el("span", cls, txt) : document.createTextNode(txt));
  };
  var m;
  if (lang === "html" || lang === "htmlsrc") {
    var re = /(<!--[\s\S]*?-->)|(<\/?)([A-Za-z][\w-]*)|(>)|("[^"]*"|'[^']*')|([A-Za-z_:][\w:.-]*)(?==)|([\s\S])/g;
    var inTag = false;
    var rawTag = ""; // "style" or "script" while its opening tag is being read
    while ((m = re.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[3]) {
        add("", m[2]);
        add("tk-kw", m[3]);
        inTag = true;
        rawTag = m[2] === "<" && /^(style|script)$/i.test(m[3]) ? m[3].toLowerCase() : "";
      } else if (m[4]) {
        add("", ">");
        inTag = false;
        if (rawTag) {
          // what is between <style> and </style> is CSS, between <script> and </script> is JavaScript: coloured as such
          var from = re.lastIndex;
          var endM = new RegExp("</" + rawTag + "\\b", "i").exec(code.slice(from));
          var to = endM ? from + endM.index : code.length;
          if (to > from) {
            var inner = webBlock(code.slice(from, to), rawTag === "style" ? "css" : "js");
            while (inner.firstChild) pre.append(inner.firstChild);
          }
          re.lastIndex = to;
          rawTag = "";
        }
      } else if (m[5] && inTag) add("tk-str", m[5]);
      else if (m[6] && inTag) add("tk-attr", m[6]);
      else add("", m[0]);
    }
  } else if (lang === "algo" || lang === "python") {
    var kwp = KEYWORDS[lang];
    var rp = lang === "python" ? /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|([A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ_0-9]*)|(\d+(?:\.\d+)?)|([\s\S])/g : /(\{[^}]*\})|("[^"\n]*")|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|(\d+(?:\.\d+)?)|([\s\S])/g;
    while ((m = rp.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[2]) add("tk-str", m[2]);
      else if (m[3]) add(isKeyword(lang, kwp, m[3], code, m.index) ? "tk-kw" : "", m[3]);
      else if (m[4]) add("tk-num", m[4]);
      else add("", m[0]);
    }
  } else if (lang === "css") {
    var rc = /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(#[0-9a-fA-F]{3,8}\b)|(-?\d*\.?\d+(?:px|em|rem|%|vh|vw|vmin|vmax|ch|ms|s|deg|fr)?(?![\w-]))|([\w-]+)|([{}])|([\s\S])/g;
    var depth = 0;
    while ((m = rc.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[2] || m[3]) add("tk-str", m[2] || m[3]);
      else if (m[4]) add("tk-num", m[4]);
      else if (m[6]) {
        depth += m[6] === "{" ? 1 : -1;
        add("", m[6]);
      } else if (m[5]) {
        if (depth > 0 && /^\s*:/.test(code.slice(rc.lastIndex)) ) add("tk-attr", m[5]);
        else if (depth === 0) add("tk-kw", m[5]);
        else add("", m[5]);
      } else add("", m[0]);
    }
  } else {
    var kw = WEB_KW[lang] || {};
    var ci = lang === "sql";
    var rg = lang === "sql" ? /(--[^\n]*|\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(\$?[A-Za-z_][\w]*)|([\s\S])/g : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\$?[A-Za-z_][\w]*)|([\s\S])/g;
    while ((m = rg.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[2]) add("tk-str", m[2]);
      else if (m[3]) {
        var w = ci ? m[3].toUpperCase() : m[3];
        if (kw[w]) add("tk-kw", m[3]);
        else if (m[3].charAt(0) === "$") add("tk-attr", m[3]);
        else add("", m[3]);
      } else add("", m[0]);
    }
  }
  return pre;
}
export var LANG_ICON = {
  html: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#e34f26" d="M3 2l1.7 19L12 23l7.3-2L21 2z"/><text x="12" y="17" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">5</text></svg>',
  css: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#1572b6" d="M3 2l1.7 19L12 23l7.3-2L21 2z"/><text x="12" y="17" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">3</text></svg>',
  js: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="3" fill="#f7df1e"/><text x="12.5" y="17" font-size="10" font-weight="800" fill="#1b1b1b" text-anchor="middle" font-family="Arial,sans-serif">JS</text></svg>',
  php: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="12" rx="11" ry="7" fill="#777bb4"/><text x="12" y="14.6" font-size="7.5" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">php</text></svg>',
  sql: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="#7ee0c3" stroke-width="1.8"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
};
LANG_ICON.python = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="#3776ab"/><text x="12" y="16.4" font-size="10" font-weight="800" fill="#ffd43b" text-anchor="middle" font-family="Arial,sans-serif">Py</text></svg>';
LANG_ICON.algo = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#f5a524" d="M12 1.5l10.5 10.5L12 22.5 1.5 12z"/><text x="12" y="15.6" font-size="9.5" font-weight="800" fill="#2a1a00" text-anchor="middle" font-family="Arial,sans-serif">A</text></svg>';
var RUN_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
// every button that opens the editor looks the same on the whole site: green, same pencil icon, same words
var SW_ICON_ATTR = 'viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
export var SW_ICON = {
  editor: "<svg " + SW_ICON_ATTR + '><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
  task: "<svg " + SW_ICON_ATTR + '><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4"/></svg>',
  exp: "<svg " + SW_ICON_ATTR + '><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/></svg>',
  mine: "<svg " + SW_ICON_ATTR + '><rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M8 21h8M12 17v4"/></svg>',
  clock: "<svg " + SW_ICON_ATTR + '><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
  play: "<svg " + SW_ICON_ATTR + '><path d="M7 4.5v15l12-7.5z"/></svg>',
  pause: "<svg " + SW_ICON_ATTR + '><path d="M8 5v14M16 5v14"/></svg>',
  check: "<svg " + SW_ICON_ATTR + '><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  bulb: "<svg " + SW_ICON_ATTR + '><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
};
// the orange "start the chrono" alert shown outside the editor (devoir page, exercises): same colour, icon and words everywhere
export function timerAlert(btn) {
  var d = H.el("div", "tm-alert");
  var i = H.el("span", "tm-alert-ico");
  i.innerHTML = SW_ICON.clock; // static, trusted SVG
  d.append(i, H.el("span", "tm-alert-t", H.t("tmWarn")));
  if (btn) {
    btn.className = "tm-alert-go";
    btn.innerHTML = SW_ICON.play; // static, trusted SVG
    d.append(btn);
  }
  return d;
}
// a switch button: an icon and a word (on phones only the pressed one keeps its word)
export function tabButton(key, label) {
  var b = H.el("button", "pg-vw");
  b.type = "button";
  b.innerHTML = SW_ICON[key] || ""; // static, trusted SVG
  b.append(H.el("span", "pg-vw-t", label));
  b.title = label;
  b.setAttribute("aria-label", label);
  return b;
}
var EDITOR_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
export function editorButton(big) {
  var b = H.el("button", "pg-run pg-editor" + (big ? " is-big" : ""));
  b.type = "button";
  b.innerHTML = EDITOR_ICON; // static, trusted SVG
  b.append(H.el("span", "pg-run-t", H.t("openEditor")));
  b.title = H.t("openEditor");
  b.setAttribute("aria-label", H.t("openEditor"));
  return b;
}
function runButton() {
  var b = H.el("button", "pg-run");
  b.type = "button";
  b.innerHTML = RUN_ICON; // static, trusted SVG
  b.append(H.el("span", "pg-run-t", H.t("tryIt")));
  b.title = H.t("tryIt");
  b.setAttribute("aria-label", H.t("tryIt"));
  return b;
}
var COPY_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>';
var CHECK_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// solutions are for reading: an icon that copies the code (the code itself cannot be edited there)
export function copyButton(code) {
  var b = H.el("button", "pg-copy");
  b.type = "button";
  b.innerHTML = COPY_ICON; // static, trusted SVG
  b.title = H.t("copyCode");
  b.setAttribute("aria-label", H.t("copyCode"));
  b.addEventListener("click", function () {
    function done() {
      b.innerHTML = CHECK_ICON;
      b.classList.add("is-done");
      b.title = H.t("copied");
      setTimeout(function () {
        b.innerHTML = COPY_ICON;
        b.classList.remove("is-done");
        b.title = H.t("copyCode");
      }, 1500);
    }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = code;
      ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
      document.body.append(ta);
      ta.select();
      try {
        document.execCommand("copy");
        done();
      } catch (e) {}
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, fallback);
    else fallback();
  });
  return b;
}
var FILE_NAME = { algo: "algorithme", python: "programme.py", html: "index.html", htmlsrc: "index.html", css: "styles.css", js: "app.js", php: "page.php", sql: "requete.sql" };
// the files of a web exercise: index.html first, then the CSS and JS files its statement names (style.css, script.js, css/app.css...)
export function webFilesOf(ex) {
  var names = [];
  var add = function (n) {
    n = String(n && typeof n === "object" ? n.name || "" : n || "").trim();
    if (/^(?:[\w-]+\/){0,2}[\w-]+\.(css|js)$/i.test(n) && names.indexOf(n) < 0) names.push(n);
  };
  if (Array.isArray(ex.files)) ex.files.forEach(add);
  String(ex.statement || "").replace(/(?:^|[^\w./-])((?:[A-Za-z0-9_-]+\/){0,2}[A-Za-z0-9_-]+\.(?:css|js))(?![\w/-]|\.\w)/gi, function (all, name) {
    add(name);
    return all;
  });
  names.sort(function (x, y) {
    return (/\.css$/i.test(x) ? 0 : 1) - (/\.css$/i.test(y) ? 0 : 1); // css before js, otherwise the order of the statement
  });
  return ["index.html"].concat(names.slice(0, 3));
}
function webTokens(code, lang) {
  var pre = webBlock(code, lang);
  var f = document.createDocumentFragment();
  while (pre.firstChild) f.append(pre.firstChild);
  return f;
}
// the code window is light by default; the choice (dark) is remembered and set on <html data-code="dark">
function codeThemeGet() {
  try {
    return window.localStorage.getItem("cl.codeTheme") === "dark" ? "dark" : "light";
  } catch (e) {
    return "light";
  }
}
function codeThemeApply(v) {
  if (v === "dark") document.documentElement.setAttribute("data-code", "dark");
  else document.documentElement.removeAttribute("data-code");
  window.dispatchEvent(new CustomEvent("cl-codetheme"));
}
codeThemeApply(codeThemeGet());
function codeThemeButton() {
  var b = H.el("button", "code-theme");
  b.type = "button";
  function paint() {
    var dark = codeThemeGet() === "dark";
    b.textContent = dark ? "☀" : "☾";
    b.title = H.t(dark ? "codeThemeLight" : "codeThemeDark");
    b.setAttribute("aria-label", b.title);
  }
  b.addEventListener("click", function () {
    var v = codeThemeGet() === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem("cl.codeTheme", v);
    } catch (e) {}
    codeThemeApply(v);
  });
  window.addEventListener("cl-codetheme", function () {
    if (document.body.contains(b)) paint();
  });
  paint();
  return b;
}
export function dots() {
  var d = H.el("span", "pg-dots");
  d.append(H.el("i"), H.el("i"), H.el("i"));
  return d;
}
function lineNumbers(code) {
  var n = String(code).split("\n").length;
  var out = [];
  for (var i = 1; i <= n; i++) out.push(i);
  return out.join("\n");
}
// a dark code window: three dots, file tab, line numbers, and the code coloured as it is typed (a transparent textarea over a coloured copy)
export function codeWindow(lang, opts) {
  var win = H.el("div", "pg-win pg-code");
  var bar = H.el("div", "pg-bar");
  var fname = FILE_NAME[lang] || "code";
  var tab = H.el("span", "pg-tab");
  var ico = H.el("span", "pg-ico");
  ico.innerHTML = LANG_ICON[lang === "htmlsrc" ? "html" : lang] || ""; // static, trusted SVG
  var tabFull = H.el("span", "pg-tab-full", fname);
  var tabShort = H.el("span", "pg-tab-short", fname.slice(0, 3) + "…");
  tab.append(ico, tabFull, tabShort);
  tab.title = fname;
  win.setAttribute("data-lang", lang);
  bar.append(dots(), tab);
  var right = H.el("span", "pg-bar-r");
  bar.append(right);
  right.append(codeThemeButton());
  var body = H.el("div", "pg-body");
  var gutter = H.el("pre", "pg-gutter");
  gutter.setAttribute("aria-hidden", "true");
  var edit = H.el("div", "pg-edit");
  body.append(gutter, edit);
  var lintBar = H.el("button", "pg-lint"); // the first mistake found, under the code
  lintBar.type = "button";
  lintBar.hidden = true;
  win.append(bar, body, lintBar);
  var api = { win: win, bar: right, body: body, edit: edit, gutter: gutter };
  // ---- mistakes found while typing (a tag never closed, an unknown CSS property, a missing bracket...):
  // the line stays marked (number, band, message) until it is fixed
  var band = H.el("div", "pg-errs");
  band.setAttribute("aria-hidden", "true");
  var bandIn = H.el("div", "pg-errs-in");
  band.append(bandIn);
  var lintOn = null; // the field whose mistakes are shown
  function uiLang() {
    return H.ctx && H.ctx.getLang ? H.ctx.getLang() : "fr";
  }
  function setGutter(code, errs) {
    var bad = {};
    (errs || []).forEach(function (e) {
      bad[e.line] = true;
    });
    var n = String(code).split("\n").length;
    gutter.textContent = "";
    for (var k = 1; k <= n; k++) {
      gutter.append(bad[k] ? H.el("span", "pg-ln-err", String(k)) : document.createTextNode(String(k)));
      if (k < n) gutter.append(document.createTextNode("\n"));
    }
  }
  function lineMetrics(st) {
    var cs = window.getComputedStyle ? window.getComputedStyle(st.hl) : null;
    return { lh: (cs && parseFloat(cs.lineHeight)) || 20.925, pt: (cs && parseFloat(cs.paddingTop)) || 12 };
  }
  function showLint(st) {
    lintOn = st;
    setGutter(st.ta.value, st.errs);
    bandIn.textContent = "";
    var mt = lineMetrics(st);
    st.errs.forEach(function (e) {
      var d = H.el("div", "pg-err-line");
      d.style.top = mt.pt + (e.line - 1) * mt.lh + "px";
      d.style.height = mt.lh + "px";
      bandIn.append(d);
    });
    bandIn.style.transform = "translateY(" + -st.ta.scrollTop + "px)";
    if (!st.errs.length) {
      lintBar.hidden = true;
      return;
    }
    var first = st.errs[0];
    lintBar.hidden = false;
    lintBar.textContent = "";
    lintBar.setAttribute("dir", "auto");
    lintBar.append(
      H.el("b", "", "⚠ " + (uiLang() === "ar" ? "السطر " : "Ligne ") + first.line),
      H.el("span", "", first.msg + (st.errs.length > 1 ? "  (+" + (st.errs.length - 1) + ")" : ""))
    );
  }
  function lintField(st) {
    var lg = st.lang();
    st.errs = lg === "html" || lg === "htmlsrc" || lg === "css" || lg === "js" ? lintWeb(st.ta.value, lg, uiLang()) : [];
    if (st.badge) st.badge.classList.toggle("has-err", st.errs.length > 0);
    if (lintOn === st) showLint(st);
  }
  // checked a moment after the last key, so nothing flashes red while the student is still typing
  function watch(st) {
    st.errs = [];
    st.ta.addEventListener("input", function () {
      clearTimeout(st.timer);
      st.timer = setTimeout(function () {
        lintField(st);
      }, 800);
    });
    st.ta.addEventListener("scroll", function () {
      if (lintOn === st) bandIn.style.transform = "translateY(" + -st.ta.scrollTop + "px)";
    });
    setTimeout(function () {
      lintField(st); // a saved draft may already hold mistakes
    }, 0);
  }
  lintBar.addEventListener("click", function () {
    if (!lintOn || !lintOn.errs.length) return;
    var ta = lintOn.ta;
    var pos = 0;
    for (var k = 1; k < lintOn.errs[0].line; k++) pos = ta.value.indexOf("\n", pos) + 1;
    ta.focus();
    ta.setSelectionRange(pos, pos);
    ta.scrollTop = Math.max(0, (lintOn.errs[0].line - 3) * lineMetrics(lintOn).lh);
  });
  // the language of the window can change (algorithm <-> Python): the tab, its logo and the colours follow
  api.setLang = function (l) {
    lang = l;
    var nm = FILE_NAME[l] || "code";
    ico.innerHTML = LANG_ICON[l] || ""; // static, trusted SVG
    tabFull.textContent = nm;
    tabShort.textContent = nm.slice(0, 3) + "…";
    tab.title = nm;
    win.setAttribute("data-lang", l);
    if (api.paint) api.paint();
    if (lintOn) lintField(lintOn);
  };
  // static code (the lesson examples)
  api.showStatic = function (code) {
    edit.textContent = "";
    var pre = H.el("pre", "pg-hl pg-static");
    pre.append(webTokens(code, lang));
    edit.append(pre);
    gutter.textContent = lineNumbers(code);
  };
  // editable code: ta is the real field
  api.useField = function (ta) {
    edit.textContent = "";
    var hl = H.el("pre", "pg-hl");
    hl.setAttribute("aria-hidden", "true");
    ta.classList.add("pg-ta");
    ta.setAttribute("wrap", "off");
    edit.append(band, hl, ta);
    var st = {
      ta: ta,
      hl: hl,
      lang: function () {
        return lang;
      },
      errs: [],
      timer: 0,
    };
    lintOn = st;
    function paint() {
      var v = ta.value;
      hl.textContent = "";
      hl.append(webTokens(v, lang));
      hl.append(document.createTextNode("\u200b"));
      setGutter(v, st.errs);
    }
    ta.addEventListener("input", paint);
    ta.addEventListener("scroll", function () {
      hl.scrollLeft = ta.scrollLeft;
      hl.scrollTop = ta.scrollTop;
      gutter.scrollTop = ta.scrollTop; // line numbers follow the code
    });
    api.paint = paint;
    paint();
    watch(st);
  };
  // several files side by side, like the tabs of a real editor (index.html, style.css, script.js): only the logo and the name change.
  // files: [{ id, name, lang, ta }]. Only the text of the open file is shown, and each one is coloured by its own language.
  // The list can change afterwards: addFile / removeFile (index.html, the first one, stays).
  api.useFiles = function (files, onSwitch) {
    edit.textContent = "";
    if (tab.parentNode) tab.remove();
    edit.append(band);
    var tabs = H.el("span", "pg-tabs");
    tabs.setAttribute("role", "tablist");
    var views = [];
    var cur = 0;
    function show(i, focus) {
      if (!views[i]) return;
      cur = i;
      views.forEach(function (v, k) {
        v.btn.classList.toggle("is-on", k === i);
        v.btn.setAttribute("aria-selected", k === i ? "true" : "false");
        v.hl.classList.toggle("is-off", k !== i);
        v.ta.classList.toggle("is-off", k !== i);
      });
      lang = files[i].lang;
      win.setAttribute("data-lang", lang);
      api.paint = views[i].paint;
      views[i].paint();
      showLint(views[i].st);
      if (focus) views[i].ta.focus();
      if (onSwitch) onSwitch(i);
    }
    function mount(f) {
      var hl = H.el("pre", "pg-hl");
      hl.setAttribute("aria-hidden", "true");
      f.ta.classList.add("pg-ta");
      f.ta.setAttribute("wrap", "off");
      if (views.length) {
        hl.classList.add("is-off"); // a file added later waits for its tab to be opened
        f.ta.classList.add("is-off");
      }
      edit.append(hl, f.ta);
      var btn = H.el("button", "pg-tab pg-tab-btn");
      btn.type = "button";
      btn.setAttribute("role", "tab");
      var ic = H.el("span", "pg-ico");
      ic.innerHTML = LANG_ICON[f.lang] || ""; // static, trusted SVG
      var full = H.el("span", "pg-tab-full", f.name);
      var short = H.el("span", "pg-tab-short", f.name.slice(0, 3) + "…");
      btn.append(ic, full, short);
      btn.title = f.name;
      var v = { hl: hl, ta: f.ta, btn: btn, full: full, short: short };
      btn.addEventListener("click", function () {
        show(views.indexOf(v), true);
      });
      tabs.append(btn);
      v.st = {
        ta: f.ta,
        hl: hl,
        lang: function () {
          return f.lang;
        },
        errs: [],
        timer: 0,
        badge: btn,
      };
      v.paint = function () {
        var val = f.ta.value;
        hl.textContent = "";
        hl.append(webTokens(val, f.lang));
        hl.append(document.createTextNode("\u200b"));
        if (views[cur] === v) setGutter(val, v.st.errs);
      };
      f.ta.addEventListener("input", v.paint);
      f.ta.addEventListener("scroll", function () {
        hl.scrollLeft = f.ta.scrollLeft;
        hl.scrollTop = f.ta.scrollTop;
        if (views[cur] === v) gutter.scrollTop = f.ta.scrollTop;
      });
      watch(v.st);
      views.push(v);
    }
    files.forEach(mount);
    bar.insertBefore(tabs, right);
    api.show = show;
    api.addFile = function (f, select) {
      files.push(f);
      mount(f);
      if (select) show(files.length - 1, true);
    };
    api.removeFile = function (f) {
      var k = files.indexOf(f);
      if (k < 1) return; // index.html stays
      var v = views[k];
      clearTimeout(v.st.timer);
      v.hl.remove();
      v.ta.remove();
      v.btn.remove();
      files.splice(k, 1);
      views.splice(k, 1);
      if (cur === k) show(Math.min(k, views.length - 1), false);
      else if (cur > k) cur--;
    };
    api.showFile = function (f) {
      var k = files.indexOf(f);
      if (k >= 0) show(k, true);
    };
    api.renameFile = function (f, name) {
      var k = files.indexOf(f);
      if (k < 1) return; // the extension never changes, so the colours and the logo stay
      f.name = name;
      views[k].full.textContent = name;
      views[k].short.textContent = name.slice(0, 3) + "…";
      views[k].btn.title = name;
    };
    api.current = function () {
      return files[cur];
    };
    api.files = function () {
      return files.slice();
    };
    show(0, false);
  };
  return api;
}
// the page the student's code makes, in a sandboxed frame (its scripts cannot reach this page)
var liveSeq = 0;
export function liveFrame(getCode, title, dbh) {
  var wrap = H.el("div", "live-frame pg-win");
  var bar = H.el("div", "live-bar pg-bar");
  bar.append(dots());
  var url = H.el("span", "live-url");
  url.append(H.el("i", "live-dot"), document.createTextNode(title || H.t("liveTitle")));
  bar.append(url);
  var reload = H.el("button", "live-reload", "↻");
  reload.type = "button";
  reload.title = H.t("liveReload");
  reload.setAttribute("aria-label", H.t("liveReload"));
  bar.append(reload);
  var empty = H.el("p", "live-empty", H.t("liveEmpty"));
  var frame = null;
  var timer = null;
  var gen = 0; // number of the last paint
  var acked = 0; // last paint the frame confirmed (it ran a small script that tells us the page really rendered)
  var tries = 0;
  var token = "cl-live-" + ++liveSeq + "-";
  var wasHere = false;
  function onMsg(e) {
    if (wasHere && !wrap.isConnected) {
      window.removeEventListener("message", onMsg);
      return;
    }
    if (frame && e.source === frame.contentWindow && e.data === token + gen) acked = gen;
    // the page of the student asks its database (window.db.query / window.db.run): answered here, from the engine
    var d = e.data;
    if (dbh && d && typeof d === "object" && d.clDb && frame && e.source === frame.contentWindow) {
      var src = e.source;
      var reply = function (o) {
        try {
          src.postMessage(Object.assign({ clDb: 1, id: d.id }, o), "*");
        } catch (x) {}
      };
      dbh.get().then(
        function (eng) {
          try {
            var r = eng.query(String(d.sql || ""));
            reply({ res: d.clDb === "query" ? { rows: r.rows } : { affected: r.affected, lastId: r.lastId } });
          } catch (x) {
            reply({ err: friendlyDb(x) });
          }
        },
        function () {
          reply({ err: "Base de données indisponible." });
        }
      );
    }
  }
  window.addEventListener("message", onMsg);
  // every paint builds a brand new frame: some browsers leave a frame blank when its page is replaced while it is shown,
  // or when it was filled before it reached the page. The page tells us when it has rendered; if it does not, we paint again.
  function paint(isRetry) {
    if (wrap.isConnected) wasHere = true;
    var code = String(getCode() || "");
    var blank = !code.trim();
    empty.hidden = !blank;
    gen++;
    var mine = gen;
    if (!isRetry) tries = 0;
    var nf = null;
    if (!blank) {
      nf = document.createElement("iframe");
      nf.className = "live-iframe";
      nf.setAttribute("sandbox", "allow-scripts allow-modals");
      nf.setAttribute("title", H.t("liveTitle"));
      if (dbh) code = withDbBridge(code);
      nf.srcdoc = (/<!doctype/i.test(code) ? "" : "<!doctype html>") + code + "\n<script>try{parent.postMessage(" + JSON.stringify(token + mine) + ',"*")}catch(e){}</scr' + "ipt>";
    }
    if (frame && frame.parentNode) {
      if (nf) frame.replaceWith(nf);
      else frame.remove();
    } else if (nf) wrap.append(nf);
    frame = nf;
    if (nf) {
      setTimeout(function () {
        if (gen !== mine || acked === mine || !wrap.isConnected) return;
        if (tries < 4) {
          tries++;
          paint(true); // nothing came back: try again
        }
      }, 700);
    }
  }
  reload.addEventListener("click", function () {
    paint();
  });
  wrap.append(bar, empty);
  paint();
  // first time on screen (or back on screen without a confirmed page): paint again
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && acked !== gen && String(getCode() || "").trim()) paint();
      });
    });
    io.observe(wrap);
  }
  return {
    wrap: wrap,
    update: function () {
      clearTimeout(timer);
      timer = setTimeout(paint, 250);
    },
  };
}
// window.db for the page in the result frame: query(sql) -> Promise of the rows, run(sql) -> Promise of { affected, lastId }
var DB_BRIDGE =
  "<script>(function(){var n=0,p={};window.addEventListener('message',function(e){var d=e.data;if(d&&d.clDb&&p[d.id]){var x=p[d.id];delete p[d.id];if(d.err)x.j(new Error(d.err));else x.r(d.res)}});function c(o,s){return new Promise(function(r,j){var i=++n;p[i]={r:r,j:j};parent.postMessage({clDb:o,id:i,sql:String(s)},'*')})}window.db={query:function(s){return c('query',s).then(function(r){return r.rows})},run:function(s){return c('run',s)}}})()</scr" + "ipt>";
function withDbBridge(code) {
  var m = /<head[^>]*>/i.exec(code) || /<html[^>]*>/i.exec(code) || /<!doctype[^>]*>/i.exec(code);
  if (!m) return DB_BRIDGE + code;
  var at = m.index + m[0].length;
  return code.slice(0, at) + DB_BRIDGE + code.slice(at);
}
function friendlyDb(e) {
  return String((e && e.message) || e || "").replace(/^Error:\s*/, "");
}
// the database of one scope: the engine starts when it is first needed; the text of the base is kept in this browser and in the account
export var dbHandles = {};
export function dbHandle(scope, workId) {
  if (dbHandles[scope]) return dbHandles[scope];
  var key = "cl.db." + scope;
  var timer = 0;
  var p = null;
  var h = {
    get: function () {
      if (p) return p;
      p = loadSql().then(function (SQL) {
        var dump = "";
        try {
          dump = window.localStorage.getItem(key) || "";
        } catch (e) {}
        var eng = createEngine(SQL, dump);
        eng.onChange(function () {
          clearTimeout(timer);
          timer = setTimeout(function () {
            try {
              window.localStorage.setItem(key, eng.toDump());
            } catch (e) {}
            if (workId) H.workTouch(workId);
          }, 500);
        });
        return eng;
      });
      p.catch(function () {
        p = null;
      });
      return p;
    },
  };
  dbHandles[scope] = h;
  return h;
}
export var WEB_SYMBOLS = [["<", "<"], [">", ">"], ["</", "</"], ["\"", "\""], ["=", "="], ["/>", "/>"]];
function webTools(ta, getTitle) {
  var tools = H.el("div", "ex-tools pg-tools");
  WEB_SYMBOLS.forEach(function (b) {
    var btn = H.el("button", "ex-tool is-sym", b[0]);
    btn.type = "button";
    btn.title = b[0];
    btn.setAttribute("aria-label", b[0]);
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
    });
    btn.addEventListener("click", function () {
      ta.focus();
      H.insertSym(ta, b[0]);
    });
    tools.append(btn);
  });
  tools.append(skeletonButton(ta, getTitle || function () {
    return "Ma page";
  }));
  tools.append(reindentButton(ta));
  return tools;
}
// the base of every HTML page, written for the student: doctype, html, head (charset, title) and an empty body
function escHtml(v) {
  return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
export function skeletonHtml(title, inner) {
  var body = inner ? String(inner).replace(/\s+$/, "").split("\n").map(function (l) {
    return l ? "  " + l : l;
  }).join("\n") : "  ";
  return '<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <title>' + escHtml(title) + "</title>\n</head>\n<body>\n" + body + "\n</body>\n</html>";
}
// the page title that fits the exercise: the tab title the statement asks for, else the main title of the expected page, else the chapter title
export function starterTitle(ch, ex) {
  var st = String(ex.statement || "");
  var m = /titre de l['’]onglet[^«"\n]{0,30}«\s*([^»]+?)\s*»/i.exec(st);
  if (m) return m[1];
  var view = /```htmlview\n?([\s\S]*?)```/.exec(st);
  if (view) {
    var tt = /<title>([^<]+)<\/title>/i.exec(view[1]) || /<h1[^>]*>([^<]+)<\/h1>/i.exec(view[1]);
    if (tt) return tt[1].trim();
  }
  return H.chapterTitle(ch) || "";
}
// exercises about the skeleton itself, or that give a page to correct, start empty
export function wantsStarter(ex) {
  if (ex.starter === "none") return false;
  var st = String(ex.statement || "");
  return !/```htmlsrc/.test(st) && !/minimale/i.test(st);
}
export function skeletonCaret(code) {
  var i = code.indexOf("<body>\n");
  return i < 0 ? code.length : i + "<body>\n".length + 2;
}
function skeletonButton(ta, getTitle) {
  var btn = H.el("button", "ex-tool is-reindent is-skel", "⟨/⟩ " + H.t("skeleton"));
  btn.type = "button";
  btn.title = H.t("skeletonTitle");
  btn.setAttribute("aria-label", H.t("skeletonTitle"));
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    var v = ta.value;
    if (/<html[\s>]/i.test(v) || /<!doctype/i.test(v)) return; // already a full page
    var code = skeletonHtml(getTitle(), v.trim() ? v : "");
    ta.focus();
    ta.setSelectionRange(0, v.length);
    H.editText(ta, code);
    var c = v.trim() ? code.length : skeletonCaret(code);
    ta.setSelectionRange(c, c);
  });
  return btn;
}
// adds the <link> / <script> lines for the other CSS and JS files of the exam (before </head> when there is one)
function linkFilesButton(ta, refs) {
  var btn = H.el("button", "ex-tool is-reindent is-skel", "⟨/⟩ " + H.t("linkFiles"));
  btn.type = "button";
  btn.title = H.t("linkFilesTitle");
  btn.setAttribute("aria-label", H.t("linkFilesTitle"));
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    var v = ta.value;
    var lines = refs
      .filter(function (r) {
        return v.indexOf(r.name) < 0; // already linked
      })
      .map(function (r) {
        return r.lang === "css" ? '<link rel="stylesheet" href="' + r.name + '">' : '<script src="' + r.name + '"></script>';
      });
    if (!lines.length) return;
    ta.focus();
    var i = v.search(/<\/head>/i);
    if (i >= 0) {
      ta.setSelectionRange(i, i);
      H.editText(ta, "  " + lines.join("\n  ") + "\n");
    } else {
      H.editText(ta, lines.join("\n") + "\n");
    }
  });
  return btn;
}
// CSS / JS file: one level per open { ( [
function reindentBraces(code) {
  var depth = 0;
  return String(code)
    .split("\n")
    .map(function (line) {
      var tl = line.trim();
      if (!tl) return "";
      var lead = (/^[})\]]+/.exec(tl) || [""])[0].length;
      var out = "  ".repeat(Math.max(0, depth - lead)) + tl;
      depth = Math.max(0, depth + (tl.match(/[{(\[]/g) || []).length - (tl.match(/[})\]]/g) || []).length);
      return out;
    })
    .join("\n");
}
var FILE_SYMBOLS = {
  html: ["<", ">", "</", '"', "=", "/>"],
  css: ["{", "}", ":", ";", "#", ".", '"'],
  js: ["{", "}", "(", ")", "[", "]", ";", '"', "="],
  php: ["<?php", "?>", "$", ";", "(", ")", "{", "}", '"', "="],
  python: ["(", ")", "[", "]", ":", "=", '"', "#"],
};
// the symbol bar of a window with several files: it follows the open tab
export function fileTools(files, getTitle, extra) {
  var tools = H.el("div", "ex-tools pg-tools");
  function sync(i) {
    tools.textContent = "";
    var f = files[i];
    (FILE_SYMBOLS[f.lang] || FILE_SYMBOLS.html).forEach(function (sym) {
      var btn = H.el("button", "ex-tool is-sym", sym);
      btn.type = "button";
      btn.title = sym;
      btn.setAttribute("aria-label", sym);
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        f.ta.focus();
        H.insertSym(f.ta, sym);
      });
      tools.append(btn);
    });
    if (f.lang === "html") {
      tools.append(skeletonButton(f.ta, getTitle));
      var refs = files.filter(function (x) {
        return x !== f && (x.lang === "css" || x.lang === "js") && x.name;
      });
      if (refs.length) tools.append(linkFilesButton(f.ta, refs));
    }
    if (f.lang !== "python") tools.append(reindentButton(f.ta, f.lang === "html" ? null : reindentBraces)); // Python: the indentation is the syntax, no automatic re-indent
    if (extra) extra(f, tools);
  }
  return { el: tools, sync: sync };
}
// a code field for one more file of the exercise (style.css, script.js): saved with the others as answer 1, 2...
export function fileField(ch, ex, k, onInput) {
  var dk = ch.id + "/" + ex.id + "#" + k;
  var ta = H.el("textarea", "ex-answer");
  ta.rows = 4;
  ta.maxLength = H.ANSWER_MAX;
  ta.spellcheck = false;
  ta.setAttribute("autocapitalize", "off");
  ta.setAttribute("autocorrect", "off");
  ta.setAttribute("autocomplete", "off");
  ta.setAttribute("dir", "ltr");
  ta.value = H.drafts[dk] || "";
  H.codeEditor(ta, true);
  ta.addEventListener("input", function () {
    H.drafts[dk] = ta.value;
    H.queueSave(ch.id, ex.id);
    onInput();
  });
  ta.addEventListener("blur", function () {
    H.flushSave(ch.id, ex.id);
  });
  return ta;
}
function reindentButton(ta, fn) {
  var btn = H.el("button", "ex-tool is-reindent", "≡ " + H.t("reindent"));
  btn.type = "button";
  btn.title = H.t("reindent");
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    H.reindentField(ta, fn);
  });
  return btn;
}
// the playground: the screen split in two, code on one side, the page it makes on the other, live
export function openPlayground(opts) {
  var old = document.querySelector(".pg-modal");
  if (old) old.remove();
  var ov = H.el("div", "pg-modal");
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  var card = H.el("div", "pg-modal-card");
  var multi = Array.isArray(opts.files);
  var shellRef = null; // CODEK: the one window (header, code, result, status bar) and its extensions
  function newField(value) {
    var f = H.el("textarea", "ex-answer");
    f.value = value || "";
    f.spellcheck = false;
    f.setAttribute("dir", "ltr");
    f.setAttribute("autocapitalize", "off");
    f.setAttribute("autocorrect", "off");
    f.maxLength = H.ANSWER_MAX;
    if (opts.py) H.codeEditor(f, false, true);
    else H.codeEditor(f, true);
    return f;
  }
  var ta = newField(multi ? opts.files[0].value : opts.code);
  var pfiles = multi
    ? opts.files.map(function (f, i) {
        return { id: f.id, name: f.name, lang: f.lang, ta: i === 0 ? ta : newField(f.value) };
      })
    : [{ ta: ta }];
  var win = codeWindow(opts.py ? "python" : "html");
  var wrapL = H.el("div", "ex-box");
  wrapL.append(win.win);
  var fxm = null; // the explorer of the files (only for the exercises that give files)
  var pyActive = 0;
  var runPy = function () {
    // like Thonny: runs the open file (if it is not a .py file, the first .py file)
    if (!opts.onRun) return;
    var cur = pfiles[pyActive] && /\.py$/i.test(pfiles[pyActive].name) ? pfiles[pyActive] : pfiles.filter(function (f) { return /\.py$/i.test(f.name); })[0];
    if (!cur) return;
    if (devSetView) devSetView("mine");
    opts.onRun(
      pfiles.map(function (f) {
        return { name: f.name, code: f.ta.value };
      }),
      cur.name
    );
  };
  var pyExtra = function (f, tools) {
    var uiName = (pfiles.filter(function (x) { return /\.ui$/i.test(x.name); })[0] || {}).name || "interface.ui";
    var uf = pfiles.filter(function (x) {
      return /\.ui$/i.test(x.name);
    })[0];
    if (uf) {
      var dz = H.el("button", "ex-tool is-reindent is-skel");
      dz.type = "button";
      dz.title = H.t("pyDesignerTitle");
      dz.setAttribute("aria-label", H.t("pyDesignerTitle"));
      dz.append(H.el("span", "", "▦ " + H.t("pyDesigner")));
      dz.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      dz.addEventListener("click", function () {
        import("../JS/designer.js?v=3").then(function (m) {
          m.openDesigner({
            xml: uf.ta.value,
            fileName: uf.name,
            lang: H.ctx && H.ctx.getLang && H.ctx.getLang() === "ar" ? "ar" : "fr",
            // the drawing is saved in the .ui file, like any other change of a file
            onChange: function (xml) {
              uf.ta.value = xml;
              uf.ta.dispatchEvent(new Event("input", { bubbles: true }));
            },
          });
        });
      });
      tools.append(dz);
    }
    if (/\.py$/i.test(f.name)) {
      tools.append(H.pyInsertButton(f.ta, H.t("pySkel"), H.t("pySkelTitle"), H.pySkeleton(uiName)));
      tools.append(H.pyInsertButton(f.ta, H.t("pySkelClass"), H.t("pySkelClassTitle"), H.pySkeletonClass(uiName)));
    }
    var go = H.el("button", "ex-tool is-run");
    go.type = "button";
    go.title = H.t("pyRunTitle");
    go.setAttribute("aria-label", H.t("pyRunTitle"));
    go.append(H.el("span", "", "▶ " + H.t("pyRun")));
    go.addEventListener("pointerdown", function (e) {
      e.preventDefault();
    });
    go.addEventListener("click", runPy);
    tools.append(go);
  };
  if (multi) {
    var ptools = fileTools(
      pfiles,
      function () {
        return opts.title || "Ma page";
      },
      opts.py ? pyExtra : null
    );
    win.useFiles(pfiles, function (i) {
      pyActive = i;
      ptools.sync(i);
      if (fxm) fxm.refresh();
    });
    win.win.append(ptools.el);
  } else {
    win.useField(ta);
    win.win.append(webTools(ta, function () {
      return opts.title || "Ma page";
    }));
  }
  var mstore = opts.mediaScope ? mediaStore(opts.mediaScope) : null; // the images, videos and sounds of the student
  var dbh = opts.dbScope ? dbHandle(opts.dbScope, opts.workId) : null; // the database of the practical exam
  // Python (practical exam of Programmation): the result is the PyQt5 window and the console, not a page
  var live = opts.py
    ? { wrap: opts.pyPanel.wrap, update: function () {} }
    : liveFrame(
    function () {
      if (!multi) return ta.value;
      return applyMedia(
        assembleWeb(
          pfiles.map(function (f) {
            return { name: f.name, code: f.ta.value };
          })
        ),
        mstore ? mstore.items() : null
      );
    },
    opts.expected || opts.statement ? H.t("liveMine") : undefined,
    dbh
  );
  var expFrame = opts.expected
    ? liveFrame(function () {
        return opts.expected;
      }, H.t("liveExpected"))
    : null;
  var x = H.el("button", "pg-modal-x");
  x.type = "button";
  x.title = H.t("pgClose");
  x.setAttribute("aria-label", H.t("pgClose"));
  x.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  if (opts.py && opts.pyPanel.rerun) opts.pyPanel.rerun.addEventListener("click", runPy);
  var side = live.wrap;
  var devSetView = null;
  if (opts.statement || expFrame || opts.sheetsOf) {
    // right side: the exercise (and, as a second tab, the expected page) above, the student's own live result below
    card.classList.add("has-task");
    var task = H.el("div", "pg-task d-" + (opts.tone || "easy"));
    side = H.el("div", "pg-side");
    var views = H.el("div", "pg-views"); // wide screens: exercise | expected page, above the live result
    var views3 = H.el("div", "pg-views pg-views3"); // phones: exercise | expected page | my live result, in one panel under the code
    var list = [];
    if (opts.statement || opts.sheetsOf) list.push(["task", opts.sheetsOf ? H.t("ppDevoir") : H.t("pgTask")]);
    if (opts.sheetsOf) side.classList.add("is-switch"); // the subject and the result take turns on the whole side
    if (expFrame) list.push(["exp", H.t("liveExpected")]);
    var all = list.concat([["mine", opts.sheetsOf ? H.t("ppResult") : H.t("liveMine")]]);
    var btns = [];
    function setView(v) {
      if (v !== "mine") task.setAttribute("data-view", v);
      side.setAttribute("data-pview", v);
      btns.forEach(function (x) {
        x.b.setAttribute("aria-pressed", x.v === v ? "true" : "false");
      });
    }
    function addBtn(bar, v) {
      var b = tabButton(v[0], v[1]);
      b.addEventListener("click", function () {
        setView(v[0]);
      });
      btns.push({ b: b, v: v[0] });
      bar.append(b);
    }
    list.forEach(function (v) {
      addBtn(views, v);
    });
    all.forEach(function (v) {
      addBtn(views3, v);
    });
    task.setAttribute("data-view", list[0][0]);
    task.append(views);
    if (opts.sheetsOf) {
      var tb = H.el("div", "pg-task-body pp-pages pp-modal-pages");
      H.fillSheets(opts.sheetsOf, tb, opts.title);
      var fitSheets = function () {
        tb.style.setProperty("--pz", String(Math.round(Math.min(1, Math.max(0.3, (tb.clientWidth - 28) / 680)) * 100) / 100));
      };
      if (window.ResizeObserver) new ResizeObserver(fitSheets).observe(tb);
      window.requestAnimationFrame(fitSheets);
      task.append(tb);
    } else if (opts.statement) {
      var tb = H.el("div", "pg-task-body");
      tb.append(H.md(opts.statement, { noRun: true, rich: !!opts.rich, figures: opts.figures }));
      task.append(tb);
    }
    if (expFrame) {
      expFrame.wrap.classList.add("is-expected");
      task.append(expFrame.wrap);
    }
    side.append(views3, task, live.wrap);
    setView(list[0][0]);
    devSetView = setView;
  }
  if (opts.timer) {
    // the exam timer: a red alert while it has not been started (no timer, no correction), then the time left
    var tmr = opts.timer;
    ov.classList.add("has-timebar");
    var bar = H.el("div", "pg-timebar");
    var paintBar = function () {
      bar.textContent = "";
      var e = tmr.end();
      var left = tmr.left();
      bar.hidden = false;
      ov.classList.add("has-timebar");
      if (tmr.mode && tmr.mode() === "train") {
        // training: no timer. A small chip says so and offers the exam mode
        bar.className = "pg-timebar is-train";
        var tgo = H.el("button", "pg-timebar-go");
        tgo.type = "button";
        tgo.append(H.el("span", "", H.tf("tmToBac", { t: H.clock(tmr.total) })));
        tgo.addEventListener("click", function () {
          tmr.setMode("bac");
          paintBar();
        });
        bar.append(H.el("span", "pg-timebar-t", H.t("tmTrain")), tgo);
        return;
      }
      if (!e) {
        bar.className = "pg-timebar is-warn";
        var go = H.el("button", "pg-timebar-go");
        go.type = "button";
        go.innerHTML = SW_ICON.play; // static, trusted SVG
        go.append(H.el("span", "", H.tf("ppStart", { t: H.clock(tmr.total) })));
        go.addEventListener("click", function () {
          tmr.set(Date.now() + tmr.total * 1000);
          paintBar();
        });
        var wico = H.el("span", "pg-timebar-ico");
        wico.innerHTML = SW_ICON.clock; // static, trusted SVG
        var back = H.el("button", "pg-timebar-go is-ghost");
        back.type = "button";
        back.append(H.el("span", "", H.t("tmToTrain")));
        back.addEventListener("click", function () {
          tmr.setMode("train");
          paintBar();
        });
        bar.append(wico, H.el("span", "pg-timebar-t", H.t("tmWarn")), go, back);
      } else if (left > 0) {
        // started: it runs in the background, nothing more to show inside the editor
        bar.className = "pg-timebar is-run";
        bar.hidden = true;
        ov.classList.remove("has-timebar");
      } else {
        bar.className = "pg-timebar is-over";
        bar.append(H.el("span", "pg-timebar-t", H.t("tmOver")));
      }
    };
    paintBar();
    var tick = window.setInterval(function () {
      if (!document.body.contains(bar)) return window.clearInterval(tick);
      if (tmr.end()) paintBar();
    }, 1000);
    ov.append(bar);
  }
  var prevOverflow = document.body.style.overflow;
  function shut() {
    ov.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener("keydown", onKey);
    if (opts.onClose) opts.onClose(ta.value);
  }
  function onKey(e) {
    if (e.key === "Escape") shut();
  }
  function wire(f) {
    f.ta.addEventListener("input", function () {
      live.update();
      if (opts.onChange) opts.onChange(f.ta.value, f.id); // the id of the file, which does not change when another one is deleted
    });
  }
  pfiles.forEach(wire);
  if (mstore)
    mstore.onChange(function () {
      live.update();
    });
  if (multi && opts.fs) {
    var pm = fsClone(opts.fs);
    var pfileById = function (id) {
      for (var k = 0; k < pfiles.length; k++) if (pfiles[k].id === id) return pfiles[k];
      return null;
    };
    fxm = fileExplorer({
      model: pm,
      lang: H.ctx && H.ctx.getLang ? H.ctx.getLang() : "fr",
      canEdit: opts.canEdit,
      media: mstore,
      onInsert: function (it) {
        var c = win.current();
        if (!c || !c.ta) return;
        c.ta.focus();
        H.insertSym(c.ta, snippetOf(it)); // the tag of the file, where the caret is
      },
      current: function () {
        var c = win.current();
        return c ? c.id : 0;
      },
      onOpen: function (id) {
        var f = pfileById(id);
        if (f) win.showFile(f);
      },
      icon: function (path) {
        return LANG_ICON[langOfName(path)] || "";
      },
      onChange: function (evt) {
        if (evt.t === "file") {
          var nf = { id: evt.id, name: evt.path, lang: langOfName(evt.path), ta: newField("") };
          wire(nf);
          win.addFile(nf, false);
          if (shellRef)
            shellRef.attach(nf.ta, function () {
              return nf.lang;
            });
        } else if (evt.t === "del") {
          evt.ids.forEach(function (id) {
            var f = pfileById(id);
            if (f) win.removeFile(f);
          });
        } else if (evt.t === "ren") {
          pfiles.forEach(function (f) {
            if (!f.id) return;
            for (var k = 0; k < pm.files.length; k++) if (pm.files[k].id === f.id && pm.files[k].path !== f.name) win.renameFile(f, pm.files[k].path);
          });
        }
        live.update();
        if (opts.onStructure) opts.onStructure(evt); // the exercise behind keeps the same files
      },
    });
    fxm.mount(win.win);
    win.bar.append(fxm.button);
  }
  if (dbh) {
    var dbp = dbPanel({ lang: H.ctx && H.ctx.getLang ? H.ctx.getLang() : "fr", getEngine: dbh.get });
    dbp.mount(win.win);
    win.bar.append(dbp.button);
  }
  x.addEventListener("click", shut);
  if (opts.onReady) opts.onReady({ run: opts.py ? runPy : live.update, shut: shut, card: card });
  ov.addEventListener("mousedown", function (e) {
    if (e.target === ov) shut();
  });
  document.addEventListener("keydown", onKey);
  card.append(wrapL, side);
  {
    // phones: one thing at a time (the editor first), and a bar to go from the editor to the subject / the page / the result
    card.classList.add("is-m3");
    var m3 = H.el("div", "pg-m3");
    var m3b = [];
    var setM = function (v) {
      card.setAttribute("data-mview", v);
      if (v !== "editor" && devSetView) devSetView(v);
      m3b.forEach(function (x) {
        x.b.setAttribute("aria-pressed", x.v === v ? "true" : "false");
      });
    };
    var tabs = devSetView ? [["editor", H.t("ppEditor")]].concat(all) : [["editor", H.t("ppEditor")], ["mine", H.t("liveMine")]];
    tabs.forEach(function (v) {
      var b = tabButton(v[0], v[1]);
      b.addEventListener("click", function () {
        setM(v[0]);
      });
      m3b.push({ b: b, v: v[0] });
      m3.append(b);
    });
    card.prepend(m3);
    setM("editor");
  }
  if (opts.headerEl) {
    // CODEK: its own header (name of the tool, project, saved, launcher) carries the close button
    ov.classList.add("is-codek");
    var slot = opts.headerEl.querySelector("[data-cdk-x]");
    if (slot) slot.replaceWith(x);
    else opts.headerEl.append(x);
    shellRef = codekShell({
      header: opts.headerEl,
      card: card,
      win: win,
      x: x,
      lang: H.ctx && H.ctx.getLang ? H.ctx.getLang() : "fr",
      theme: {
        get: codeThemeGet,
        set: function (v) {
          try {
            window.localStorage.setItem("cl.codeTheme", v);
          } catch (e) {}
          codeThemeApply(v);
        },
      },
    });
    pfiles.forEach(function (f) {
      shellRef.attach(f.ta, function () {
        return f.lang || (opts.py ? "python" : "html");
      });
    });
    ov.append(shellRef.el);
  } else ov.append(card, x);
  document.body.append(ov);
  document.body.style.overflow = "hidden";
  win.paint();
  ta.focus();
}
var EXPAND_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
function expandButton(onClick) {
  var b = H.el("button", "pg-copy pg-expand");
  b.type = "button";
  b.innerHTML = EXPAND_ICON; // static, trusted SVG
  b.title = H.t("expandCode");
  b.setAttribute("aria-label", H.t("expandCode"));
  b.addEventListener("click", onClick);
  return b;
}
// algorithm / Python code on the whole screen: to read a long code, or to write one comfortably
export function openCodeFull(opts) {
  var old = document.querySelector(".pg-modal");
  if (old) old.remove();
  var ov = H.el("div", "pg-modal is-solo");
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  var card = H.el("div", "pg-modal-card");
  var win = codeWindow(opts.lang);
  var ta = null;
  var wrapL = H.el("div", "ex-box");
  if (opts.readOnly) {
    win.showStatic(opts.code || "");
    win.bar.append(copyButton(opts.code || ""));
    wrapL.append(win.win);
  } else {
    ta = H.el("textarea", "ex-answer");
    ta.value = opts.code || "";
    ta.spellcheck = false;
    ta.setAttribute("dir", "ltr");
    ta.setAttribute("autocapitalize", "off");
    ta.setAttribute("autocorrect", "off");
    ta.maxLength = H.ANSWER_MAX;
    H.codeEditor(ta, false, true);
    win.useField(ta);
    var tl = H.el("div", "ex-tools pg-tools");
    [["←", "symArrow"], ["≠", "symNe"], ["≤", "symLe"], ["≥", "symGe"]].forEach(function (b) {
      var btn = H.el("button", "ex-tool is-sym", b[0]);
      btn.type = "button";
      btn.title = H.t(b[1]);
      btn.setAttribute("aria-label", H.t(b[1]));
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        ta.focus();
        H.editText(ta, b[0]);
      });
      tl.append(btn);
    });
    [["indent", 1], ["outdent", -1]].forEach(function (b) {
      var btn = H.el("button", "ex-tool is-touch", (b[1] > 0 ? "⇥ " : "⇤ ") + H.t(b[0]));
      btn.type = "button";
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        ta.focus();
        H.tabAction(ta, b[1]);
      });
      tl.append(btn);
    });
    win.win.append(tl);
    wrapL.append(win.win);
    ta.addEventListener("input", function () {
      if (opts.onChange) opts.onChange(ta.value);
    });
  }
  var x = H.el("button", "pg-modal-x");
  x.type = "button";
  x.title = H.t("pgClose");
  x.setAttribute("aria-label", H.t("pgClose"));
  x.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  var prevOverflow = document.body.style.overflow;
  function shut() {
    ov.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener("keydown", onKey);
    if (opts.onClose) opts.onClose(ta ? ta.value : opts.code);
  }
  function onKey(e) {
    if (e.key === "Escape") shut();
  }
  x.addEventListener("click", shut);
  ov.addEventListener("mousedown", function (e) {
    if (e.target === ov) shut();
  });
  document.addEventListener("keydown", onKey);
  card.append(wrapL);
  ov.append(card, x);
  document.body.append(ov);
  document.body.style.overflow = "hidden";
  if (ta) {
    win.paint();
    ta.focus();
  }
}
