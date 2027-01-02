/* CODEK in the cloud: Google sign-in and the projects kept in the account.
   users/{uid}/codek/{projectId}  one document per project: { id, name, kind, names, updated, data: "<json>" }
   users/{uid}/codek/_tools       DESIGNEK (.ui text) and BASEK (database text)
   users/{uid}/meta/account       { role: "student" | "teacher" | "pro" }  ("pro" = the tools only, no lessons)
   The editor always works from this browser (localStorage); this file mirrors it to the account and merges what
   other devices saved. Nothing here runs without an account: CODEK then works as before. */

var SDK_VERSION = "10.14.1";
var SDK_BASE = "https://www.gstatic.com/firebasejs/" + SDK_VERSION + "/";
var MAX_DOC = 900000; // Firestore: 1 MiB per document

function ls(k, v) {
  try {
    if (v === undefined) return window.localStorage.getItem(k);
    if (v === null) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, v);
  } catch (e) {}
  return null;
}
function readList(uid) {
  try {
    var d = JSON.parse(ls("cl.codek." + uid) || "{}");
    if (d && Array.isArray(d.projects)) return d.projects;
  } catch (e) {}
  return [];
}
function writeList(uid, list) {
  ls("cl.codek." + uid, JSON.stringify({ v: 1, projects: list }));
}
function toDoc(p) {
  return { id: p.id, name: p.name || "", kind: p.kind || "web", names: p.names || null, updated: p.updated || 0, data: JSON.stringify(p.data || {}) };
}
function fromDoc(d) {
  var data = {};
  try {
    data = JSON.parse(d.data || "{}");
  } catch (e) {}
  var p = { id: d.id, kind: d.kind, name: d.name, updated: d.updated, data: data };
  if (d.names) p.names = d.names;
  return p;
}

// ---------------------------------------------------------------- the account (Firebase Auth)
export async function loadAccount(waitMs) {
  var cfg = window.CLASSLEDGER_FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey || /^PASTE/i.test(cfg.apiKey)) return null;
  try {
    var mods = await Promise.race([
      Promise.all([import(SDK_BASE + "firebase-app.js"), import(SDK_BASE + "firebase-auth.js"), import(SDK_BASE + "firebase-firestore.js")]),
      new Promise(function (_, no) {
        setTimeout(function () {
          no(new Error("timeout"));
        }, waitMs || 4000);
      }),
    ]);
    var sdk = Object.assign({}, mods[0], mods[1], mods[2]);
    var app = sdk.initializeApp(cfg);
    var auth = sdk.getAuth(app);
    var db = sdk.getFirestore(app);
    var user = await new Promise(function (ok) {
      var off = sdk.onAuthStateChanged(auth, function (u) {
        off();
        ok(u);
      });
      setTimeout(function () {
        ok(null);
      }, waitMs || 4000);
    });
    var role = null;
    if (user) {
      try {
        var snap = await sdk.getDoc(sdk.doc(db, "users", user.uid, "meta", "account"));
        role = snap.exists() ? snap.data().role : null;
      } catch (e) {}
    }
    return { sdk: sdk, auth: auth, db: db, user: user, role: role };
  } catch (e) {
    return null;
  }
}
// Google sign-in. A brand-new account made here is a "pro" account (the tools only).
export async function signIn(acc) {
  var res = await acc.sdk.signInWithPopup(acc.auth, new acc.sdk.GoogleAuthProvider());
  var u = res.user;
  var ref = acc.sdk.doc(acc.db, "users", u.uid, "meta", "account");
  var snap = await acc.sdk.getDoc(ref);
  if (!snap.exists()) await acc.sdk.setDoc(ref, { role: "pro", createdAt: acc.sdk.serverTimestamp() });
  return u;
}
export function signOut(acc) {
  return acc.sdk.signOut(acc.auth);
}

