/* Style Sense – Operations Intelligence: UI controller. */
(function () {
  "use strict";

  /* =================== Helpers =================== */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pct = (v) => Math.round(v * 100) + "%";

  function db() {
    const keys = ["products", "hubs", "orders", "complaints", "patterns", "recommendations", "audit", "governance", "analytics", "pilot"];
    const o = {};
    keys.forEach((k) => (o[k] = Store.get(k)));
    return o;
  }
  function save(d, keys) { keys.forEach((k) => Store.set(k, d[k])); }

  function ago(isoStr) {
    const diff = (Date.now() - new Date(isoStr).getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return Math.floor(diff / 60) + " min ago";
    if (diff < 86400) return Math.floor(diff / 3600) + " h ago";
    return Math.floor(diff / 86400) + " d ago";
  }
  function fmtDate(isoStr) {
    const d = new Date(isoStr);
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }
  function manager() {
    const [name, role] = $("#managerSelect").value.split("|");
    return { name, role };
  }
  function toast(msg, kind) {
    const t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.innerHTML = msg;
    $("#toasts").appendChild(t);
    setTimeout(() => t.classList.add("out"), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  const TIER_NAMES = { 1: "Automated", 2: "AI-assisted", 3: "Manager approval", 4: "Human-only" };
  const tierBadge = (t) => `<span class="tier tier${t}" title="Governance Tier ${t}: ${TIER_NAMES[t]}">T${t} · ${TIER_NAMES[t]}</span>`;
  const CHANNEL_ICON = { Email: "✉", Chat: "💬", "Return form": "↩" };
  function sentimentBadge(s) {
    const cls = s.score <= -0.45 ? "neg2" : s.score <= -0.15 ? "neg" : s.score >= 0.1 ? "pos" : "neu";
    return `<span class="sent ${cls}">${esc(s.label)} (${s.score > 0 ? "+" : ""}${s.score.toFixed(2)})</span>`;
  }
  const sevClass = (s) => ({ Critical: "crit", High: "high", Medium: "med", Low: "low" }[s] || "med");

  /* Who may decide what (governance) */
  const AUTH = {
    Merchandising: ["Merchandising Manager"],
    "Supply Chain": ["Supply Chain Manager"],
    "Customer Service": ["Customer Service Manager"],
    "E-commerce": ["Merchandising Manager", "Customer Service Manager"],
    "Quality Assurance": ["Merchandising Manager"],
  };
  function canDecide(rec) {
    const m = manager();
    if (m.role === "Head of Operations") return true;
    return (AUTH[rec.owner] || []).includes(m.role);
  }

  /* =================== Routing =================== */
  const VIEWS = {
    overview: { title: "Operations Overview", step: -1 },
    complaints: { title: "Complaints & AI Analysis", step: 1 },
    alerts: { title: "Root-Cause Alert Centre", step: 3 },
    actions: { title: "Recommended Actions", step: 5 },
    governance: { title: "Four-Tier Governance", step: 5 },
    analytics: { title: "Performance Analytics", step: -1 },
    pilot: { title: "90-Day Pilot Overview", step: -1 },
    audit: { title: "Manager Audit Trail", step: 5 },
  };
  let currentView = "overview";

  function route() {
    const v = (location.hash || "#overview").slice(1).split("/")[0];
    currentView = VIEWS[v] ? v : "overview";
    $$(".view").forEach((s) => s.classList.toggle("active", s.id === "view-" + currentView));
    $$("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.view === currentView));
    $("#viewTitle").textContent = VIEWS[currentView].title;
    setPipeline(VIEWS[currentView].step);
    render();
    window.scrollTo(0, 0);
    const focusId = (location.hash.split("/")[1] || "");
    if (focusId) setTimeout(() => { const n = document.getElementById("item-" + focusId); if (n) { n.scrollIntoView({ behavior: "smooth", block: "center" }); n.classList.add("flash"); } }, 60);
  }

  function setPipeline(step, animating) {
    $$("#pipeline .step").forEach((s, i) => {
      s.classList.toggle("done", step >= 0 && i < step);
      s.classList.toggle("current", i === step);
      s.classList.toggle("pulse", !!animating && i === step);
    });
  }

  /* =================== Render =================== */
  function render() {
    const d = db();
    renderBadges(d);
    ({ overview: renderOverview, complaints: renderComplaints, alerts: renderAlerts, actions: renderActions, governance: renderGovernance, analytics: renderAnalytics, pilot: renderPilot, audit: renderAudit })[currentView](d);
  }

  function renderBadges(d) {
    const newC = d.complaints.filter((c) => !c.analysis).length;
    const openP = d.patterns.filter((p) => p.status === "Open").length;
    const pending = d.recommendations.filter((r) => r.status === "Pending").length;
    $("#navNew").textContent = newC || "";
    $("#navAlerts").textContent = openP || "";
    $("#navPending").textContent = pending || "";
  }

  function acceptance(d) {
    const a = d.analytics.acceptance;
    const sessionApproved = d.recommendations.filter((r) => r.status === "Approved" && r.decidedBy).length;
    const sessionRejected = d.recommendations.filter((r) => r.status === "Rejected" && r.decidedBy).length;
    const approved = a.approved + sessionApproved, rejected = a.rejected + sessionRejected, modified = a.modified;
    return { approved, rejected, modified, rate: (approved + modified) / (approved + rejected + modified) };
  }

  function kpiCard(label, value, delta, good, sub, icon) {
    return `<div class="kpi"><div class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-ico">${icon || ""}</span></div>
      <div class="kpi-value">${value}</div>
      <div class="kpi-foot">${delta ? `<span class="delta ${good ? "good" : "bad"}">${delta}</span>` : ""}<span class="muted-sm">${sub || ""}</span></div></div>`;
  }

  function renderOverview(d) {
    const a = d.analytics;
    const acc = acceptance(d);
    const analysed = d.complaints.filter((c) => c.analysis).length;
    const openP = d.patterns.filter((p) => p.status === "Open");
    const pending = d.recommendations.filter((r) => r.status === "Pending");
    const humanPending = pending.filter((r) => r.tier >= 3).length;
    const last = (arr) => arr[arr.length - 1];
    $("#kpis").innerHTML = [
      kpiCard("Complaint rate", last(a.complaintRate) + "<small>/1k orders</small>", "▼ " + Math.round((1 - last(a.complaintRate) / a.complaintBaseline) * 100) + "%", true, "vs pre-pilot baseline", "✉"),
      kpiCard("Product return rate", last(a.returnRate) + "<small>%</small>", "▼ " + (a.returnBaseline - last(a.returnRate)).toFixed(1) + " pts", true, "vs " + a.returnBaseline + "% baseline", "↩"),
      kpiCard("Avg decision time", a.decisionTimeAfter + "<small> days</small>", "▼ " + Math.round((1 - a.decisionTimeAfter / a.decisionTimeBefore) * 100) + "%", true, "was " + a.decisionTimeBefore + " days", "◷"),
      kpiCard("Recommendation acceptance", pct(acc.rate), "", true, (acc.approved + acc.modified) + " of " + (acc.approved + acc.rejected + acc.modified) + " accepted", "✓"),
      kpiCard("Active root-cause alerts", openP.length, openP.some((p) => p.severity === "Critical") ? "1 critical" : "", false, "patterns open", "⚠"),
      kpiCard("Awaiting human decision", humanPending, "", true, "Tier 3–4 · " + analysed + "/" + d.complaints.length + " complaints AI-analysed", "⛨"),
    ].join("");

    $("#overviewAlerts").innerHTML = openP.length ? openP.map((p) => alertMini(p, d)).join("") : `<div class="empty">No open alerts. 🎉</div>`;
    $("#overviewFeed").innerHTML = d.complaints.slice().sort((x, y) => y.received.localeCompare(x.received)).slice(0, 5).map((c) => feedItem(c, true)).join("");
    $("#overviewActions").innerHTML = pending.length ? pending.slice(0, 3).map((r) => recCard(r, d, true)).join("") : `<div class="empty">Nothing awaiting a decision.</div>`;
    $("#overviewAudit").innerHTML = auditMini(d.audit.slice(-6).reverse());
  }

  function alertMini(p, d) {
    const recs = d.recommendations.filter((r) => r.patternId === p.id);
    return `<div class="alert-mini sev-${sevClass(p.severity)}" onclick="location.hash='#alerts/${p.id}'">
      <div class="alert-mini-head"><span class="sev ${sevClass(p.severity)}">${p.severity}</span><span class="muted-sm">${p.type} · ${p.id}${p.emerging ? " · emerging" : ""}</span><span class="muted-sm right">${ago(p.detected)}</span></div>
      <div class="alert-mini-title">${esc(p.title)}</div>
      <div class="alert-mini-meta"><span>${p.complaintIds.length} linked complaints</span><span>${pct(p.confidence)} confidence</span><span>${recs.filter((r) => r.status === "Pending").length} pending action(s)</span></div>
    </div>`;
  }

  function auditMini(list) {
    return `<ul class="audit-mini">${list.map((e) => `<li><span class="dot ${e.role === "System" ? "sys" : "hum"}"></span><div><b>${esc(e.action)}</b> · ${esc(e.actor)} ${tierBadge(e.tier)}<div class="muted-sm">${esc(e.detail)}</div></div><span class="muted-sm right">${ago(e.ts)}</span></li>`).join("")}</ul>`;
  }

  /* ---------- Complaints ---------- */
  let selectedComplaint = null;

  function feedItem(c, compact) {
    const a = c.analysis;
    const chips = a ? `<div class="chips">
        <span class="chip-s cat">${esc(a.category)}</span>${sentimentBadge(a.sentiment)}
        ${a.entities.sku ? `<span class="chip-s">${esc(a.entities.sku)}</span>` : ""}${a.entities.hub ? `<span class="chip-s">${esc(a.entities.hub)}</span>` : ""}
        ${a.entities.compensationRequested ? tierBadge(4) : ""}${c.patternId ? `<span class="chip-s pat">⚑ ${esc(c.patternId)}</span>` : ""}</div>` : `<div class="chips"><span class="chip-s new">Not analysed</span></div>`;
    return `<div class="feed-item ${selectedComplaint === c.id ? "sel" : ""}" id="item-${c.id}">
      <div class="feed-ico ch-${c.channel.replace(/\s/g, "")}">${CHANNEL_ICON[c.channel] || "•"}</div>
      <div class="feed-body">
        <div class="feed-head"><b>${esc(c.customer)}</b><span class="muted-sm">${esc(c.channel)} · ${c.id}${c.orderId ? " · " + esc(c.orderId) : ""}</span><span class="muted-sm right">${ago(c.received)}</span></div>
        <div class="feed-text">${esc(compact && c.text.length > 120 ? c.text.slice(0, 120) + "…" : c.text)}</div>
        ${chips}
      </div>
      ${compact ? "" : `<div class="feed-act"><button class="btn btn-sm ${a ? "btn-outline" : "btn-primary"}" data-analyse="${c.id}">${a ? "View analysis" : "Analyse"}</button></div>`}
    </div>`;
  }

  function renderComplaints(d) {
    const ch = $("#feedChannel").value, st = $("#feedStatus").value;
    const list = d.complaints.slice().sort((x, y) => y.received.localeCompare(x.received))
      .filter((c) => (!ch || c.channel === ch) && (!st || (st === "new" ? !c.analysis : !!c.analysis)));
    $("#feed").innerHTML = list.length ? list.map((c) => feedItem(c, false)).join("") : `<div class="empty">No complaints match the filters.</div>`;
    if (selectedComplaint) {
      const c = d.complaints.find((x) => x.id === selectedComplaint);
      if (c && c.analysis && !analysing) showAnalysis(c, d, false);
    }
  }

  let analysing = false;

  async function analyseComplaint(id, animate) {
    if (analysing) return;
    const d = db();
    const c = d.complaints.find((x) => x.id === id);
    if (!c) return;
    selectedComplaint = id;
    if (c.analysis) { if (currentView === "complaints") { showAnalysis(c, d, false); renderComplaints(d); } return; }
    analysing = true;
    if (!location.hash.startsWith("#complaints")) { location.hash = "#complaints"; await sleep(50); }
    $$(".feed-item").forEach((n) => n.classList.toggle("sel", n.id === "item-" + id));

    const analysis = StyleSenseAI.analyse(c, d);
    c.analysis = analysis;
    // complaint must be stored with its analysis before pattern detection counts it
    const detection = StyleSenseAI.detectPattern(c, analysis, d);
    const pat = detection.matched || detection.created;
    if (pat) c.patternId = pat.id;
    save(d, ["complaints", "patterns", "recommendations"]);

    Store.addAudit({ actor: "Style Sense AI", role: "System", tier: 1, action: "Complaint analysed", detail: `${c.id} → ${analysis.category}, ${analysis.sentiment.label.toLowerCase()}, ${pct(analysis.confidence)} confidence.` });
    if (detection.matched) Store.addAudit({ actor: "Style Sense AI", role: "System", tier: 1, action: "Linked to pattern", detail: `${c.id} added to ${detection.matched.id} (${detection.count} complaints).` });
    if (detection.created) Store.addAudit({ actor: "Style Sense AI", role: "System", tier: 1, action: "Pattern detected", detail: `${detection.created.id} emerging: ${detection.created.title}.` });
    detection.newRecs.forEach((r) => Store.addAudit({ actor: "Style Sense AI", role: "System", tier: r.tier === 4 ? 4 : 2, action: r.tier === 4 ? "Escalated to human" : "Recommendation created", detail: r.tier === 4 ? `${r.id}: compensation request on ${c.id} routed to Customer Service manager. AI blocked from deciding.` : `${r.id} sent to ${r.owner} for approval.` }));

    if (animate) await showAnalysis(c, db(), true, detection);
    else showAnalysis(c, db(), false, detection);
    analysing = false;
    render();
    if (detection.created) toast(`⚑ New pattern detected: <b>${esc(detection.created.id)}</b>`, "warn");
    if (detection.newRecs.some((r) => r.tier === 4)) toast("⛨ Compensation request escalated to a human manager (Tier 4)", "warn");
  }

  async function showAnalysis(c, d, animate, detection) {
    const a = c.analysis;
    const e = a.entities;
    const panel = $("#aiPanel");
    $("#aiFor").textContent = c.id + " · " + c.customer;
    const order = e.orderId && d.orders[e.orderId];
    const prod = e.sku && d.products[e.sku];
    const hub = e.hub && d.hubs[e.hub];
    const pattern = c.patternId ? d.patterns.find((p) => p.id === c.patternId) : null;
    const recs = d.recommendations.filter((r) => (pattern && r.patternId === pattern.id) || r.complaintId === c.id);

    const stages = [];
    stages.push({ step: 1, title: "Categorise", html: `<div class="kv"><span>Category</span><b>${esc(a.category)}</b></div>${a.secondary ? `<div class="kv"><span>Secondary</span>${esc(a.secondary)}</div>` : ""}<div class="kv"><span>Route to</span>${esc(a.department)}</div><div class="kv"><span>Confidence</span><div class="meter"><i style="width:${pct(a.confidence)}"></i></div><b>${pct(a.confidence)}</b></div>` });
    const sx = ((a.sentiment.score + 1) / 2) * 100;
    stages.push({ step: 1, title: "Sentiment & urgency", html: `<div class="sent-scale"><i style="left:${sx}%"></i></div><div class="sent-legend"><span>Very negative</span><span>Neutral</span><span>Positive</span></div><div class="kv"><span>Sentiment</span>${sentimentBadge(a.sentiment)}</div><div class="kv"><span>Urgency</span><span class="urg ${a.urgency.toLowerCase()}">${a.urgency}</span></div>` });
    const ents = [["Order ID", e.orderId ? e.orderId + (e.orderFound ? " ✓" : " (not found)") : "—"], ["SKU", e.sku || "—"], ["Product", e.product || "—"], ["Size", e.size || "—"], ["Fulfilment hub", e.hub || "—"], ["Shipping", e.shipping || "—"], ["Fit area", e.bodyArea || "—"], ["Delay", e.delayDays ? e.delayDays + " days" : "—"], ["Compensation asked", e.compensationRequested ? "Yes" : "No"]];
    stages.push({ step: 1, title: "Key information extracted", html: `<div class="ents">${ents.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>${a.keyPhrases.length ? `<div class="chips">${a.keyPhrases.map((k) => `<span class="chip-s">“${esc(k)}”</span>`).join("")}</div>` : ""}<p class="summary">${esc(a.summary)}</p>` });

    const joins = [];
    if (order) joins.push(`<div class="join"><b>Order ${esc(e.orderId)}</b><span>${esc(order.status)} · ${esc(order.shipping)} · £${order.value}</span></div>`);
    if (prod) {
      const rr = prod.returns30d / prod.unitsSold30d;
      joins.push(`<div class="join ${rr > prod.categoryReturnRate * 2 ? "hot" : ""}"><b>${esc(e.sku)} · ${esc(prod.name)}</b><span>Return rate ${(rr * 100).toFixed(1)}% vs ${(prod.categoryReturnRate * 100).toFixed(0)}% ${esc(prod.category.toLowerCase())} avg · supplier ${esc(prod.supplier)}</span></div>`);
    }
    if (hub) joins.push(`<div class="join ${hub.onTimeRate < 0.9 ? "hot" : ""}"><b>${esc(e.hub)}</b><span>On-time ${pct(hub.onTimeRate)} · avg delay ${hub.avgDelayHrs} h · capacity ${pct(hub.capacityUtil)}</span></div>`);
    stages.push({ step: 2, title: "Connected to order, SKU & logistics data", html: joins.join("") || `<div class="muted-sm">No order, SKU or hub could be linked.</div>` });

    let patHtml;
    if (pattern) {
      patHtml = `<div class="pattern-hit sev-${sevClass(pattern.severity)}"><div><span class="sev ${sevClass(pattern.severity)}">${pattern.severity}</span> <b>${esc(pattern.id)}</b> · ${esc(pattern.type)}${detection && detection.created ? " · <b>newly detected</b>" : ""}</div><div class="pt">${esc(pattern.title)}</div><div class="muted-sm">${pattern.complaintIds.length} linked complaints · root-cause confidence ${pct(pattern.confidence)}</div></div>
        <div class="rc"><span class="lbl">Root cause</span>${esc(pattern.rootCause)}</div>`;
    } else {
      const n = detection ? detection.count : 1;
      patHtml = `<div class="muted">No recurring pattern yet. Similar complaints: <b>${n}</b> of ${StyleSenseAI.THRESHOLD} needed. The AI will keep monitoring.</div>`;
    }
    stages.push({ step: 3, title: "Pattern detection & root cause", html: patHtml });

    const recHtml = recs.length ? recs.map((r) => `<div class="rec-mini">${tierBadge(r.tier)} <b>${esc(r.title)}</b> <span class="status st-${r.status.toLowerCase()}">${r.status}</span></div>`).join("") : `<div class="muted-sm">No action required. Logged for trend analysis (Tier 1).</div>`;
    const gov = e.compensationRequested
      ? `<div class="gov-block t4">⛨ <b>Tier 4 · Human-only.</b> Compensation was requested. The AI will not propose or issue compensation; a Customer Service manager must decide.</div>`
      : `<div class="gov-block">✓ Classification and linking ran automatically under <b>Tier 1</b>. Any operational change goes to a manager for approval (Tier 3).</div>`;
    stages.push({ step: 4, title: "Recommended action & governance", html: recHtml + gov + `<div class="panel-links">${pattern ? `<a class="btn btn-sm btn-outline" href="#alerts/${pattern.id}">View pattern →</a>` : ""}${recs.length ? `<a class="btn btn-sm btn-primary" href="#actions">Review actions →</a>` : ""}</div>` });

    const head = `<div class="ai-quote"><span class="muted-sm">${esc(c.channel)} · ${fmtDate(c.received)}</span><p>“${esc(c.text)}”</p></div>`;
    if (!animate) {
      panel.innerHTML = head + stages.map((s) => stageHtml(s, true)).join("");
      return;
    }
    panel.innerHTML = head + `<div id="stages"></div>`;
    const host = $("#stages");
    for (const s of stages) {
      setPipeline(s.step, true);
      const n = document.createElement("div");
      n.innerHTML = stageHtml(s, false);
      host.appendChild(n.firstChild);
      await sleep(650);
      host.lastChild.classList.remove("loading");
      host.lastChild.classList.add("in");
      await sleep(150);
    }
    setPipeline(recs.length ? 5 : 4, false);
  }

  function stageHtml(s, done) {
    return `<div class="stage ${done ? "in" : "loading"}"><div class="stage-head"><span class="stage-ico"></span>${esc(s.title)}</div><div class="stage-body">${s.html}</div></div>`;
  }

  /* ---------- Alerts ---------- */
  function renderAlerts(d) {
    const sorted = d.patterns.slice().sort((a, b) => (a.status === "Open" ? 0 : 1) - (b.status === "Open" ? 0 : 1));
    $("#alertsList").innerHTML = sorted.map((p) => {
      const recs = d.recommendations.filter((r) => r.patternId === p.id);
      const comps = p.complaintIds.map((id) => d.complaints.find((c) => c.id === id)).filter(Boolean);
      return `<div class="card alert-card sev-${sevClass(p.severity)}" id="item-${p.id}">
        <div class="alert-head">
          <div><span class="sev ${sevClass(p.severity)}">${p.severity}</span> <span class="muted-sm">${esc(p.id)} · ${esc(p.type)}${p.emerging ? " · emerging" : ""} · detected ${ago(p.detected)}</span>
          <h2>${esc(p.title)}</h2></div>
          <div class="alert-status"><span class="status st-${p.status.toLowerCase().replace(/\s/g, "-")}">${esc(p.status)}</span><div class="conf"><div class="meter"><i style="width:${pct(p.confidence)}"></i></div><span class="muted-sm">${pct(p.confidence)} root-cause confidence</span></div></div>
        </div>
        <div class="flow">
          <div><span>Complaints</span><b>${p.complaintIds.length}</b></div><i>→</i>
          <div><span>AI analysis</span><b>${comps.filter((c) => c.analysis).length} analysed</b></div><i>→</i>
          <div><span>Pattern</span><b>${esc(p.type)}</b></div><i>→</i>
          <div><span>Root cause</span><b>${pct(p.confidence)}</b></div><i>→</i>
          <div><span>Action</span><b>${recs.length} rec.</b></div><i>→</i>
          <div><span>Human approval</span><b>${recs.filter((r) => r.status !== "Pending").length}/${recs.length} decided</b></div>
        </div>
        <div class="signals">${p.signals.map((s) => `<div class="signal"><span class="muted-sm">${esc(s.label)}</span><b>${esc(s.value)}</b><span class="muted-sm">${esc(s.note)}</span></div>`).join("")}</div>
        <div class="rc"><span class="lbl">AI root-cause analysis</span>${esc(p.rootCause)}</div>
        <div class="grid g-1-1 inner">
          <div><h3>Linked complaints</h3><ul class="linked">${comps.map((c) => `<li><a href="#complaints" data-open="${c.id}"><b>${c.id}</b> ${esc(c.customer)} · <span class="muted-sm">${esc(c.channel)}</span></a><div class="muted-sm">${esc(c.text.slice(0, 90))}…</div></li>`).join("")}</ul>
            <div class="chips">${p.dataSources.map((s) => `<span class="chip-s">${esc(s)}</span>`).join("")}</div></div>
          <div><h3>Recommended actions</h3>${recs.map((r) => `<div class="rec-mini">${tierBadge(r.tier)} <b>${esc(r.title)}</b> <span class="status st-${r.status.toLowerCase()}">${r.status}</span>${r.decidedBy ? `<div class="muted-sm">${r.status} by ${esc(r.decidedBy)} · ${ago(r.decidedAt)}</div>` : ""}</div>`).join("") || `<div class="muted-sm">None yet.</div>`}
            <div class="panel-links"><a class="btn btn-sm btn-primary" href="#actions">Go to approvals →</a>${p.status === "Open" ? `<button class="btn btn-sm btn-ghost" data-resolve="${p.id}">Mark as monitoring</button>` : ""}</div></div>
        </div>
      </div>`;
    }).join("") || `<div class="card empty">No patterns detected.</div>`;
  }

  /* ---------- Actions ---------- */
  let actionFilter = "Pending";

  function recCard(r, d, compact) {
    const p = d.patterns.find((x) => x.id === r.patternId);
    const allowed = canDecide(r);
    const decided = r.status !== "Pending";
    const decisionBlock = decided
      ? `<div class="decision ${r.status.toLowerCase()}"><b>${r.status}</b> by ${esc(r.decidedBy)} (${esc(r.decidedRole)}) · ${fmtDate(r.decidedAt)}${r.compensation ? `<div>Outcome: <b>${esc(r.compensation)}</b></div>` : ""}${r.note ? `<div class="muted-sm">“${esc(r.note)}”</div>` : ""}</div>`
      : `<div class="rec-actions">${allowed ? "" : `<span class="muted-sm lock">🔒 Requires ${esc((AUTH[r.owner] || ["manager"]).join(" or "))} or Head of Operations</span>`}
          <button class="btn btn-sm btn-reject" data-decide="reject" data-rec="${r.id}" ${allowed ? "" : "disabled"}>Reject</button>
          <button class="btn btn-sm btn-approve" data-decide="approve" data-rec="${r.id}" ${allowed ? "" : "disabled"}>${r.tier === 4 ? "Make decision" : "Approve"}</button></div>`;
    return `<div class="rec ${compact ? "compact" : "card"} ${r.tier === 4 ? "rec-t4" : ""}" id="item-${r.id}">
      <div class="rec-head">${tierBadge(r.tier)}<span class="owner">${esc(r.owner)}</span><span class="muted-sm">${r.id}${p ? " · " + p.id : ""} · ${ago(r.created)}</span><span class="status st-${r.status.toLowerCase()} right">${r.status}</span></div>
      <div class="rec-title">${esc(r.title)}</div>
      ${compact ? "" : `<p class="rec-why"><span class="lbl">AI rationale</span>${esc(r.rationale)}</p><p class="rec-impact"><span class="lbl">Expected impact</span>${esc(r.impact)}</p>`}
      ${r.tier === 4 && !decided ? `<div class="gov-block t4">⛨ Tier 4 · Human-only decision. The AI does not suggest an amount.</div>` : ""}
      ${decisionBlock}
    </div>`;
  }

  function renderActions(d) {
    $$("#actionTabs .tab").forEach((t) => t.classList.toggle("active", t.dataset.filter === actionFilter));
    const list = d.recommendations.filter((r) => !actionFilter || r.status === actionFilter).sort((a, b) => b.tier - a.tier);
    const m = manager();
    $("#actionsList").innerHTML = `<div class="signed muted-sm">Deciding as <b>${esc(m.name)}</b> (${esc(m.role)}). Switch user in the sidebar to see role-based permissions.</div>` +
      (list.length ? `<div class="grid g-1-1">${list.map((r) => recCard(r, d, false)).join("")}</div>` : `<div class="card empty">No ${actionFilter.toLowerCase()} recommendations.</div>`);
  }

  function openDecision(recId, kind) {
    const d = db();
    const r = d.recommendations.find((x) => x.id === recId);
    if (!r || r.status !== "Pending") return;
    const t4 = r.tier === 4;
    const m = manager();
    $("#modalTitle").textContent = t4 ? "Tier 4 · Compensation decision" : (kind === "approve" ? "Approve recommendation" : "Reject recommendation");
    let body = `<div class="modal-rec">${tierBadge(r.tier)} <b>${esc(r.title)}</b><div class="muted-sm">${esc(r.owner)} · ${r.id}</div></div>`;
    if (t4) {
      body += `<div class="gov-block t4">The AI has supplied context only. You decide whether compensation is given and its value.</div>
        <label>Decision<select id="mDecision"><option value="approve" ${kind === "approve" ? "selected" : ""}>Grant compensation</option><option value="reject" ${kind === "reject" ? "selected" : ""}>Decline compensation</option></select></label>
        <div class="row" id="mCompRow"><label>Type<select id="mType"><option>Refund express shipping fee</option><option>Store credit voucher</option><option>Partial refund</option><option>Free returns label</option></select></label>
        <label>Value (£)<input id="mAmount" type="number" min="0" step="0.5" placeholder="e.g. 5.99" /></label></div>`;
    }
    body += `<label>${kind === "reject" && !t4 ? "Reason for rejection (required)" : "Decision note" + (t4 ? " (required)" : " (optional)")}<textarea id="mNote" rows="3" placeholder="Recorded in the audit trail"></textarea></label>
      <div class="muted-sm">Recorded as <b>${esc(m.name)}</b> · ${esc(m.role)} · ${new Date().toLocaleString("en-GB")}</div>`;
    $("#modalBody").innerHTML = body;
    const btn = $("#modalConfirm");
    btn.className = "btn " + (kind === "reject" && !t4 ? "btn-reject" : "btn-primary");
    btn.textContent = t4 ? "Record decision" : kind === "approve" ? "Approve" : "Reject";
    if (t4) {
      const sync = () => { $("#mCompRow").style.display = $("#mDecision").value === "approve" ? "" : "none"; };
      $("#mDecision").addEventListener("change", sync); sync();
    }
    showModal(() => {
      const note = $("#mNote").value.trim();
      let decision = kind, compensation = null;
      if (t4) {
        decision = $("#mDecision").value;
        if (!note) { $("#mNote").classList.add("invalid"); return false; }
        if (decision === "approve") {
          const amt = parseFloat($("#mAmount").value);
          if (!(amt >= 0)) { $("#mAmount").classList.add("invalid"); return false; }
          compensation = `${$("#mType").value} · £${amt.toFixed(2)}`;
        } else compensation = "No compensation";
      } else if (kind === "reject" && !note) { $("#mNote").classList.add("invalid"); return false; }
      decide(r.id, decision, note, compensation);
      return true;
    });
  }

  function decide(recId, decision, note, compensation) {
    const d = db();
    const r = d.recommendations.find((x) => x.id === recId);
    const m = manager();
    r.status = decision === "approve" ? "Approved" : "Rejected";
    r.decidedBy = m.name; r.decidedRole = m.role; r.decidedAt = new Date().toISOString();
    r.note = note; r.compensation = compensation;
    // Update pattern status once all its recommendations are decided
    const p = d.patterns.find((x) => x.id === r.patternId);
    if (p) {
      const recs = d.recommendations.filter((x) => x.patternId === p.id);
      if (recs.every((x) => x.status !== "Pending")) p.status = recs.some((x) => x.status === "Approved") ? "Action in progress" : "Monitoring";
    }
    save(d, ["recommendations", "patterns"]);
    const hrs = ((Date.now() - new Date(r.created).getTime()) / 3600000).toFixed(1);
    Store.addAudit({ actor: m.name, role: m.role, tier: r.tier, action: r.tier === 4 ? (decision === "approve" ? "Compensation granted" : "Compensation declined") : "Recommendation " + r.status.toLowerCase(), detail: `${r.id}: ${r.title}.${compensation ? " Outcome: " + compensation + "." : ""}${note ? " Note: “" + note + "”" : ""} Decision time ${hrs} h.` });
    toast(`${r.status === "Approved" ? "✓" : "✕"} ${esc(r.id)} ${r.status.toLowerCase()} by ${esc(m.name)}. Recorded in audit trail.`, r.status === "Approved" ? "ok" : "");
    render();
  }

  /* ---------- Modal ---------- */
  let modalHandler = null;
  function showModal(onConfirm) { modalHandler = onConfirm; $("#modal").hidden = false; setTimeout(() => { const f = $("#modal textarea, #modal input, #modal select"); if (f) f.focus(); }, 30); }
  function hideModal() { $("#modal").hidden = true; modalHandler = null; }

  /* ---------- Governance ---------- */
  function renderGovernance(d) {
    $("#tiers").innerHTML = d.governance.map((g) => `<div class="tier-card ${g.color}">
      <div class="tier-num">Tier ${g.tier}</div><h3>${esc(g.name)}</h3><div class="tier-who">${esc(g.who)}</div>
      <ul>${g.examples.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <div class="tier-ctrl"><span class="lbl">Control</span>${esc(g.control)}</div></div>`).join("");
    const counts = [1, 2, 3, 4].map((t) => ({ t, audit: d.audit.filter((e) => e.tier === t).length, human: d.audit.filter((e) => e.tier === t && e.role !== "System").length, pending: d.recommendations.filter((r) => r.tier === t && r.status === "Pending").length }));
    $("#tierStats").innerHTML = counts.map((c) => `<div class="ts">${tierBadge(c.t)}<div><b>${c.audit}</b><span class="muted-sm">audit events</span></div><div><b>${c.human}</b><span class="muted-sm">human decisions</span></div><div><b>${c.pending}</b><span class="muted-sm">pending</span></div></div>`).join("") +
      `<div class="gov-block t4">⛨ Compensation decisions by AI: <b>0</b>. All Tier 4 outcomes in the audit trail were made by a named manager.</div>`;
  }

  /* ---------- Analytics ---------- */
  function renderAnalytics(d) {
    const a = d.analytics;
    const acc = acceptance(d);
    const C = Charts.COLORS;
    $("#analyticsKpis").innerHTML = [
      kpiCard("Complaint rate", a.complaintRate.at(-1) + "<small>/1k</small>", "▼ " + Math.round((1 - a.complaintRate.at(-1) / a.complaintBaseline) * 100) + "%", true, "baseline " + a.complaintBaseline),
      kpiCard("Return rate", a.returnRate.at(-1) + "<small>%</small>", "▼ " + (a.returnBaseline - a.returnRate.at(-1)).toFixed(1) + " pts", true, "baseline " + a.returnBaseline + "%"),
      kpiCard("Decision time", a.decisionTimeAfter + "<small> d</small>", "▼ " + Math.round((1 - a.decisionTimeAfter / a.decisionTimeBefore) * 100) + "%", true, "was " + a.decisionTimeBefore + " d"),
      kpiCard("Acceptance", pct(acc.rate), "", true, "target ≥ 70%"),
      kpiCard("AI accuracy", pct(a.aiAccuracy), "", true, "classification, sampled"),
    ].join("");
    Charts.line($("#chartComplaints"), { labels: a.weeks, values: a.complaintRate, baseline: a.complaintBaseline, unit: "", min: 8, max: 16 });
    Charts.line($("#chartReturns"), { labels: a.weeks, values: a.returnRate, baseline: a.returnBaseline, unit: "%", min: 10, max: 18, color: C.navy });
    Charts.bars($("#chartDecision"), { unit: " d", max: 10, items: [{ label: "Pre-pilot", value: a.decisionTimeBefore, color: C.base, note: "manual review of complaint backlog" }].concat(a.decisionTimeByMonth.map((m) => ({ label: m.label, value: m.value, color: C.teal }))) });
    Charts.donut($("#chartAcceptance"), { centerLabel: { value: pct(acc.rate), label: "accepted" }, items: [{ label: "Approved", value: acc.approved, color: C.teal }, { label: "Approved with changes", value: acc.modified, color: C.navy }, { label: "Rejected", value: acc.rejected, color: C.amber }] });
    const skus = Object.entries(d.products).map(([k, p]) => ({ label: `${k} · ${p.name}`, value: (p.returns30d / p.unitsSold30d) * 100, ref: p.categoryReturnRate * 100 }));
    skus.forEach((s) => (s.alert = s.value > s.ref * 2));
    Charts.hbars($("#chartSku"), { unit: "%", items: skus.sort((x, y) => y.value - x.value) });
    $("#chartSku").insertAdjacentHTML("beforeend", `<div class="legend inline"><div><span class="sw" style="background:${C.teal}"></span>SKU return rate</div><div><span class="sw" style="background:${C.amber}"></span>Over 2× category average ⚠</div><div><span class="sw line"></span>Category average</div></div>`);
  }

  /* ---------- Pilot ---------- */
  function renderPilot(d) {
    const p = d.pilot;
    const f = (s) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    $("#pilotDates").textContent = `${f(p.start)} – ${f(p.end)}`;
    $("#pilotBar").style.width = (p.day / 90) * 100 + "%";
    $("#pilotPct").innerHTML = `<b>Day ${p.day}</b> of 90`;
    $("#phases").innerHTML = p.phases.map((ph) => `<div class="phase ${ph.status}"><div class="ph-name">${esc(ph.name)}</div><h3>${esc(ph.title)}</h3><ul>${ph.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul><span class="status st-${ph.status === "done" ? "approved" : "pending"}">${ph.status === "done" ? "Complete" : "In progress"}</span></div>`).join("");
    $("#pilotTable").innerHTML = `<thead><tr><th>KPI</th><th>Baseline</th><th>Target</th><th>Current</th><th>Status</th></tr></thead><tbody>${p.targets.map((t) => `<tr><td>${esc(t.kpi)}</td><td>${esc(t.baseline)}</td><td>${esc(t.target)}</td><td><b>${esc(t.current)}</b></td><td>${t.met ? `<span class="status st-approved">✓ Met</span>` : `<span class="status st-rejected">Not met</span>`}</td></tr>`).join("")}</tbody>`;
  }

  /* ---------- Audit ---------- */
  function filteredAudit(d) {
    const actor = $("#auditActor").value, tier = $("#auditTier").value;
    return d.audit.slice().reverse().filter((e) => (!actor || (actor === "system" ? e.role === "System" : e.role !== "System")) && (!tier || String(e.tier) === tier));
  }
  function renderAudit(d) {
    const list = filteredAudit(d);
    $("#auditTable").innerHTML = `<thead><tr><th>Time</th><th>Actor</th><th>Tier</th><th>Action</th><th>Detail</th></tr></thead><tbody>${list.map((e) => `<tr class="${e.role === "System" ? "" : "human"}"><td class="nowrap">${fmtDate(e.ts)}</td><td><b>${esc(e.actor)}</b><div class="muted-sm">${esc(e.role)}</div></td><td>${tierBadge(e.tier)}</td><td class="nowrap">${esc(e.action)}</td><td>${esc(e.detail)}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">No entries.</td></tr>`}</tbody>`;
  }
  function exportAudit() {
    const rows = [["Timestamp", "Actor", "Role", "Tier", "Action", "Detail"]].concat(filteredAudit(db()).map((e) => [e.ts, e.actor, e.role, e.tier, e.action, e.detail]));
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "style-sense-audit-trail.csv";
    a.click();
  }

  /* =================== Samples =================== */
  const SAMPLES = {
    sizing: { channel: "Email", orderId: "SE-100712", customer: "Noah Williams", text: "The Alpine winter jacket is really tight across the shoulders. I can't move my arms properly even though I ordered my normal size M. Very disappointed, I'm returning it." },
    delay: { channel: "Chat", orderId: "SE-100728", customer: "Isla Thompson", text: "I paid for express delivery 4 days ago and my order is still stuck at Hub South according to tracking. Really frustrating!" },
    comp: { channel: "Email", orderId: "SE-100745", customer: "Ava Patel", text: "My express order arrived 3 days late from Hub South and I missed the event I bought the dress for. I want a refund of the delivery fee and compensation for the inconvenience." },
    quality: { channel: "Return form", orderId: "SE-100760", customer: "Zara Ahmed", text: "The silk wrap dress colour is different from the photo on the website, it looks more orange than coral. Returning it." },
  };

  /* =================== Init & events =================== */
  function analyseSeedComplaints() {
    const meta = Store.get("meta");
    if (meta.seedAnalysed) return;
    const d = db();
    const leaveNew = ["C-2066", "C-2068"];
    d.complaints.forEach((c) => {
      if (leaveNew.includes(c.id)) return;
      c.analysis = StyleSenseAI.analyse(c, d);
      c.analysis.analysedAt = c.received;
      const p = d.patterns.find((x) => x.complaintIds.includes(c.id));
      if (p) c.patternId = p.id;
    });
    Store.set("complaints", d.complaints);
    meta.seedAnalysed = true;
    Store.set("meta", meta);
  }

  function bind() {
    window.addEventListener("hashchange", route);

    document.addEventListener("click", (ev) => {
      const t = ev.target.closest("[data-analyse],[data-decide],[data-open],[data-resolve],[data-sample]");
      if (!t) return;
      if (t.dataset.analyse) analyseComplaint(t.dataset.analyse, true);
      else if (t.dataset.decide) openDecision(t.dataset.rec, t.dataset.decide);
      else if (t.dataset.open) { ev.preventDefault(); selectedComplaint = t.dataset.open; location.hash = "#complaints/" + t.dataset.open; }
      else if (t.dataset.resolve) {
        const d = db(); const p = d.patterns.find((x) => x.id === t.dataset.resolve);
        p.status = "Monitoring"; save(d, ["patterns"]);
        const m = manager();
        Store.addAudit({ actor: m.name, role: m.role, tier: 2, action: "Alert set to monitoring", detail: `${p.id}: ${p.title}.` });
        toast(`${p.id} moved to monitoring.`); render();
      } else if (t.dataset.sample) {
        const s = SAMPLES[t.dataset.sample]; const f = $("#complaintForm");
        f.channel.value = s.channel; f.orderId.value = s.orderId; f.customer.value = s.customer; f.text.value = s.text;
        setPipeline(0);
      }
    });

    $("#complaintForm").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const c = { id: Store.nextId("C"), channel: f.channel.value, customer: f.customer.value.trim(), orderId: f.orderId.value.trim().toUpperCase() || null, text: f.text.value.trim(), received: new Date().toISOString() };
      Store.update("complaints", (l) => { l.push(c); return l; });
      Store.addAudit({ actor: "Style Sense AI", role: "System", tier: 1, action: "Complaint received", detail: `${c.id} ingested from ${c.channel.toLowerCase()} (${c.customer}).` });
      const auto = f.autoAnalyse.checked;
      f.reset(); f.autoAnalyse.checked = auto;
      toast(`Complaint <b>${c.id}</b> received.`);
      selectedComplaint = c.id;
      setPipeline(0, true);
      render();
      if (auto) setTimeout(() => analyseComplaint(c.id, true), 400);
    });

    $("#analyseAll").addEventListener("click", async () => {
      const ids = db().complaints.filter((c) => !c.analysis).map((c) => c.id);
      if (!ids.length) return toast("All complaints are already analysed.");
      for (const id of ids) await analyseComplaint(id, false);
      toast(`AI analysed ${ids.length} complaint(s).`, "ok");
    });

    ["#feedChannel", "#feedStatus"].forEach((s) => $(s).addEventListener("change", () => renderComplaints(db())));
    ["#auditActor", "#auditTier"].forEach((s) => $(s).addEventListener("change", () => renderAudit(db())));
    $("#exportAudit").addEventListener("click", exportAudit);
    $("#actionTabs").addEventListener("click", (ev) => { const b = ev.target.closest(".tab"); if (!b) return; actionFilter = b.dataset.filter; renderActions(db()); });

    $("#managerSelect").addEventListener("change", () => { localStorage.setItem("styleSense.currentManager", $("#managerSelect").value); toast(`Signed in as ${esc(manager().name)}`); render(); });

    $("#modalCancel").addEventListener("click", hideModal);
    $("#modalConfirm").addEventListener("click", () => { if (modalHandler && modalHandler() !== false) hideModal(); });
    $("#modal").addEventListener("click", (ev) => { if (ev.target.id === "modal") hideModal(); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("#modal").hidden) hideModal(); });

    $("#resetDemo").addEventListener("click", () => {
      $("#modalTitle").textContent = "Reset demo data?";
      $("#modalBody").innerHTML = `<p>This restores the original complaints, alerts and recommendations and clears all decisions from the audit trail stored in this browser.</p>`;
      $("#modalConfirm").className = "btn btn-reject"; $("#modalConfirm").textContent = "Reset";
      showModal(() => { Store.reset(); analyseSeedComplaints(); selectedComplaint = null; $("#aiPanel").innerHTML = `<div class="empty">Select a complaint from the feed and click <b>Analyse</b>, or submit a new complaint.</div>`; $("#aiFor").textContent = ""; toast("Demo data reset."); render(); return true; });
    });
  }

  function tickClock() {
    $("#clock").textContent = new Date().toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function init() {
    Store.init();
    analyseSeedComplaints();
    const savedMgr = localStorage.getItem("styleSense.currentManager");
    if (savedMgr && $$("#managerSelect option").some((o) => o.value === savedMgr)) $("#managerSelect").value = savedMgr;
    $("#pilotDay").textContent = Store.get("pilot").day;
    bind();
    tickClock(); setInterval(tickClock, 30000);
    route();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
