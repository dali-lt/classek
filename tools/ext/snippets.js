/* CODEK extension: snippets and abbreviations. Tab after "ul>li*3", "center" (CSS), "def" (Python), "pdo" (PHP), "sel" (SQL)... */
var TAGS = "a abbr article aside audio b body br button canvas caption code div em fieldset figure footer form h1 h2 h3 h4 h5 h6 head header hr html i iframe img input label legend li link main meta nav ol option p pre script section select small span strong style sub summary sup table tbody td textarea tfoot th thead title tr u ul video".split(" ");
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


export default function activate(ctx) {
  function expand(meta) {
    var ta = meta.ta;
    if (ta.selectionStart !== ta.selectionEnd) return false;
    var v = ta.value;
    var p = ta.selectionStart;
    var lc = ctx.lineCol(v, p);
    var lineBefore = v.slice(lc.lineStart, p);
    var indent = /^[ \t]*/.exec(lineBefore)[0];
    var tm = /[^\s]+$/.exec(lineBefore);
    if (!tm) return false;
    var tok = tm[0];
    var lg = meta.lang();
    var out = null;
    if (lg === "html" || lg === "htmlsrc") {
      if (/[<]|>$/.test(tok) || /^[>+]/.test(tok)) return false;
      if (tok === "!") out = '<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <title>$0</title>\n</head>\n<body>\n  \n</body>\n</html>';
      else if (tok === "link:css") out = '<link rel="stylesheet" href="$0">';
      else if (tok === "script:src") out = '<script src="$0"></script>';
      else if (/^[A-Za-z][\w-]*$/.test(tok) && TAGS.indexOf(tok) < 0) return false;
      else out = emmet(tok);
    } else {
      var t = SN[lg] && SN[lg][tok];
      out = t == null ? null : t;
    }
    if (out == null) return false;
    var text = out.replace(/\n/g, "\n" + indent);
    var at = text.indexOf("$0");
    var clean = text.replace("$0", "");
    var from = p - tok.length;
    ctx.put(ta, from, p, clean);
    var caret = from + (at < 0 ? clean.length : at);
    ta.setSelectionRange(caret, caret);
    return true;
  }
  return ctx.onField(function (meta) {
    var fn = function (e) {
      if (e.isComposing) return;
      if (ctx.mode() === "manual") {
        if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "e" || e.key === "E") && expand(meta)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (ctx.shared.popOpen) return; // the completion list takes the Tab
      if (e.key === "Tab" && expand(meta)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    meta.ta.addEventListener("keydown", fn, true);
    return function () {
      meta.ta.removeEventListener("keydown", fn, true);
    };
  });
}
