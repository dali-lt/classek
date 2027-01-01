/* CODEK extension: find and replace (Ctrl+F, Ctrl+H, or the magnifier of the left bar). The results are marked in the text. */
export default function activate(ctx) {
  var tx = ctx.tx;
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var fb = el("div", "cdk-find");
  fb.hidden = true;
  var fIn = el("input", "cdk-find-in");
  fIn.type = "text";
  fIn.placeholder = tx.findPh;
  fIn.setAttribute("aria-label", tx.findPh);
  var rIn = el("input", "cdk-find-in");
  rIn.type = "text";
  rIn.placeholder = tx.replPh;
  rIn.setAttribute("aria-label", tx.replPh);
  var fCount = el("span", "cdk-find-n");
  function btn(txt, title, fn, ic) {
    var b = el("button", "cdk-find-b", ic ? "" : txt);
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    if (ic) b.append(ctx.icon(ic, 14));
    b.addEventListener("click", fn);
    return b;
  }
  var fCase = btn("Aa", "Aa", function () {
    fCase.classList.toggle("is-on");
    findAll(true);
  });
  var row1 = el("div", "cdk-find-r");
  row1.append(fIn, fCount, fCase, btn("", tx.prev, function () { step(-1); }, "up"), btn("", tx.next, function () { step(1); }, "down"), btn("", tx.close, close, "x"));
  var row2 = el("div", "cdk-find-r");
  row2.append(rIn, btn(tx.repl, tx.repl, replaceOne), btn(tx.replAll, tx.replAll, replaceAll));
  fb.append(row1, row2);
  ctx.win.win.append(fb);
  var hits = [];
  var hitI = -1;
  function findAll(jump) {
    var c = ctx.cur();
    hits = [];
    hitI = -1;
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
    var c = ctx.cur();
    var q = fIn.value;
    ctx.marks.set(
      "find",
      hits.map(function (a, i) {
        return { a: a, b: a + q.length, cls: "fm" + (i === hitI ? " is-on" : "") };
      })
    );
    fCount.textContent = !q ? "" : hits.length ? hitI + 1 + "/" + hits.length : tx.none;
    fCount.className = "cdk-find-n" + (q && !hits.length ? " is-bad" : "");
    if (jump && c && hitI >= 0) reveal(c.ta, hits[hitI], hits[hitI] + q.length);
  }
  function reveal(ta, a, b) {
    var m = ctx.metrics(ta);
    var l = ctx.lineCol(ta.value, a).ln;
    var y = m.pt + l * m.lh;
    if (y < ta.scrollTop + m.lh || y > ta.scrollTop + ta.clientHeight - m.lh * 3) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    ta.setSelectionRange(a, b);
    ctx.marks.draw();
  }
  function step(d) {
    if (!hits.length) return findAll(true);
    hitI = (hitI + d + hits.length) % hits.length;
    paintHits(true);
  }
  function replaceOne() {
    var c = ctx.cur();
    if (!c || hitI < 0) return;
    var a = hits[hitI];
    ctx.put(c.ta, a, a + fIn.value.length, rIn.value);
    findAll(true);
  }
  function replaceAll() {
    var c = ctx.cur();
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
    ctx.put(c.ta, 0, v.length, out);
    findAll(false);
  }
  function open(withReplace) {
    var c = ctx.cur();
    if (ctx.shared.closeOthers) ctx.shared.closeOthers("find");
    fb.hidden = false;
    tool.classList.add("is-on");
    var s = c && c.ta.selectionStart !== c.ta.selectionEnd ? c.ta.value.slice(c.ta.selectionStart, c.ta.selectionEnd) : "";
    if (s && s.indexOf("\n") < 0) fIn.value = s;
    findAll(true);
    (withReplace ? rIn : fIn).focus();
    (withReplace ? rIn : fIn).select();
  }
  function close(quiet) {
    fb.hidden = true;
    tool.classList.remove("is-on");
    hits = [];
    ctx.marks.set("find", []);
    var c = ctx.cur();
    if (c && quiet !== true) c.ta.focus();
  }
  ctx.shared.openFind = open;
  ctx.shared.closeFind = function () {
    if (!fb.hidden) close(true);
  };
  // the magnifier in the editor's tab bar: opens / closes the find box
  var tool = el("button", "cdk-ftool");
  tool.type = "button";
  tool.title = tx.findPh + " (Ctrl+F)";
  tool.setAttribute("aria-label", tx.findPh);
  tool.append(ctx.icon("search", 16));
  tool.addEventListener("click", function () {
    if (fb.hidden) open(false);
    else close();
  });
  var tabsEl = ctx.win.win.querySelector(".pg-tabs");
  var tabBar = tabsEl ? tabsEl.parentElement : null;
  if (tabBar) tabBar.append(tool);
  fIn.addEventListener("input", function () {
    findAll(true);
  });
  fb.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.target === rIn) replaceOne();
      else step(e.shiftKey ? -1 : 1);
    }
  });
  var offF = ctx.onField(function (meta) {
    var ta = meta.ta;
    var key = function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        var k = e.key.toLowerCase();
        if (k === "f" || k === "h") {
          e.preventDefault();
          open(k === "h");
        }
      }
    };
    var input = function () {
      if (!fb.hidden) findAll(false);
    };
    ta.addEventListener("keydown", key, true);
    ta.addEventListener("input", input);
    return function () {
      ta.removeEventListener("keydown", key, true);
      ta.removeEventListener("input", input);
    };
  });
  var tabs = function () {
    window.setTimeout(function () {
      if (!fb.hidden) findAll(false);
    }, 30);
  };
  ctx.win.win.addEventListener("click", tabs);
  return function () {
    offF();
    ctx.win.win.removeEventListener("click", tabs);
    ctx.marks.set("find", []);
    fb.remove();
    tool.remove();
    delete ctx.shared.openFind;
    delete ctx.shared.closeFind;
  };
}
