/* Admin: the "Data" tab. Everything that was uploaded, split by kind (chapitres, séries, devoirs, quiz, test de placement).
   For each item: see it on the site, edit the simple things (titles, order, published, statements, hints, solutions, quiz questions),
   replace it by a new .json file, download it as .json, hide / publish it, delete it.
   Storage (same as the uploader): chapters/{id}, chapters/{id}/exercises/{exId}, chapters/{id}/exercises/{exId}/private/solution, tests/placement. */
import { TABLE_KINDS, extractRows, tableCols, emptyAnswers, tableNode } from "./qtable.js?v=2";

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}
function btn(label, cls, fn) {
  var b = el("button", "an-btn" + (cls ? " " + cls : ""), label);
  b.type = "button";
  if (fn) b.addEventListener("click", fn);
  return b;
}
function when(ts) {
  var ms = ts && ts.toMillis ? ts.toMillis() : Number(ts) || 0;
  return ms ? new Date(ms).toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
}
function download(name, obj) {
  var blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 2000);
}
function pickJson() {
  return new Promise(function (ok) {
    var inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "application/json,.json";
    inp.addEventListener("change", async function () {
      var f = inp.files && inp.files[0];
      if (!f) return ok(null);
      try {
        ok({ name: f.name, data: JSON.parse(await f.text()) });
      } catch (e) {
        ok({ name: f.name, error: "ce fichier n’est pas un JSON valide" });
      }
    });
    inp.click();
  });
}
function clean(o) {
  // drop empty values so the downloaded file stays readable
  if (Array.isArray(o)) return o.map(clean);
  if (o && typeof o === "object" && !(o.toMillis || o.seconds !== undefined)) {
    var out = {};
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return;
      out[k] = clean(v);
    });
    return out;
  }
  return o;
}


function field(label, node, hint) {
  var w = el("label", "dt-f");
  w.append(el("span", "dt-fl", label), node);
  if (hint) w.append(el("small", "", hint));
  return w;
}
function input(value, type) {
  var i = el("input", "dt-in");
  i.type = type || "text";
  if (type === "number") i.step = "any";
  i.value = value === undefined || value === null ? "" : value;
  return i;
}
function area(value, rows) {
  var a = el("textarea", "dt-in dt-ta");
  a.rows = rows || 4;
  a.value = value || "";
  return a;
}


/* ---------- a small markdown reader for the preview (text is escaped first) ---------- */
function escHtml(t) {
  return String(t).replace(/[&<>"]/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
  });
}
function inlineMd(t) {
  return escHtml(t)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
}
function mdLite(text) {
  var box = el("div", "dt-md");
  var lines = String(text || "").split("\n");
  var html = [];
  var i = 0;
  while (i < lines.length) {
    var ln = lines[i];
    var fence = /^```\s*(\S*)/.exec(ln);
    if (fence) {
      var code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      html.push('<pre class="dt-code"><code>' + escHtml(code.join("\n")) + "</code></pre>");
      continue;
    }
    if (/^\s*\|/.test(ln)) {
      var rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      var cells = rows
        .filter(function (r) {
          return !/^\s*\|[\s:|-]+\|?\s*$/.test(r);
        })
        .map(function (r) {
          return r.replace(/^\s*\||\|\s*$/g, "").split("|");
        });
      html.push(
        "<table>" +
          cells
            .map(function (r, k) {
              return "<tr>" + r.map(function (c) { return (k ? "<td>" : "<th>") + inlineMd(c.trim()) + (k ? "</td>" : "</th>"); }).join("") + "</tr>";
            })
            .join("") +
          "</table>"
      );
      continue;
    }
    var h = /^(#{1,4})\s+(.*)$/.exec(ln);
    if (h) {
      html.push("<h" + (h[1].length + 2) + ">" + inlineMd(h[2]) + "</h" + (h[1].length + 2) + ">");
      i++;
      continue;
    }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(ln)) {
      var items = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
      html.push("<ul>" + items.map(function (x) { return "<li>" + inlineMd(x) + "</li>"; }).join("") + "</ul>");
      continue;
    }
    if (!ln.trim()) {
      i++;
      continue;
    }
    var center = /^\[\[center\]\]\s*/.test(ln);
    html.push("<p" + (center ? ' style="text-align:center"' : "") + ">" + inlineMd(ln.replace(/^\[\[center\]\]\s*/, "")) + "</p>");
    i++;
  }
  box.innerHTML = html.join(""); // everything above is escaped
  return box;
}

/* ---------- answer fields of a theory exercise: types, editing, preview ---------- */
var Q_TYPES = [
  ["select", "Liste déroulante"],
  ["radio", "Un seul choix (boutons)"],
  ["multi", "Cases à cocher"],
  ["tf", "Vrai / Faux"],
  ["text", "Réponse courte (texte)"],
  ["code", "Éditeur de code"],
  ["table", "Tableau (colonnes au choix)"],
  ["grid", "Tableau à cocher (simple)"],
];
function lines(v) {
  return String(v || "")
    .split("\n")
    .map(function (x) {
      return x.trim();
    })
    .filter(Boolean);
}
// the question as the student sees it; showAnswer marks the right answer
var PV_META = { lang: "algo", subject: "prog" }; // language / subject of the exercise being previewed (for the editor)
function previewQuestion(q, n, ans, showAnswer) {
  var row = el("div", "dv-q");
  var head = el("h4", "dv-q-h");
  head.append(el("span", "dv-q-n", "Q" + n), el("span", "dv-q-l", q.label || "(sans intitulé)"));
  var tl = Q_TYPES.filter(function (t) {
    return t[0] === q.type;
  })[0];
  if (tl) head.append(el("span", "dv-q-type", tl[1]));
  row.append(head);
  var opts = q.options || [];
  var has = ans !== undefined && ans !== null && ans !== "";
  if (q.type === "select") {
    var sel = el("select", "dv-select");
    sel.append(el("option", "", "Choisis une réponse…"));
    opts.forEach(function (o) {
      sel.append(el("option", "", o));
    });
    if (showAnswer && has) sel.selectedIndex = Number(ans) + 1;
    row.append(sel);
  } else if (q.type === "radio" || q.type === "multi") {
    var list = el("div", "dv-opts");
    var good = q.type === "multi" ? (Array.isArray(ans) ? ans : has ? [ans] : []) : has ? [Number(ans)] : [];
    opts.forEach(function (o, k) {
      var b = el("div", "dv-opt" + (showAnswer && good.indexOf(k) >= 0 ? " is-on" : ""));
      b.append(el("span", q.type === "multi" ? "dv-cb" : "dv-rd"), el("span", "dv-opt-t", o));
      list.append(b);
    });
    row.append(list);
  } else if (q.type === "table") {
    var tvals = showAnswer && Array.isArray(ans) ? ans.slice() : [];
    row.append(tableNode(q, tvals, function () {}, {}));
  } else if (q.type === "grid") {
    var grid = el("div", "dv-grid");
    (q.rows || []).forEach(function (rt, ri) {
      var gr = el("div", "dv-gr-row");
      gr.append(el("span", "dv-gr-n", String(ri + 1)), el("span", "dv-gr-t", rt));
      var cells = el("div", "dv-gr-cells");
      (q.cols || []).forEach(function (cn, ci) {
        cells.append(el("span", "dv-gr-c" + (showAnswer && Array.isArray(ans) && Number(ans[ri]) === ci ? " is-on" : ""), cn));
      });
      gr.append(cells);
      grid.append(gr);
    });
    row.append(grid);
  } else if (q.type === "tf") {
    var tfb = el("div", "dv-tf");
    tfb.append(el("span", "dv-tf-b" + (showAnswer && ans === true ? " is-on" : ""), "Vrai"), el("span", "dv-tf-b" + (showAnswer && ans === false ? " is-on" : ""), "Faux"));
    row.append(tfb);
  } else {
    var isCode = q.type === "code";
    if (isCode) {
      // the real editor of the site (same code window), loaded on demand
      var host = el("div", "dt-editor-host");
      host.append(el("p", "up-hint", "Chargement de l’éditeur…"));
      import("./chapters.js?v=195")
        .then(function (m) {
          host.textContent = "";
          var w = m.Chapters.previewEditor(PV_META.lang, PV_META.subject, "Ta réponse…");
          if (showAnswer && has) {
            var ta = w.querySelector("textarea");
            if (ta) {
              ta.value = String(ans);
              ta.dispatchEvent(new Event("input"));
            }
          }
          host.append(w);
        })
        .catch(function (e) {
          console.warn(e);
          host.textContent = "";
          host.append(el("p", "up-hint", "Éditeur indisponible dans l’aperçu."));
        });
      row.append(host);
      return row;
    }
    var inp = el(isCode ? "textarea" : "input", isCode ? "dv-code" : "dv-input");
    inp.placeholder = "Tape ta réponse…";
    inp.readOnly = true;
    if (isCode) inp.rows = 4;
    if (showAnswer && has) inp.value = Array.isArray(ans) ? ans.join("  |  ") : String(ans);
    row.append(inp);
  }
  return row;
}

// a correction written "1) … 2) …" is cut per question (same rule as the site); returns null when it is not
function splitSol(text) {
  var intro = [];
  var qs = [];
  var cur = null;
  var fence = false;
  String(text || "")
    .split("\n")
    .forEach(function (line) {
      if (/^\s*```/.test(line)) fence = !fence;
      var m = !fence ? /^\s*(?:\*\*)?(\d+)\)(?:\*\*)?\s+(.*)$/.exec(line) : null;
      if (m && Number(m[1]) === qs.length + 1) {
        cur = { n: qs.length + 1, lines: [m[2]] };
        qs.push(cur);
        return;
      }
      (cur ? cur.lines : intro).push(line);
    });
  if (qs.length < 2) return null;
  return {
    intro: intro.join("\n").trim(),
    parts: qs.map(function (q) {
      return q.lines.join("\n").trim();
    }),
  };
}
// the correction of one exercise: one box per question when it has some (same look as on the site), else one text
function solutionEditor(text) {
  var sp = splitSol(text);
  var root = el("div", "dt-sol");
  if (!sp) {
    var one = area(text || "", 8);
    root.append(one);
    return { node: root, get: function () { return one.value; } };
  }
  var intro = area(sp.intro, 3);
  var boxes = sp.parts.map(function (ptxt, i) {
    var card = el("div", "dt-sol-q");
    card.append(el("span", "dt-sol-qn", "Q" + (i + 1)));
    var ta = area(ptxt, 5);
    card.append(ta);
    root.append(card);
    return ta;
  });
  root.prepend(field("Introduction de la correction (facultatif)", intro));
  return {
    node: root,
    get: function () {
      var out = [];
      if (intro.value.trim()) out.push(intro.value.trim());
      boxes.forEach(function (b, i) {
        out.push(i + 1 + ") " + b.value.trim());
      });
      return out.join("\n\n");
    },
  };
}

