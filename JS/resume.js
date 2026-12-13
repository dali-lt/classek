/* Résumé of a chapter: short cards with simple French, an Arabic line, key words and one drawing that is worth it.
   The data is the optional chapter field `resume` (a JSON string, because Firestore refuses lists inside lists):
   {
     summary: [{ fr, ar }],                       "L'essentiel en 30 secondes" (3 points)
     sections: [{
       title, title_ar, tone: blue|green|orange|red|navy, icon: card|swap|plus|loop|search|sort|copy|warn|check,
       fr, ar,                                    one simple sentence and its Arabic line (**gras** and `code` allowed)
       full: "Idée",                              title of the matching section of the full lesson (rappel)
       kw: [["champ", "حقل"]],                    key words with their Arabic meaning
       visual: one of
         { type:"fiche",  cols:[..], row:[..], note }
         { type:"two",    left:{title, lines:[..]}, right:{title, lines:[..]}, mid:"⇄" }
         { type:"trace",  cols:[..], rows:[[..]], code:[{l, tip}], hl:2, result:{label, value} }
         { type:"vs",     before:{label, cols, rows}, ok:{title, code, cols, rows, lines, why}, bad:{...} }
         { type:"pairs",  items:[{ bad, ok, note }] }
         { type:"steps",  items:[{ fr, ar }] }
     }]
   } */

var ICONS = {
  card: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h4M7 13h10"/>',
  swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  loop: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  sort: '<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  warn: '<path d="M12 3 2 20h20zM12 10v4M12 17v.5"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
};
var TONES = { blue: 1, green: 1, orange: 1, red: 1, navy: 1 };

var L = {
  fr: { title: "L’essentiel en 30 secondes", kicker: "Résumé", full: "Voir le cours complet", prev: "Précédent", next: "Suivant", step: "Étape {a} / {b}", trace: "Suivi d’exécution", code: "Le code", result: "Résultat à la fin", before: "Avant" },
  ar: { title: "الخلاصة في 30 ثانية", kicker: "ملخص", full: "شوف الدرس كامل", prev: "السابق", next: "التالي", step: "المرحلة {a} / {b}", trace: "تتبّع التنفيذ", code: "الكود", result: "النتيجة في الآخر", before: "قبل" },
};

var steps = {}; // "chapterId#index" -> current step of a trace

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
// **bold** and `code` only; everything else stays text (no HTML is ever injected)
function rich(node, text) {
  String(text == null ? "" : text)
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
    .forEach(function (p) {
      if (!p) return;
      if (p.slice(0, 2) === "**") node.append(el("b", "", p.slice(2, -2)));
      else if (p[0] === "`") node.append(el("code", "rs-ic", p.slice(1, -1)));
      else node.append(document.createTextNode(p));
    });
  return node;
}
function svgIcon(name) {
  var s = el("span", "rs-ico");
  s.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.card) + "</svg>"; // static, trusted
  return s;
}
function str(v, max) {
  return typeof v === "string" ? v.slice(0, max || 400) : v == null ? "" : String(v).slice(0, max || 400);
}
function list(v, max) {
  return Array.isArray(v) ? v.slice(0, max || 40) : [];
}

