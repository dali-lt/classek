/* Admin: the "Éditeur" tab. Controls the extensions of the CODEK editor.
   - the list is numbered; a click opens one extension: name, description (FR / AR), shown or hidden, Auto/Manuel shortcut and its CODE
   - the code can be edited by hand, or replaced by loading another .js file
   - "+ Ajouter une extension" creates a new one (from a template or from a .js file)
   The result is one small file, tools/ext/catalog.json: download it (or copy it) and replace the file in the repo. Only the code of
   extensions that were changed or added is stored in it; the others keep their file in tools/ext/. */
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
var BASE = {
  snippets: { show: true, dz: "تكتب اختصار صغير وتضغط Tab، والمحرر يكتبلك الكود الكامل. مثال: تكتب ul>li*3 وتضغط Tab، تطلعلك قائمة فيها 3 عناصر. تربّحك برشا وقت.", fr: ["Snippets et abréviations", "ul>li*3 puis Tab · for, def, log…"], ar: ["مقتطفات واختصارات", "ul>li*3 ثم Tab · for, def, log…"], ic: "snippet", modes: "Ctrl+E" },
  complete: { show: true, dz: "وإنت تكتب، يقترحلك كلمات تكمّل بيها (كيما class ولا display). تختار بالأسهم وتضغط Tab. تنقص الغلطات في الكتابة.", fr: ["Autocomplétion", "Suggère les mots du langage et du fichier"], ar: ["الإكمال التلقائي", "يقترح كلمات اللغة والملف"], ic: "list", modes: "Ctrl+Espace" },
  find: { show: true, dz: "تلوّج على كلمة في الملف اللي قدّامك وتبدّلها بكلمة أخرى مرة وحدة. تفتحها بالأيقونة 🔍 فوق المحرر ولا بـ Ctrl+F.", fr: ["Rechercher et remplacer", "Ctrl+F · Ctrl+H"], ar: ["بحث واستبدال", "Ctrl+F · Ctrl+H"], ic: "search", modes: "" },
  match: { show: true, dz: "كي تحط الـ curseur على قوس ( ولا { ولا [ يضوّيلك القوس اللي يسكّرو. تعاونك ما تنساش تسكّر قوس.", fr: ["Parenthèses jumelées", "Montre la parenthèse qui correspond"], ar: ["الأقواس المتقابلة", "يُظهر القوس المقابل"], ic: "match", modes: "Ctrl+M" },
};
var ICONS = ["bolt", "snippet", "list", "search", "match", "brackets", "check", "puzzle"];
var TEMPLATE = `/* Mon extension CODEK.
   ctx.cur()            -> { ta, lang() } : le fichier ouvert (ta = le textarea)
   ctx.onField(make)    -> appelle make({ ta, lang }) pour chaque fichier ; renvoie une fonction qui arrête tout
   ctx.onSelect(fn)     -> fn quand le curseur bouge
   ctx.put(ta, from, to, text) -> remplace du texte (annulable avec Ctrl+Z)
   ctx.mode()           -> "auto" ou "manual" (choix de l'élève)
   ctx.marks.set(key, [{ a, b, cls }]) -> surligne de a à b
   On renvoie une fonction qui nettoie tout quand l'extension est désinstallée. */
export default function activate(ctx) {
  var off = ctx.onField(function (meta) {
    var key = function (e) {
      if (ctx.mode() === "manual" && !(e.ctrlKey && e.key === "k")) return;
      /* ... ton code ici ... */
    };
    meta.ta.addEventListener("keydown", key);
    return function () {
      meta.ta.removeEventListener("keydown", key);
    };
  });
  return function () {
    off();
  };
}
`;

