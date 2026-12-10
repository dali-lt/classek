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
    var view = el("a", "an-btn is-main", "Voir sur le site");
    view.href = "student.html#c=" + encodeURIComponent(c.id);
    view.target = "_blank";
    view.rel = "noopener";
    view.title = d.published ? "Ouvre la page telle que l’élève la voit" : "Masqué : l’élève ne le voit pas. Publie-le d’abord pour le tester, puis masque-le à nouveau.";
    acts.append(
      view,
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
      })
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
      say("« " + (f.data.title || c.id) + " » remplacé. Clique « Voir sur le site » pour vérifier.", "ok");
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

  async function openEditor(c) {
    var d = c.d;
    var k = kindOf(d);
    var m = openModal("Modifier · " + (d.title || c.id));
    var msg = el("p", "up-msg");
    m.body.append(el("p", "up-hint", "Modifications simples. Pour changer beaucoup de choses (questions à cocher, tableaux, figures…), télécharge le JSON, modifie-le, puis « Remplacer par un fichier »."));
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
    m.body.append(grid);
    if (k === "chapter") {
      f.rappel = area(d.rappel, 5);
      m.body.append(field("Rappel (à retenir)", f.rappel));
    }
    // printed paper of a devoir: one box per page, or the single "paper" text
    f.sheets = [];
    if (k === "devoir") {
      if (Array.isArray(d.sheets) && d.sheets.length) {
        d.sheets.forEach(function (s, i) {
          var a = area(s, 8);
          f.sheets.push(a);
          m.body.append(field("Feuille " + (i + 1) + " du sujet (markdown)", a));
        });
      } else if (d.paper) {
        f.paper = area(d.paper, 14);
        m.body.append(field("Sujet (markdown)", f.paper));
      }
    }
    // exercises (+ their private solution)
    var exWrap = el("div", "dt-exs");
    m.body.append(el("h4", "dt-h", k === "devoir" ? "Exercices et correction" : "Exercices"), exWrap, msg);
    exWrap.append(el("p", "up-hint", "Chargement des exercices…"));
    var full;
    try {
      full = await readFull(c);
    } catch (e) {
      exWrap.textContent = "";
      exWrap.append(el("p", "up-msg is-error", "Impossible de lire les exercices : " + (e.code || e.message)));
      return;
    }
    exWrap.textContent = "";
    var edits = [];
    full.rows.forEach(function (r, i) {
      var det = el("details", "dt-ex");
      var sum = el("summary", "", (i + 1) + ". " + (r.ex.label || r.id));
      det.append(sum);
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
      e.solution = area(r.sol.text, 8);
      var g = el("div", "dt-grid");
      g.append(field("Titre de l’exercice", e.label), field("Difficulté", e.diff));
      det.append(g, field("Énoncé (markdown)", e.statement), field("Indice", e.hints[0]), field("Méthode", e.hints[1]), field(k === "devoir" ? "Correction" : "Solution", e.solution));
      if (Array.isArray(r.ex.questions) && r.ex.questions.length) det.append(el("p", "up-hint", r.ex.questions.length + " champs de réponse (QCM, tableaux…) : à modifier via le JSON."));
      edits.push(e);
      exWrap.append(det);
    });
    if (!edits.length) exWrap.append(el("p", "up-hint", "Aucun exercice."));

    var save = btn("Enregistrer", "is-save", async function () {
      save.disabled = true;
      msg.className = "up-msg";
      msg.textContent = "Enregistrement…";
      try {
        var upd = {
          title: f.title.value.trim() || d.title,
          title_ar: f.title_ar.value.trim(),
          order: Number(f.order.value) || 0,
          published: f.published.checked,
          updatedAt: sdk.serverTimestamp(),
        };
        if (f.rappel) upd.rappel = f.rappel.value;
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
          if (f.sheets.length) upd.sheets = f.sheets.map(function (a) {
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
          b.update(exRef, { label: e.label.value.trim(), difficulty: e.diff.value, statement: e.statement.value, hints: hs, hint: hs[0] || "" });
          b.update(sdk.doc(exRef, "private", "solution"), { text: e.solution.value });
        });
        await b.commit();
        Object.assign(c.d, upd);
        c.d.updatedAt = null;
        msg.className = "up-msg is-ok";
        msg.textContent = "Enregistré. Clique « Voir sur le site » pour vérifier le rendu.";
        render();
      } catch (e) {
        console.warn(e);
        msg.className = "up-msg is-error";
        msg.textContent = "Échec : " + (e.code || e.message);
      }
      save.disabled = false;
    });
    var view = el("a", "an-btn is-main", "Voir sur le site");
    view.href = "student.html#c=" + encodeURIComponent(c.id);
    view.target = "_blank";
    view.rel = "noopener";
    m.foot.append(view, save);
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
