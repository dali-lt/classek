/* Admin: the "Élèves" tab. Counts the accounts and shows each student's progress.
   Reads with collection-group queries: meta (account + profile) and progress. Needs the admin read rule (shown if refused). */
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function ms(v) {
  if (!v) return 0;
  if (v.toMillis) return v.toMillis();
  if (typeof v === "number") return v;
  return 0;
}
function fmt(t) {
  if (!t) return "—";
  var d = new Date(t);
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}
function ago(t) {
  if (!t) return "—";
  var d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? "Aujourd’hui" : d === 1 ? "Hier" : d < 30 ? "Il y a " + d + " j" : fmt(t);
}
// URL /exec du déploiement "Application Web" du script Classek Mails
var MAIL_URL = "https://script.google.com/macros/s/AKfycbwGjLLYdGrYLDbqu3fTMN6ZDGnNgKce83AiMO7OZuICUvlJwtnj01Edno2b9gkpxsIa/exec";
// mêmes fonds que côté élève (AVATAR_BGS dans student.js)
var BGS = { azure: "#032c7b", royal: "#0464de", lime: "#aee37b", frost: "#e9fff4", rose: "#e64d6b" };
function avatar(r) {
  var av = el("span", "st-av");
  if (!r.photo) {
    av.textContent = (r.name || r.email || "?").trim().charAt(0).toUpperCase();
    return av;
  }
  var im = el("img");
  im.src = r.photo;
  im.alt = "";
  im.referrerPolicy = "no-referrer";
  if (r.photo.indexOf("Images/") === 0) im.style.background = BGS[r.bg] || BGS.frost;
  av.append(im);
  return av;
}
var DONE = { done: 1, mid: 1, review: 1 };

