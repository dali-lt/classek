/* CODEK extension: matching brackets. The bracket next to the caret and its partner are marked. */
var PAIR = { "(": ")", "[": "]", "{": "}" };
var BACK = { ")": "(", "]": "[", "}": "{" };
export default function activate(ctx) {
  var force = false;
  function paint() {
    var c = ctx.cur();
    if (ctx.mode() === "manual" && !force) return ctx.marks.set("match", []);
    if (!c || c.ta.selectionStart !== c.ta.selectionEnd) return ctx.marks.set("match", []);
    var v = c.ta.value;
    var p = c.ta.selectionStart;
    var idx = -1;
    if (p > 0 && (PAIR[v.charAt(p - 1)] || BACK[v.charAt(p - 1)])) idx = p - 1;
    else if (PAIR[v.charAt(p)] || BACK[v.charAt(p)]) idx = p;
    if (idx < 0) return ctx.marks.set("match", []);
    var ch = v.charAt(idx);
    var dir = PAIR[ch] ? 1 : -1;
    var want = PAIR[ch] || BACK[ch];
    var depth = 0;
    for (var k = idx, n = 0; k >= 0 && k < v.length && n < 20000; k += dir, n++) {
      var t = v.charAt(k);
      if (t === ch) depth++;
      else if (t === want) {
        depth--;
        if (depth === 0) {
          ctx.marks.set("match", [
            { a: idx, b: idx + 1, cls: "bm" },
            { a: k, b: k + 1, cls: "bm" },
          ]);
          return;
        }
      }
    }
    ctx.marks.set("match", []);
  }
  var offSel = ctx.onSelect(paint);
  var key = function (e) {
    if (ctx.mode() === "manual" && (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "m" || e.key === "M")) {
      e.preventDefault();
      force = true;
      paint();
      force = false;
    }
  };
  document.addEventListener("keydown", key, true);
  var offF = ctx.onField(function (meta) {
    meta.ta.addEventListener("input", paint);
    return function () {
      meta.ta.removeEventListener("input", paint);
    };
  });
  return function () {
    offSel();
    offF();
    document.removeEventListener("keydown", key, true);
    ctx.marks.set("match", []);
  };
}
