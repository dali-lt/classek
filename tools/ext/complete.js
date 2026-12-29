/* CODEK extension: completion. A short list of the words of the language and of the file, under the caret. */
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


export default function activate(ctx) {
  var pop = null;
  function closePop() {
    if (pop && pop.el.parentNode) pop.el.remove();
    pop = null;
    ctx.shared.popOpen = false;
  }
  function suggest(meta) {
    var ta = meta.ta;
    if (ta.selectionStart !== ta.selectionEnd) return closePop();
    var v = ta.value;
    var p = ta.selectionStart;
    var before = v.slice(0, p);
    var mm = /[$A-Za-z_][\w-]*$/.exec(before);
    if (!mm || mm[0].length < 2) return closePop();
    var word = mm[0];
    var all = wordsFor(meta.lang(), v.slice(0, p - word.length) + v.slice(p), before);
    var lw = word.toLowerCase();
    var res = all
      .filter(function (w) {
        return w.length > word.length && w.toLowerCase().indexOf(lw) === 0;
      })
      .slice(0, 7);
    if (!res.length) return closePop();
    closePop();
    var el = document.createElement("div");
    el.className = "cdk-pop";
    el.setAttribute("role", "listbox");
    pop = { el: el, items: res, i: 0, from: p - word.length, to: p, ta: ta };
    ctx.shared.popOpen = true;
    res.forEach(function (w, i) {
      var it = document.createElement("div");
      it.className = "cdk-pop-i" + (i === 0 ? " is-on" : "");
      it.setAttribute("role", "option");
      var b = document.createElement("b");
      var s1 = document.createElement("span");
      s1.textContent = w.slice(0, word.length);
      b.append(s1, document.createTextNode(w.slice(word.length)));
      it.append(b);
      it.addEventListener("mousedown", function (e) {
        e.preventDefault();
        pop.i = i;
        accept();
      });
      el.append(it);
    });
    var m = ctx.metrics(ta);
    var a = ctx.lineCol(v, p - word.length);
    var lineEnd = v.indexOf("\n", a.lineStart);
    var vc = ctx.visualCol(v.slice(a.lineStart, lineEnd < 0 ? v.length : lineEnd), p - word.length - a.lineStart, m.tab);
    ta.parentNode.append(el);
    var x = m.pl + vc * m.cw - ta.scrollLeft;
    var y = m.pt + (a.ln + 1) * m.lh - ta.scrollTop + 2;
    var maxX = ta.parentNode.clientWidth - el.offsetWidth - 8;
    el.style.left = Math.max(4, Math.min(x, maxX)) + "px";
    el.style.top = y + "px";
  }
  function move(d) {
    var kids = pop.el.children;
    kids[pop.i].classList.remove("is-on");
    pop.i = (pop.i + d + pop.items.length) % pop.items.length;
    kids[pop.i].classList.add("is-on");
  }
  function accept() {
    var w = pop.items[pop.i];
    var ta = pop.ta;
    var from = pop.from;
    var to = pop.to;
    closePop();
    ctx.put(ta, from, to, w);
  }
  var off = ctx.onField(function (meta) {
    var ta = meta.ta;
    var key = function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === " " || e.code === "Space")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        suggest(meta);
        return;
      }
      if (!pop || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopImmediatePropagation();
        move(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopImmediatePropagation();
        accept();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closePop();
      }
    };
    var input = function () {
      if (ctx.mode() === "manual") return closePop();
      suggest(meta);
    };
    var shut = function () {
      closePop();
    };
    var blur = function () {
      window.setTimeout(closePop, 120);
    };
    ta.addEventListener("keydown", key, true);
    ta.addEventListener("input", input);
    ta.addEventListener("scroll", shut);
    ta.addEventListener("click", shut);
    ta.addEventListener("blur", blur);
    return function () {
      ta.removeEventListener("keydown", key, true);
      ta.removeEventListener("input", input);
      ta.removeEventListener("scroll", shut);
      ta.removeEventListener("click", shut);
      ta.removeEventListener("blur", blur);
    };
  });
  return function () {
    off();
    closePop();
  };
}
