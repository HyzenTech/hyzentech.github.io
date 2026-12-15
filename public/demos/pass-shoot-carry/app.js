/* Be the player: a static blind-review game. Reads data.json (built by `python -m psc.demo`). */
(() => {
  "use strict";
  const app = document.getElementById("app");
  const ACTIONS = ["pass", "shoot", "carry"];                   // button order
  const LABEL = { pass: "Pass", shoot: "Shoot", carry: "Carry" };
  const PAST = { pass: "passed", shoot: "shot", carry: "carried the ball" };
  const KEYS = { p: "pass", s: "shoot", c: "carry" };
  const NS = "http://www.w3.org/2000/svg";
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  let DATA, K, state;

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const fmt = (v) => (v == null ? "–" : v.toFixed(3));
  const mmss = (m) => `${m.minute}:${String(m.second).padStart(2, "0")}`;
  const article = (a) => (a === "shoot" ? "a shot" : a === "pass" ? "a pass" : "a carry");

  // ------------------------------------------------------------------ the board (StatsBomb 120 x 80; right half; attacking right)
  function el(name, attrs, parent, text) {
    const e = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function board(m, reveal) {
    const svg = el("svg", { viewBox: "57 -3 67 86", class: "pitch", role: "img",
      "aria-label": reveal ? `The moment, with what ${m.player} did` : `The moment: you are ${m.player}, with the ball` });
    const defs = el("defs", {}, svg);
    const pat = el("pattern", { id: "dots", width: 1.6, height: 1.6, patternUnits: "userSpaceOnUse" }, defs);
    el("circle", { cx: 0.8, cy: 0.8, r: 0.16, fill: "#ffffff", opacity: 0.22 }, pat);
    const mk = el("marker", { id: "head", viewBox: "0 0 10 10", refX: 7, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: K.line }, mk);

    el("rect", { x: 57, y: -3, width: 67, height: 86, fill: K.pitchOut }, svg);
    for (let i = 0; i < 10; i++) {                                // mowing stripes
      if (i % 2) el("rect", { x: 60 + i * 6, y: 0, width: 6, height: 80, fill: "#000", opacity: 0.045 }, svg);
    }
    if (m.camera.length >= 3) {
      const pts = m.camera.map(([x, y]) => `${x},${y}`).join(" ");
      el("polygon", { points: pts, fill: K.cam }, svg);
      el("polygon", { points: pts, fill: "url(#dots)", stroke: "#ffffff", "stroke-opacity": 0.35, "stroke-width": 0.22,
        "stroke-dasharray": "0.9 0.9" }, svg);
    }
    const L = { fill: "none", stroke: K.line, "stroke-width": 0.42 };
    el("rect", Object.assign({ x: 60, y: 0, width: 60, height: 80 }, L), svg);
    el("rect", Object.assign({ x: 102, y: 18, width: 18, height: 44 }, L), svg);
    el("rect", Object.assign({ x: 114, y: 30, width: 6, height: 20 }, L), svg);
    el("rect", Object.assign({ x: 120, y: 36, width: 2.2, height: 8 }, L), svg);
    el("path", Object.assign({ d: "M 60 30 A 10 10 0 0 1 60 50" }, L), svg);
    el("path", Object.assign({ d: "M 102 32.0 A 10 10 0 0 0 102 48.0" }, L), svg);
    el("circle", { cx: 108, cy: 40, r: 0.4, fill: K.line }, svg);

    const [bx, by] = m.ball;
    if (reveal && m.model_choice === "shoot" && m.player_choice !== "shoot") {
      el("polygon", { points: `${bx},${by} 120,36 120,44`, fill: K.you, opacity: 0.32 }, svg);
    }
    const labels = [];
    for (const p of m.players) {
      el("circle", { cx: p.x, cy: p.y, r: 1.55, fill: p.mate ? K.mate : K.opp, stroke: p.mate ? K.ink : "#ffffff", "stroke-width": 0.28 }, svg);
      if (p.keeper) {
        el("text", { x: p.x, y: p.y + 0.62, "text-anchor": "middle", "font-size": 1.55, "font-weight": 900,
          fill: p.mate ? K.ink : "#ffffff", class: "svgt" }, svg, p.number != null ? p.number : "GK");
        labels.push({ x: p.x, y: p.y, r: 1.55, text: `GK ${p.name || ""}`.trim(), fg: K.ink, bg: "#ffffff" });
      }
    }
    if (reveal) arrow(svg, m);
    el("circle", { cx: bx, cy: by, r: 3.2, fill: K.you, opacity: 0.28 }, svg);
    el("circle", { cx: bx, cy: by, r: 2.1, fill: K.you, stroke: K.ink, "stroke-width": 0.4 }, svg);
    el("text", { x: bx, y: by + 0.75, "text-anchor": "middle", "font-size": 2, "font-weight": 900, fill: K.ink, class: "svgt" }, svg,
      m.number != null ? m.number : "");
    labels.push({ x: bx, y: by, r: 2.1, text: `You · ${m.short}`, fg: K.you, bg: K.ink, big: true });
    svg._labels = labels;
    return svg;
  }

  // name tags: drawn after the board is in the page, so the text can be measured
  function tags(svg, m) {
    const dots = m.players.map((p) => [p.x, p.y]).concat([m.ball]);
    const placed = [];
    for (const t of svg._labels || []) {
      const fs = t.big ? 2.3 : 1.7, padX = 0.9, h = fs + 1.1, gap = 1.6;
      const g = el("g", {}, svg);
      const lead = el("line", { stroke: t.bg, "stroke-width": 0.3 }, g);
      const rect = el("rect", { fill: t.bg, rx: 0.2, height: h }, g);
      const txt = el("text", { "font-size": fs, "font-weight": 900, fill: t.fg, class: "svgt", "letter-spacing": 0.08 }, g,
        t.text.toUpperCase());
      const w = txt.getComputedTextLength() + 2 * padX;
      const clampX = (x) => Math.min(Math.max(x, 57.3), 123.7 - w);
      const clampY = (y) => Math.min(Math.max(y, -2.8), 82.8 - h);
      const options = [                                            // above, below, right, left
        [clampX(t.x - w / 2), clampY(t.y - t.r - h - gap)],
        [clampX(t.x - w / 2), clampY(t.y + t.r + gap)],
        [clampX(t.x + t.r + gap), clampY(t.y - h / 2)],
        [clampX(t.x - t.r - gap - w), clampY(t.y - h / 2)],
      ];
      const hits = ([x, y]) => dots.filter(([px, py]) => px > x - 1.6 && px < x + w + 1.6 && py > y - 1.6 && py < y + h + 1.6).length
        + 3 * placed.filter(([qx, qy, qw, qh]) => x < qx + qw && x + w > qx && y < qy + qh && y + h > qy).length;
      let best = options[0], bestHits = hits(best);
      for (const o of options.slice(1)) { const k = hits(o); if (k < bestHits) { best = o; bestHits = k; } }
      const [x, y] = best;
      placed.push([x, y, w, h]);
      rect.setAttribute("x", x); rect.setAttribute("y", y); rect.setAttribute("width", w);
      txt.setAttribute("x", x + padX);
      txt.setAttribute("y", y + h / 2 + fs * 0.36);
      const cx = Math.min(Math.max(t.x, x), x + w), cy = Math.min(Math.max(t.y, y), y + h);   // nearest point of the tag
      const dl = Math.hypot(cx - t.x, cy - t.y);
      if (dl > t.r + 0.3) {                                        // start at the token's edge, not across its number
        lead.setAttribute("x1", t.x + ((cx - t.x) * t.r) / dl); lead.setAttribute("y1", t.y + ((cy - t.y) * t.r) / dl);
        lead.setAttribute("x2", cx); lead.setAttribute("y2", cy);
      } else lead.remove();
    }
  }

  function arrow(svg, m) {
    const [x0, y0] = m.ball;
    const end = m.player_choice === "shoot" ? [120, 40] : m.end;    // a shot points at goal: the choice, not the outcome
    if (!end) return;
    const [x1, y1] = end, d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 2) return;
    const sx = x0 + ((x1 - x0) * 2.4) / d, sy = y0 + ((y1 - y0) * 2.4) / d;
    el("line", { class: "action", x1: sx, y1: sy, x2: x1, y2: y1, stroke: K.line, "stroke-width": 0.7, "marker-end": "url(#head)",
      "stroke-linecap": "round", "stroke-dasharray": m.player_choice === "carry" ? "1.6 1.1" : "none" }, svg);
  }

  function boardBlock(m, reveal) {
    const mt = state.match, n = mt.moments.length;
    const legend = [
      `<span><i class="dot" style="background:${K.you}"></i>You</span>`,
      `<span><i class="dot" style="background:${K.mate}"></i>Teammates</span>`,
      `<span><i class="dot" style="background:${K.opp}"></i>Opponents</span>`,
      `<span>Dotted: camera view</span>`,
    ];
    if (reveal) legend.push(`<span>Arrow: what ${esc(m.short)} did</span>`);
    if (reveal && m.model_choice === "shoot" && m.player_choice !== "shoot") legend.push(`<span>Yellow wedge: the model's shot</span>`);
    return `<figure class="board" style="margin:0">
      <div class="strip"><span>Fig. ${state.k + 1}/${n} · ${esc(mt.home)} ${esc(mt.score)} ${esc(mt.away)}</span><span>${mmss(m)} · Attacking →</span></div>
      <div id="pw"></div>
      <div class="strip bottom">${legend.join("")}</div>
    </figure>`;
  }

  function mount(m, reveal) {
    const svg = board(m, reveal);
    document.getElementById("pw").appendChild(svg);
    tags(svg, m);
  }

  // ------------------------------------------------------------------ screens
  function home() {
    state = null;
    app.innerHTML = `
      <section class="hero">
        <div>
          <div class="label kicker">A blind test · 1 match · 3 decisions · real data</div>
          <h1 class="cond">Be the<br>player.</h1>
          <h2 class="cond thin">Pass · Shoot · Carry</h2>
          <p class="lede">You get the ball in the final third of a real match. You see where everyone stood, and nothing else.
            Make the call. Then see what the real player did, and what an AI model trained on 157,000 other moments would have done.</p>
          <div class="how"><b>How the model judges.</b> It values each option in <b>expected goals</b>: the chance the possession ends
            in a goal if you pass, shoot or carry from here. It only judges an option when enough similar moments in its training
            data tried it, and it judges the choice, not what happened next.</div>
        </div>
        <div class="matches">
          <h3 class="cond">Pick a match</h3>
          ${DATA.matches.map((mt, i) => `
            <button class="match" data-i="${i}">
              <div class="teams">${esc(mt.home)}<span class="score">${esc(mt.score)}</span>${esc(mt.away)}</div>
              <div class="meta">${esc(mt.competition)} · ${esc(mt.stage)} · ${esc(mt.date)}</div>
            </button>`).join("")}
        </div>
      </section>`;
    app.querySelectorAll(".match").forEach((b) => b.addEventListener("click", () => start(+b.dataset.i)));
  }

  function start(i) {
    state = { match: DATA.matches[i], k: 0, picks: [] };
    question();
    window.scrollTo(0, 0);
  }

  function youMeta(m) {
    return [m.number != null ? `#${m.number}` : "", m.position, m.team].filter(Boolean).map(esc).join(" · ");
  }

  function question() {
    state.revealed = false;
    const m = state.match.moments[state.k];
    app.innerHTML = `
      <div class="stage q">
        ${boardBlock(m, false)}
        <div class="intro">
          <div class="label eyebrow">Moment ${state.k + 1} of ${state.match.moments.length} · you are</div>
          <h1 class="cond you-are">${esc(m.player)}</h1>
          <p class="you-meta">${youMeta(m)} · ${mmss(m)}</p>
        </div>
        <div class="askbox">
          <hr class="rule">
          <h2 class="cond ask">You have the ball. What do you do?</h2>
          <div class="choices">${ACTIONS.map((a) => `<button class="choice" data-a="${a}">${LABEL[a]}<kbd>${a[0].toUpperCase()}</kbd></button>`).join("")}</div>
          <p class="hint">Shoot at goal, pass to a teammate, or carry: run with the ball. Only the dotted area was in the camera's view;
            players outside it are unknown.</p>
        </div>
      </div>`;
    mount(m, false);
    app.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => answer(b.dataset.a)));
    app.querySelector(".choice").focus({ preventScroll: true });
  }

  function answer(choice) {
    if (!state || state.revealed) return;
    state.revealed = true;
    const m = state.match.moments[state.k];
    state.picks.push({ you: choice, player: m.player_choice, model: m.model_choice, m });
    const withModel = choice === m.model_choice, withPlayer = choice === m.player_choice;
    const headline = withModel && withPlayer ? "Same call all round"
      : withModel ? "You think like the model"
      : withPlayer ? `You think like ${m.short}`
      : "Your own call";
    const modelLine = m.model_choice === m.player_choice
      ? "The model agrees with that choice."
      : `The model would have gone for ${article(m.model_choice)}: worth ${fmt(m.gap)} expected goals more.`;
    const top = Math.max(...["pass", "carry", "shoot"].map((a) => (m.judged[a] && m.q[a] != null ? m.q[a] : 0)), 0.001);
    const bars = ["pass", "carry", "shoot"].map((a) => {
      const ok = m.judged[a], v = m.q[a];
      const best = a === m.model_choice && a !== m.player_choice;
      const tag = [a === m.player_choice ? esc(m.short) : "", a === m.model_choice ? "model" : ""].filter(Boolean).join(" · ");
      return `<div class="bar ${ok ? "" : "off"} ${best ? "best" : ""}"><span class="name">${LABEL[a]}${tag ? `<span class="tag">${tag}</span>` : ""}</span>
        <div class="track"><div class="fill" style="width:${ok && v != null ? Math.max(2, (100 * v) / top) : 0}%"></div></div>
        <span class="val">${ok ? fmt(v) : "not judged"}</span></div>`;
    }).join("");
    const last = state.k === state.match.moments.length - 1;
    app.innerHTML = `
      <div class="stage">
        ${boardBlock(m, true)}
        <div class="side">
          <div class="verdicts">
            <div class="verdict you"><div class="who">You</div><div class="what">${LABEL[choice]}</div></div>
            <div class="verdict player"><div class="who">${esc(m.short)}</div><div class="what">${LABEL[m.player_choice]}</div></div>
            <div class="verdict model"><div class="who">Model</div><div class="what">${LABEL[m.model_choice]}</div></div>
          </div>
          <h2 class="cond headline">${esc(headline)}</h2>
          <p class="sentence">${esc(m.player)} ${PAST[m.player_choice]} at ${mmss(m)}. ${esc(modelLine)}</p>
          <div class="bars"><span class="label">Model's value of each option · expected goals</span>${bars}</div>
          <p class="sentence">${esc(m.why)}</p>
          <button class="next">${last ? "Full time: your score" : "Next moment →"}</button>
        </div>
      </div>`;
    mount(m, true);
    const nb = app.querySelector(".next");
    nb.addEventListener("click", () => { state.k += 1; last ? score() : question(); window.scrollTo(0, 0); });
    nb.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 880px)").matches) app.querySelector(".side").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function score() {
    const p = state.picks, n = p.length, mt = state.match;
    const withModel = p.filter((x) => x.you === x.model).length, withPlayer = p.filter((x) => x.you === x.player).length;
    app.innerHTML = `
      <div class="score-top">
        <div class="label kicker">${esc(mt.home)} ${esc(mt.score)} ${esc(mt.away)} · ${esc(mt.competition)}</div>
        <h1 class="cond">Full time.</h1>
      </div>
      <div class="score-grid">
        <div><div class="big">${withModel}/${n}</div><div class="label">Calls the same as the model</div></div>
        <div><div class="big">${withPlayer}/${n}</div><div class="label">Calls the same as the players</div></div>
      </div>
      <ul class="recap">${p.map((x) => `<li><span class="who">${esc(x.m.player)} · ${mmss(x.m)}</span>
        <span class="c"><b>You</b>${x.you}</span><span class="c"><b>Player</b>${x.player}</span><span class="c"><b>Model</b>${x.model}</span></li>`).join("")}
      </ul>
      <button class="next" id="again">Play another match</button>
      <p class="small" style="margin-top:18px;max-width:80ch">Each match has one moment where the model prefers a shot, one where it prefers a pass,
        and one where it backs the player, in a shuffled order. In the project's own blind test on 50 held-out moments, the author agreed
        with the model on 52% of them and with the players on 42%. The model is cautious about shooting, and the differences it finds are
        small: a few hundredths of a goal. It sees one frozen frame, only what the camera saw, and no movement.</p>`;
    document.getElementById("again").addEventListener("click", () => { home(); window.scrollTo(0, 0); });
    document.getElementById("again").focus({ preventScroll: true });
  }

  document.getElementById("home-link").addEventListener("click", (e) => { e.preventDefault(); if (DATA) home(); });
  document.addEventListener("keydown", (e) => {
    if (!state || state.revealed || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = KEYS[e.key.toLowerCase()];
    if (a) answer(a);
  });

  fetch("data.json")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      DATA = d;
      if (d.logo) {                                                   // StatsBomb asks for its logo next to the credit
        const img = Object.assign(document.createElement("img"), { src: d.logo, alt: "StatsBomb", className: "sb-logo" });
        document.querySelector("footer.credit").prepend(img);
      }
      if (d.home) {                                                   // back to the page that hosts the demo
        const a = Object.assign(document.createElement("a"), { href: d.home, textContent: "← About this project" });
        a.className = "home-back";
        document.querySelector("footer.credit").append(a);
      }
      K = { ink: css("--ink"), you: css("--you"), mate: css("--mate"), opp: css("--opp"), line: css("--line"),
        cam: css("--cam"), pitchOut: css("--pitch-out") };
      (document.fonts ? document.fonts.ready : Promise.resolve()).then(home);
    })
    .catch(() => { app.innerHTML = `<p class="loading">Could not load data.json. Serve this folder over http (e.g. <code>python3 -m http.server</code>).</p>`; });
})();