// the finished files of a practical paper (shown as tabs on the site) + which lines answer which question
function filesEditor(files, links, nQ, opt) {
  opt = opt || {};
  var lastSel = null; // lines selected in the code: { file, from, to }
  var selBar = el("div", "dt-fsel", "Sélectionne des lignes dans le code, puis « Lier la sélection » sur un point.");
  var root = el("div", "dt-files");
  var fl = (Array.isArray(files) ? files : []).map(function (f) { return { name: String(f.name || ""), code: String(f.code || "") }; });
  var lk = [];
  for (var i = 0; i < Math.max(nQ, (links || []).length); i++) lk.push(links && links[i] ? { file: String(links[i].file || ""), from: links[i].from || "", to: links[i].to || "" } : { file: "", from: "", to: "" });
  var cur = 0;
  var tabs = el("div", "dt-ftabs");
  var edit = el("div", "dt-fedit");
  var linkBox = el("div", "dt-flinks");
  function names() { return fl.map(function (f) { return f.name; }); }
  function drawLinks() {
    linkBox.textContent = "";
    if (!lk.length) return;
    linkBox.append(el("div", "dt-fl", "Quelle partie du fichier répond à chaque question ? (lignes de … à …)"));
    lk.forEach(function (l, qi) {
      var row = el("div", "dt-flink");
      row.append(el("span", "dt-sol-qn", "Q" + (qi + 1)));
      var sel = el("select", "dt-in");
      var o0 = el("option", "", "— aucun lien —"); o0.value = ""; sel.append(o0);
      names().forEach(function (n) { var o = el("option", "", n); o.value = n; sel.append(o); });
      sel.value = names().indexOf(l.file) >= 0 ? l.file : "";
      var a = el("input", "dt-in"); a.type = "number"; a.min = 1; a.placeholder = "de"; a.value = l.from;
      var b = el("input", "dt-in"); b.type = "number"; b.min = 1; b.placeholder = "à"; b.value = l.to;
      sel.addEventListener("change", function () { l.file = sel.value; });
      a.addEventListener("input", function () { l.from = a.value; });
      b.addEventListener("input", function () { l.to = b.value; });
      row.append(sel, a, b);
      linkBox.append(row);
    });
  }
  function draw() {
    tabs.textContent = "";
    fl.forEach(function (f, i) {
      var t = el("button", "dt-ftab" + (i === cur ? " is-on" : ""), f.name || "sans nom");
      t.type = "button";
      t.addEventListener("click", function () { cur = i; draw(); });
      tabs.append(t);
    });
    var add = el("button", "dt-ftab dt-fadd", "+ Fichier");
    add.type = "button";
    add.addEventListener("click", function () {
      var n = prompt("Nom du fichier (ex. Evaluation.py)", "");
      if (!n || !n.trim()) return;
      fl.push({ name: n.trim().slice(0, 80), code: "" });
      cur = fl.length - 1;
      draw();
    });
    var imp = el("button", "dt-ftab dt-fadd", "Importer…");
    imp.type = "button";
    var inp = el("input"); inp.type = "file"; inp.accept = ".py,.ui,.txt,.html,.css,.js,.php,.sql"; inp.multiple = true; inp.style.display = "none";
    imp.addEventListener("click", function () { inp.click(); });
    inp.addEventListener("change", function () {
      var arr = Array.prototype.slice.call(inp.files || []);
      Promise.all(arr.map(function (f) { return f.text().then(function (t) { return { name: f.name.slice(0, 80), code: t }; }); })).then(function (r) {
        r.forEach(function (x) { var ex = fl.filter(function (f) { return f.name === x.name; })[0]; if (ex) ex.code = x.code; else fl.push(x); });
        cur = Math.max(0, fl.length - 1);
        draw();
      });
    });
    tabs.append(add, imp, inp);
    edit.textContent = "";
    var f = fl[cur];
    if (f) {
      var nm = el("input", "dt-in"); nm.value = f.name;
      nm.addEventListener("input", function () { f.name = nm.value; });
      nm.addEventListener("change", function () { draw(); });
      var ta = area(f.code, 14);
      ta.spellcheck = false;
      ta.style.fontFamily = "ui-monospace,Menlo,Consolas,monospace";
      ta.addEventListener("input", function () { f.code = ta.value; });
      var seeSel = function () {
        var a = ta.selectionStart, b = ta.selectionEnd;
        var from = ta.value.slice(0, a).split("\n").length;
        var to = ta.value.slice(0, Math.max(a, b - (b > a && ta.value[b - 1] === "\n" ? 1 : 0))).split("\n").length;
        lastSel = { file: f.name, from: from, to: Math.max(from, to) };
        selBar.textContent = "Sélection : " + f.name + " · " + (to > from ? "lignes " + from + "–" + to : "ligne " + from);
      };
      ["mouseup", "keyup", "select"].forEach(function (ev) { ta.addEventListener(ev, seeSel); });
      var del = el("button", "dt-btn", "Supprimer ce fichier");
      del.type = "button";
      del.addEventListener("click", function () {
        if (!confirm("Supprimer " + (f.name || "ce fichier") + " ?")) return;
        fl.splice(cur, 1); cur = 0; draw();
      });
      edit.append(field("Nom du fichier", nm), ta, selBar, del);
    } else edit.append(el("div", "dt-fl", "Aucun fichier : la correction s’affiche en texte, comme avant."));
    drawLinks();
  }
  draw();
  root.append(tabs, edit);
  if (!opt.shared) root.append(linkBox);
  return {
    node: root,
    names: names,
    selection: function () { return lastSel; },
    list: function () { return fl.filter(function (f) { return f.name.trim(); }).map(function (f) { return { name: f.name.trim().slice(0, 80), code: f.code }; }); },
    get: function () {
      var files = fl.filter(function (f) { return f.name.trim(); }).map(function (f) { return { name: f.name.trim().slice(0, 80), code: f.code }; });
      var ok = names();
      var links = lk.map(function (l) {
        var from = Math.floor(Number(l.from)), to = Math.floor(Number(l.to));
        if (!l.file || ok.indexOf(l.file) < 0 || !(from >= 1)) return null;
        return { file: l.file, from: from, to: to >= from ? to : from };
      });
      return { files: files, links: links };
    },
  };
}

// the right-answer control that fits a question type (it.ans is the answer: index, [indexes], true/false, text(s), [index per row])
function answerControl(it, onChange) {
  var q = it.q;
  var box = el("div", "dt-ans");
  if (q.type === "select" || q.type === "radio") {
    var sa = el("select", "dt-in");
    var n0 = el("option", "", "— pas de correction automatique —");
    n0.value = "";
    sa.append(n0);
    (q.options || []).forEach(function (o, k) {
      var op = el("option", "", o || "(vide)");
      op.value = String(k);
      sa.append(op);
    });
    sa.value = it.ans === undefined || it.ans === null ? "" : String(it.ans);
    sa.addEventListener("change", function () {
      it.ans = sa.value === "" ? undefined : Number(sa.value);
      onChange();
    });
    box.append(field("Bonne réponse", sa));
  } else if (q.type === "multi") {
    var cur = Array.isArray(it.ans) ? it.ans.slice() : [];
    var wrap = el("div", "dt-multi");
    (q.options || []).forEach(function (o, k) {
      var l = el("label", "dt-chk");
      var c = el("input");
      c.type = "checkbox";
      c.checked = cur.indexOf(k) >= 0;
      c.addEventListener("change", function () {
        cur = cur.filter(function (x) {
          return x !== k;
        });
        if (c.checked) cur.push(k);
        cur.sort();
        it.ans = cur.length ? cur.slice() : undefined;
        onChange();
      });
      l.append(c, el("span", "", o || "(vide)"));
      wrap.append(l);
    });
    box.append(field("Bonnes réponses (cocher toutes les bonnes)", wrap));
  } else if (q.type === "tf") {
    var st = el("select", "dt-in");
    [["", "— pas de correction automatique —"], ["true", "Vrai"], ["false", "Faux"]].forEach(function (p) {
      var op = el("option", "", p[1]);
      op.value = p[0];
      st.append(op);
    });
    st.value = it.ans === true ? "true" : it.ans === false ? "false" : "";
    st.addEventListener("change", function () {
      it.ans = st.value === "" ? undefined : st.value === "true";
      onChange();
    });
    box.append(field("Bonne réponse", st));
  } else if (q.type === "text") {
    var tt = area(Array.isArray(it.ans) ? it.ans.join("\n") : it.ans || "", 3);
    tt.addEventListener("input", function () {
      var l2 = lines(tt.value);
      it.ans = l2.length ? (l2.length === 1 ? l2[0] : l2) : undefined;
      onChange();
    });
    box.append(field("Réponses acceptées (une par ligne ; majuscules et espaces ignorés)", tt));
  } else if (q.type === "table") {
    var nCells = (q.rows || []).length * tableCols(q).length;
    var tv = Array.isArray(it.ans) && it.ans.length === nCells ? it.ans.slice() : emptyAnswers(q);
    box.append(
      el("div", "dt-fl", "Bonne réponse de chaque case (une case texte vide n’est pas corrigée ; « a | b » = deux réponses acceptées)"),
      tableNode(q, tv, function () {
        it.ans = tv.slice();
        onChange();
      }, {})
    );
  } else if (q.type === "grid") {
    var cur2 = Array.isArray(it.ans) ? it.ans.slice() : [];
    var gw = el("div", "dt-multi");
    (q.rows || []).forEach(function (rt, ri) {
      var sr = el("select", "dt-in");
      var z = el("option", "", "—");
      z.value = "";
      sr.append(z);
      (q.cols || []).forEach(function (cn, ci) {
        var op = el("option", "", cn);
        op.value = String(ci);
        sr.append(op);
      });
      sr.value = cur2[ri] === undefined || cur2[ri] === null ? "" : String(cur2[ri]);
      sr.addEventListener("change", function () {
        cur2[ri] = sr.value === "" ? null : Number(sr.value);
        var done = (q.rows || []).every(function (_, x) {
          return cur2[x] !== undefined && cur2[x] !== null;
        });
        it.ans = done ? cur2.slice(0, (q.rows || []).length) : undefined;
        onChange();
      });
      var l3 = el("label", "dt-f");
      l3.append(el("span", "dt-fl", ri + 1 + ". " + (rt || "")), sr);
      gw.append(l3);
    });
    box.append(el("div", "dt-fl", "Bonne réponse de chaque ligne"), gw);
  } else {
    box.append(el("p", "up-hint", "Une zone de code n’est pas corrigée automatiquement : l’élève la compare à la correction."));
  }
  return box;
}


// editor of a "Tableau" field: the lines (typed by hand or read from the statement) and its typed columns
function tableEditor(q, statement, onChange, onShape) {
  var box = el("div", "qte");
  if (!Array.isArray(q.rows)) q.rows = [];
  if (!q.rows.length && q.rowsFrom === "statement") q.rows = extractRows(statement);
  if (!q.rows.length) q.rows = ["", ""];
  var shape = function () {
    onShape();
    onChange();
  };
  // first column: the statement of each line
  var hd = input(q.rowHeader || "Énoncé");
  hd.addEventListener("input", function () {
    q.rowHeader = hd.value;
    onChange();
  });
  box.append(field("Titre de la 1re colonne (l’énoncé de chaque ligne)", hd));

  /* lines */
  var rowsBox = el("div", "qte-rows");
  var src = el("select", "dt-in");
  [["manual", "À la main (je choisis le nombre)"], ["statement", "Depuis l’énoncé du tableau : - (a) … - (b) …"]].forEach(function (p) {
    var o = el("option", "", p[1]);
    o.value = p[0];
    src.append(o);
  });
  src.value = q.rowsFrom === "statement" ? "statement" : "manual";
  var nIn = input(String((q.rows || []).length), "number");
  nIn.min = "1";
  nIn.max = "30";
  var reread = btn("Relire l’énoncé", "", function () {
    var got = extractRows(statement);
    if (!got.length) {
      hint.textContent = "Aucune ligne trouvée dans l’énoncé (écris-les sous la forme « - (a) … » une par ligne).";
      return;
    }
    q.rows = got;
    hint.textContent = got.length + " lignes lues dans l’énoncé.";
    nIn.value = String(got.length);
    paintRows();
    shape();
  });
  var hint = el("p", "up-hint", "");
  var srcRow = el("div", "qte-src");
  srcRow.append(field("Lignes du tableau", src), field("Nombre de lignes", nIn), reread);
  var syncMode = function () {
    var st = src.value === "statement";
    nIn.disabled = st;
    reread.hidden = !st;
  };
  src.addEventListener("change", function () {
    q.rowsFrom = src.value;
    syncMode();
    if (src.value === "statement") reread.click();
    else onChange();
  });
  nIn.addEventListener("change", function () {
    var n = Math.max(1, Math.min(30, Math.round(Number(nIn.value)) || 1));
    nIn.value = String(n);
    while (q.rows.length < n) q.rows.push("");
    q.rows.length = n;
    paintRows();
    shape();
  });
  function paintRows() {
    rowsBox.textContent = "";
    q.rows.forEach(function (r, i) {
      var line = el("div", "qte-row");
      var t = input(r);
      t.placeholder = "Texte de la ligne " + (i + 1);
      t.addEventListener("input", function () {
        q.rows[i] = t.value;
        onChange();
      });
      line.append(el("span", "dv-gr-n", String(i + 1)), t);
      rowsBox.append(line);
    });
  }
  box.append(srcRow, hint, rowsBox);
  syncMode();
  paintRows();

  /* typed columns */
  var colsBox = el("div", "qte-cols");
  function paintCols() {
    colsBox.textContent = "";
    q.cols.forEach(function (c, i) {
      var card = el("div", "qte-col");
      var lab = input(c.label || "");
      lab.placeholder = "Titre de la colonne " + (i + 2);
      lab.addEventListener("input", function () {
        c.label = lab.value;
        onChange();
      });
      var kind = el("select", "dt-in");
      TABLE_KINDS.forEach(function (k) {
        var o = el("option", "", k[1]);
        o.value = k[0];
        kind.append(o);
      });
      kind.value = c.kind || "text";
      kind.addEventListener("change", function () {
        c.kind = kind.value;
        if (c.kind === "select" && !(c.options || []).length) c.options = ["", ""];
        paintCols();
        shape();
      });
      var rm = el("button", "dt-mini is-danger", "✕");
      rm.type = "button";
      rm.title = "Supprimer cette colonne";
      rm.disabled = q.cols.length <= 1;
      rm.addEventListener("click", function () {
        q.cols.splice(i, 1);
        paintCols();
        shape();
      });
      card.append(lab, kind, rm);
      if (c.kind === "select") {
        var ta = area((c.options || []).join("\n"), 3);
        ta.placeholder = "Un choix par ligne";
        ta.addEventListener("input", function () {
          c.options = lines(ta.value);
          onChange();
        });
        card.append(ta);
      }
      colsBox.append(card);
    });
  }
  paintCols();
  var addCol = btn("+ Ajouter une colonne", "", function () {
    q.cols.push({ label: "", kind: "check" });
    paintCols();
    shape();
  });
  box.append(el("div", "dt-fl", "Autres colonnes : un titre et un type de réponse pour chacune"), colsBox, addCol);
  return box;
}

