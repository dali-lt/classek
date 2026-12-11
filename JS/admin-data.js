/* Admin: the "Data" tab. Everything that was uploaded, split by kind (chapitres, séries, devoirs, quiz, test de placement).
   For each item: see it on the site, edit the simple things (titles, order, published, statements, hints, solutions, quiz questions),
   replace it by a new .json file, download it as .json, hide / publish it, delete it.
   Storage (same as the uploader): chapters/{id}, chapters/{id}/exercises/{exId}, chapters/{id}/exercises/{exId}/private/solution, tests/placement. */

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
  ["grid", "Tableau à cocher"],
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

// editor for the "questions" of one exercise, in two views:
//   .structure  (tab Sujet / Exercices): which fields the student gets, their style and choices
//   .answers    (tab Correction): the right answers; call refreshAnswers() when it is shown
// get() returns { questions, answers, problem }
function questionEditor(questions, answers) {
  var items = (Array.isArray(questions) ? questions : []).map(function (q) {
    return { q: JSON.parse(JSON.stringify(q)), ans: answers && answers[q.id] !== undefined ? JSON.parse(JSON.stringify(answers[q.id])) : undefined };
  });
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
        prev.append(previewQuestion(q, idx + 1, undefined, false));
      }
      label.addEventListener("input", function () {
        q.label = label.value;
        refreshPrev();
      });
      type.addEventListener("change", function () {
        var old = q.type;
        q.type = type.value;
        if (OPT.indexOf(q.type) >= 0 && !(q.options || []).length) q.options = ["", ""];
        if (q.type === "grid") {
          q.cols = q.cols && q.cols.length ? q.cols : ["Valide", "Invalide"];
          q.rows = q.rows && q.rows.length ? q.rows : [""];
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
        prev.append(previewQuestion(it.q, idx + 1, it.ans, true));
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
        if (q.type === "grid") {
          q.cols = (q.cols || []).filter(Boolean);
          q.rows = (q.rows || []).filter(Boolean);
          if ((q.cols.length < 2 || !q.rows.length) && !problem) problem = tag + "un tableau a besoin d’au moins 2 colonnes et 1 ligne";
        } else {
          delete q.cols;
          delete q.rows;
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
  bar.append(search, scopeSel, shownSel, reload);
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
      b.append(el("span", "dt-n", String(n)));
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
    count.textContent = rows.length + " élément" + (rows.length === 1 ? "" : "s");
    if (!rows.length) {
      list.append(el("li", "up-hint", loaded ? "Rien dans cette catégorie." : "Chargement…"));
      return;
    }
    rows.forEach(function (c) {
      list.append(kind === "quiz" ? quizRow(c) : itemRow(c));
    });
  }

  /* ---------- rows ---------- */
  function pill(text, cls) {
    return el("span", "up-pill" + (cls ? " " + cls : ""), text);
  }
  function itemRow(c) {
    var d = c.d;
    var row = el("li", "up-row dt-row");
    row.append(el("span", "up-badge", String(d.order || "·")));
    var info = el("div", "up-info");
    info.append(el("div", "up-title", d.title || c.id));
    var meta = el("div", "up-meta");
    meta.append(el("span", "dt-id", c.id), el("span", "", (d.exerciseCount || 0) + " exercices"), el("span", "", scopeOf(d)));
    if (d.kind === "serie") meta.append(el("span", "", "niveau " + (d.serieLevel || "?")));
    if (d.kind === "devoir") meta.append(el("span", "", [d.session, d.hours ? d.hours + " h" : "", d.points ? d.points + " pts" : ""].filter(Boolean).join(" · ")));
    meta.append(d.published ? pill("Publié", "is-pub") : pill("Masqué", "is-draft"));
    if (when(d.updatedAt)) meta.append(el("span", "", "maj " + when(d.updatedAt)));
    info.append(meta);
    var acts = el("div", "dt-acts");
    var view = el("a", "an-btn", "Ouvrir sur le site");
    view.href = "student.html#c=" + encodeURIComponent(c.id);
    view.target = "_blank";
    view.rel = "noopener";
    view.title = d.published ? "Ouvre la page telle que l’élève la voit" : "Masqué : l’élève ne le voit pas. Publie-le d’abord pour le tester, puis masque-le à nouveau.";
    acts.append(
      btn("Aperçu", "is-main", function () {
        openPreview(c, readFull, openModal);
      }),
      btn("Modifier", "", function () {
        openEditor(c);
      }),
      btn("Remplacer par un fichier", "", function () {
        replaceChapter(c);
      }),
      btn("↓ JSON", "", function () {
        exportChapter(c);
      }),
      btn(d.published ? "Masquer" : "Publier", "", function () {
        setPublished(c, !d.published);
      }),
      btn("Supprimer", "is-danger", function () {
        removeChapter(c);
      }),
      view
    );
    row.append(info, acts);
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
            think: r.ex.think,
            statement: r.ex.statement,
            hints: r.ex.hints,
            questions: r.ex.questions,
            solution: r.sol.text,
            answers: r.sol.answers,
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

  async function openEditor(c) {
    var d = c.d;
    var k = kindOf(d);
    var m = openModal("Modifier · " + (d.title || c.id));
    var msg = el("p", "up-msg dt-foot-msg");
    // tabs: Infos · [Cours] · Sujet (devoir) / Exercices · Correction
    var defs = [["info", "Infos"]];
    if (k === "chapter") defs.push(["cours", "Cours"]);
    defs.push(["sujet", k === "devoir" ? "Sujet" : "Exercices"]);
    defs.push(["corr", "Correction"]);
    var tabBar = el("div", "dt-tabs");
    var panes = {};
    var tabBtns = {};
    var onShow = {};
    function show(id) {
      defs.forEach(function (df) {
        panes[df[0]].hidden = df[0] !== id;
        tabBtns[df[0]].setAttribute("aria-pressed", df[0] === id ? "true" : "false");
      });
      if (onShow[id]) onShow[id]();
    }
    defs.forEach(function (df) {
      var b = el("button", "", df[1]);
      b.type = "button";
      b.addEventListener("click", function () {
        show(df[0]);
      });
      tabBtns[df[0]] = b;
      tabBar.append(b);
      panes[df[0]] = el("div", "dt-pane");
    });
    m.body.append(tabBar);
    defs.forEach(function (df) {
      m.body.append(panes[df[0]]);
    });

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
    panes.info.append(el("p", "up-hint", "Modifications simples. Pour changer beaucoup de choses d’un coup (figures, en-tête d’examen…), télécharge le JSON, modifie-le, puis « Remplacer par un fichier »."), grid);

    /* --- Cours: one block per section --- */
    var secs = [];
    if (k === "chapter") {
      var secBox = el("div", "dt-exs");
      var secs0 = splitLesson(d.rappel);
      secs = secs0.map(function (x) {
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
            paintSecs();
          });
          tools.append(rm);
          sum.append(tools);
          var ti = input(x.title);
          var ta = area(x.body, 10);
          var pv = el("div", "dt-sheet");
          var upd = function () {
            pv.textContent = "";
            pv.append(mdLite(x.body));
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
          det.append(sum, field("Titre de la section", ti), field("Texte (markdown)", ta), el("div", "dt-fl", "Aperçu"), pv);
          secBox.append(det);
        });
      };
      paintSecs();
      panes.cours.append(el("p", "up-hint", "Le cours est découpé en sections (les titres « ## » du texte). Chaque section se modifie séparément."), secBox, btn("+ Ajouter une section", "", function () {
        secs.push({ title: "", body: "" });
        paintSecs();
      }));
    }

    /* --- exercises (loaded from Firestore) --- */
    f.sheets = [];
    if (k === "devoir") {
      if (Array.isArray(d.sheets) && d.sheets.length) {
        d.sheets.forEach(function (sh, i) {
          var a = area(sh, 8);
          f.sheets.push(a);
          panes.sujet.append(field("Feuille " + (i + 1) + " du sujet (markdown)", a));
        });
      } else if (d.paper) {
        f.paper = area(d.paper, 14);
        panes.sujet.append(field("Sujet (markdown)", f.paper));
      }
    }
    var sujExs = el("div", "dt-exs");
    var corrExs = el("div", "dt-exs");
    panes.sujet.append(el("h4", "dt-h", "Exercices : énoncé et champs de réponse"), sujExs);
    panes.corr.append(el("h4", "dt-h", k === "devoir" ? "Correction de chaque exercice" : "Solutions et bonnes réponses"), corrExs);
    sujExs.append(el("p", "up-hint", "Chargement des exercices…"));
    var full;
    try {
      full = await readFull(c);
    } catch (e) {
      sujExs.textContent = "";
      sujExs.append(el("p", "up-msg is-error", "Impossible de lire les exercices : " + (e.code || e.message)));
      show("info");
      return;
    }
    sujExs.textContent = "";
    var edits = [];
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
      e.statement = area(r.ex.statement, 8);
      var hints = Array.isArray(r.ex.hints) ? r.ex.hints : r.ex.hint ? [r.ex.hint] : [];
      e.hints = [0, 1].map(function (n) {
        return area(hints[n] || "", 3);
      });
      e.solution = solutionEditor(r.sol.text);
      e.qe = questionEditor(r.ex.questions, r.sol.answers);
      // Sujet / Exercices tab
      var d1 = el("details", "dt-ex");
      d1.append(el("summary", "", i + 1 + ". " + (r.ex.label || r.id)));
      var g = el("div", "dt-grid");
      g.append(field("Titre de l’exercice", e.label), field("Difficulté", e.diff));
      d1.append(g, field("Énoncé (markdown)", e.statement), e.qe.structure);
      sujExs.append(d1);
      // Correction tab
      var d2 = el("details", "dt-ex");
      d2.append(el("summary", "", i + 1 + ". " + (r.ex.label || r.id)), e.qe.answers, field("Indice", e.hints[0]), field("Méthode", e.hints[1]), el("div", "dt-fl", k === "devoir" ? "Correction (une boîte par question)" : "Solution (une boîte par question)"), e.solution.node);
      corrExs.append(d2);
      edits.push(e);
    });
    if (!edits.length) {
      sujExs.append(el("p", "up-hint", "Aucun exercice."));
      corrExs.append(el("p", "up-hint", "Aucun exercice."));
    }
    onShow.corr = function () {
      edits.forEach(function (e) {
        e.qe.refreshAnswers();
      });
    };

    var save = btn("Enregistrer", "is-save", async function () {
      save.disabled = true;
      msg.className = "up-msg dt-foot-msg";
      msg.textContent = "Enregistrement…";
      try {
        var upd = {
          title: f.title.value.trim() || d.title,
          title_ar: f.title_ar.value.trim(),
          order: Number(f.order.value) || 0,
          published: f.published.checked,
          updatedAt: sdk.serverTimestamp(),
        };
        if (k === "chapter") upd.rappel = joinLesson(secs);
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
        edits.forEach(function (e) {
          var hs = e.hints
            .map(function (a) {
              return a.value.trim();
            })
            .filter(Boolean);
          var exRef = sdk.doc(db, "chapters", c.id, "exercises", e.id);
          var qd = e.qe.get();
          if (qd.problem) throw new Error((e.label.value.trim() || e.id) + " — " + qd.problem);
          b.update(exRef, { label: e.label.value.trim(), difficulty: e.diff.value, statement: e.statement.value, hints: hs, hint: hs[0] || "", questions: qd.questions.slice(0, 40) });
          b.update(sdk.doc(exRef, "private", "solution"), { text: e.solution.get(), answers: qd.answers });
        });
        await b.commit();
        Object.assign(c.d, upd);
        c.d.updatedAt = null;
        msg.className = "up-msg is-ok dt-foot-msg";
        msg.textContent = "Enregistré. Clique « Aperçu » pour voir le résultat.";
        render();
      } catch (e) {
        console.warn(e);
        msg.className = "up-msg is-error dt-foot-msg";
        msg.textContent = "Échec : " + (e.code || e.message);
      }
      save.disabled = false;
    });
    var pv = btn("Aperçu", "is-main", function () {
      openPreview(c, readFull, openModal);
    });
    m.foot.append(msg, pv, save);
    show("info");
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
