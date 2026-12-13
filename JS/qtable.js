/* "Tableau" answer field: the first column is the statement of each line, the other columns are typed
   (check box, short text, drop-down list). Shared by the student page and the admin editor.
   Question:  { type: "table", rowHeader, rows: [text], cols: [{ label, kind: "check"|"text"|"select", options: [text] }] }
   Values and answers are ONE flat list, line after line: v[row * cols.length + col]
   (check: true/false, select: index or null, text: a string; "a | b" in an answer = two accepted texts). */

export var TABLE_KINDS = [
  ["check", "Case à cocher"],
  ["text", "Texte court"],
  ["select", "Liste déroulante"],
];

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
function norm(v) {
  return String(v == null ? "" : v).trim().toLowerCase().replace(/\s+/g, " ").replace(/,/g, ".");
}
function clean(s) {
  return String(s || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

/* the lines of a statement written "- (a) …", "(b) …", "c) …" (or plain bullets) */
export function extractRows(statement) {
  var text = String(statement || "");
  var fence = false;
  var lettered = [];
  var bullets = [];
  text.split("\n").forEach(function (line) {
    if (/^\s*```/.test(line)) {
      fence = !fence;
      return;
    }
    if (fence) return;
    var m = /^\s*(?:[-*•]\s*)?\(\s*([a-zA-Z]|\d{1,2})\s*\)\s*(.+)$/.exec(line) || /^\s*(?:[-*•]\s*)?([a-zA-Z])[).]\s+(.+)$/.exec(line);
    if (m) {
      lettered.push(clean(m[2]));
      return;
    }
    var b = /^\s*[-*•]\s+(.+)$/.exec(line);
    if (b) bullets.push(clean(b[1]));
  });
  if (lettered.length >= 2) return lettered;
  if (bullets.length >= 2) return bullets;
  // everything on one line: "… - (a) text - (b) text"
  var parts = text.replace(/```[\s\S]*?```/g, " ").split(/(?:^|\s)[-–•]?\s*\(([a-zA-Z])\)\s+/);
  var out = [];
  for (var i = 2; i < parts.length; i += 2) out.push(clean(parts[i]));
  return out.length >= 2 ? out : [];
}

export function tableCols(q) {
  return (Array.isArray(q.cols) ? q.cols : []).filter(function (c) {
    return c && typeof c === "object";
  });
}
export function emptyVal(col) {
  return col.kind === "check" ? false : col.kind === "select" ? null : "";
}
export function emptyAnswers(q) {
  var cols = tableCols(q);
  var out = [];
  (q.rows || []).forEach(function () {
    cols.forEach(function (c) {
      out.push(emptyVal(c));
    });
  });
  return out;
}
function gradable(col, a) {
  if (col.kind === "check") return a !== undefined && a !== null;
  if (col.kind === "select") return a !== undefined && a !== null && a !== "";
  return norm(a) !== "";
}
function cellRight(col, v, a) {
  if (col.kind === "check") return !!v === !!a;
  if (col.kind === "select") return v !== undefined && v !== null && v !== "" && Number(v) === Number(a);
  var list = String(a).split("|");
  return norm(v) !== "" && list.some(function (x) {
    return norm(x) === norm(v);
  });
}
/* marks every line: { rows: [true | false | null], n: lines right, m: lines that can be marked } */
export function tableScore(q, vals, ans) {
  var cols = tableCols(q);
  var res = { rows: [], n: 0, m: 0 };
  (q.rows || []).forEach(function (_, ri) {
    var any = false;
    var ok = true;
    cols.forEach(function (c, ci) {
      var a = Array.isArray(ans) ? ans[ri * cols.length + ci] : undefined;
      if (!gradable(c, a)) return;
      any = true;
      var v = Array.isArray(vals) ? vals[ri * cols.length + ci] : undefined;
      if (!cellRight(c, v, a)) ok = false;
    });
    res.rows.push(any ? ok : null);
    if (any) {
      res.m++;
      if (ok) res.n++;
    }
  });
  return res;
}
/* the right answer of one line, as a short text: "Valide · Correction : h1" */
export function tableGood(q, ans, ri, ar) {
  var cols = tableCols(q);
  var parts = [];
  cols.forEach(function (c, ci) {
    var a = Array.isArray(ans) ? ans[ri * cols.length + ci] : undefined;
    if (!gradable(c, a)) return;
    var lab = (ar && c.label_ar) || c.label || "";
    if (c.kind === "check") {
      if (a) parts.push(lab);
    } else if (c.kind === "select") parts.push(lab + " : " + (((ar && c.options_ar) || c.options || [])[Number(a)] || ""));
    else parts.push(lab + " : " + String(a).split("|")[0].trim());
  });
  return parts.join(" · ");
}
/* a line counts as filled when something was ticked, picked or typed in it */
export function tableFilled(q, vals) {
  var cols = tableCols(q);
  var rows = (q.rows || []).length;
  if (!rows || !Array.isArray(vals)) return 0;
  var n = 0;
  for (var r = 0; r < rows; r++) {
    for (var c = 0; c < cols.length; c++) {
      var v = vals[r * cols.length + c];
      if (v === true || (v !== false && v !== null && v !== undefined && String(v).trim() !== "")) {
        n++;
        break;
      }
    }
  }
  return n / rows;
}

/* The table itself. vals: the flat list (changed in place); onSet(index, value) is called on every change.
   o: { ar: show the Arabic texts when there are some } */
export function tableNode(q, vals, onSet, o) {
  o = o || {};
  var ar = !!o.ar;
  var cols = tableCols(q);
  var rows = (ar && Array.isArray(q.rows_ar) && q.rows_ar.length === (q.rows || []).length ? q.rows_ar : q.rows) || [];
  var wrap = el("div", "qt-wrap");
  var tb = el("table", "qt");
  var head = el("tr", "qt-h");
  head.append(el("th", "qt-first", ((ar && q.rowHeader_ar) || q.rowHeader || "Énoncé")));
  cols.forEach(function (c) {
    head.append(el("th", "", (ar && c.label_ar) || c.label || ""));
  });
  tb.append(head);
  rows.forEach(function (rt, ri) {
    var tr = el("tr", "qt-row");
    var th = el("td", "qt-first");
    var tt = el("span", "qt-t");
    String(rt == null ? "" : rt)
      .split(/(`[^`]+`)/)
      .forEach(function (part) {
        if (!part) return;
        if (part[0] === "`" && part.length > 2) tt.append(el("code", "", part.slice(1, -1)));
        else tt.append(document.createTextNode(part.replace(/\*\*/g, "")));
      });
    th.append(el("span", "qt-n", String(ri + 1)), tt);
    tr.append(th);
    cols.forEach(function (c, ci) {
      var idx = ri * cols.length + ci;
      var td = el("td", "qt-c qt-" + c.kind);
      td.setAttribute("data-label", (ar && c.label_ar) || c.label || "");
      var cur = vals[idx];
      if (c.kind === "check") {
        var b = el("button", "qt-cb" + (cur === true ? " is-on" : ""));
        b.type = "button";
        b.setAttribute("role", "checkbox");
        b.setAttribute("aria-checked", cur === true ? "true" : "false");
        b.setAttribute("aria-label", (c.label || "") + " " + (ri + 1));
        b.addEventListener("click", function () {
          var on = !b.classList.contains("is-on");
          b.classList.toggle("is-on", on);
          b.setAttribute("aria-checked", on ? "true" : "false");
          vals[idx] = on;
          onSet(idx, on);
        });
        td.append(b);
      } else if (c.kind === "select") {
        var s = el("select", "qt-sel");
        var z = el("option", "", "—");
        z.value = "";
        s.append(z);
        ((ar && Array.isArray(c.options_ar) && c.options_ar.length ? c.options_ar : c.options) || []).forEach(function (op, k) {
          var oe = el("option", "", op);
          oe.value = String(k);
          s.append(oe);
        });
        s.value = cur === null || cur === undefined || cur === "" ? "" : String(cur);
        s.addEventListener("change", function () {
          var v = s.value === "" ? null : Number(s.value);
          vals[idx] = v;
          onSet(idx, v);
        });
        td.append(s);
      } else {
        var inp = el("input", "qt-in");
        inp.type = "text";
        inp.value = typeof cur === "string" ? cur : "";
        inp.autocomplete = "off";
        inp.addEventListener("input", function () {
          vals[idx] = inp.value;
          onSet(idx, inp.value);
        });
        td.append(inp);
      }
      tr.append(td);
    });
    tb.append(tr);
  });
  wrap.append(tb);
  return wrap;
}