// editor for the "questions" of one exercise, in two views:
//   .structure  (tab Sujet / Exercices): which fields the student gets, their style and choices
//   .answers    (tab Correction): the right answers; call refreshAnswers() when it is shown
// get() returns { questions, answers, problem }
var CODE_VERB = /^(?:(?:\d+|[a-z])[.)]\s*)?(écrivez|ecrivez|écris|ecris|écrire|ecrire|développez|developpez|développer|developper|complétez|completez|compléter|completer|traduisez|traduire|implémentez|implementez|implémenter|implementer|programmez|programmer|codez|coder|réécrivez|reecrivez|réécrire|reecrire|rédigez|redigez|rédiger|rediger|corrigez|corriger|proposez|proposer)\b/i;
var CODE_OBJECT = /(fonction|proc[eé]dure|module|algorithme|version|programme|\bcode\b|lignes?\b|boucle|instruction|python|\bdef\b|correction|\b[A-Za-z_][A-Za-z_0-9]*\s*\()/i;
function asksForCode(text) {
  var t = String(text || "").replace(/```[\s\S]*?```/g, "\n");
  return t.split(/(?:[.?!:;]\s+|\n)+/).some(function (piece) {
    piece = piece.trim();
    return CODE_VERB.test(piece) && CODE_OBJECT.test(piece);
  });
}
// the answer places the site already builds by itself from the statement ("1) … 2) …"): shown here so they can be edited too
function autoQuestions(statement, lang) {
  var sp = splitSol(statement);
  var oneLine = function (t) {
    return String(t || "").replace(/```[\s\S]*?```/g, " ").replace(/\*\*/g, "").replace(/`/g, "").replace(/\s+/g, " ").trim().slice(0, 140);
  };
  if (sp) {
    var introCode = asksForCode(sp.intro);
    return sp.parts.map(function (t, i) {
      var code = asksForCode(t) || (introCode && !/\|[ \t]*\|[ \t]*(\n|$)/.test(t));
      return { id: "q" + (i + 1), type: code ? "code" : "text", label: oneLine(t) };
    });
  }
  return [{ id: "q1", type: asksForCode(statement) ? "code" : "text", label: "" }];
}
function questionEditor(questions, answers, statement, meta) {
  var pq = function (q, n, a, sh) {
    PV_META = meta || PV_META;
    return previewQuestion(q, n, a, sh);
  };
  var given = Array.isArray(questions) ? questions : [];
  var isAuto = !given.length;
  var src = isAuto ? autoQuestions(statement) : given;
  var items = src.map(function (q) {
    return { q: JSON.parse(JSON.stringify(q)), ans: answers && answers[q.id] !== undefined ? JSON.parse(JSON.stringify(answers[q.id])) : undefined };
  });
  var sig = function () {
    return JSON.stringify(
      items.map(function (x) {
        return { q: x.q, ans: x.ans };
      })
    );
  };
  var snap = sig();
  var OPT = ["select", "radio", "multi"];
  var structure = el("div", "dt-qe");
  var sHead = el("div", "dt-qe-h");
  sHead.append(el("b", "", "Champs de réponse (ce que l’élève remplit)"));
  var sList = el("div", "dt-qe-list");
  var add = btn("+ Ajouter un champ", "", function () {
    var n = 1;
    var ids = items.map(function (x) {
      return x.q.id;
    });
    while (ids.indexOf("q" + n) >= 0) n++;
    items.push({ q: { id: "q" + n, type: "radio", label: "", options: ["", ""] }, ans: undefined });
    paintStruct();
  });
  if (isAuto) structure.append(el("p", "up-hint dt-auto", "Champs détectés automatiquement à partir de l’énoncé (ce que l’élève voit déjà sur le site). Modifie-les ici pour les enregistrer ; tant que tu n’y touches pas, rien ne change."));
  structure.append(sHead, sList, add);
  var answersRoot = el("div", "dt-qe");

  function typeName(t) {
    return (Q_TYPES.filter(function (x) {
      return x[0] === t;
    })[0] || [0, t])[1];
  }
  function paintStruct() {
    sList.textContent = "";
    if (!items.length) sList.append(el("p", "up-hint", "Aucun champ : l’élève voit seulement l’énoncé (et sa zone de réponse libre). Ajoute un champ pour lui donner un QCM, une liste, un tableau à cocher, un texte court…"));
    items.forEach(function (it, idx) {
      var q = it.q;
      var box = el("details", "dt-q");
      box.open = it.open !== false;
      box.addEventListener("toggle", function () {
        it.open = box.open;
      });
      var sum = el("summary", "", "Q" + (idx + 1) + " · " + typeName(q.type) + (q.label ? " · " + q.label.slice(0, 50) : ""));
      var tools = el("span", "dt-q-tools");
      [["↑", -1], ["↓", 1]].forEach(function (d) {
        var b = el("button", "dt-mini", d[0]);
        b.type = "button";
        b.title = d[1] < 0 ? "Monter" : "Descendre";
        b.addEventListener("click", function (e) {
          e.preventDefault();
          var to = idx + d[1];
          if (to < 0 || to >= items.length) return;
          items.splice(to, 0, items.splice(idx, 1)[0]);
          paintStruct();
        });
        tools.append(b);
      });
      var rm = el("button", "dt-mini is-danger", "✕");
      rm.type = "button";
      rm.title = "Supprimer ce champ";
      rm.addEventListener("click", function (e) {
        e.preventDefault();
        if (!confirm("Supprimer ce champ de réponse ?")) return;
        items.splice(idx, 1);
        paintStruct();
      });
      tools.append(rm);
      sum.append(tools);
      box.append(sum);
      var g = el("div", "dt-grid");
      var label = input(q.label);
      var type = el("select", "dt-in");
      Q_TYPES.forEach(function (t) {
        var o = el("option", "", t[1]);
        o.value = t[0];
        type.append(o);
      });
      type.value = q.type;
      g.append(field("Intitulé du champ", label), field("Style de réponse", type));
      var body = el("div", "dt-qe-body");
      var prev = el("div", "dt-qe-prev");
      box.append(g, body, el("div", "dt-fl", "Aperçu côté élève"), prev);
      function refreshPrev() {
        prev.textContent = "";
        prev.append(pq(q, idx + 1, undefined, false));
      }
      label.addEventListener("input", function () {
        q.label = label.value;
        refreshPrev();
      });
      type.addEventListener("change", function () {
        var old = q.type;
        q.type = type.value;
        if (OPT.indexOf(q.type) >= 0 && !(q.options || []).length) q.options = ["", ""];
        if (q.type === "table") {
          var okCols = Array.isArray(q.cols) && q.cols.length && typeof q.cols[0] === "object";
          q.cols = okCols ? q.cols : [{ label: "Valide", kind: "check" }, { label: "Justification", kind: "text" }];
          q.rows = Array.isArray(q.rows) && q.rows.length && okCols ? q.rows : extractRows(statement);
          q.rowsFrom = q.rows.length ? "statement" : "manual";
          if (!q.rows.length) q.rows = ["", ""];
          q.rowHeader = q.rowHeader || "Énoncé";
        }
        if (q.type === "grid") {
          q.cols = q.cols && q.cols.length && typeof q.cols[0] === "string" ? q.cols : ["Valide", "Invalide"];
          q.rows = q.rows && q.rows.length && typeof q.cols[0] === "string" ? q.rows : [""];
        }
        // the right answer stays only when it still fits the new style
        var keep = old !== q.type && OPT.indexOf(old) >= 0 && OPT.indexOf(q.type) >= 0 && old !== "multi" && q.type !== "multi";
        if (old !== q.type && !keep) it.ans = undefined;
        paintStruct();
      });
      function bodyOptions() {
        body.textContent = "";
        if (OPT.indexOf(q.type) >= 0) {
          var ta = area((q.options || []).join("\n"), 4);
          ta.addEventListener("input", function () {
            q.options = lines(ta.value);
            refreshPrev();
          });
          body.append(field("Choix (un par ligne)", ta));
        }
        if (q.type === "table")
          body.append(
            tableEditor(q, statement, refreshPrev, function () {
              it.ans = undefined; // the shape of the table changed: the old right answers no longer fit
            })
          );
        if (q.type === "grid") {
          var tc = area((q.cols || []).join("\n"), 3);
          var tr = area((q.rows || []).join("\n"), 4);
          tc.addEventListener("input", function () {
            q.cols = lines(tc.value);
            refreshPrev();
          });
          tr.addEventListener("input", function () {
            q.rows = lines(tr.value);
            refreshPrev();
          });
          var gg = el("div", "dt-grid");
          gg.append(field("Colonnes (un choix par ligne)", tc), field("Lignes du tableau (une par ligne)", tr));
          body.append(gg);
        }
        if (q.type === "code" || q.type === "text" || q.type === "tf") body.append(el("p", "up-hint", q.type === "tf" ? "Deux boutons : Vrai / Faux." : q.type === "text" ? "Une ligne de texte court, corrigée automatiquement si tu donnes les réponses acceptées (onglet Correction)." : "Une zone de code : pas de correction automatique."));
      }
      bodyOptions();
      refreshPrev();
      sList.append(box);
    });
  }

  function refreshAnswers() {
    answersRoot.textContent = "";
    var head = el("div", "dt-qe-h");
    head.append(el("b", "", "Bonnes réponses"));
    answersRoot.append(head);
    if (!items.length) {
      answersRoot.append(el("p", "up-hint", "Pas de champ de réponse pour cet exercice. Ajoute-en dans l’onglet précédent pour pouvoir donner des bonnes réponses."));
      return;
    }
    items.forEach(function (it, idx) {
      var card = el("div", "dt-q dt-q-ans");
      card.append(el("div", "dt-q-t", "Q" + (idx + 1) + " · " + typeName(it.q.type) + (it.q.label ? " · " + it.q.label.slice(0, 60) : "")));
      var prev = el("div", "dt-qe-prev");
      function refreshPrev() {
        prev.textContent = "";
        prev.append(pq(it.q, idx + 1, it.ans, true));
      }
      card.append(answerControl(it, refreshPrev), prev);
      refreshPrev();
      answersRoot.append(card);
    });
  }
  paintStruct();
  refreshAnswers();

  return {
    structure: structure,
    answers: answersRoot,
    refreshAnswers: refreshAnswers,
    get: function () {
      if (isAuto && sig() === snap) return { questions: [], answers: {}, problem: "" };
      var problem = "";
      var qs = [];
      var an = {};
      var ids = {};
      items.forEach(function (it, i) {
        var q = JSON.parse(JSON.stringify(it.q));
        var tag = "Q" + (i + 1) + " : ";
        if (!q.id || ids[q.id]) q.id = "q" + (i + 1) + "-" + Math.random().toString(36).slice(2, 5);
        ids[q.id] = true;
        if (OPT.indexOf(q.type) >= 0) {
          q.options = (q.options || []).filter(Boolean);
          if (q.options.length < 2 && !problem) problem = tag + "au moins 2 choix";
          if (it.ans !== undefined && !problem) {
            var arr = Array.isArray(it.ans) ? it.ans : [it.ans];
            if (
              arr.some(function (k) {
                return k >= q.options.length;
              })
            )
              problem = tag + "la bonne réponse ne correspond plus à un choix";
          }
        }
        if (q.type === "table") {
          var tcols = tableCols(q);
          q.cols = tcols;
          q.rows = (q.rows || []).map(function (r) {
            return String(r || "").trim();
          });
          if (!problem && (!q.rows.length || q.rows.some(function (r) { return !r; }))) problem = tag + "le tableau a besoin d’au moins 1 ligne, sans ligne vide";
          if (!problem && !tcols.length) problem = tag + "le tableau a besoin d’au moins 1 colonne en plus de l’énoncé";
          tcols.forEach(function (c) {
            c.label = String(c.label || "").trim();
            if (!c.label && !problem) problem = tag + "une colonne n’a pas de titre";
            if (c.kind === "select") {
              c.options = (c.options || []).filter(Boolean);
              if (c.options.length < 2 && !problem) problem = tag + "la colonne « " + c.label + " » (liste) a besoin d’au moins 2 choix";
            } else delete c.options;
          });
          q.rowHeader = String(q.rowHeader || "Énoncé").trim() || "Énoncé";
          if (q.rowsFrom !== "statement") q.rowsFrom = "manual";
          if (it.ans !== undefined && (!Array.isArray(it.ans) || it.ans.length !== q.rows.length * tcols.length)) it.ans = undefined;
        } else if (q.type === "grid") {
          q.cols = (q.cols || []).filter(Boolean);
          q.rows = (q.rows || []).filter(Boolean);
          if ((q.cols.length < 2 || !q.rows.length) && !problem) problem = tag + "un tableau a besoin d’au moins 2 colonnes et 1 ligne";
        } else {
          delete q.cols;
          delete q.rows;
        }
        if (q.type !== "table") {
          delete q.rowHeader;
          delete q.rowsFrom;
        }
        if (OPT.indexOf(q.type) < 0) delete q.options;
        qs.push(q);
        if (it.ans !== undefined && it.ans !== null) an[q.id] = it.ans;
      });
      return { questions: qs, answers: an, problem: problem };
    },
  };
}

// the devoir as the student reads it: sheets / paper, then each exercise with its fields, hints and correction
async function openPreview(c, readFull, openModal) {
  var d = c.d;
  var m = openModal("Aperçu · " + (d.title || c.id));
  m.body.append(el("p", "up-hint", "Rendu simplifié, tel que l’élève lit le contenu. Le rendu exact (mise en page de la feuille, figures) se vérifie sur le site une fois publié."));
  var full;
  try {
    full = await readFull(c);
  } catch (e) {
    m.body.append(el("p", "up-msg is-error", "Impossible de lire : " + (e.code || e.message)));
    return;
  }
  var head = el("div", "dt-pv-head");
  head.append(el("h3", "", d.title || c.id));
  var meta = [d.session, d.hours ? d.hours + " h" : "", d.points ? d.points + " points" : "", d.published ? "publié" : "masqué"].filter(Boolean).join(" · ");
  head.append(el("p", "up-hint", meta));
  m.body.append(head);
  if (Array.isArray(d.sheets) && d.sheets.length) {
    d.sheets.forEach(function (sh, i) {
      var page = el("div", "dt-sheet");
      page.append(el("div", "dt-sheet-n", "Feuille " + (i + 1)), mdLite(sh));
      m.body.append(page);
    });
  } else if (d.paper) {
    var pg = el("div", "dt-sheet");
    pg.append(el("div", "dt-sheet-n", "Sujet"), mdLite(d.paper));
    m.body.append(pg);
  }
  if (d.rappel) {
    var rp = el("div", "dt-sheet");
    rp.append(el("div", "dt-sheet-n", "À retenir"), mdLite(d.rappel));
    m.body.append(rp);
  }
  var showWrap = el("label", "dt-chk");
  var showCb = el("input");
  showCb.type = "checkbox";
  showCb.checked = true;
  showWrap.append(showCb, el("span", "", "Montrer les bonnes réponses"));
  m.body.append(showWrap);
  var exBox = el("div", "dt-exs");
  m.body.append(exBox);
  function paintEx() {
    exBox.textContent = "";
    full.rows.forEach(function (r, i) {
      var card = el("div", "dt-pv-ex");
      card.append(el("h4", "", (i + 1) + ". " + (r.ex.label || r.id)));
      if (r.ex.statement) card.append(mdLite(r.ex.statement));
      (r.ex.questions || []).forEach(function (q, k) {
        PV_META = { lang: r.ex.lang, subject: c.d.subject };
        card.append(previewQuestion(q, k + 1, (r.sol.answers || {})[q.id], showCb.checked));
      });
      var hs = Array.isArray(r.ex.hints) ? r.ex.hints : [];
      hs.forEach(function (h, k) {
        var hb = el("details", "dt-ex");
        hb.append(el("summary", "", k === 0 ? "Indice" : "Méthode"), mdLite(h));
        card.append(hb);
      });
      if (r.sol.text) {
        var sb = el("details", "dt-ex");
        sb.append(el("summary", "", "Correction"), mdLite(r.sol.text));
        card.append(sb);
      }
      exBox.append(card);
    });
    if (!full.rows.length) exBox.append(el("p", "up-hint", "Aucun exercice."));
  }
  showCb.addEventListener("change", paintEx);
  paintEx();
}

export function initDataAdmin(ctx) {
  var sdk = ctx.sdk;
  var db = ctx.db;
  var pane = ctx.pane;
  var KINDS = [
    ["chapter", "Chapitres"],
    ["serie", "Séries"],
    ["devoir", "Devoirs"],
    ["quiz", "Quiz"],
    ["test", "Test de placement"],
  ];
  var kind = "chapter";
  var all = []; // chapters: { id, d }
  var placement = null;
  var loaded = false;
  var q = "";
  var scope = "";
  var shown = "";

  pane.textContent = "";
  var tabs = el("div", "dt-kinds");
  tabs.setAttribute("role", "group");
  var bar = el("div", "dt-bar");
  var search = el("input", "dt-in dt-search");
  search.type = "search";
  search.placeholder = "Chercher un titre ou un identifiant";
  var scopeSel = el("select", "dt-in dt-scope");
  var shownSel = el("select", "dt-in dt-scope");
  [["", "Tous"], ["published", "Publiés"], ["hidden", "Masqués"]].forEach(function (p) {
    var o = el("option", "", p[1]);
    o.value = p[0];
    shownSel.append(o);
  });
  var reload = btn("Actualiser", "", function () {
    load(true);
  });
  // deletes EVERYTHING the current filters show (kind tab + level/subject + published/hidden + search)
  var bulk = btn("Supprimer ce filtre", "is-danger", function () {
    removeFiltered();
  });
  bar.append(search, scopeSel, shownSel, reload, bulk);
  var status = el("p", "up-msg");
  status.setAttribute("role", "status");
  var count = el("div", "up-count");
  var list = el("ul", "up-list dt-list");
  pane.append(tabs, bar, status, count, list);

  function say(text, k) {
    status.textContent = text || "";
    status.className = "up-msg" + (k ? " is-" + k : "");
  }
  function scopeOf(d) {
    return (d.level || "") + " · " + (d.subject || "");
  }
  function kindOf(d) {
    return d.kind === "serie" || d.kind === "devoir" ? d.kind : "chapter";
  }

  /* ---------- loading ---------- */
  async function load(force) {
    if (loaded && !force) return render();
    say("Chargement…");
    try {
      var snap = await sdk.getDocs(sdk.collection(db, "chapters"));
      all = snap.docs.map(function (x) {
        return { id: x.id, d: x.data() };
      });
      try {
        var p = await sdk.getDoc(sdk.doc(db, "tests", "placement"));
        placement = p.exists() ? p.data() : null;
      } catch (e) {
        placement = null;
      }
      loaded = true;
      say("");
    } catch (e) {
      console.warn(e);
      say("Impossible de lire les données (compte admin ? règles Firestore ?).", "error");
      return;
    }
    var scopes = {};
    all.forEach(function (c) {
      scopes[scopeOf(c.d)] = true;
    });
    var cur = scope;
    scopeSel.textContent = "";
    var o0 = el("option", "", "Tous les niveaux / matières");
    o0.value = "";
    scopeSel.append(o0);
    Object.keys(scopes)
      .sort()
      .forEach(function (s) {
        var o = el("option", "", s);
        o.value = s;
        scopeSel.append(o);
      });
    scopeSel.value = cur;
    render();
  }

  function renderKinds() {
    tabs.textContent = "";
    KINDS.forEach(function (k) {
      var n = 0;
      if (k[0] === "test") n = placement ? 1 : 0;
      else if (k[0] === "quiz")
        n = all.filter(function (c) {
          return Array.isArray(c.d.quiz) && c.d.quiz.length;
        }).length;
      else
        n = all.filter(function (c) {
          return kindOf(c.d) === k[0];
        }).length;
      var b = el("button", "", k[1] + " ");
      b.type = "button";
      b.setAttribute("aria-pressed", k[0] === kind ? "true" : "false");
      b.append(el("span", "dt-kn", String(n)));
      b.addEventListener("click", function () {
        kind = k[0];
        render();
      });
      tabs.append(b);
    });
  }

  function filtered() {
    var needle = q.trim().toLowerCase();
    return all
      .filter(function (c) {
        var k = kindOf(c.d);
        if (kind === "quiz") {
          if (k !== "chapter") return false;
        } else if (k !== kind) return false;
        if (scope && scopeOf(c.d) !== scope) return false;
        if (shown === "published" && !c.d.published) return false;
        if (shown === "hidden" && c.d.published) return false;
        if (needle && (c.d.title || "").toLowerCase().indexOf(needle) < 0 && c.id.toLowerCase().indexOf(needle) < 0) return false;
        return true;
      })
      .sort(function (a, b) {
        return (a.d.order || 0) - (b.d.order || 0) || a.id.localeCompare(b.id);
      });
  }

  function render() {
    renderKinds();
    list.textContent = "";
    bar.hidden = kind === "test";
    if (kind === "test") return renderPlacement();
    var rows = filtered();
    bulk.textContent = "Supprimer ce filtre (" + rows.length + ")";
    bulk.disabled = !rows.length;
    bulk.hidden = !(q.trim() || scope || shown === "published" || shown === "hidden");
    count.textContent = rows.length + " élément" + (rows.length === 1 ? "" : "s");
    if (!rows.length) {
      list.append(el("li", "up-hint", loaded ? "Rien dans cette catégorie." : "Chargement…"));
      return;
    }
    if (kind !== "quiz") {
      var th = el("li", "dt-th");
      ["", "Titre", "Exercices", "Matière", "Détail", "État", "Mise à jour", ""].forEach(function (x) {
        th.append(el("span", "", x));
      });
      list.append(th);
    }
    rows.forEach(function (c) {
      list.append(kind === "quiz" ? quizRow(c) : itemRow(c));
    });
  }

  /* ---------- rows ---------- */
  function pill(text, cls) {
    return el("span", "up-pill" + (cls ? " " + cls : ""), text);
  }
  // "⋮" menu: the rare actions
  function kebab(items) {
    var wrap = el("div", "dt-kebab");
    var b = el("button", "dt-round", "⋮");
    b.type = "button";
    b.title = "Plus d’actions";
    b.setAttribute("aria-haspopup", "true");
    var menu = el("div", "dt-menu");
    menu.hidden = true;
    items.forEach(function (it) {
      var m;
      if (it.href) {
        m = el("a", "dt-menu-i", it.label);
        m.href = it.href;
        m.target = "_blank";
        m.rel = "noopener";
        if (it.title) m.title = it.title;
      } else {
        m = el("button", "dt-menu-i" + (it.danger ? " is-danger" : ""), it.label);
        m.type = "button";
        m.addEventListener("click", function () {
          menu.hidden = true;
          it.fn();
        });
      }
      menu.append(m);
    });
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var willOpen = menu.hidden;
      Array.prototype.forEach.call(document.querySelectorAll(".dt-menu"), function (x) {
        x.hidden = true;
      });
      menu.hidden = !willOpen;
    });
    document.addEventListener("click", function off() {
      if (!wrap.isConnected) return document.removeEventListener("click", off);
      menu.hidden = true;
    });
    wrap.append(b, menu);
    return wrap;
  }
  function itemRow(c) {
    var d = c.d;
    var row = el("li", "dt-row dt-trow");
    row.append(el("span", "dt-n", String(d.order || "·")));
    var tt = el("div", "dt-tt");
    tt.append(el("b", "", d.title || c.id), el("small", "", c.id));
    var extra = "";
    if (d.kind === "serie") extra = "niveau " + (d.serieLevel || "?");
    else if (d.kind === "devoir") extra = [d.session, d.hours ? d.hours + " h" : "", d.points ? d.points + " pts" : ""].filter(Boolean).join(" · ");
    var st = d.published ? pill("Publié", "is-pub") : pill("Masqué", "is-draft");
    var acts = el("div", "dt-acts");
    acts.append(
      btn("Ouvrir", "is-main", function () {
        openEditor(c);
      }),
      kebab([
        { label: "Aperçu côté élève", fn: function () { openPreview(c, readFull, openModal); } },
        { label: "Remplacer par un fichier", fn: function () { replaceChapter(c); } },
        { label: "Télécharger le JSON", fn: function () { exportChapter(c); } },
        { label: d.published ? "Masquer" : "Publier", fn: function () { setPublished(c, !d.published); } },
        { label: "Ouvrir sur le site", href: "student.html#c=" + encodeURIComponent(c.id), title: d.published ? "La page telle que l’élève la voit" : "Masqué : l’élève ne le voit pas" },
        { label: "Supprimer", danger: true, fn: function () { removeChapter(c); } },
      ])
    );
    row.append(tt, el("span", "dt-c", (d.exerciseCount || 0) + " exercices"), el("span", "dt-c", scopeOf(d)), el("span", "dt-c", extra), st, el("span", "dt-c dt-mute", when(d.updatedAt) || ""), acts);
    return row;
  }
  function quizRow(c) {
    var d = c.d;
    var n = Array.isArray(d.quiz) ? d.quiz.length : 0;
    var row = el("li", "up-row dt-row");
    row.append(el("span", "up-badge", n ? String(n) : "0"));
    var info = el("div", "up-info");
    info.append(el("div", "up-title", d.title || c.id));
    var meta = el("div", "up-meta");
    meta.append(el("span", "dt-id", c.id), el("span", "", scopeOf(d)), n ? pill(n + " question" + (n === 1 ? "" : "s"), "is-pub") : pill("Aucun quiz", "is-draft"));
    info.append(meta);
    var acts = el("div", "dt-acts");
    acts.append(
      btn(n ? "Modifier" : "Ajouter", "is-main", function () {
        openQuizEditor(c);
      }),
      btn("Remplacer par un fichier", "", function () {
        replaceQuiz(c);
      })
    );
    if (n)
      acts.append(
        btn("↓ JSON", "", function () {
          download(c.id + "-quiz.json", { quiz: d.quiz });
        }),
        btn("Supprimer le quiz", "is-danger", function () {
          removeQuiz(c);
        })
      );
    row.append(info, acts);
    return row;
  }
  function renderPlacement() {
    count.textContent = "";
    if (!placement) {
      list.append(el("li", "up-hint", "Aucun test de placement enregistré. Ajoute-le depuis l’onglet Upload (type « Placement test »)."));
      return;
    }
    var row = el("li", "up-row dt-row");
    var n = Array.isArray(placement.questions) ? placement.questions.length : 0;
    row.append(el("span", "up-badge", "?"));
    var info = el("div", "up-info");
    info.append(el("div", "up-title", placement.title || "Test de placement"));
    var meta = el("div", "up-meta");
    meta.append(el("span", "", n + " questions"));
    if (when(placement.updatedAt)) meta.append(el("span", "", "maj " + when(placement.updatedAt)));
    info.append(meta);
    var acts = el("div", "dt-acts");
    acts.append(
      btn("Remplacer par un fichier", "is-main", async function () {
        var f = await pickJson();
        if (!f) return;
        var why = f.error || ctx.problem(f.data, { kind: "test" });
        if (why) return say("Fichier refusé : " + why, "error");
        if (!confirm("Remplacer le test de placement par « " + f.name + " » (" + f.data.questions.length + " questions) ?")) return;
        try {
          await ctx.uploadChapter(f.data, { test: true });
    await load(true);
          say("Test de placement remplacé.", "ok");
        } catch (e) {
          say("Échec : " + (e.code || e.message), "error");
        }
      }),
      btn("↓ JSON", "", function () {
        var o = Object.assign({}, placement);
        delete o.updatedAt;
        download("placement.json", o);
      }),
      btn("Supprimer", "is-danger", async function () {
        if (!confirm("Supprimer le test de placement ? Les élèves n’auront plus de test de niveau.")) return;
        try {
          await sdk.deleteDoc(sdk.doc(db, "tests", "placement"));
          await load(true);
          say("Test supprimé.", "ok");
        } catch (e) {
          say("Échec : " + (e.code || e.message), "error");
        }
      })
    );
    row.append(info, acts);
    list.append(row);
  }

  /* ---------- actions ---------- */
  async function setPublished(c, v) {
    try {
      await sdk.updateDoc(sdk.doc(db, "chapters", c.id), { published: v, updatedAt: sdk.serverTimestamp() });
      c.d.published = v;
      say("« " + (c.d.title || c.id) + " » est maintenant " + (v ? "publié" : "masqué") + ".", "ok");
      render();
    } catch (e) {
      say("Échec : " + (e.code || e.message), "error");
    }
  }

  async function removeChapter(c) {
    var t = c.d.title || c.id;
    if (!confirm("Supprimer « " + t + " » avec ses " + (c.d.exerciseCount || 0) + " exercices et leurs solutions ?\n\nLes progrès des élèves ne sont pas effacés, mais ils ne pointeront plus vers rien. Cette action est définitive : télécharge le JSON avant si tu veux une copie.")) return;
    try {
      var exs = await sdk.getDocs(sdk.collection(db, "chapters", c.id, "exercises"));
      var refs = [];
      exs.forEach(function (x) {
        refs.push(sdk.doc(db, "chapters", c.id, "exercises", x.id, "private", "solution"));
        refs.push(x.ref);
      });
      refs.push(sdk.doc(db, "chapters", c.id));
      for (var i = 0; i < refs.length; i += 400) {
        var b = sdk.writeBatch(db);
        refs.slice(i, i + 400).forEach(function (r) {
          b.delete(r);
        });
        await b.commit();
      }
      await load(true);
      say("« " + t + " » supprimé.", "ok");
    } catch (e) {
      console.warn(e);
      say("Échec de la suppression : " + (e.code || e.message), "error");
    }
  }

  // bulk delete : every item the current filters show. Works for each tab (chapitres, séries, devoirs, quiz).
  async function removeFiltered() {
    var rows = filtered();
    if (!rows.length) return;
    var isQuiz = kind === "quiz";
    var kl = KINDS.filter(function (k) {
      return k[0] === kind;
    })[0];
    var what =
      (kl ? kl[1] : kind) +
      (scope ? " · " + scope : "") +
      (shown === "published" ? " · publiés" : shown === "hidden" ? " · masqués" : "") +
      (q.trim() ? " · « " + q.trim() + " »" : "");
    var names =
      rows
        .slice(0, 12)
        .map(function (c) {
          return "• " + (c.d.title || c.id);
        })
        .join("\n") + (rows.length > 12 ? "\n… et " + (rows.length - 12) + " autres" : "");
    var msg = isQuiz
      ? "Supprimer le quiz de ces " + rows.length + " chapitres (les chapitres restent) ?"
      : "Supprimer ces " + rows.length + " éléments avec tous leurs exercices et leurs solutions ?";
    if (!confirm("Filtre : " + what + "\n\n" + names + "\n\n" + msg + "\n\nCette action est définitive. Les progrès des élèves ne sont pas effacés, mais ils ne pointeront plus vers rien. Garde une copie des JSON avant.")) return;
    var word = window.prompt("Pour confirmer, écris SUPPRIMER (en majuscules) :");
    if (word !== "SUPPRIMER") {
      say("Suppression annulée.", "");
      return;
    }
    var done = 0;
    try {
      for (var n = 0; n < rows.length; n++) {
        var c = rows[n];
        say("Suppression… " + (n + 1) + " / " + rows.length + " : " + (c.d.title || c.id));
        if (isQuiz) {
          await sdk.updateDoc(sdk.doc(db, "chapters", c.id), { quiz: [], updatedAt: sdk.serverTimestamp() });
        } else {
          var exs = await sdk.getDocs(sdk.collection(db, "chapters", c.id, "exercises"));
          var refs = [];
          exs.forEach(function (x) {
            refs.push(sdk.doc(db, "chapters", c.id, "exercises", x.id, "private", "solution"));
            refs.push(x.ref);
          });
          refs.push(sdk.doc(db, "chapters", c.id));
          for (var i = 0; i < refs.length; i += 400) {
            var b = sdk.writeBatch(db);
            refs.slice(i, i + 400).forEach(function (r) {
              b.delete(r);
            });
            await b.commit();
          }
        }
        done++;
      }
      await load(true);
      say(done + (isQuiz ? " quiz supprimé(s)." : " élément(s) supprimé(s)."), "ok");
    } catch (e) {
      console.warn(e);
      await load(true);
      say("Arrêté après " + done + " / " + rows.length + " : " + (e.code || e.message), "error");
    }
  }

  async function removeQuiz(c) {
    if (!confirm("Supprimer le quiz de « " + (c.d.title || c.id) + " » (" + c.d.quiz.length + " questions) ? Le chapitre reste.")) return;
    try {
      await sdk.updateDoc(sdk.doc(db, "chapters", c.id), { quiz: [], updatedAt: sdk.serverTimestamp() });
      c.d.quiz = [];
      say("Quiz supprimé.", "ok");
      render();
    } catch (e) {
      say("Échec : " + (e.code || e.message), "error");
    }
  }

  // the whole chapter as an upload file (same format as the uploader reads), solutions included
  async function readFull(c) {
    var d = c.d;
    var exs = await sdk.getDocs(sdk.collection(db, "chapters", c.id, "exercises"));
    var rows = [];
    for (var i = 0; i < exs.docs.length; i++) {
      var x = exs.docs[i];
      var sol = null;
      try {
        var s = await sdk.getDoc(sdk.doc(db, "chapters", c.id, "exercises", x.id, "private", "solution"));
        sol = s.exists() ? s.data() : null;
      } catch (e) {}
      rows.push({ id: x.id, ex: x.data(), sol: sol || {} });
    }
    rows.sort(function (a, b) {
      return (a.ex.order || 0) - (b.ex.order || 0) || a.id.localeCompare(b.id);
    });
    return { rows: rows };
  }
  async function exportChapter(c) {
    say("Préparation du fichier…");
    try {
      var d = c.d;
      var full = await readFull(c);
      var out = {
        chapterId: c.id,
        level: d.level,
        subject: d.subject,
        kind: kindOf(d),
        topic: d.topic,
        title: d.title,
        title_ar: d.title_ar,
        order: d.order,
        part: d.part,
        part_title: d.part_title,
        part_title_ar: d.part_title_ar,
        desc: d.desc,
        desc_ar: d.desc_ar,
        weight: d.weight,
        serieLevel: d.kind === "serie" ? d.serieLevel : undefined,
        topics: d.topics,
        minutes: d.minutes,
        pdf: d.pdf,
        paper: d.paper,
        sheets: d.sheets,
        sheetHeader: d.sheetHeader,
        examHead: d.examHead,
        figures: d.figures,
        think: d.think,
        session: d.session,
        hours: d.hours,
        points: d.points,
        published: !!d.published,
        rappel: d.rappel,
        resume: (function (r) {
          if (!r) return undefined;
          try {
            return typeof r === "string" ? JSON.parse(r) : r;
          } catch (e) {
            return undefined;
          }
        })(d.resume),
        intro: d.intro,
        intro_ar: d.intro_ar,
        quiz: d.quiz,
        exercises: full.rows.map(function (r) {
          return {
            id: r.id,
            order: r.ex.order,
            difficulty: r.ex.difficulty,
            label: r.ex.label,
            lang: r.ex.lang,
            viz: r.ex.viz,
            oneBox: r.ex.oneBox === true ? true : undefined,
            think: r.ex.think,
            statement: r.ex.statement,
            hints: r.ex.hints,
            questions: r.ex.questions,
            solution: r.sol.text,
            answers: r.sol.answers,
            files: r.sol.files,
            links: r.sol.links,
          };
        }),
      };
      if (out.examHead && Array.isArray(out.examHead.right)) {
        out.examHead = JSON.parse(JSON.stringify(out.examHead));
        out.examHead.right = out.examHead.right.map(function (r) {
          return r && Array.isArray(r.cells) ? r.cells : r;
        });
      }
      download(c.id + ".json", clean(out));
      say("Fichier téléchargé : " + c.id + ".json", "ok");
    } catch (e) {
      console.warn(e);
      say("Échec : " + (e.code || e.message), "error");
    }
  }

  async function replaceChapter(c) {
    var f = await pickJson();
    if (!f) return;
    if (f.error) return say("Fichier refusé : " + f.error, "error");
    var d = c.d;
    var why = ctx.problem(f.data, { kind: "chapters", level: d.level, subject: d.subject, label: d.level + " · " + d.subject });
    if (why) return say("Fichier refusé : " + why, "error");
    if (f.data.chapterId !== c.id) return say("Ce fichier est pour « " + f.data.chapterId + " », pas pour « " + c.id + " ». Le remplacement garde le même identifiant (les progrès des élèves y sont liés). Pour un nouvel élément, utilise l’onglet Upload.", "error");
    var n = f.data.exercises.length;
    if (!confirm("Remplacer « " + (d.title || c.id) + " » par « " + f.name + " » ?\n\n" + (d.exerciseCount || 0) + " exercices actuels → " + n + " dans le fichier.\nLes exercices qui ne sont plus dans le fichier seront supprimés. Statut conservé : " + (d.published ? "publié" : "masqué") + ".")) return;
    try {
      await ctx.uploadChapter(f.data, { published: !!d.published });
      await load(true);
      say("« " + (f.data.title || c.id) + " » remplacé. Clique « Aperçu » pour vérifier.", "ok");
    } catch (e) {
      console.warn(e);
      say("Échec : " + (e.code || e.message), "error");
    }
  }

  async function replaceQuiz(c) {
    var f = await pickJson();
    if (!f) return;
    if (f.error) return say("Fichier refusé : " + f.error, "error");
    var quiz = Array.isArray(f.data) ? f.data : Array.isArray(f.data.quiz) ? f.data.quiz : null;
    if (!quiz) return say("Fichier refusé : il faut une liste de questions, ou un objet { \"quiz\": [ … ] }.", "error");
    var why = quizProblem(quiz);
    if (why) return say("Fichier refusé : " + why, "error");
    if (!confirm("Remplacer le quiz de « " + (c.d.title || c.id) + " » par " + quiz.length + " questions de « " + f.name + " » ?")) return;
    try {
      await sdk.updateDoc(sdk.doc(db, "chapters", c.id), { quiz: quiz, updatedAt: sdk.serverTimestamp() });
      c.d.quiz = quiz;
      say("Quiz remplacé (" + quiz.length + " questions).", "ok");
      render();
    } catch (e) {
      say("Échec : " + (e.code || e.message), "error");
    }
  }
  function quizProblem(quiz) {
    var ids = {};
    for (var i = 0; i < quiz.length; i++) {
      var x = quiz[i];
      var n = "question " + (i + 1);
      if (!x || !x.id || typeof x.q !== "string" || !x.q.trim()) return n + " : id ou énoncé manquant";
      if (ids[x.id]) return n + " : identifiant « " + x.id + " » en double";
      ids[x.id] = true;
      if (!Array.isArray(x.choices) || x.choices.length < 2) return n + " : au moins 2 choix";
      if (typeof x.answer !== "number" || x.answer < 0 || x.answer >= x.choices.length) return n + " : la bonne réponse doit être un numéro de choix (0 = premier)";
    }
    return "";
  }

  /* ---------- modal ---------- */
  function openModal(title) {
    var back = el("div", "dt-modal");
    var card = el("div", "dt-card");
    var head = el("div", "dt-card-h");
    var h = el("h3", "", title);
    var x = btn("Fermer", "", function () {
      back.remove();
    });
    head.append(h, x);
    var body = el("div", "dt-card-b");
    var foot = el("div", "dt-card-f");
    card.append(head, body, foot);
    back.append(card);
    back.addEventListener("mousedown", function (e) {
      if (e.target === back) back.remove();
    });
    document.addEventListener(
      "keydown",
      function esc(e) {
        if (!back.isConnected) return document.removeEventListener("keydown", esc);
        if (e.key === "Escape") back.remove();
      }
    );
    document.body.append(back);
    return { back: back, body: body, foot: foot };
  }
  // the lesson ("rappel") is cut in sections by "## Title" lines, like on the site: one block per section
  function splitLesson(text) {
    var out = [];
    var cur = null;
    var fence = false;
    String(text || "")
      .split("\n")
      .forEach(function (ln) {
        if (/^```/.test(ln)) fence = !fence;
        if (!fence && ln.slice(0, 3) === "## ") {
          cur = { title: ln.slice(3).trim(), lines: [] };
          out.push(cur);
          return;
        }
        if (!cur) {
          cur = { title: "", lines: [] };
          out.push(cur);
        }
        cur.lines.push(ln);
      });
    return out
      .map(function (x) {
        return { title: x.title, body: x.lines.join("\n").trim() };
      })
      .filter(function (x) {
        return x.title || x.body;
      });
  }
  function joinLesson(secs) {
    return secs
      .map(function (x) {
        return (x.title ? "## " + x.title + "\n\n" : "") + x.body;
      })
      .join("\n\n");
  }

  // full-screen "post": ✕ on one side, ← → to move between pages on the other. Pages: Infos · Cours · one per exercise.
  // Each exercise page = the exercise (statement + style of every answer field) beside its correction (right answers, hints, solution per question).
  // A devoir keeps its sheets (the paper) on the left the whole time.
  async function openEditor(c) {
    var d = c.d;
    var k = kindOf(d);
    var back = el("div", "dt-stage");
    var dirty = false;
    var closed = false;
    function close(force) {
      if (!force && dirty && !confirm("Fermer sans enregistrer ? Les modifications seront perdues.")) return;
      closed = true;
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("dt-lock");
      back.remove();
    }
    var bar = el("div", "dt-stage-bar");
    var closeB = el("button", "dt-round", "✕");
    closeB.type = "button";
    closeB.title = "Fermer";
    closeB.setAttribute("aria-label", "Fermer");
    closeB.addEventListener("click", function () {
      close(false);
    });
    var ttl = el("div", "dt-stage-t");
    ttl.append(el("b", "", d.title || c.id), el("span", "dt-stage-k", k === "devoir" ? "Devoir" : k === "serie" ? "Série" : "Chapitre"));
    var nav = el("div", "dt-stage-nav");
    var prevB = el("button", "dt-round", "←");
    var nextB = el("button", "dt-round", "→");
    prevB.type = nextB.type = "button";
    prevB.title = "Page précédente";
    nextB.title = "Page suivante";
    var pg = el("span", "dt-stage-pg", "");
    nav.append(prevB, pg, nextB);
    var msg = el("span", "up-msg dt-stage-msg");
    var save = btn("Enregistrer", "is-save", function () {
      doSave();
    });
    var pv = btn("Aperçu", "", function () {
      openPreview(c, readFull, openModal);
    });
    bar.append(closeB, ttl, nav, msg, pv, save);
    var dots = el("div", "dt-dots");
    var body = el("div", "dt-stage-body" + (k === "devoir" ? " is-devoir" : ""));
    var left = el("aside", "dt-stage-left");
    var main = el("div", "dt-stage-main");
    main.append(el("p", "up-hint", "Chargement des exercices…"));
    body.append(left, main);
    left.hidden = k !== "devoir";
    var stageCard = el("div", "dt-stage-card");
    stageCard.append(bar, dots, body);
    back.append(stageCard);
    back.addEventListener("mousedown", function (e) {
      if (e.target === back) close(false);
    });
    back.addEventListener("input", function () {
      dirty = true;
    });
    back.addEventListener("change", function () {
      dirty = true;
    });
    document.body.classList.add("dt-lock");
    document.body.append(back);

    var pages = [];
    var cur = 0;
    function go(i) {
      if (i < 0 || i >= pages.length) return;
      cur = i;
      var p = pages[i];
      main.textContent = "";
      main.append(p.node);
      if (p.onShow) p.onShow();
      pg.textContent = p.label + "  ·  " + (i + 1) + " / " + pages.length;
      prevB.disabled = i === 0;
      nextB.disabled = i === pages.length - 1;
      Array.prototype.forEach.call(dots.children, function (b, n) {
        b.setAttribute("aria-pressed", n === i ? "true" : "false");
      });
      main.scrollTop = 0;
      body.scrollTop = 0;
    }
    prevB.addEventListener("click", function () {
      go(cur - 1);
    });
    nextB.addEventListener("click", function () {
      go(cur + 1);
    });
    function onKey(e) {
      if (closed) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      var typing = /INPUT|TEXTAREA|SELECT/.test(tag);
      if (e.key === "Escape") close(false);
      else if (!typing && e.key === "ArrowRight") go(cur + 1);
      else if (!typing && e.key === "ArrowLeft") go(cur - 1);
    }
    document.addEventListener("keydown", onKey);

    function card(title, sub, cls) {
      var cd = el("section", "dt-pcard" + (cls ? " " + cls : ""));
      var h = el("header", "dt-pcard-h");
      h.append(el("h4", "", title));
      if (sub) h.append(el("small", "", sub));
      cd.append(h);
      return cd;
    }

    /* --- Infos --- */
    var f = {};
    f.title = input(d.title);
    f.title_ar = input(d.title_ar);
    f.order = input(d.order || 0, "number");
    f.published = el("input");
    f.published.type = "checkbox";
    f.published.checked = !!d.published;
    var grid = el("div", "dt-grid");
    grid.append(field("Titre", f.title), field("Titre (arabe)", f.title_ar), field("Ordre", f.order));
    if (k === "chapter") {
      f.desc = area(d.desc, 3);
      f.desc.maxLength = 260;
      f.desc_ar = area(d.desc_ar, 3);
      f.desc_ar.maxLength = 260;
      f.desc_ar.dir = "rtl";
      var dW = field("Explication sous le titre (2 à 3 lignes)", f.desc, "Affichée sur la carte du chapitre. Vide : les premières phrases du cours sont utilisées.");
      dW.classList.add("dt-wide");
      var dW2 = field("Explication (arabe)", f.desc_ar);
      dW2.classList.add("dt-wide");
      grid.append(dW, dW2);
      // résumé of the chapter (cards for the Résumé view): kept as a JSON text, checked when saving
      var rsTxt = "";
      if (d.resume) {
        try {
          rsTxt = JSON.stringify(typeof d.resume === "string" ? JSON.parse(d.resume) : d.resume, null, 2);
        } catch (e) {
          rsTxt = String(d.resume);
        }
      }
      f.resume = area(rsTxt, 10);
      f.resume.spellcheck = false;
      f.resume.style.fontFamily = "ui-monospace, Menlo, Consolas, monospace";
      var dW3 = field("Résumé de la page (JSON, optionnel)", f.resume, "Cartes simples avec dessins pour l’onglet Cours. Vide : l’élève voit seulement le cours complet.");
      dW3.classList.add("dt-wide");
      grid.append(dW3);
    }
    var pubW = el("label", "dt-f dt-chk");
    pubW.append(f.published, el("span", "", "Publié (visible par les élèves)"));
    grid.append(pubW);
    if (k === "serie") {
      f.serieLevel = input(d.serieLevel || 1, "number");
      f.minutes = input(d.minutes || 0, "number");
      f.intro = input(d.intro);
      grid.append(field("Niveau (1 à 4)", f.serieLevel), field("Minutes", f.minutes), field("Intro", f.intro));
    }
    if (k === "devoir") {
      f.session = el("select", "dt-in");
      [["", "Autres"], ["principale", "Session principale"], ["controle", "Session de contrôle"], ["pratique", "Épreuve pratique"]].forEach(function (p) {
        var o = el("option", "", p[1]);
        o.value = p[0];
        f.session.append(o);
      });
      f.session.value = d.session || "";
      f.hours = input(d.hours || 0, "number");
      f.points = input(d.points || 0, "number");
      f.think = input(d.think || 0, "number");
      grid.append(field("Session", f.session), field("Durée (h)", f.hours), field("Points", f.points), field("Temps de réflexion avant la correction (s)", f.think));
    }
    var infoCard = card("Informations", "Titre, ordre, visibilité");
    infoCard.append(grid, el("p", "up-hint", "Pour changer beaucoup de choses d’un coup (figures, en-tête d’examen…), télécharge le JSON, modifie-le, puis « Remplacer par un fichier »."));
    var infoNode = el("div", "dt-one");
    infoNode.append(infoCard);
    pages.push({ key: "info", label: "Infos", node: infoNode });

    /* --- Cours: one block per section --- */
    var secs = [];
    if (k === "chapter") {
      var secBox = el("div", "dt-exs");
      secs = splitLesson(d.rappel).map(function (x) {
        return { title: x.title, body: x.body };
      });
      var paintSecs = function () {
        secBox.textContent = "";
        if (!secs.length) secBox.append(el("p", "up-hint", "Pas de cours pour l’instant."));
        secs.forEach(function (x, i) {
          var det = el("details", "dt-ex");
          det.open = x.open !== false && secs.length <= 6;
          det.addEventListener("toggle", function () {
            x.open = det.open;
          });
          var sum = el("summary", "", i + 1 + ". " + (x.title || "(introduction)"));
          var tools = el("span", "dt-q-tools");
          [["↑", -1], ["↓", 1]].forEach(function (dd) {
            var b = el("button", "dt-mini", dd[0]);
            b.type = "button";
            b.addEventListener("click", function (e) {
              e.preventDefault();
              var to = i + dd[1];
              if (to < 0 || to >= secs.length) return;
              secs.splice(to, 0, secs.splice(i, 1)[0]);
              dirty = true;
              paintSecs();
            });
            tools.append(b);
          });
          var rm = el("button", "dt-mini is-danger", "✕");
          rm.type = "button";
          rm.addEventListener("click", function (e) {
            e.preventDefault();
            if (!confirm("Supprimer cette section du cours ?")) return;
            secs.splice(i, 1);
            dirty = true;
            paintSecs();
          });
          tools.append(rm);
          sum.append(tools);
          var ti = input(x.title);
          var ta = area(x.body, 10);
          var pvw = el("div", "dt-sheet");
          var upd = function () {
            pvw.textContent = "";
            pvw.append(mdLite(x.body));
          };
          ti.addEventListener("input", function () {
            x.title = ti.value;
            sum.firstChild.textContent = i + 1 + ". " + (x.title || "(introduction)");
          });
          ta.addEventListener("input", function () {
            x.body = ta.value;
            upd();
          });
          upd();
          det.append(sum, field("Titre de la section", ti), field("Texte (markdown)", ta), el("div", "dt-fl", "Aperçu"), pvw);
          secBox.append(det);
        });
      };
      paintSecs();
      var coursCard = card("Cours", "Chaque section (titre « ## ») se modifie séparément");
      coursCard.append(
        secBox,
        btn("+ Ajouter une section", "", function () {
          secs.push({ title: "", body: "" });
          dirty = true;
          paintSecs();
        })
      );
      var coursNode = el("div", "dt-one");
      coursNode.append(coursCard);
      pages.push({ key: "cours", label: "Cours", node: coursNode });
    }

    /* --- the sheets of a devoir (left, all the time) --- */
    f.sheets = [];
    if (k === "devoir") {
      // ONE switch for the whole file: "Texte" = every page as text, "Aperçu" = every page exactly as the student sees it
      var lh = el("div", "dt-left-h dt-left-bar");
      var seg = el("div", "dt-seg");
      var bt = el("button", "", "Texte");
      var bp = el("button", "", "Aperçu");
      bt.type = bp.type = "button";
      seg.append(bt, bp);
      lh.append(el("span", "", "Sujet · pages A4 (comme sur le site)"), seg);
      left.append(lh);
      var units = []; // one A4 page (680 × 962 like the paper of the site): { ta, page, prev }
      var a4 = function (label, ta) {
        var wrap = el("section", "dt-a4w");
        var hd = el("div", "dt-a4h");
        hd.append(el("b", "", label));
        var page = el("div", "dt-a4");
        var prev = el("div", "dt-a4-prev");
        page.append(ta, prev);
        wrap.append(hd, page);
        left.append(wrap);
        units.push({ ta: ta, page: page, prev: prev });
      };
      var drawn = 0;
      function showText() {
        drawn++;
        bt.setAttribute("aria-pressed", "true");
        bp.setAttribute("aria-pressed", "false");
        units.forEach(function (u) {
          u.ta.hidden = false;
          u.prev.hidden = true;
          u.page.classList.remove("is-site");
        });
      }
      function showSite() {
        var mine = ++drawn;
        bt.setAttribute("aria-pressed", "false");
        bp.setAttribute("aria-pressed", "true");
        units.forEach(function (u) {
          u.ta.hidden = true;
          u.prev.hidden = false;
          u.page.classList.add("is-site");
          u.prev.textContent = "";
          u.prev.append(el("p", "up-hint", "Chargement…"));
        });
        import("./chapters.js?v=195")
          .then(function (mod) {
            if (mine !== drawn) return;
            var live = Object.assign({}, d);
            if (f.sheets && f.sheets.length) live.sheets = f.sheets.map(function (x) { return x.value; });
            else if (f.paper) live.paper = f.paper.value;
            var tmp = el("div");
            document.body.append(tmp);
            var pages = mod.Chapters.paperPreview(live, tmp);
            var sheets = Array.prototype.slice.call(pages.children);
            tmp.remove();
            units.forEach(function (u) {
              u.prev.textContent = "";
            });
            // the real sheets go to their pages (a paper written as one text: all of them in the single box)
            sheets.forEach(function (sh, i) {
              var u = units.length === sheets.length ? units[i] : units[0];
              if (u) {
                var box = u.prev.querySelector(".pp-pages") || u.prev.appendChild(el("div", "pp-pages"));
                box.style.setProperty("--pz", "1");
                box.append(sh);
              }
            });
          })
          .catch(function () {
            units.forEach(function (u) {
              u.prev.textContent = "";
              u.prev.append(mdLite(u.ta.value)); // the renderer of the site could not load: simple preview
            });
          });
      }
      bt.addEventListener("click", showText);
      bp.addEventListener("click", showSite);
      if (Array.isArray(d.sheets) && d.sheets.length) {
        d.sheets.forEach(function (sh, i) {
          var ta = area(sh, 30);
          ta.className = "dt-a4-ta";
          f.sheets.push(ta);
          a4("Page " + (i + 1) + " / " + d.sheets.length, ta);
        });
      } else if (d.paper) {
        f.paper = area(d.paper, 40);
        f.paper.className = "dt-a4-ta";
        a4("Sujet", f.paper);
      } else left.append(el("p", "up-hint", "Ce devoir n’a pas de feuille de sujet."));
      showSite();
    }

    /* --- exercises (loaded from Firestore) --- */
    var full;
    try {
      full = await readFull(c);
    } catch (e) {
      main.textContent = "";
      main.append(el("p", "up-msg is-error", "Impossible de lire les exercices : " + (e.code || e.message)));
      return;
    }
    if (closed) return;
    var edits = [];
    var devSide = "a";
    // a practical paper has no answer fields: it is the paper, the finished files, and one point per question
    var prat = k === "devoir" && d.session === "pratique";
    var shared = null;
    var points = [];
    if (prat) {
      var seen = [];
      var firstFiles = [];
      full.rows.forEach(function (r) {
        (Array.isArray(r.sol.files) ? r.sol.files : []).forEach(function (fl0) {
          if (fl0 && fl0.name && seen.indexOf(fl0.name) < 0) {
            seen.push(fl0.name);
            firstFiles.push(fl0);
          }
        });
      });
      shared = filesEditor(firstFiles, [], 0, { shared: true });
    }
    full.rows.forEach(function (r, i) {
      var e = { id: r.id, r: r };
      e.label = input(r.ex.label);
      e.diff = el("select", "dt-in");
      [["easy", "Facile"], ["medium", "Moyen"], ["bac", "Bac"]].forEach(function (p) {
        var o = el("option", "", p[1]);
        o.value = p[0];
        e.diff.append(o);
      });
      e.diff.value = r.ex.difficulty || "easy";
      e.statement = area(r.ex.statement, 9);
      var hints = Array.isArray(r.ex.hints) ? r.ex.hints : r.ex.hint ? [r.ex.hint] : [];
      e.hints = [0, 1].map(function (n) {
        return area(hints[n] || "", 3);
      });
      e.qe = questionEditor(r.ex.questions, r.sol.answers, r.ex.statement, { lang: r.ex.lang, subject: d.subject });
      e.solution = solutionEditor(r.sol.text);
      var nQs = (splitSol(r.sol.text) || { parts: [] }).parts.length || 1;
      if (k === "devoir" && !prat) e.files = filesEditor(r.sol.files, r.sol.links, nQs);
      var sg = el("div", "dt-grid");
      sg.append(field("Titre de l’exercice", e.label), field("Difficulté", e.diff));
      var cEx = card(k === "devoir" ? "Réponse · " + (r.ex.label || "exercice " + (i + 1)) : "Exercice " + (i + 1), "Énoncé et style de chaque champ de réponse");
      cEx.append(sg, field("Énoncé (markdown)", e.statement), e.qe.structure);
      var cCo = card("Correction", "Bonnes réponses, indices, correction par question", "is-corr");
      cCo.append(e.qe.answers, field("Indice", e.hints[0]), field("Méthode", e.hints[1]), el("div", "dt-fl", "Correction (une boîte par question)"), e.solution.node);
      if (e.files) cCo.append(el("div", "dt-fl", "Fichiers de la correction (devoir pratique)"), e.files.node);
      if (prat) {
        var lk0 = (Array.isArray(r.sol.links) && r.sol.links[0]) || {};
        // a point can point at several places (a page and its style): segs[0] is the main one, the others are "also"
        var segs = lk0.file ? [{ file: lk0.file, from: lk0.from || "", to: lk0.to || "" }] : [];
        (Array.isArray(lk0.also) ? lk0.also : []).forEach(function (g) {
          if (g && g.file) segs.push({ file: g.file, from: g.from || "", to: g.to || "" });
        });
        if (!segs.length) segs.push({ file: "", from: "", to: "" });
        var tx = area(r.sol.text || "", 6);
        e.solution = { get: function () { return tx.value; } };
        e.files = {
          get: function () {
            var okn = shared.names();
            var good = segs
              .filter(function (g) { return g.file && okn.indexOf(g.file) >= 0 && Number(g.from) >= 1; })
              .map(function (g) {
                var f0 = Math.floor(Number(g.from));
                return { file: g.file, from: f0, to: Math.max(f0, Math.floor(Number(g.to)) || f0) };
              });
            var ln = good.length ? Object.assign({}, good[0], good.length > 1 ? { also: good.slice(1) } : {}) : null;
            return { files: shared.list(), links: [ln] };
          },
        };
        var pc = el("div", "dt-pq");
        var ph = el("div", "dt-pq-h");
        ph.append(el("span", "dt-sol-qn", "Q" + (i + 1)), e.label);
        var lrow = el("div", "dt-segs");
        var drawSegs = function () {
          lrow.textContent = "";
          segs.forEach(function (g, gi) {
            var row = el("div", "dt-flink");
            var psel = el("select", "dt-in");
            var o0 = el("option", "", "— aucun lien —");
            o0.value = "";
            psel.append(o0);
            shared.names().forEach(function (n) {
              var o = el("option", "", n);
              o.value = n;
              psel.append(o);
            });
            psel.value = shared.names().indexOf(g.file) >= 0 ? g.file : "";
            psel.addEventListener("change", function () { g.file = psel.value; });
            var pa = el("input", "dt-in");
            pa.type = "number"; pa.min = 1; pa.placeholder = "de"; pa.value = g.from;
            var pb = el("input", "dt-in");
            pb.type = "number"; pb.min = 1; pb.placeholder = "à"; pb.value = g.to;
            pa.addEventListener("input", function () { g.from = pa.value; });
            pb.addEventListener("input", function () { g.to = pb.value; });
            var use = el("button", "dt-ftab dt-fadd", "Lier la sélection");
            use.type = "button";
            use.addEventListener("click", function () {
              var sl = shared.selection();
              if (!sl) return alert("Sélectionne d’abord des lignes dans le code (à gauche).");
              g.file = sl.file; g.from = sl.from; g.to = sl.to;
              dirty = true;
              drawSegs();
            });
            row.append(psel, pa, pb, use);
            if (segs.length > 1) {
              var rm = el("button", "dt-ftab dt-fadd", "×");
              rm.type = "button";
              rm.addEventListener("click", function () { segs.splice(gi, 1); dirty = true; drawSegs(); });
              row.append(rm);
            }
            lrow.append(row);
          });
          var more = el("button", "dt-ftab dt-fadd", "+ autre portion");
          more.type = "button";
          more.addEventListener("click", function () { segs.push({ file: "", from: "", to: "" }); drawSegs(); });
          lrow.append(more);
        };
        drawSegs();
        pc.append(ph, tx, lrow);
        points.push(pc);
        edits.push(e);
        return;
      }
      var node = el("div", k === "devoir" ? "dt-one" : "dt-two");
      if (k === "devoir") {
        // the A4 paper takes the left: the right shows the answer fields OR the correction, one at a time
        var sw = el("div", "dt-seg dt-seg-w");
        var bA = el("button", "", "Réponse");
        var bC = el("button", "", "Correction");
        bA.type = bC.type = "button";
        sw.append(bA, bC);
        var setSide = function (m) {
          devSide = m;
          bA.setAttribute("aria-pressed", m === "a" ? "true" : "false");
          bC.setAttribute("aria-pressed", m === "c" ? "true" : "false");
          cEx.hidden = m !== "a";
          cCo.hidden = m !== "c";
          if (m === "c") e.qe.refreshAnswers();
        };
        bA.addEventListener("click", function () {
          setSide("a");
        });
        bC.addEventListener("click", function () {
          setSide("c");
        });
        node.append(sw, cEx, cCo);
        e.setSide = setSide;
      } else node.append(cEx, cCo);
      edits.push(e);
      pages.push({
        key: "ex" + i,
        label: (r.ex.label ? r.ex.label.slice(0, 28) : "Exercice " + (i + 1)),
        node: node,
        onShow: function () {
          if (e.setSide) e.setSide(devSide);
          else e.qe.refreshAnswers();
        },
      });
    });
    if (prat && edits.length) {
      var wide = el("div", "dt-corr");
      var cl = el("div", "dt-corr-l");
      cl.append(el("div", "dt-fl", "Fichiers terminés (ce que voit l’élève dans la fenêtre de code)"), shared.node);
      var cr = el("div", "dt-corr-r");
      cr.append(el("div", "dt-fl", "Points de la correction (un par question)"), ...points);
      wide.append(cl, cr);
      pages.push({ key: "corr", label: "Correction", node: wide, onShow: function () { left.hidden = true; body.classList.remove("is-devoir"); } });
      // the first page (infos) keeps the paper on the left
      pages[0].onShow = function () { left.hidden = false; body.classList.add("is-devoir"); };
    }
    if (!edits.length) {
      var none = el("div", "dt-one");
      none.append(card("Exercices", "").appendChild(el("p", "up-hint", "Aucun exercice.")).parentNode);
      pages.push({ key: "none", label: "Exercices", node: none });
    }
    // chips under the bar: quick jump
    pages.forEach(function (p, i) {
      var b = el("button", "dt-dot", p.key === "info" || p.key === "cours" || p.key === "none" || p.key === "corr" ? p.label : String(i - (k === "chapter" ? 1 : 0)));
      b.type = "button";
      b.title = p.label;
      b.addEventListener("click", function () {
        go(i);
      });
      dots.append(b);
    });
    go(0);

    async function doSave() {
      save.disabled = true;
      msg.className = "up-msg dt-stage-msg";
      msg.textContent = "Enregistrement…";
      try {
        var upd = {
          title: f.title.value.trim() || d.title,
          title_ar: f.title_ar.value.trim(),
          order: Number(f.order.value) || 0,
          published: f.published.checked,
          updatedAt: sdk.serverTimestamp(),
        };
        if (k === "chapter") {
          upd.rappel = joinLesson(secs);
          upd.desc = f.desc.value.trim().slice(0, 260);
          upd.desc_ar = f.desc_ar.value.trim().slice(0, 260);
          var rsv = f.resume.value.trim();
          if (rsv) {
            var rso;
            try {
              rso = JSON.parse(rsv);
            } catch (e) {
              throw new Error("le résumé n’est pas un JSON valide (" + e.message + ")");
            }
            if (rso && rso.resume && typeof rso.resume === "object") rso = rso.resume; // the whole chapter (or { "resume": … }) was pasted
            if (!rso || !((Array.isArray(rso.blocks) && rso.blocks.length) || (Array.isArray(rso.sections) && rso.sections.length))) throw new Error("le résumé doit contenir une liste « blocks » (ou « sections »)");
            upd.resume = JSON.stringify(rso); // Firestore refuses lists inside lists: saved as text
          } else upd.resume = "";
        }
        if (k === "serie") {
          var lv = Math.round(Number(f.serieLevel.value));
          if (!(lv >= 1 && lv <= 4)) throw new Error("le niveau d’une série va de 1 à 4");
          upd.serieLevel = lv;
          upd.minutes = Math.max(0, Math.round(Number(f.minutes.value) || 0));
          upd.intro = f.intro.value.slice(0, 300);
        }
        if (k === "devoir") {
          upd.session = f.session.value;
          upd.hours = Number(f.hours.value) > 0 ? Number(f.hours.value) : 0;
          upd.points = Number(f.points.value) > 0 ? Number(f.points.value) : 0;
          upd.think = Math.max(0, Math.round(Number(f.think.value) || 0));
          if (f.sheets.length)
            upd.sheets = f.sheets.map(function (a) {
              return a.value;
            });
          if (f.paper) upd.paper = f.paper.value;
        }
        var b = sdk.writeBatch(db);
        b.update(sdk.doc(db, "chapters", c.id), upd);
        edits.forEach(function (e, n) {
          var hs = e.hints
            .map(function (a) {
              return a.value.trim();
            })
            .filter(Boolean);
          var exRef = sdk.doc(db, "chapters", c.id, "exercises", e.id);
          var qd = e.qe.get();
          if (qd.problem) {
            var er = new Error((e.label.value.trim() || e.id) + " — " + qd.problem);
            er.page = (k === "chapter" ? 2 : 1) + n;
            throw er;
          }
          b.update(exRef, { label: e.label.value.trim(), difficulty: e.diff.value, statement: e.statement.value, hints: hs, hint: hs[0] || "", questions: qd.questions.slice(0, 40) });
          b.update(sdk.doc(exRef, "private", "solution"), Object.assign({ text: e.solution.get(), answers: qd.answers }, e.files ? e.files.get() : {}));
        });
        await b.commit();
        Object.assign(c.d, upd);
        c.d.updatedAt = null;
        dirty = false;
        msg.className = "up-msg is-ok dt-stage-msg";
        msg.textContent = "Enregistré ✓";
        render();
      } catch (e) {
        console.warn(e);
        if (e.page !== undefined && pages[e.page]) go(e.page);
        msg.className = "up-msg is-error dt-stage-msg";
        msg.textContent = "Échec : " + (e.code || e.message);
      }
      save.disabled = false;
    }
  }

  function openQuizEditor(c) {
    var m = openModal("Quiz · " + (c.d.title || c.id));
    var msg = el("p", "up-msg");
    var quiz = Array.isArray(c.d.quiz) ? JSON.parse(JSON.stringify(c.d.quiz)) : [];
    var wrap = el("div", "dt-exs");
    m.body.append(el("p", "up-hint", "Une question par bloc. Les choix : un par ligne. La bonne réponse : le numéro du choix (1 = premier)."), wrap, msg);
    var cards = [];
    function add(item) {
      var n = cards.length + 1;
      var it = item || { id: "q" + Date.now().toString(36) + n, q: "", choices: ["", "", "", ""], answer: 0 };
      var box = el("details", "dt-ex");
      box.open = !item;
      var sum = el("summary", "", n + ". " + (it.q || "Nouvelle question").slice(0, 80));
      var e = { it: it, box: box };
      e.q = area(it.q, 3);
      e.code = area(it.code, 3);
      e.choices = area((it.choices || []).join("\n"), 5);
      e.answer = input((Number(it.answer) || 0) + 1, "number");
      e.explain = area(it.explain, 3);
      var g = el("div", "dt-grid");
      g.append(field("Bonne réponse (n° du choix)", e.answer));
      var del = btn("Supprimer la question", "is-danger", function () {
        cards = cards.filter(function (x) {
          return x !== e;
        });
        box.remove();
      });
      box.append(sum, field("Question", e.q), field("Code (facultatif)", e.code), field("Choix (un par ligne)", e.choices), g, field("Explication (facultatif)", e.explain), del);
      cards.push(e);
      wrap.append(box);
    }
    quiz.forEach(function (x) {
      add(x);
    });
    var addBtn = btn("+ Ajouter une question", "", function () {
      add(null);
    });
    m.body.append(addBtn);
    var save = btn("Enregistrer", "is-save", async function () {
      var out = cards.map(function (e) {
        var o = Object.assign({}, e.it);
        o.q = e.q.value.trim();
        o.choices = e.choices.value
          .split("\n")
          .map(function (s) {
            return s.trim();
          })
          .filter(Boolean);
        o.answer = Math.round(Number(e.answer.value)) - 1;
        if (e.code.value.trim()) o.code = e.code.value;
        else delete o.code;
        if (e.explain.value.trim()) o.explain = e.explain.value.trim();
        else delete o.explain;
        return o;
      });
      var why = quizProblem(out);
      if (why) {
        msg.className = "up-msg is-error";
        msg.textContent = why;
        return;
      }
      save.disabled = true;
      try {
        await sdk.updateDoc(sdk.doc(db, "chapters", c.id), { quiz: out, updatedAt: sdk.serverTimestamp() });
        c.d.quiz = out;
        msg.className = "up-msg is-ok";
        msg.textContent = "Quiz enregistré (" + out.length + " questions).";
        render();
      } catch (e) {
        msg.className = "up-msg is-error";
        msg.textContent = "Échec : " + (e.code || e.message);
      }
      save.disabled = false;
    });
    m.foot.append(save);
  }

  search.addEventListener("input", function () {
    q = search.value;
    render();
  });
  scopeSel.addEventListener("change", function () {
    scope = scopeSel.value;
    render();
  });
  shownSel.addEventListener("change", function () {
    shown = shownSel.value;
    render();
  });

  load(false);
  return {
    reload: function () {
      load(true);
    },
  };
}
