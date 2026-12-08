/* Forge · Suivi musculation */
(() => {
  "use strict";

  // ---------- Programme ----------
  const PROGRAM = {
    push: {
      name: "Push", sub: "Pecs · Épaules · Triceps", emoji: "🔥", c1: "#F97316", c2: "#EC4899",
      exercises: [
        ["Machine inclinée", "3 × 8-10"], ["Pec Deck", "3 × 12-15"],
        ["Développé militaire haltères", "3 × 8-10"], ["Élévations latérales", "3 × 12-15"],
        ["Extension corde", "3 × 10-12"],
      ],
    },
    pull: {
      name: "Pull", sub: "Dos · Biceps", emoji: "🦾", c1: "#3B82F6", c2: "#22D3EE",
      exercises: [
        ["Tirage vertical prise large", "3 × 8-12"], ["Rowing machine poitrine appuyée", "3 × 10-12"],
        ["Face Pull", "2 × 15"], ["Curl pupitre", "3 × 10-12"], ["Curl marteau", "3 × 12"],
      ],
    },
    upper: {
      name: "Upper", sub: "Haut du corps complet", emoji: "⚡", c1: "#8B5CF6", c2: "#6366F1",
      exercises: [
        ["Développé incliné", "3 × 10"], ["Tirage horizontal", "3 × 10"],
        ["Élévations latérales", "3 × 15"], ["Curl pupitre", "2 × 10-12"],
        ["Extension triceps corde", "2 × 10-12"],
      ],
    },
    jambes: {
      name: "Jambes", sub: "1 fois sur 2, après Upper", emoji: "🦵", c1: "#10B981", c2: "#84CC16",
      exercises: [["Presse à cuisses", "3 × 10-12"], ["Leg Curl", "3 × 12-15"], ["Mollets à la presse", "3 × 15-20"]],
    },
  };
  const ROTATION = ["push", "pull", "upper"];
  const VIEWS = {
    home: { name: "Accueil", emoji: "🏠", c1: "#7C5CFF", c2: "#22D3EE" },
    push: PROGRAM.push, pull: PROGRAM.pull, upper: PROGRAM.upper, jambes: PROGRAM.jambes,
    poids: { name: "Poids", emoji: "⚖️", c1: "#EC4899", c2: "#F472B6" },
    cardio: { name: "Cardio", emoji: "❤️‍🔥", c1: "#EF4444", c2: "#F97316" },
  };

  // ---------- Utilitaires ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const parseDate = (s) => new Date(s + "T12:00:00");
  const fmtShort = (s) => parseDate(s).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }).replace(".", "");
  const fmtLong = (s) => parseDate(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const num = (v) => { if (v === "" || v == null) return null; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  const fmtNum = (n, d = 1) => (n == null ? "–" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: d }));
  const daysAgo = (s) => Math.round((parseDate(today()) - parseDate(s)) / 864e5);
  const relDay = (s) => { const d = daysAgo(s); return d === 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} jours`; };
  const byDate = (a, b) => (a.date === b.date ? String(a.created_at).localeCompare(String(b.created_at)) : a.date.localeCompare(b.date));

  // ---------- Stockage ----------
  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  const LocalStore = {
    mode: "local",
    async signUp(email, pw) {
      const users = ls.get("forge_users", {});
      if (users[email]) throw new Error("Un compte existe déjà avec cet e-mail.");
      const salt = uid();
      users[email] = { salt, hash: await sha256(salt + pw) };
      ls.set("forge_users", users); ls.set("forge_session", email);
      return { email };
    },
    async signIn(email, pw) {
      const u = ls.get("forge_users", {})[email];
      if (!u || u.hash !== (await sha256(u.salt + pw))) throw new Error("E-mail ou mot de passe incorrect.");
      ls.set("forge_session", email);
      return { email };
    },
    async signOut() { ls.del("forge_session"); },
    async currentUser() { const e = ls.get("forge_session", null); return e ? { email: e } : null; },
    key() { return "forge_data_" + ls.get("forge_session", ""); },
    async list() { return ls.get(this.key(), []); },
    async add(kind, date, data) {
      const all = await this.list();
      const e = { id: uid(), kind, date, data, created_at: new Date().toISOString() };
      all.push(e); ls.set(this.key(), all); return e;
    },
    async remove(id) { ls.set(this.key(), (await this.list()).filter((e) => e.id !== id)); },
  };

  function makeCloudStore(cfg) {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    return {
      mode: "cloud",
      async signUp(email, pw) {
        const { data, error } = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw new Error(error.message);
        if (!data.session) { const e = new Error("Compte créé ! Confirme ton e-mail, puis connecte-toi."); e.ok = true; throw e; }
        return data.user;
      },
      async signIn(email, pw) {
        const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
        if (error) throw new Error("E-mail ou mot de passe incorrect.");
        return data.user;
      },
      async signOut() { await sb.auth.signOut(); },
      async currentUser() { const { data } = await sb.auth.getSession(); return data.session?.user || null; },
      async list() {
        const { data, error } = await sb.from("entries").select("*").order("date", { ascending: true });
        if (error) throw new Error(error.message);
        return data;
      },
      async add(kind, date, data) {
        const { data: row, error } = await sb.from("entries").insert({ kind, date, data }).select().single();
        if (error) throw new Error(error.message);
        return row;
      },
      async remove(id) { const { error } = await sb.from("entries").delete().eq("id", id); if (error) throw new Error(error.message); },
    };
  }

  const cfg = window.APP_CONFIG || {};
  const store = cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase ? makeCloudStore(cfg) : LocalStore;

  // ---------- État ----------
  const state = { user: null, entries: [], view: "home", authTab: "login" };

  let cache = new Map();
  const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
  const seances = (tab) => memo("s:" + tab, () => state.entries.filter((e) => e.kind === "seance" && e.data.tab === tab).sort(byDate).reverse());
  const pesees = () => state.entries.filter((e) => e.kind === "poids").sort(byDate);
  const cardios = () => state.entries.filter((e) => e.kind === "cardio").sort(byDate).reverse();

  function exerciseHistory(tab, name) {
    return memo("h:" + tab + ":" + name, () => seances(tab)
      .map((s) => ({ date: s.date, kg: num(s.data.values?.[name]) }))
      .filter((h) => h.kg != null));
  }
  function nextSeance() {
    const last = state.entries.filter((e) => e.kind === "seance" && ROTATION.includes(e.data.tab)).sort(byDate).pop();
    if (!last) return "push";
    return ROTATION[(ROTATION.indexOf(last.data.tab) + 1) % ROTATION.length];
  }
  function movingAvg(list, n = 7) {
    return list.map((_, i) => { const s = list.slice(Math.max(0, i - n + 1), i + 1); return s.reduce((a, b) => a + b, 0) / s.length; });
  }

  // ---------- Thème ----------
  function setTheme(view) {
    const t = VIEWS[view] || VIEWS.home;
    const root = document.documentElement.style;
    root.setProperty("--accent", t.c1);
    root.setProperty("--accent-2", t.c2);
  }

  // ---------- Graphiques SVG ----------
  function sparkline(values, color) {
    if (values.length < 2) return "";
    const w = 120, h = 44, p = 5;
    const min = Math.min(...values), max = Math.max(...values), r = max - min || 1;
    const pts = values.map((v, i) => [p + (i * (w - 2 * p)) / (values.length - 1), h - p - ((v - min) / r) * (h - 2 * p)]);
    const d = pts.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" ");
    const last = pts[pts.length - 1];
    const id = "g" + Math.random().toString(36).slice(2, 8);
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}"/></linearGradient></defs>
      <path class="line" d="${d}" fill="none" stroke="url(#${id})" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${color}"/><circle cx="${last[0]}" cy="${last[1]}" r="8" fill="${color}" opacity=".2"/>
    </svg>`;
  }

  function lineChart(points, avg, color) {
    const W = 640, H = 220, L = 38, R = 12, T = 14, B = 26;
    const all = [...points.map((p) => p.v), ...avg];
    let min = Math.min(...all), max = Math.max(...all);
    if (max - min < 1) { min -= 0.5; max += 0.5; }
    const x = (i) => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
    const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
    const path = (arr) => arr.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    const main = path(points.map((p) => p.v));
    const area = `${main} L ${x(points.length - 1)} ${H - B} L ${x(0)} ${H - B} Z`;
    const ticks = [min, (min + max) / 2, max];
    const step = Math.max(1, Math.ceil(points.length / 6));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Évolution du poids">
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="rgba(255,255,255,.06)"/><text x="${L - 8}" y="${y(t) + 4}" fill="#5B6377" font-size="11" text-anchor="end">${fmtNum(t)}</text>`).join("")}
      ${points.map((p, i) => (i % step === 0 || i === points.length - 1 ? `<text x="${x(i)}" y="${H - 6}" fill="#5B6377" font-size="11" text-anchor="middle">${fmtShort(p.date)}</text>` : "")).join("")}
      <path class="area" d="${area}" fill="url(#area)"/>
      <path class="avg" d="${path(avg)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>
      <path class="main" d="${main}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${points.map((p, i) => `<circle class="pt" style="--i:${i}" cx="${x(i)}" cy="${y(p.v)}" r="3.5" fill="${color}"/>`).join("")}
    </svg>`;
  }

  function barChart(items, color) {
    if (!items.length) return "";
    const W = 640, H = 180, B = 24, T = 18, gap = 10;
    const max = Math.max(...items.map((i) => i.v), 1);
    const bw = (W - gap * (items.length + 1)) / items.length;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Durée des séances cardio" style="height:180px">
      <defs><linearGradient id="bars" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity=".35"/></linearGradient></defs>
      ${items.map((it, i) => {
        const h = (it.v / max) * (H - B - T), xx = gap + i * (bw + gap), yy = H - B - h;
        return `<rect class="bar" style="--i:${i}" x="${xx}" y="${yy}" width="${bw}" height="${h}" rx="8" fill="url(#bars)"/>
          <text x="${xx + bw / 2}" y="${yy - 5}" fill="#EEF2FF" font-size="11" font-weight="700" text-anchor="middle">${it.v}</text>
          <text x="${xx + bw / 2}" y="${H - 7}" fill="#5B6377" font-size="11" text-anchor="middle">${fmtShort(it.date)}</text>`;
      }).join("")}
    </svg>`;
  }

  // ---------- Effets ----------
  function toast(msg, icon = "✨") {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span>${icon}</span><span>${esc(msg)}</span>`;
    $("#toast-root").appendChild(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 400); }, 3200);
  }

  function confetti() {
    const c = $("#confetti"), ctx = c.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    const colors = ["#FBBF24", "#F97316", "#EC4899", "#8B5CF6", "#22D3EE", "#34D399"];
    const parts = Array.from({ length: 110 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 16, vy: Math.random() * -15 - 4,
      s: Math.random() * 7 + 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      c: colors[(Math.random() * colors.length) | 0], life: 0,
    }));
    let frame = 0;
    (function tick() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += 0.42; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
        const cos = Math.cos(p.r), sin = Math.sin(p.r);
        ctx.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, p.x * dpr, p.y * dpr);
        ctx.globalAlpha = Math.max(0, 1 - p.life / 150);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      });
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      if (++frame < 150) requestAnimationFrame(tick); else ctx.clearRect(0, 0, c.width, c.height);
    })();
  }

  function countUp(root) {
    $$("[data-count]", root).forEach((el) => {
      const target = Number(el.dataset.count), dec = Number(el.dataset.dec || 0);
      if (!target) { el.textContent = "0"; return; }
      const start = performance.now(), dur = 1100;
      (function step(t) {
        const k = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = (target * e).toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
        if (k < 1) requestAnimationFrame(step);
      })(start);
    });
  }

  document.addEventListener("pointerdown", (ev) => {
    const b = ev.target.closest(".btn");
    if (!b) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height);
    const span = document.createElement("span");
    span.className = "ripple";
    span.style.cssText = `width:${s}px;height:${s}px;left:${ev.clientX - r.left - s / 2}px;top:${ev.clientY - r.top - s / 2}px`;
    b.appendChild(span);
    setTimeout(() => span.remove(), 650);
  });
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let pending = null;
    document.addEventListener("pointermove", (ev) => {
      if (pending) { pending = ev; return; }
      pending = ev;
      requestAnimationFrame(() => {
        const e2 = pending; pending = null;
        const c = e2.target.closest?.(".card");
        if (!c) return;
        const r = c.getBoundingClientRect();
        c.style.setProperty("--mx", e2.clientX - r.left + "px");
        c.style.setProperty("--my", e2.clientY - r.top + "px");
      });
    }, { passive: true });
  }
  document.addEventListener("visibilitychange", () => document.body.classList.toggle("paused", document.hidden));

  // ---------- Rendu ----------
  const app = $("#app");

  let lastView = null;
  function render() {
    cache = new Map();
    if (!state.user) { $("#nav").classList.add("hidden"); $("#nav").dataset.current = ""; setTheme("home"); return renderAuth(); }
    setTheme(state.view);
    renderNav();
    const views = { home: renderHome, poids: renderPoids, cardio: renderCardio };
    app.innerHTML = `<div class="view">${(views[state.view] || renderSeance)(state.view)}</div>`;
    countUp(app);
    if (lastView !== state.view) window.scrollTo(0, 0);
    lastView = state.view;
  }

  function topbar() {
    const local = store.mode === "local";
    return `<div class="topbar">
      <div class="brand"><div class="logo">🏋️</div>Forge</div>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="chip ${local ? "local" : ""}" title="${local ? "Données enregistrées dans ce navigateur" : "Données synchronisées en ligne"}"><span class="dot"></span>${local ? "Local" : "Synchronisé"}</span>
        <button class="icon-btn" data-action="menu" aria-label="Compte">⚙️</button>
      </div>
    </div>`;
  }

  function renderNav() {
    const nav = $("#nav");
    nav.classList.remove("hidden");
    if (nav.dataset.current === state.view) return;
    nav.dataset.current = state.view;
    nav.innerHTML = Object.entries(VIEWS).map(([k, v]) =>
      `<button class="${state.view === k ? "active" : ""}" data-view="${k}" aria-label="${v.name}"><span class="e">${v.emoji}</span>${v.name}</button>`).join("");
  }

  function renderAuth() {
    const login = state.authTab === "login";
    app.innerHTML = `<div class="auth view"><div class="card auth-card stagger">
      <div class="logo" style="--i:0">🏋️</div>
      <h1 style="--i:1">${login ? "Bon retour" : "Crée ton compte"}<br><span class="grad-text">sur Forge.</span></h1>
      <p class="sub" style="--i:2">Ton programme, tes charges et tes records, au même endroit.</p>
      <div class="tabs ${login ? "" : "second"}" style="--i:3">
        <span class="pill"></span>
        <button class="${login ? "active" : ""}" data-auth="login">Connexion</button>
        <button class="${login ? "" : "active"}" data-auth="signup">Inscription</button>
      </div>
      <form id="auth-form" style="--i:4" novalidate>
        <div class="field"><label for="email">E-MAIL</label><input class="input" id="email" type="email" autocomplete="email" placeholder="toi@exemple.fr" required></div>
        <div class="field"><label for="pw">MOT DE PASSE</label><input class="input" id="pw" type="password" autocomplete="${login ? "current-password" : "new-password"}" placeholder="6 caractères minimum" minlength="6" required></div>
        <div class="error" id="auth-error"></div>
        <button class="btn full" type="submit">${login ? "Se connecter" : "Créer mon compte"} →</button>
      </form>
      <p class="note" style="--i:5">${store.mode === "local"
        ? "Mode local : ton compte et tes données restent dans ce navigateur."
        : "Tes données sont synchronisées en ligne et privées."}</p>
    </div></div>`;
    $("#email").focus();
  }

  function renderHome() {
    const next = nextSeance(), p = PROGRAM[next];
    const allSeances = state.entries.filter((e) => e.kind === "seance");
    const month = today().slice(0, 7);
    const thisMonth = allSeances.filter((s) => s.date.startsWith(month)).length;
    const records = Object.keys(PROGRAM).reduce((n, tab) => n + PROGRAM[tab].exercises.filter(([ex]) => exerciseHistory(tab, ex).length).length, 0);
    const w = pesees();
    const lastW = w.length ? num(w[w.length - 1].data.kg) : null;
    const prevW = w.length > 1 ? num(w[Math.max(0, w.length - 8)].data.kg) : null;
    const dW = lastW != null && prevW != null ? lastW - prevW : null;
    const cardioMin = cardios().filter((c) => c.date.startsWith(month)).reduce((a, c) => a + (num(c.data.duree) || 0), 0);
    const recent = [...state.entries].sort(byDate).reverse().slice(0, 6);
    const hour = new Date().getHours();
    const hello = hour < 12 ? "Bonjour" : hour < 18 ? "Salut" : "Bonsoir";
    const name = (state.user.email || "").split("@")[0];

    return `${topbar()}
      <div class="stagger">
        <div style="--i:0"><h1>${hello}, <span class="grad-text">${esc(name)}</span></h1><p class="sub">${esc(fmtLong(today()))}</p></div>
        <div class="section" style="--i:1">
          <div class="card hero" style="--c1:${p.c1};--c2:${p.c2}">
            <div class="ring"></div>
            <div class="eyebrow">Prochaine séance</div>
            <h3>${p.emoji} ${p.name}</h3>
            <p>${p.sub} · ${p.exercises.length} exercices</p>
            <div class="actions">
              <button class="btn white" data-action="new-seance" data-tab="${next}">Enregistrer la séance</button>
              <button class="btn glass" data-view="${next}">Voir le détail</button>
            </div>
          </div>
        </div>
        <div class="section grid stats" style="--i:2">
          <div class="card stat"><div class="label">Séances ce mois</div><div class="value"><span data-count="${thisMonth}">0</span></div></div>
          <div class="card stat"><div class="label">Exercices suivis</div><div class="value"><span data-count="${records}">0</span><small>/ 18</small></div></div>
          <div class="card stat"><div class="label">Poids actuel</div><div class="value">${lastW != null ? `<span data-count="${lastW}" data-dec="1">0</span><small>kg</small>` : "–"}</div>
            ${dW != null ? `<div class="trend ${dW < 0 ? "down" : dW > 0 ? "up" : "flat"}">${dW > 0 ? "▲" : dW < 0 ? "▼" : "■"} ${fmtNum(Math.abs(dW))} kg en ${Math.min(w.length - 1, 7)} pesée${Math.min(w.length - 1, 7) > 1 ? "s" : ""}</div>` : ""}</div>
          <div class="card stat"><div class="label">Cardio ce mois</div><div class="value"><span data-count="${cardioMin}">0</span><small>min</small></div></div>
        </div>
        <div class="section" style="--i:3">
          <h2>Activité récente</h2>
          ${recent.length ? `<div class="list">${recent.map(activityRow).join("")}</div>`
            : `<div class="card"><p class="sub" style="margin:0">Rien pour l'instant. Enregistre ta première séance pour lancer le suivi 💪</p></div>`}
        </div>
      </div>`;
  }

  function activityRow(e) {
    let icon = "🏋️", title = "", sub = "", right = "";
    if (e.kind === "seance") {
      const p = PROGRAM[e.data.tab] || {};
      const n = Object.values(e.data.values || {}).filter((v) => num(v) != null).length;
      icon = p.emoji; title = `Séance ${p.name || ""}`; sub = `${n} exercice${n > 1 ? "s" : ""} · ${relDay(e.date)}`;
    } else if (e.kind === "poids") {
      icon = "⚖️"; title = "Pesée"; sub = relDay(e.date); right = `${fmtNum(num(e.data.kg))} kg`;
    } else {
      icon = "❤️‍🔥"; title = "Cardio"; sub = relDay(e.date); right = `${fmtNum(num(e.data.duree), 0)} min`;
    }
    return `<div class="row"><div class="l"><div class="ico">${icon}</div><div><div class="t">${esc(title)}</div><div class="s">${esc(sub)}</div></div></div><div class="r">${right}</div></div>`;
  }

  function renderSeance(tab) {
    const p = PROGRAM[tab];
    const list = seances(tab);
    return `${topbar()}
      <div class="stagger">
        <div class="page-head" style="--i:0">
          <div><span class="tag">${p.emoji} ${list.length} séance${list.length > 1 ? "s" : ""}</span><h1 style="margin-top:12px">${p.name}</h1><p class="sub">${p.sub}</p></div>
          <button class="btn" data-action="new-seance" data-tab="${tab}">＋ Nouvelle séance</button>
        </div>
        <div class="section grid ex-grid">
          ${p.exercises.map(([ex, target], i) => exerciseCard(tab, ex, target, i + 1)).join("")}
        </div>
        ${list.length ? `<div class="section" style="--i:${p.exercises.length + 1}"><h2>Séances enregistrées</h2><div class="list">
          ${list.map((s) => {
            const n = Object.values(s.data.values || {}).filter((v) => num(v) != null).length;
            return `<div class="row" data-id="${s.id}"><div class="l"><div class="ico">${p.emoji}</div><div><div class="t">${esc(fmtLong(s.date))}</div><div class="s">${n} exercice${n > 1 ? "s" : ""}</div></div></div>
              <div class="r"><button class="icon-btn" data-action="delete" data-id="${s.id}" aria-label="Supprimer la séance">🗑️</button></div></div>`;
          }).join("")}</div></div>` : ""}
      </div>`;
  }

  function exerciseCard(tab, ex, target, i) {
    const h = exerciseHistory(tab, ex);
    const record = h.length ? Math.max(...h.map((x) => x.kg)) : null;
    const last = h[0], prev = h[1];
    const delta = last && prev ? last.kg - prev.kg : null;
    const color = PROGRAM[tab].c1;
    return `<div class="card" style="--i:${i}">
      <div class="ex-head"><div><div class="ex-name">${esc(ex)}</div><div class="ex-target">${esc(target)}</div></div>
        ${record != null ? `<span class="badge">🏆 ${fmtNum(record)} kg</span>` : ""}</div>
      ${last ? `<div class="ex-body">
          <div><div class="big"><span data-count="${last.kg}" data-dec="${Number.isInteger(last.kg) ? 0 : 1}">0</span><small>kg</small></div>
            <div class="delta ${delta > 0 ? "down" : delta < 0 ? "up" : "flat"}">${delta == null ? "Première séance" : delta > 0 ? `▲ +${fmtNum(delta)} kg` : delta < 0 ? `▼ ${fmtNum(delta)} kg` : "= même charge"}</div></div>
          ${sparkline(h.map((x) => x.kg).reverse(), color)}
        </div>
        <div class="history">${h.map((x, j) => `<div class="h-item ${x.kg === record ? "rec" : ""}" style="--i:${j}"><b>${fmtNum(x.kg)}</b><span>${fmtShort(x.date)}</span></div>`).join("")}</div>`
        : `<p class="empty-hint">Pas encore de charge enregistrée.</p>`}
    </div>`;
  }

  function renderPoids() {
    const list = pesees();
    const vals = list.map((e) => num(e.data.kg));
    const avg = movingAvg(vals);
    const last = vals[vals.length - 1];
    const first = vals[0];
    const color = VIEWS.poids.c1;
    return `${topbar()}
      <div class="stagger">
        <div class="page-head" style="--i:0">
          <div><span class="tag">⚖️ ${list.length} pesée${list.length > 1 ? "s" : ""}</span><h1 style="margin-top:12px">Poids</h1><p class="sub">Regarde la moyenne plutôt que chaque pesée.</p></div>
          <button class="btn" data-action="new-poids">＋ Nouvelle pesée</button>
        </div>
        <div class="section grid stats" style="--i:1">
          <div class="card stat"><div class="label">Actuel</div><div class="value">${last != null ? `<span data-count="${last}" data-dec="1">0</span><small>kg</small>` : "–"}</div></div>
          <div class="card stat"><div class="label">Moyenne 7 pesées</div><div class="value">${avg.length ? `<span data-count="${avg[avg.length - 1].toFixed(1)}" data-dec="1">0</span><small>kg</small>` : "–"}</div></div>
          <div class="card stat"><div class="label">Depuis le début</div><div class="value">${list.length > 1 ? `${last - first > 0 ? "+" : ""}${fmtNum(last - first)}<small>kg</small>` : "–"}</div>
            ${list.length > 1 ? `<div class="trend ${last < first ? "down" : last > first ? "up" : "flat"}">${last < first ? "En baisse" : last > first ? "En hausse" : "Stable"}</div>` : ""}</div>
        </div>
        <div class="section card" style="--i:2">
          ${list.length ? `${lineChart(list.map((e) => ({ date: e.date, v: num(e.data.kg) })), avg, color)}
            <div class="legend"><span><i style="background:${color}"></i>Poids</span><span><i style="background:rgba(255,255,255,.55)"></i>Moyenne 7 pesées</span></div>`
            : `<p class="sub" style="margin:0">Ajoute ta première pesée pour voir ta courbe.</p>`}
        </div>
        ${list.length ? `<div class="section" style="--i:3"><h2>Historique</h2><div class="list">
          ${[...list].reverse().map((e, i, arr) => {
            const prev = arr[i + 1] ? num(arr[i + 1].data.kg) : null, v = num(e.data.kg), d = prev != null ? v - prev : null;
            return `<div class="row" data-id="${e.id}"><div class="l"><div class="ico">⚖️</div><div><div class="t">${fmtNum(v)} kg${e.data.taille ? ` · ${fmtNum(num(e.data.taille))} cm` : ""}</div><div class="s">${esc(fmtLong(e.date))}</div></div></div>
              <div class="r">${d != null ? `<span class="${d < 0 ? "down" : d > 0 ? "up" : "flat"}">${d > 0 ? "+" : ""}${fmtNum(d)}</span>` : ""}<button class="icon-btn" data-action="delete" data-id="${e.id}" aria-label="Supprimer la pesée">🗑️</button></div></div>`;
          }).join("")}</div></div>` : ""}
      </div>`;
  }

  function renderCardio() {
    const list = cardios();
    const color = VIEWS.cardio.c1;
    const month = today().slice(0, 7);
    const monthMin = list.filter((c) => c.date.startsWith(month)).reduce((a, c) => a + (num(c.data.duree) || 0), 0);
    const best = list.reduce((m, c) => Math.max(m, num(c.data.endurance) || 0), 0);
    const bars = list.slice(0, 10).reverse().map((c) => ({ date: c.date, v: num(c.data.duree) || 0 }));
    return `${topbar()}
      <div class="stagger">
        <div class="page-head" style="--i:0">
          <div><span class="tag">❤️‍🔥 Séance 4 · optionnelle</span><h1 style="margin-top:12px">Cardio</h1><p class="sub">25 min modéré + 6 × (1 min rapide / 1 min lent)</p></div>
          <button class="btn" data-action="new-cardio">＋ Nouvelle séance</button>
        </div>
        <div class="section grid stats" style="--i:1">
          <div class="card stat"><div class="label">Ce mois</div><div class="value"><span data-count="${monthMin}">0</span><small>min</small></div></div>
          <div class="card stat"><div class="label">Séances</div><div class="value"><span data-count="${list.length}">0</span></div></div>
          <div class="card stat"><div class="label">Plus long bloc endurance</div><div class="value"><span data-count="${best}">0</span><small>min</small></div></div>
        </div>
        ${bars.length ? `<div class="section card" style="--i:2"><h2>Durée des dernières séances (min)</h2>${barChart(bars, color)}</div>` : ""}
        <div class="section" style="--i:3"><h2>Historique</h2>
          ${list.length ? `<div class="list">${list.map((c) => `<div class="row" data-id="${c.id}"><div class="l"><div class="ico">❤️‍🔥</div><div>
              <div class="t">${fmtNum(num(c.data.duree), 0)} min${c.data.fractionne ? ` · ${esc(c.data.fractionne)} fractionnés` : ""}</div>
              <div class="s">${esc(fmtLong(c.date))}${c.data.machines ? " · " + esc(c.data.machines) : ""}${c.data.ressenti ? " · ressenti " + esc(c.data.ressenti) + "/10" : ""}</div></div></div>
              <div class="r"><button class="icon-btn" data-action="delete" data-id="${c.id}" aria-label="Supprimer la séance cardio">🗑️</button></div></div>`).join("")}</div>`
            : `<div class="card"><p class="sub" style="margin:0">Aucune séance cardio pour l'instant.</p></div>`}
        </div>
      </div>`;
  }

  // ---------- Fenêtres de saisie ----------
  // Ferme la fenêtre ouverte : on attend la fin de l'animation de sortie avant de la
  // retirer, puis on lance l'éventuelle mise à jour de la page (« after »), pour que
  // le gros rendu ne tombe jamais pendant l'animation.
  function closeModal(after) {
    const root = $("#modal-root");
    const overlay = $(".overlay", root);
    if (!overlay || overlay.classList.contains("closing")) return;
    overlay.classList.add("closing");
    const sheet = $(".sheet", overlay);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      root.innerHTML = "";
      if (after) requestAnimationFrame(after);
    };
    sheet.addEventListener("animationend", finish, { once: true });
    setTimeout(finish, 400);
  }

  function openModal(html, onSubmit) {
    const root = $("#modal-root");
    root.innerHTML = `<div class="overlay"><div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div>${html}</div></div>`;
    const overlay = $(".overlay", root), sheet = $(".sheet", overlay);
    overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target.closest("[data-close]")) closeModal(); });
    const form = $("form", root);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("button[type=submit]", form);
      btn.disabled = true;
      try { closeModal(await onSubmit(new FormData(form), form)); }
      catch (err) { toast(err.message || "Erreur, réessaie.", "⚠️"); btn.disabled = false; }
    });
    // Focus seulement une fois la fenêtre en place, sans faire défiler la page.
    sheet.addEventListener("animationend", () => {
      if (matchMedia("(hover: hover)").matches) $("input", sheet)?.focus({ preventScroll: true });
    }, { once: true });
  }

  function newSeance(tab) {
    const p = PROGRAM[tab];
    openModal(`<h2>${p.emoji} Séance ${p.name}</h2><p class="sub" style="margin-bottom:16px">Note la charge de ta meilleure série, en kg.</p>
      <form novalidate>
        <div class="field"><label for="date">DATE</label><input class="input" type="date" id="date" name="date" value="${today()}" required></div>
        ${p.exercises.map(([ex, target], i) => {
          const last = exerciseHistory(tab, ex)[0];
          return `<div class="ex-input"><div><div class="n">${esc(ex)}</div><div class="m">${esc(target)}${last ? ` · dernière : ${fmtNum(last.kg)} kg` : ""}</div></div>
            <input class="input" name="ex${i}" inputmode="decimal" placeholder="${last ? fmtNum(last.kg) : "kg"}" aria-label="Charge ${esc(ex)} en kg"></div>`;
        }).join("")}
        <div class="two" style="margin-top:20px"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" type="submit">Enregistrer</button></div>
      </form>`, async (fd) => {
      const date = fd.get("date");
      if (!date) throw new Error("Choisis une date.");
      const values = {}; let beaten = 0;
      p.exercises.forEach(([ex], i) => {
        const v = num(fd.get("ex" + i));
        if (v == null) return;
        values[ex] = v;
        const h = exerciseHistory(tab, ex);
        if (h.length && v > Math.max(...h.map((x) => x.kg))) beaten++;
      });
      if (!Object.keys(values).length) throw new Error("Saisis au moins une charge.");
      const row = await store.add("seance", date, { tab, values });
      state.entries.push(row);
      return () => {
        state.view = tab; render();
        if (beaten) { confetti(); toast(`${beaten} nouveau${beaten > 1 ? "x" : ""} record${beaten > 1 ? "s" : ""} !`, "🏆"); }
        else toast("Séance enregistrée", "💪");
      };
    });
  }

  function newPoids() {
    openModal(`<h2>⚖️ Nouvelle pesée</h2><p class="sub" style="margin-bottom:16px">Idéalement le matin, à jeun.</p>
      <form novalidate>
        <div class="field"><label for="date">DATE</label><input class="input" type="date" id="date" name="date" value="${today()}" required></div>
        <div class="two">
          <div class="field"><label for="kg">POIDS (KG)</label><input class="input" id="kg" name="kg" inputmode="decimal" placeholder="75,0" required></div>
          <div class="field"><label for="taille">TOUR DE TAILLE (CM)</label><input class="input" id="taille" name="taille" inputmode="decimal" placeholder="facultatif"></div>
        </div>
        <div class="two" style="margin-top:10px"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" type="submit">Enregistrer</button></div>
      </form>`, async (fd) => {
      const kg = num(fd.get("kg"));
      if (kg == null) throw new Error("Indique ton poids.");
      const row = await store.add("poids", fd.get("date") || today(), { kg, taille: num(fd.get("taille")) });
      state.entries.push(row);
      return () => { state.view = "poids"; render(); toast("Pesée enregistrée", "⚖️"); };
    });
  }

  function newCardio() {
    openModal(`<h2>❤️‍🔥 Séance cardio</h2><p class="sub" style="margin-bottom:16px">Modéré : tu peux encore parler en phrases courtes.</p>
      <form novalidate>
        <div class="field"><label for="date">DATE</label><input class="input" type="date" id="date" name="date" value="${today()}" required></div>
        <div class="two">
          <div class="field"><label for="duree">DURÉE TOTALE (MIN)</label><input class="input" id="duree" name="duree" inputmode="numeric" placeholder="45" required></div>
          <div class="field"><label for="endurance">BLOC MODÉRÉ (MIN)</label><input class="input" id="endurance" name="endurance" inputmode="numeric" placeholder="25"></div>
          <div class="field"><label for="fractionne">FRACTIONNÉS</label><input class="input" id="fractionne" name="fractionne" inputmode="numeric" placeholder="6"></div>
          <div class="field"><label for="ressenti">RESSENTI (1-10)</label><input class="input" id="ressenti" name="ressenti" inputmode="numeric" placeholder="7"></div>
        </div>
        <div class="field"><label for="machines">MACHINES</label><input class="input" id="machines" name="machines" placeholder="Rameur, vélo…"></div>
        <div class="two" style="margin-top:10px"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" type="submit">Enregistrer</button></div>
      </form>`, async (fd) => {
      const duree = num(fd.get("duree"));
      if (duree == null) throw new Error("Indique la durée.");
      const ressenti = num(fd.get("ressenti"));
      if (ressenti != null && (ressenti < 1 || ressenti > 10)) throw new Error("Le ressenti va de 1 à 10.");
      const row = await store.add("cardio", fd.get("date") || today(), {
        duree, endurance: num(fd.get("endurance")), fractionne: num(fd.get("fractionne")), ressenti, machines: String(fd.get("machines") || "").trim(),
      });
      state.entries.push(row);
      return () => { state.view = "cardio"; render(); toast("Cardio enregistré", "❤️‍🔥"); };
    });
  }

  function openMenu() {
    openModal(`<h2>⚙️ Compte</h2><p class="sub" style="margin-bottom:18px">${esc(state.user.email)} · ${store.mode === "local" ? "données dans ce navigateur" : "données synchronisées"}</p>
      <form novalidate>
        <div class="list">
          <button type="button" class="row" data-action="export"><div class="l"><div class="ico">⬇️</div><div><div class="t">Exporter mes données</div><div class="s">Fichier de sauvegarde JSON</div></div></div></button>
          <label class="row" style="cursor:pointer"><div class="l"><div class="ico">⬆️</div><div><div class="t">Importer une sauvegarde</div><div class="s">Ajoute les entrées d'un fichier JSON</div></div></div><input type="file" accept="application/json" id="import-file" hidden></label>
        </div>
        <div class="two" style="margin-top:18px"><button type="button" class="btn ghost" data-close>Fermer</button><button class="btn" type="submit">Se déconnecter</button></div>
      </form>`, async () => {
      await store.signOut(); state.user = null; state.entries = []; state.view = "home";
      return render;
    });
    $("#import-file").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const rows = JSON.parse(await file.text());
        if (!Array.isArray(rows)) throw new Error();
        let n = 0;
        for (const r of rows) {
          if (!["seance", "poids", "cardio"].includes(r.kind) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
          state.entries.push(await store.add(r.kind, r.date, r.data || {})); n++;
        }
        closeModal(() => { render(); toast(`${n} entrée${n > 1 ? "s" : ""} importée${n > 1 ? "s" : ""}`, "⬆️"); });
      } catch { toast("Fichier de sauvegarde invalide.", "⚠️"); }
    });
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state.entries.map(({ kind, date, data }) => ({ kind, date, data })), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `forge-sauvegarde-${today()}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function removeEntry(id) {
    if (!confirm("Supprimer cette entrée ? Elle ne pourra pas être récupérée.")) return;
    const row = $(`.row[data-id="${CSS.escape(id)}"]`);
    try {
      await store.remove(id);
      state.entries = state.entries.filter((e) => e.id !== id);
      if (row) { row.classList.add("removing"); setTimeout(render, 350); } else render();
      toast("Entrée supprimée", "🗑️");
    } catch (err) { toast(err.message, "⚠️"); }
  }

  // ---------- Événements ----------
  document.addEventListener("click", (e) => {
    const v = e.target.closest("[data-view]");
    if (v) { state.view = v.dataset.view; render(); return; }
    const a = e.target.closest("[data-auth]");
    if (a) { state.authTab = a.dataset.auth; renderAuth(); return; }
    const act = e.target.closest("[data-action]");
    if (!act) return;
    const action = act.dataset.action;
    if (action === "new-seance") newSeance(act.dataset.tab);
    else if (action === "new-poids") newPoids();
    else if (action === "new-cardio") newCardio();
    else if (action === "menu") openMenu();
    else if (action === "export") exportData();
    else if (action === "delete") removeEntry(act.dataset.id);
  });

  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "auth-form") return;
    e.preventDefault();
    const email = $("#email").value.trim().toLowerCase(), pw = $("#pw").value;
    const err = $("#auth-error"), btn = $("button[type=submit]", e.target);
    const fail = (m, ok) => { err.textContent = m; err.classList.toggle("ok", !!ok); if (!ok) { const c = $(".auth-card"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); } };
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Adresse e-mail invalide.");
    if (pw.length < 6) return fail("Le mot de passe doit faire au moins 6 caractères.");
    btn.disabled = true;
    try {
      state.user = state.authTab === "login" ? await store.signIn(email, pw) : await store.signUp(email, pw);
      state.entries = await store.list(); state.view = "home"; render();
      toast(state.authTab === "login" ? "Content de te revoir !" : "Bienvenue sur Forge !", "👋");
    } catch (ex) { fail(ex.message, ex.ok); btn.disabled = false; }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  // ---------- Démarrage ----------
  (async function init() {
    app.innerHTML = `<div class="loader"><div class="spinner"></div></div>`;
    try {
      state.user = await store.currentUser();
      if (state.user) state.entries = await store.list();
    } catch (err) { toast(err.message, "⚠️"); state.user = null; }
    render();
  })();
})();