// ---------------------------------------------------------------- the projects
export function makeCloud(o) {
  var sdk = o.sdk;
  var db = o.db;
  var uid = o.uid;
  var col = sdk.collection(db, "users", uid, "codek");
  var timers = {};
  var state = "saved";
  var listeners = [];
  var syncedKey = "cl.codek.synced." + uid;
  function synced() {
    try {
      return new Set(JSON.parse(ls(syncedKey) || "[]"));
    } catch (e) {
      return new Set();
    }
  }
  function markSynced(set) {
    ls(syncedKey, JSON.stringify(Array.from(set)));
  }
  function setState(s) {
    state = s;
    listeners.forEach(function (f) {
      f(s);
    });
  }
  var pending = 0;
  function job(fn) {
    pending++;
    setState("saving");
    return fn().then(
      function () {
        pending--;
        if (!pending) setState("saved");
      },
      function (e) {
        pending--;
        console.warn("CODEK cloud:", e);
        setState("error");
      },
    );
  }
  function pushNow(p) {
    var d = toDoc(p);
    if (d.data.length > MAX_DOC) {
      setState("error");
      return Promise.resolve();
    }
    return job(function () {
      return sdk.setDoc(sdk.doc(col, p.id), d).then(function () {
        var s = synced();
        s.add(p.id);
        markSynced(s);
      });
    });
  }
  var api = {
    state: function () {
      return state;
    },
    onState: function (f) {
      listeners.push(f);
    },
    uid: uid,
    push: function (p) {
      clearTimeout(timers[p.id]);
      timers[p.id] = setTimeout(function () {
        pushNow(p);
      }, 1200);
    },
    del: function (id) {
      clearTimeout(timers[id]);
      job(function () {
        return sdk.deleteDoc(sdk.doc(col, id)).then(function () {
          var s = synced();
          s.delete(id);
          markSynced(s);
        });
      });
    },
    // before the editor starts: guest projects + this browser + the account, the newest version of each project wins
    pullMerge: async function () {
      var local = readList(uid);
      var guest = readList("guest");
      var snap = await sdk.getDocs(col);
      var remote = {};
      var tools = null;
      snap.forEach(function (d) {
        if (d.id === "_tools") tools = d.data();
        else remote[d.id] = fromDoc(d.data());
      });
      var seen = synced();
      var out = {};
      Object.keys(remote).forEach(function (id) {
        out[id] = remote[id];
      });
      local.concat(guest).forEach(function (p) {
        var r = remote[p.id];
        if (r) {
          if ((p.updated || 0) > (r.updated || 0)) out[p.id] = p;
        } else if (!seen.has(p.id)) out[p.id] = p; // made here and never sent
        // else: it was sent once and is gone from the account: deleted on another device
      });
      var list = Object.keys(out).map(function (k) {
        return out[k];
      });
      list.sort(function (a, b) {
        return (b.updated || 0) - (a.updated || 0);
      });
      list = list.slice(0, 10);
      writeList(uid, list);
      if (guest.length) writeList("guest", []); // they now live in the account
      var keep = {};
      list.forEach(function (p) {
        keep[p.id] = 1;
        if (!remote[p.id] || remote[p.id].updated !== p.updated) pushNow(p);
      });
      Object.keys(remote).forEach(function (id) {
        if (!keep[id]) api.del(id);
      });
      // DESIGNEK and BASEK
      var uiKey = "cl.codek." + uid + ".ui";
      var dbKey = "cl.db.codek:free";
      if (tools) {
        if (!ls(uiKey) && tools.ui) ls(uiKey, tools.ui);
        if (!ls(dbKey) && tools.db) ls(dbKey, tools.db);
      }
      api.watchTools(uiKey, dbKey, tools);
    },
    watchTools: function (uiKey, dbKey, first) {
      var last = first ? (first.ui || "") + "|" + (first.db || "") : "";
      setInterval(function () {
        var ui = ls(uiKey) || "";
        var dbt = ls(dbKey) || "";
        var sig = ui + "|" + dbt;
        if (sig === last || (!ui && !dbt)) return;
        if (ui.length + dbt.length > MAX_DOC) return;
        last = sig;
        job(function () {
          return sdk.setDoc(sdk.doc(col, "_tools"), { ui: ui, db: dbt, updated: Date.now() });
        });
      }, 15000);
    },
  };
  window.addEventListener("beforeunload", function () {
    // a change made in the last second is still pushed
    Object.keys(timers).forEach(function (id) {
      var p = readList(uid).filter(function (q) {
        return q.id === id;
      })[0];
      if (p && timers[id]) pushNow(p);
    });
  });
  return api;
}

// ---------------------------------------------------------------- the browser space (people without an account)
export function localUsage() {
  var chars = 0;
  try {
    for (var i = 0; i < window.localStorage.length; i++) {
      var k = window.localStorage.key(i);
      chars += k.length + (window.localStorage.getItem(k) || "").length;
    }
  } catch (e) {}
  return chars / (5 * 1024 * 1024); // about 5 million characters fit in localStorage
}
export function exportAll(uid) {
  var out = { app: "codek", v: 1, at: Date.now(), projects: readList(uid), ui: ls("cl.codek." + uid + ".ui") || "", db: ls("cl.db.codek:free") || "" };
  var blob = new Blob([JSON.stringify(out)], { type: "application/json" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "codek-projets.json";
  document.body.append(a);
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
export function importAll(uid, text) {
  var d = JSON.parse(text);
  if (!d || d.app !== "codek" || !Array.isArray(d.projects)) throw new Error("bad file");
  var list = readList(uid);
  var ids = {};
  list.forEach(function (p) {
    ids[p.id] = 1;
  });
  d.projects.forEach(function (p) {
    if (p && p.id && !ids[p.id] && list.length < 10) list.push(p);
  });
  writeList(uid, list);
  if (d.ui && !ls("cl.codek." + uid + ".ui")) ls("cl.codek." + uid + ".ui", d.ui);
  if (d.db && !ls("cl.db.codek:free")) ls("cl.db.codek:free", d.db);
}