export function initEditorAdmin(ctx) {
  var pane = ctx.pane;
  var data = {}; // id -> { show, fr, ar, ic, modes, code? }
  var order = [];
  var orig = {}; // id -> original source of the file in tools/ext/
  var cur = null;
  function fresh() {
    data = JSON.parse(JSON.stringify(BASE));
    order = Object.keys(BASE);
  }
  fresh();

  pane.textContent = "";
  var head = el("div", "ed-head");
  head.append(el("h3", "", "Extensions de l’éditeur CODEK"));
  head.append(el("p", "ed-note", "Clique sur une extension pour la modifier : texte, code (à la main ou en chargeant un autre fichier .js), visible ou masquée. Rien n’est installé par défaut chez l’élève. Quand tu as fini, télécharge catalog.json et remplace tools/ext/catalog.json dans le dépôt."));
  var view = el("div", "ed-view");
  var bar = el("div", "ed-bar");
  var add = el("button", "ed-btn", "+ Ajouter une extension");
  var dl = el("button", "ed-btn is-main", "Télécharger catalog.json");
  var cp = el("button", "ed-btn", "Copier le JSON");
  var msg = el("span", "ed-msg");
  [add, dl, cp].forEach(function (b) {
    b.type = "button";
  });
  bar.append(add, dl, cp, msg);
  pane.append(head, view, bar);

  function say(t, bad) {
    msg.textContent = t;
    msg.className = "ed-msg" + (bad ? " is-bad" : "");
    window.clearTimeout(say.t);
    say.t = window.setTimeout(function () {
      msg.textContent = "";
    }, 3500);
  }
  function json() {
    var out = {};
    order.forEach(function (id) {
      var d = data[id];
      var o = { show: d.show, fr: d.fr, ar: d.ar, dz: d.dz || "" };
      if (!BASE[id] || d.ic !== BASE[id].ic) o.ic = d.ic;
      if (!BASE[id] || d.modes !== BASE[id].modes) o.modes = d.modes || "";
      if (typeof d.code === "string" && d.code && d.code !== orig[id]) o.code = d.code;
      out[id] = o;
    });
    return JSON.stringify(out, null, 2) + "\n";
  }
  function srcOf(id) {
    return typeof data[id].code === "string" ? data[id].code : orig[id] || "";
  }
  function fetchOrig(id) {
    if (!BASE[id] || orig[id] != null) return Promise.resolve();
    return fetch("./tools/ext/" + id + ".js", { cache: "no-cache" })
      .then(function (r) {
        return r.ok ? r.text() : "";
      })
      .then(function (t) {
        orig[id] = t;
      })
      .catch(function () {});
  }

  // ---- the numbered list
  function paintList() {
    cur = null;
    view.textContent = "";
    var list = el("div", "ed-rows");
    order.forEach(function (id, k) {
      var d = data[id];
      var changed = (typeof d.code === "string" && d.code !== orig[id]) || false;
      var r = el("button", "ed-row" + (d.show ? "" : " is-off"));
      r.type = "button";
      var n = el("span", "ed-n", String(k + 1));
      var nm = el("span", "ed-nm");
      nm.append(el("b", "", d.fr[0]), el("em", "", d.fr[1]));
      var tags = el("span", "ed-tags");
      tags.append(el("i", "ed-id", id));
      if (!BASE[id]) tags.append(el("i", "ed-tag", "Ajoutée"));
      else if (changed) tags.append(el("i", "ed-tag", "Code modifié"));
      tags.append(el("i", "ed-tag " + (d.show ? "is-ok" : "is-no"), d.show ? "Proposée" : "Masquée"));
      r.append(n, nm, tags, el("span", "ed-go", "›"));
      r.addEventListener("click", function () {
        openOne(id);
      });
      list.append(r);
    });
    view.append(list);
  }

  // ---- one extension
  function field(label, val, on, rtl) {
    var w = el("label", "ed-f");
    w.append(el("span", "", label));
    var i = el("input");
    i.type = "text";
    i.value = val;
    if (rtl) i.dir = "rtl";
    i.addEventListener("input", function () {
      on(i.value);
    });
    w.append(i);
    return w;
  }
  function openOne(id) {
    cur = id;
    var d = data[id];
    view.textContent = "";
    var back = el("button", "ed-back", "‹ Toutes les extensions");
    back.type = "button";
    back.addEventListener("click", paintList);
    var top = el("div", "ed-top");
    top.append(el("b", "", (order.indexOf(id) + 1) + ". " + id));
    var sw = el("label", "ed-sw");
    var cb = el("input");
    cb.type = "checkbox";
    cb.checked = d.show;
    var txt = el("span", "", d.show ? "Proposée" : "Masquée");
    cb.addEventListener("change", function () {
      d.show = cb.checked;
      txt.textContent = d.show ? "Proposée" : "Masquée";
    });
    sw.append(cb, txt);
    top.append(sw);
    var g = el("div", "ed-grid");
    g.append(
      field("Nom (FR)", d.fr[0], function (v) { d.fr[0] = v; }),
      field("Description (FR)", d.fr[1], function (v) { d.fr[1] = v; }),
      field("الاسم (AR)", d.ar[0], function (v) { d.ar[0] = v; }, true),
      field("الوصف (AR)", d.ar[1], function (v) { d.ar[1] = v; }, true),
      field("Explication en darija (ce que voit l’élève)", d.dz || "", function (v) { d.dz = v; }, true),
      field("Raccourci du mode Manuel (vide = pas de choix Auto / Manuel)", d.modes || "", function (v) { d.modes = v.trim(); })
    );
    var icw = el("label", "ed-f");
    icw.append(el("span", "", "Icône"));
    var sel = el("select");
    ICONS.forEach(function (n) {
      var o = el("option", "", n);
      o.value = n;
      sel.append(o);
    });
    sel.value = d.ic || "bolt";
    sel.addEventListener("change", function () {
      d.ic = sel.value;
    });
    icw.append(sel);
    g.append(icw);

    var code = el("textarea", "ed-code");
    code.spellcheck = false;
    code.wrap = "off";
    code.value = "…";
    fetchOrig(id).then(function () {
      if (cur === id) code.value = srcOf(id);
    });
    code.addEventListener("input", function () {
      d.code = code.value;
    });
    var cbar = el("div", "ed-cbar");
    var file = el("input");
    file.type = "file";
    file.accept = ".js,text/javascript";
    file.hidden = true;
    var load = el("button", "ed-btn", "Charger un fichier .js");
    var test = el("button", "ed-btn", "Tester le code");
    cbar.append(load, test, file);
    load.type = test.type = "button";
    load.addEventListener("click", function () {
      file.click();
    });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      f.text().then(function (t) {
        code.value = t;
        d.code = t;
        say("Fichier chargé : " + f.name);
      });
      file.value = "";
    });
    test.addEventListener("click", function () {
      var url = URL.createObjectURL(new Blob([code.value], { type: "text/javascript" }));
      import(url).then(
        function (m) {
          say(typeof m.default === "function" ? "Code valide : export default function activate(ctx)" : "Il manque : export default function activate(ctx) {…}", typeof m.default !== "function");
          URL.revokeObjectURL(url);
        },
        function (e) {
          say("Erreur : " + (e && e.message ? e.message : e), true);
          URL.revokeObjectURL(url);
        }
      );
    });
    if (BASE[id]) {
      var rst = el("button", "ed-btn", "Rétablir le code d’origine");
      rst.type = "button";
      rst.addEventListener("click", function () {
        delete d.code;
        code.value = orig[id] || "";
        say("Code d’origine rétabli");
      });
      cbar.append(rst);
    } else {
      var del = el("button", "ed-btn is-danger", "Supprimer l’extension");
      del.type = "button";
      del.addEventListener("click", function () {
        if (!window.confirm("Supprimer « " + d.fr[0] + " » ?")) return;
        delete data[id];
        order.splice(order.indexOf(id), 1);
        paintList();
      });
      cbar.append(del);
    }
    view.append(back, top, g, el("div", "ed-cl", "Code (JavaScript)"), code, cbar);
  }

  // ---- add
  add.addEventListener("click", function () {
    var n = 1;
    while (data["ext-" + n]) n++;
    var id = "ext-" + n;
    data[id] = { show: true, fr: ["Nouvelle extension", "Ce qu’elle fait"], ar: ["إضافة جديدة", "ما تفعله"], ic: "bolt", modes: "", code: TEMPLATE };
    order.push(id);
    openOne(id);
  });
  dl.addEventListener("click", function () {
    var a = el("a");
    a.href = URL.createObjectURL(new Blob([json()], { type: "application/json" }));
    a.download = "catalog.json";
    document.body.append(a);
    a.click();
    a.remove();
    say("Fichier téléchargé : remplace tools/ext/catalog.json");
  });
  cp.addEventListener("click", function () {
    try {
      navigator.clipboard.writeText(json()).then(function () {
        say("JSON copié");
      });
    } catch (e) {
      say("Copie impossible", true);
    }
  });

  function load() {
    fetch("./tools/ext/catalog.json", { cache: "no-cache" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (j) {
        if (!j) return;
        fresh();
        Object.keys(j).forEach(function (id) {
          var c = j[id];
          if (!c || !/^[a-z0-9-]{1,40}$/.test(id)) return;
          var b = BASE[id];
          data[id] = {
            show: c.show !== false,
            fr: c.fr && c.fr.length === 2 ? c.fr.slice() : b ? b.fr.slice() : [id, ""],
            ar: c.ar && c.ar.length === 2 ? c.ar.slice() : b ? b.ar.slice() : [id, ""],
            dz: typeof c.dz === "string" ? c.dz : b ? b.dz : "",
            ic: c.ic || (b ? b.ic : "bolt"),
            modes: typeof c.modes === "string" ? c.modes : b ? b.modes : "",
          };
          if (typeof c.code === "string" && c.code) data[id].code = c.code;
          if (order.indexOf(id) < 0) order.push(id);
        });
        if (!cur) paintList();
      })
      .catch(function () {});
  }
  paintList();
  load();
  Object.keys(BASE).forEach(fetchOrig);
  return { reload: load };
}
