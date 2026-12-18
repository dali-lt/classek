/* Post-its on the résumé page.
   Wide screens: the student drags a post-it anywhere on the page; a slight tilt (-3° to +3°) makes it look stuck on.
   Phones: no free drag; each post-it sits under the block it belongs to.
   A post-it remembers its place as { b: block number, x: % of the page width, y: px under the top of that block },
   so it stays next to the same content when a card above it opens or closes.
   The module knows nothing about Firestore: the page gives it three functions (create / update / remove). */

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

var COLORS = ["lime", "blue", "pink", "azure"]; // the names the notes already use
var TXT = {
  fr: { ph: "Écris ta note…", title: "Titre", move: "Déplacer", del: "Supprimer", color: "Changer la couleur", add: "Post-it", fail: "Impossible d’enregistrer (réessaie)" },
  ar: { ph: "اكتب ملاحظتك…", title: "العنوان", move: "حرّك", del: "حذف", color: "بدّل اللون", add: "ملاحظة", fail: "ما تسجّلتش (عاود)" },
};
var MAX = 400;
var FREE_MQ = window.matchMedia("(min-width: 861px)");
var NOFREE = { matches: false }; // printed page: always the stack under each block

function hash(s) {
  var h = 0;
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function tiltOf(key) {
  return ((hash(String(key)) % 7) - 3) * 0.9; // -2.7 … +2.7 degrees
}
function dateLabel(ms, lang) {
  try {
    return new Date(ms || Date.now()).toLocaleDateString(lang === "ar" ? "ar-TN" : "fr-FR", { weekday: "short", day: "numeric", month: "short" });
  } catch (e) {
    return "";
  }
}
function validPin(p) {
  return p && typeof p === "object" && isFinite(p.b) && isFinite(p.x) && isFinite(p.y);
}

/* root: the element returned by renderResume.
   o: { lang, notes: [{id, body, color, pin}], create(pin, color, body) -> Promise<{id}>, update(id, patch) -> Promise, remove(id) -> Promise,
        onCount(n), onError(msg) } */
export function mountPostits(root, o) {
  var FREE = o.free ? { matches: true } : o.stack ? NOFREE : FREE_MQ; // o.stack: no free placement (printed page)
  var tx = TXT[o.lang === "ar" ? "ar" : "fr"];
  var items = []; // { data, node, ta, timer }
  var layer = null;
  var visible = true;
  var tmp = 0;

  function anchors() {
    return Array.prototype.slice.call(root.querySelectorAll(":scope > .rs-blk, :scope > .rs-card, :scope > .rs-sum, :scope > .rs-intro"));
  }
  function count() {
    return items.filter(function (it) {
      return it.data.body || it.data.id;
    }).length;
  }
  function tell() {
    if (o.onCount) o.onCount(count());
  }

  /* ---------- layout ---------- */
  function topOf(a) {
    return a.getBoundingClientRect().top - root.getBoundingClientRect().top;
  }
  function place(it) {
    var p = it.data.pin;
    var as = anchors();
    var a = as[Math.min(Math.max(0, p.b), as.length - 1)];
    var top = a ? topOf(a) : 0;
    it.node.style.left = Math.max(0, Math.min(88, p.x)) + "%";
    it.node.style.top = Math.max(0, top + p.y) + "px";
  }
  function placeAll() {
    if (!FREE.matches) return;
    items.forEach(place);
  }

  /* ---------- one post-it ---------- */
  function build(data) {
    var key = data.id || "t" + ++tmp;
    var node = el("div", "pi pi-" + (COLORS.indexOf(data.color) >= 0 ? data.color : "lime"));
    node.style.setProperty("--tilt", tiltOf(key) + "deg");
    var grip = el("div", "pi-grip"); // the tape: also the handle to drag the post-it
    grip.title = tx.move;
    var ti = el("input", "pi-title");
    ti.type = "text";
    ti.maxLength = 100;
    ti.placeholder = tx.title;
    ti.value = data.title || "";
    ti.dir = "auto";
    var ta = el("textarea", "pi-ta");
    ta.rows = 3;
    ta.maxLength = MAX;
    ta.placeholder = tx.ph;
    ta.value = data.body || "";
    ta.dir = "auto";
    var foot = el("div", "pi-foot");
    var date = el("small", "pi-date", dateLabel(data.updatedAt, o.lang));
    var dot = el("button", "pi-dot");
    dot.type = "button";
    dot.title = tx.color;
    dot.setAttribute("aria-label", tx.color);
    var x = el("button", "pi-x", "×");
    x.type = "button";
    x.title = tx.del;
    x.setAttribute("aria-label", tx.del);
    var tools = el("span", "pi-tools");
    tools.append(dot, x);
    foot.append(date, tools);
    node.append(grip, ti, ta, foot);
    if (o.readOnly) {
      // printed copy: plain text instead of fields (a field has no height while the page is not on screen)
      node.classList.add("pi-ro");
      var sti = el("div", "pi-title", data.title || "");
      sti.dir = "auto";
      var sbd = el("div", "pi-ta pi-body", data.body || "");
      sbd.dir = "auto";
      if (data.title) node.replaceChild(sti, ti);
      else node.removeChild(ti);
      node.replaceChild(sbd, ta);
    }
    var it = { data: data, node: node, ta: ta, ti: ti, timer: 0, saving: null };

    var fit = function () {
      ta.style.height = "auto";
      ta.style.height = Math.min(220, ta.scrollHeight) + "px";
    };
    var fail = function () {
      node.classList.add("is-err");
      date.textContent = tx.fail;
      if (o.onError) o.onError(tx.fail);
    };
    var save = function (patch) {
      // the post-it exists in the database only once it has text
      if (!it.data.id) {
        if (!it.data.body.trim() && !it.data.title.trim()) return Promise.resolve();
        if (it.saving) return it.saving;
        var sent = JSON.stringify([it.data.pin, it.data.color, it.data.body, it.data.title]);
        it.saving = o
          .create(it.data.pin, it.data.color, it.data.body, it.data.title)
          .then(function (n) {
            it.data.id = n.id;
            it.saving = null;
            tell();
            // the student may have moved / recoloured / edited it while the first save was on its way: save the latest state too
            if (JSON.stringify([it.data.pin, it.data.color, it.data.body, it.data.title]) !== sent)
              return Promise.resolve(o.update(n.id, { pin: it.data.pin, color: it.data.color, body: it.data.body, title: it.data.title })).catch(fail);
          })
          .catch(function (e) {
            it.saving = null;
            fail();
          });
        return it.saving;
      }
      return Promise.resolve(o.update(it.data.id, patch)).catch(fail);
    };
    it.flush = function () {
      window.clearTimeout(it.timer);
      it.timer = 0;
      date.textContent = dateLabel(Date.now(), o.lang);
      return save({ body: it.data.body, title: it.data.title });
    };
    ta.addEventListener("input", function () {
      it.data.body = ta.value;
      fit();
      window.clearTimeout(it.timer);
      it.timer = window.setTimeout(it.flush, 700);
    });
    ti.addEventListener("input", function () {
      it.data.title = ti.value;
      window.clearTimeout(it.timer);
      it.timer = window.setTimeout(it.flush, 700);
    });
    ti.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        ta.focus();
      }
    });
    var leave = function () {
      if (it.timer) it.flush();
      // an empty post-it that was never saved disappears (unless the other field has the focus)
      window.setTimeout(function () {
        if (!it.data.id && !it.data.body.trim() && !it.data.title.trim() && !node.contains(document.activeElement)) drop(it, true);
      }, 0);
    };
    ta.addEventListener("blur", leave);
    ti.addEventListener("blur", leave);
    dot.addEventListener("click", function () {
      var next = COLORS[(COLORS.indexOf(it.data.color) + 1) % COLORS.length];
      node.classList.remove("pi-" + it.data.color);
      it.data.color = next;
      node.classList.add("pi-" + next);
      save({ color: next });
    });
    x.addEventListener("click", function () {
      drop(it, false);
    });

    /* drag (wide screens only) */
    grip.addEventListener("pointerdown", function (e) {
      if (!FREE.matches ||  (e.button !== undefined && e.button !== 0)) return;
      e.preventDefault();
      var rr = root.getBoundingClientRect();
      var nr = node.getBoundingClientRect();
      var dx = e.clientX - nr.left;
      var dy = e.clientY - nr.top;
      node.classList.add("is-drag");
      try {
        grip.setPointerCapture(e.pointerId);
      } catch (er) {}
      var move = function (ev) {
        var r2 = root.getBoundingClientRect();
        var left = ev.clientX - dx - r2.left;
        var top = ev.clientY - dy - r2.top;
        left = Math.max(0, Math.min(r2.width - nr.width, left));
        top = Math.max(0, Math.min(r2.height - 30, top));
        node.style.left = left + "px";
        node.style.top = top + "px";
        node.__x = left;
        node.__y = top;
      };
      var up = function () {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        node.classList.remove("is-drag");
        if (node.__x === undefined) return;
        var w = root.getBoundingClientRect().width || 1;
        var as = anchors();
        var b = 0;
        for (var i = 0; i < as.length; i++) if (topOf(as[i]) <= node.__y + 4) b = i;
        it.data.pin = { b: b, x: Math.round((node.__x / w) * 1000) / 10, y: Math.round(node.__y - (as[b] ? topOf(as[b]) : 0)) };
        node.__x = undefined;
        place(it);
        save({ pin: it.data.pin });
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
    });
    window.requestAnimationFrame(fit);
    return it;
  }

  function drop(it, quiet) {
    window.clearTimeout(it.timer);
    var i = items.indexOf(it);
    if (i >= 0) items.splice(i, 1);
    it.node.remove();
    if (it.data.id && !quiet) Promise.resolve(o.remove(it.data.id)).catch(function () {});
    tell();
  }

  /* ---------- where the post-its live ---------- */
  function home(it) {
    var p = it.data.pin;
    var as = anchors();
    var a = as[Math.min(Math.max(0, p.b), as.length - 1)];
    if (FREE.matches) {
      layer.append(it.node);
      place(it);
      return;
    }
    // phones: a small stack right under the block
    if (!a) {
      root.append(it.node);
      return;
    }
    var st = a.nextElementSibling && a.nextElementSibling.classList.contains("pi-stack") ? a.nextElementSibling : null;
    if (!st) {
      st = el("div", "pi-stack");
      a.after(st);
    }
    st.append(it.node);
  }
  function arrange() {
    root.classList.add("has-pi");
    root.classList.toggle("pi-free", FREE.matches);
    if (layer) layer.remove();
    root.querySelectorAll(":scope > .pi-stack").forEach(function (s) {
      s.remove();
    });
    layer = el("div", "pi-layer");
    root.append(layer);
    items.forEach(home);
    layer.hidden = !visible;
    root.querySelectorAll(":scope > .pi-stack").forEach(function (s) {
      s.hidden = !visible;
    });
  }

  (o.notes || []).forEach(function (n) {
    if (!validPin(n.pin)) return;
    items.push(build({ id: n.id, title: n.title || "", body: n.body || "", color: n.color, pin: n.pin, updatedAt: n.updatedAt }));
  });
  arrange();
  tell();

  var onMq = function () {
    arrange();
  };
  if (FREE.addEventListener) FREE.addEventListener("change", onMq);
  var ro = null;
  if (o.once) {
    // printed copy: placed once, while the page is laid out at its normal size
    placeAll();
    return { setVisible: function () {}, count: count, add: function () {}, destroy: function () {}, flush: function () {} };
  }
  if (window.ResizeObserver) {
    ro = new ResizeObserver(function () {
      window.requestAnimationFrame(placeAll);
    });
    ro.observe(root);
    anchors().forEach(function (a) {
      ro.observe(a); // a block that grows or shrinks moves the blocks under it
    });
  }
  // the page is still settling (fonts, images, entry effects) when the post-its are first placed: place them again
  [150, 600, 1500].forEach(function (ms) {
    window.setTimeout(placeAll, ms);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeAll);
  window.addEventListener("load", placeAll);

  return {
    setVisible: function (on) {
      visible = !!on;
      if (layer) layer.hidden = !visible;
      root.querySelectorAll(":scope > .pi-stack").forEach(function (s) {
        s.hidden = !visible;
      });
      if (visible) placeAll();
    },
    count: count,
    /* a new empty post-it in the part of the page the student is looking at */
    add: function () {
      var as = anchors();
      var rr = root.getBoundingClientRect();
      var mid = window.innerHeight * 0.45 - rr.top; // px under the top of the page
      var b = 0;
      for (var i = 0; i < as.length; i++) if (topOf(as[i]) <= mid) b = i;
      var jitter = (items.length % 5) * 14;
      var pin = { b: b, x: FREE.matches ? 60 + (items.length % 3) * 4 : 0, y: Math.max(0, Math.round(mid - (as[b] ? topOf(as[b]) : 0))) + jitter };
      var it = build({ id: "", title: "", body: "", color: COLORS[items.length % COLORS.length], pin: pin });
      items.push(it);
      visible = true;
      home(it);
      layer.hidden = false;
      root.querySelectorAll(":scope > .pi-stack").forEach(function (s) {
        s.hidden = false;
      });
      it.ti.focus();
      if (!FREE.matches) it.node.scrollIntoView({ block: "center", behavior: "smooth" });
      return it;
    },
    destroy: function () {
      if (FREE.removeEventListener) FREE.removeEventListener("change", onMq);
      window.removeEventListener("load", placeAll);
      if (ro) ro.disconnect();
      items.forEach(function (it) {
        if (it.timer) it.flush();
      });
    },
    flush: function () {
      items.forEach(function (it) {
        if (it.timer) it.flush();
      });
    },
  };
}