/* the stored value (a JSON string, or an object) -> a clean object, or null when there is nothing usable */
export function parseResume(raw) {
  var d = raw;
  if (typeof raw === "string") {
    try {
      d = JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  if (!d || typeof d !== "object" || !Array.isArray(d.sections) || !d.sections.length) return null;
  return d;
}

function table(cols, rows, cls) {
  var box = el("div", "rs-tbl" + (cls ? " " + cls : ""));
  var n = list(cols, 8).length || 1;
  box.style.setProperty("--cols", String(n));
  if (list(cols, 8).length) {
    var h = el("div", "rs-tbl-h");
    list(cols, 8).forEach(function (c) {
      h.append(el("span", "", str(c, 40)));
    });
    box.append(h);
  }
  list(rows, 12).forEach(function (r) {
    var row = el("div", "rs-tbl-r");
    list(r, 8).forEach(function (c) {
      row.append(el("span", "", str(c, 40)));
    });
    box.append(row);
  });
  return box;
}

function vTrace(v, key, tx) {
  var rows = list(v.rows, 12);
  var total = Math.max(1, rows.length);
  var cur = Math.min(total, Math.max(1, steps[key] || 1));
  var cols = list(v.cols, 6);
  var stage = el("div", "rs-stage");
  var tr = el("div", "rs-pan rs-trace");
  tr.append(el("h6", "", tx.trace + " (trace)"));
  var tb = el("table", "rs-trtab");
  var th = el("tr");
  cols.forEach(function (c) {
    th.append(el("th", "", str(c, 40)));
  });
  tb.append(th);
  rows.forEach(function (r, i) {
    var state = i < cur - 1 ? "is-done" : i === cur - 1 ? "is-cur" : "is-next";
    var tr2 = el("tr", state);
    cols.forEach(function (_, k) {
      tr2.append(el("td", "", state === "is-next" && k > 0 ? "?" : str(list(r, 8)[k], 40)));
    });
    tb.append(tr2);
  });
  tr.append(tb);
  if (v.result && typeof v.result === "object") {
    var res = el("div", "rs-res");
    res.append(el("span", "", str(v.result.label, 60) || tx.result), el("small", "", cur === total ? str(v.result.value, 40) : "?"));
    tr.append(res);
  }
  var code = el("div", "rs-pan rs-codepan");
  code.append(el("h6", "", tx.code));
  list(v.code, 12).forEach(function (c, i) {
    var hl = i === Number(v.hl);
    var ln = el("div", "rs-ln" + (hl ? " is-hl" : ""));
    ln.append(el("span", "rs-n", i + 1), el("span", "rs-lc", str(c && c.l, 120)));
    code.append(ln);
    if (c && c.tip) code.append(el("div", "rs-tip" + (hl ? " is-hl" : ""), str(c.tip, 120)));
  });
  stage.append(tr, code);
  var wrap = el("div", "rs-trace-wrap");
  var bar = el("div", "rs-stepbar");
  var prev = el("button", "rs-btn is-soft", "‹ " + tx.prev);
  var next = el("button", "rs-btn is-dark", tx.next + " ›");
  prev.type = next.type = "button";
  prev.disabled = cur <= 1;
  next.disabled = cur >= total;
  var dots = el("div", "rs-dots");
  dots.append(el("span", "", tx.step.replace("{a}", cur).replace("{b}", total)));
  for (var i = 0; i < total; i++) dots.append(el("i", i + 1 === cur ? "on" : ""));
  bar.append(prev, next, dots);
  var go = function (d) {
    steps[key] = Math.min(total, Math.max(1, cur + d));
    var fresh = vTrace(v, key, tx);
    wrap.replaceWith(fresh);
  };
  prev.addEventListener("click", function () {
    go(-1);
  });
  next.addEventListener("click", function () {
    go(1);
  });
  wrap.append(stage, bar);
  return wrap;
}

function vsSide(o, ok) {
  var box = el("div", "rs-opt " + (ok ? "is-ok" : "is-bad"));
  var h = el("h5");
  h.append(el("i", "", ok ? "✓" : "✗"), document.createTextNode(str(o.title, 80)));
  box.append(h);
  if (o.code) box.append(el("code", "rs-cd", str(o.code, 120)));
  list(o.lines, 6).forEach(function (l) {
    box.append(el("code", "rs-cd", str(l, 120)));
  });
  if (list(o.rows).length) box.append(table(o.cols, o.rows, ok ? "is-g" : "is-r"));
  if (o.why) box.append(rich(el("p", "rs-why"), o.why));
  return box;
}
function vVs(v) {
  var box = el("div", "rs-vs");
  if (v.before) {
    box.append(el("span", "rs-tag", str(v.before.label, 80)));
    box.append(table(v.before.cols, v.before.rows));
  }
  var cmp = el("div", "rs-cmp");
  cmp.append(vsSide(v.ok || {}, true), vsSide(v.bad || {}, false));
  box.append(cmp);
  return box;
}

function visual(v, key, tx) {
  if (!v || typeof v !== "object") return null;
  if (v.type === "fiche") {
    var f = el("div", "rs-fiche");
    list(v.cols, 6).forEach(function (c, i) {
      var cell = el("div");
      cell.append(el("small", "", str(c, 30)), document.createTextNode(str(list(v.row, 6)[i], 40)));
      f.append(cell);
    });
    var row = el("div", "rs-row");
    row.append(f);
    if (v.note) row.append(el("div", "rs-note", "← " + str(v.note, 80)));
    return row;
  }
  if (v.type === "two") {
    var two = el("div", "rs-two");
    [v.left, v.right].forEach(function (s, i) {
      if (i === 1) two.append(el("div", "rs-mid", str(v.mid, 4) || "⇄"));
      var p = el("div", "rs-pan");
      p.append(el("h6", "", str(s && s.title, 60)));
      list(s && s.lines, 6).forEach(function (l) {
        p.append(el("code", "rs-cd", str(l, 120)));
      });
      if (s && list(s.cols).length) p.append(table(s.cols, s.rows));
      two.append(p);
    });
    return two;
  }
  if (v.type === "trace") return vTrace(v, key, tx);
  if (v.type === "vs") return vVs(v);
  if (v.type === "pairs") {
    var ps = el("div", "rs-pairs");
    list(v.items, 8).forEach(function (it) {
      var r = el("div", "rs-pair");
      r.append(el("span", "rs-x", "✗"), el("code", "is-bad", str(it.bad, 100)), el("span", "rs-x is-ok", "✓"), el("code", "is-ok", str(it.ok, 100)));
      if (it.note) r.append(el("small", "", str(it.note, 120)));
      ps.append(r);
    });
    return ps;
  }
  if (v.type === "steps") {
    var ol = el("ol", "rs-steps");
    list(v.items, 8).forEach(function (it, i) {
      var li = el("li");
      li.append(el("b", "", i + 1), document.createTextNode(str(it.fr, 160)));
      if (it.ar) {
        var a = el("em", "", str(it.ar, 160));
        a.dir = "rtl";
        li.append(a);
      }
      ol.append(li);
    });
    return ol;
  }
  return null;
}

/* opts: { lang: "fr"|"ar", onFull(index) } — index = position of the matching section in the full lesson, or -1 */
export function renderResume(ch, data, opts) {
  opts = opts || {};
  var lang = opts.lang === "ar" ? "ar" : "fr";
  var tx = L[lang];
  var root = el("div", "rs-root");
  var sum = list(data.summary, 5);
  if (sum.length) {
    var box = el("section", "rs-sum");
    box.append(el("small", "", tx.kicker));
    var h = el("h2", "", L.fr.title);
    h.append(el("em", "", L.ar.title));
    h.lastChild.dir = "rtl";
    box.append(h);
    var ol = el("ol");
    sum.forEach(function (p, i) {
      var li = el("li");
      li.append(el("b", "rs-n", i + 1), rich(el("span", "", ""), str(p && p.fr, 200)));
      if (p && p.ar) {
        var a = el("em", "", str(p.ar, 200));
        a.dir = "rtl";
        li.append(a);
      }
      ol.append(li);
    });
    box.append(ol);
    root.append(box);
  }
  var secs = list(data.sections, 20);
  secs.forEach(function (s, i) {
    if (!s || typeof s !== "object") return;
    var tone = TONES[s.tone] ? s.tone : "blue";
    var card = el("section", "rs-card t-" + tone);
    var hd = el("div", "rs-hd");
    var tt = el("div");
    tt.append(el("b", "", str(s.title, 80)));
    if (s.title_ar) {
      var em = el("em", "", str(s.title_ar, 80));
      em.dir = "rtl";
      tt.append(em);
    }
    hd.append(svgIcon(s.icon), tt);
    card.append(hd);
    if (s.fr) card.append(rich(el("p", "rs-say"), s.fr));
    if (s.ar) {
      var ar = rich(el("p", "rs-ar"), s.ar);
      ar.dir = "rtl";
      card.append(ar);
    }
    var vis = visual(s.visual, ch.id + "#" + i, tx);
    if (vis) card.append(vis);
    var kw = list(s.kw, 8);
    if (kw.length) {
      var kws = el("div", "rs-kw");
      kw.forEach(function (k) {
        var chip = el("span");
        chip.append(el("b", "", str(list(k)[0], 40)), el("i", "", str(list(k)[1], 40)));
        kws.append(chip);
      });
      card.append(kws);
    }
    if (typeof opts.onFull === "function" && s.full) {
      var ft = el("div", "rs-foot");
      var fb = el("button", "rs-more", tx.full + " ⌄");
      fb.type = "button";
      fb.addEventListener("click", function () {
        opts.onFull(String(s.full));
      });
      ft.append(fb);
      card.append(ft);
    }
    root.append(card);
  });
  return root;
}
