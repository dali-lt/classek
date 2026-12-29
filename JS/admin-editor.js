/* Admin: the "Éditeur" tab. Controls the list of extensions of the CODEK editor: which ones are offered to the students,
   and their name / description (French and Arabic). The result is a small file, tools/ext/catalog.json: download it (or copy
   it) and put it in the repo at tools/ext/catalog.json. The students' editor reads that file when it opens. */
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
var IDS = ["snippets", "complete", "find", "match"];
var BASE = {
  snippets: { show: true, fr: ["Snippets et abréviations", "ul>li*3 puis Tab · for, def, log…"], ar: ["مقتطفات واختصارات", "ul>li*3 ثم Tab · for, def, log…"] },
  complete: { show: true, fr: ["Autocomplétion", "Suggère les mots du langage et du fichier"], ar: ["الإكمال التلقائي", "يقترح كلمات اللغة والملف"] },
  find: { show: true, fr: ["Rechercher et remplacer", "Ctrl+F · Ctrl+H"], ar: ["بحث واستبدال", "Ctrl+F · Ctrl+H"] },
  match: { show: true, fr: ["Parenthèses jumelées", "Montre la parenthèse qui correspond"], ar: ["الأقواس المتقابلة", "يُظهر القوس المقابل"] },
};

export function initEditorAdmin(ctx) {
  var pane = ctx.pane;
  var data = JSON.parse(JSON.stringify(BASE));
  pane.textContent = "";
  var head = el("div", "ed-head");
  head.append(el("h3", "", "Extensions de l’éditeur CODEK"));
  head.append(el("p", "ed-note", "Choisis les extensions proposées aux élèves (rien n’est installé par défaut : chaque élève installe ce dont il a besoin) et modifie leur nom et leur description. Ensuite télécharge catalog.json et remplace le fichier tools/ext/catalog.json du dépôt."));
  var list = el("div", "ed-list");
  var bar = el("div", "ed-bar");
  var dl = el("button", "ed-btn is-main", "Télécharger catalog.json");
  var cp = el("button", "ed-btn", "Copier le JSON");
  var rs = el("button", "ed-btn", "Rétablir");
  var msg = el("span", "ed-msg");
  [dl, cp, rs].forEach(function (b) {
    b.type = "button";
  });
  bar.append(dl, cp, rs, msg);
  pane.append(head, list, bar);

  function json() {
    var out = {};
    IDS.forEach(function (id) {
      out[id] = data[id];
    });
    return JSON.stringify(out, null, 2) + "\n";
  }
  function say(t) {
    msg.textContent = t;
    window.setTimeout(function () {
      msg.textContent = "";
    }, 2200);
  }
  function field(label, val, on) {
    var w = el("label", "ed-f");
    w.append(el("span", "", label));
    var i = el("input");
    i.type = "text";
    i.value = val;
    i.addEventListener("input", function () {
      on(i.value);
    });
    w.append(i);
    return w;
  }
  function paint() {
    list.textContent = "";
    IDS.forEach(function (id) {
      var d = data[id];
      var card = el("div", "ed-card" + (d.show ? "" : " is-off"));
      var top = el("div", "ed-top");
      top.append(el("b", "", id));
      var sw = el("label", "ed-sw");
      var cb = el("input");
      cb.type = "checkbox";
      cb.checked = d.show;
      cb.addEventListener("change", function () {
        d.show = cb.checked;
        card.classList.toggle("is-off", !d.show);
        txt.textContent = d.show ? "Proposée" : "Masquée";
      });
      var txt = el("span", "", d.show ? "Proposée" : "Masquée");
      sw.append(cb, txt);
      top.append(sw);
      card.append(top);
      var g = el("div", "ed-grid");
      g.append(
        field("Nom (FR)", d.fr[0], function (v) { d.fr[0] = v; }),
        field("Description (FR)", d.fr[1], function (v) { d.fr[1] = v; }),
        field("الاسم (AR)", d.ar[0], function (v) { d.ar[0] = v; }),
        field("الوصف (AR)", d.ar[1], function (v) { d.ar[1] = v; })
      );
      g.querySelectorAll(".ed-f:nth-child(n+3) input").forEach(function (i) {
        i.dir = "rtl";
      });
      card.append(g);
      list.append(card);
    });
  }
  dl.addEventListener("click", function () {
    var a = el("a");
    a.href = URL.createObjectURL(new Blob([json()], { type: "application/json" }));
    a.download = "catalog.json";
    document.body.append(a);
    a.click();
    a.remove();
    say("Fichier téléchargé");
  });
  cp.addEventListener("click", function () {
    try {
      navigator.clipboard.writeText(json()).then(function () {
        say("JSON copié");
      });
    } catch (e) {
      say("Copie impossible");
    }
  });
  rs.addEventListener("click", function () {
    data = JSON.parse(JSON.stringify(BASE));
    paint();
    load();
  });
  function load() {
    fetch("./tools/ext/catalog.json", { cache: "no-cache" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (j) {
        if (!j) return;
        IDS.forEach(function (id) {
          var c = j[id];
          if (!c) return;
          data[id] = {
            show: c.show !== false,
            fr: c.fr && c.fr.length === 2 ? c.fr.slice() : data[id].fr,
            ar: c.ar && c.ar.length === 2 ? c.ar.slice() : data[id].ar,
          };
        });
        paint();
      })
      .catch(function () {});
  }
  paint();
  load();
  return { reload: load };
}