export function initStudentsAdmin(ctx) {
  var sdk = ctx.sdk, db = ctx.db, pane = ctx.pane;
  pane.textContent = "";
  var head = el("div", "st-head");
  var stats = el("div", "st-stats");
  var tools = el("div", "st-tools");
  var search = el("input", "st-search");
  search.type = "search";
  search.placeholder = "Chercher un élève (nom, e-mail)…";
  var sortSel = el("select", "st-sort");
  [["recent", "Dernière activité"], ["done", "Plus d’exercices terminés"], ["new", "Inscrits récemment"], ["name", "Nom (A→Z)"]].forEach(function (o) {
    var op = el("option", "", o[1]);
    op.value = o[0];
    sortSel.append(op);
  });
  var btn = el("button", "up-btn", "Actualiser");
  btn.type = "button";
  tools.append(search, sortSel, btn);
  head.append(stats, tools);
  var msg = el("p", "st-msg");
  var list = el("div", "st-list");
  pane.append(head, msg, list);

  var rows = [];

  function render() {
    var q = search.value.trim().toLowerCase();
    var arr = rows.filter(function (r) {
      return !q || (r.name + " " + r.email).toLowerCase().indexOf(q) >= 0;
    });
    var k = sortSel.value;
    arr.sort(function (a, b) {
      if (k === "done") return b.done - a.done;
      if (k === "new") return b.created - a.created;
      if (k === "name") return (a.name || "~").localeCompare(b.name || "~");
      return b.last - a.last;
    });
    list.textContent = "";
    if (!arr.length) {
      list.append(el("p", "st-empty", rows.length ? "Aucun résultat." : "Aucun élève pour l’instant."));
      return;
    }
    var th = el("div", "st-row st-th");
    ["Élève", "Inscrit le", "Dernière activité", "Progression"].forEach(function (x) { th.append(el("span", "", x)); });
    list.append(th);
    var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return r.done; })));
    arr.forEach(function (r) {
      var row = el("div", "st-row");
      var who = el("span", "st-who");
      var av = avatar(r);
      var tx = el("span", "st-tx");
      tx.append(el("b", "", r.name || "Sans nom"), el("small", "", r.email || r.uid));
      who.append(av, tx);
      var pg = el("span", "st-pg");
      var bar = el("span", "st-bar");
      var fill = el("i");
      fill.style.width = Math.round((r.done / max) * 100) + "%";
      bar.append(fill);
      pg.append(bar, el("small", "", r.done + " exercice" + (r.done > 1 ? "s" : "") + " terminé" + (r.done > 1 ? "s" : "") + " · " + r.chapters + " chapitre" + (r.chapters > 1 ? "s" : "") + " commencé" + (r.chapters > 1 ? "s" : "")));
      row.append(who, el("span", "st-c", fmt(r.created)), el("span", "st-c", ago(r.last)), pg);
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      row.addEventListener("click", function () { openStudent(r); });
      row.addEventListener("keydown", function (e) { if (e.key === "Enter") openStudent(r); });
      list.append(row);
    });
  }

  var dlg = el("dialog", "st-dlg");
  pane.append(dlg);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

  function action(text, run) {
    var b = el("button", "st-act", text);
    b.type = "button";
    b.addEventListener("click", function () { run(b); });
    return b;
  }

  function openStudent(r) {
    var box = el("div", "st-box"), info = el("dl"), acts = el("div", "st-acts"), prog = el("ul");
    [["E-mail", r.email], ["Téléphone", r.phone], ["Genre", r.gender === "male" ? "Garçon" : r.gender === "female" ? "Fille" : ""],
      ["Niveau", r.level], ["Inscrit le", fmt(r.created)], ["Dernière activité", ago(r.last)],
      ["Exercices terminés", String(r.done)], ["UID", r.uid]].forEach(function (x) {
      info.append(el("dt", "", x[0]), el("dd", "", x[1] || "—"));
    });
    acts.append(
      action("Test : bienvenue", function (b) { sendTest(r, b, "welcome"); }),
      action("Test : rappel", function (b) { sendTest(r, b, "reminder"); }));
    [["Copier l’e-mail", r.email], ["Copier l’UID", r.uid]].forEach(function (c) {
      if (c[1]) acts.append(action(c[0], function (b) { navigator.clipboard.writeText(c[1]).then(function () { b.textContent = "Copié ✓"; }); }));
    });
    r.progress.forEach(function (p) { prog.append(el("li", "", p.id + " : " + p.done + " terminé(s)")); });
    box.append(action("Fermer", function () { dlg.close(); }), avatar(r), el("h3", "", r.name || "Sans nom"), info, acts);
    if (r.progress.length) box.append(el("h4", "", "Chapitres"), prog);
    dlg.textContent = "";
    dlg.append(box);
    dlg.showModal();
  }

  async function sendTest(r, b, type) {
    var label = b.textContent;
    if (!MAIL_URL) { window.alert("Ajoute l’URL du script dans MAIL_URL (JS/admin-students.js)."); return; }
    if (!window.confirm(label + " → " + (r.name || r.email || r.uid) + "\nL’e-mail part vraiment à cet élève. Continuer ?")) return;
    b.disabled = true;
    b.textContent = "Envoi…";
    try {
      // text/plain : pas de pré-requête CORS, que Apps Script ne gère pas
      var res = await fetch(MAIL_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ idToken: await ctx.auth.currentUser.getIdToken(), uid: r.uid, type: type }),
      });
      var out = await res.json();
      if (!out.ok) throw new Error(out.error);
      b.textContent = "Envoyé ✓";
    } catch (e) {
      console.warn(e);
      b.textContent = "Échec, réessayer";
      b.title = String(e.message || e);
      b.disabled = false;
    }
  }

  async function load() {
    msg.className = "st-msg";
    msg.textContent = "Chargement…";
    list.textContent = "";
    try {
      var metaSnap = await sdk.getDocs(sdk.collectionGroup(db, "meta"));
      var progSnap = await sdk.getDocs(sdk.collectionGroup(db, "progress"));
      var users = {};
      function u(id) { return users[id] || (users[id] = { uid: id, role: "", name: "", email: "", photo: "", created: 0, last: 0, done: 0, chapters: 0, phone: "", gender: "", level: "", progress: [] }); }
      metaSnap.forEach(function (d) {
        var uid = d.ref.parent.parent && d.ref.parent.parent.id;
        if (!uid) return;
        var x = d.data();
        if (d.id === "account") {
          var r = u(uid);
          r.role = x.role || "";
          r.created = ms(x.createdAt);
        } else if (d.id === "profile") {
          var p = u(uid);
          p.name = ((x.firstName || "") + " " + (x.lastName || "")).trim();
          p.email = x.email || "";
          p.phone = x.phone || "";
          p.gender = x.gender || "";
          p.level = x.level || "";
          p.photo = x.avatar || x.googlePhoto || "";
          p.bg = x.avatarBg || "";
          p.last = Math.max(p.last, ms(x.updatedAt));
        }
      });
      progSnap.forEach(function (d) {
        var uid = d.ref.parent.parent && d.ref.parent.parent.id;
        if (!uid) return;
        var x = d.data(), r = u(uid), n = 0;
        var st = x.status || {};
        Object.keys(st).forEach(function (k) { if (DONE[st[k]]) n++; });
        r.done += n;
        if (n || x.dvAnsJson) { r.chapters++; r.progress.push({ id: d.id, done: n }); }
        r.last = Math.max(r.last, ms(x.updatedAt));
      });
      rows = Object.keys(users).map(function (k) { return users[k]; }).filter(function (r) { return r.role === "student"; });
      var now = Date.now(), wk = rows.filter(function (r) { return now - r.last < 7 * 86400000; }).length;
      var act = rows.filter(function (r) { return r.done > 0; }).length;
      stats.textContent = "";
      [[rows.length, "Comptes élèves"], [wk, "Actifs (7 jours)"], [act, "Ont terminé ≥ 1 exercice"], [rows.reduce(function (s, r) { return s + r.done; }, 0), "Exercices terminés (total)"]].forEach(function (s) {
        var c = el("div", "st-stat");
        c.append(el("b", "", String(s[0])), el("span", "", s[1]));
        stats.append(c);
      });
      msg.textContent = "";
      render();
    } catch (e) {
      console.warn(e);
      stats.textContent = "";
      msg.className = "st-msg is-err";
      var code = e && e.code ? e.code : "error";
      msg.textContent = "Impossible de lire les comptes (" + code + "). ";
      if (code === "permission-denied") {
        msg.append("Ajoute cette règle dans Firestore > Règles (dans match /databases/{database}/documents), puis publie :");
        var pre = el("pre", "st-rule", "match /{path=**}/meta/{doc} {\n  allow read: if request.auth != null && request.auth.uid == \"deEyBDjf2OOzlUT9tlQUI72yA3F3\";\n}\nmatch /{path=**}/progress/{doc} {\n  allow read: if request.auth != null && request.auth.uid == \"deEyBDjf2OOzlUT9tlQUI72yA3F3\";\n}");
        msg.append(pre);
      }
    }
  }

  search.addEventListener("input", render);
  sortSel.addEventListener("change", render);
  btn.addEventListener("click", load);
  load();
  return { reload: load };
}
