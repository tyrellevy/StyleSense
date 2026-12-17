/* Style Sense – simulated AI engine.
 * Runs entirely in the browser: rule-based NLP for categorisation, a sentiment lexicon,
 * entity extraction, a join to order/SKU/hub data, and threshold-based pattern detection.
 * It stands in for the production language model so the demo works offline.
 */
(function () {
  "use strict";

  const CATEGORIES = [
    { name: "Sizing & Fit", dept: "Merchandising", words: ["tight", "narrow", "too small", "too big", "loose", "fit", "fits", "size", "sizing", "sized up", "shoulder", "shoulders", "sleeve", "sleeves", "waist", "length", "restricted", "pull"] },
    { name: "Delivery Delay", dept: "Supply Chain", words: ["late", "delay", "delayed", "not delivered", "still not", "where is", "stuck", "tracking", "hasn't arrived", "not arrived", "waiting", "days late"] },
    { name: "Product Quality", dept: "Quality Assurance", words: ["button", "stitch", "stitching", "tear", "torn", "hole", "broken", "faulty", "defect", "ripped", "seam split", "damaged", "quality"] },
    { name: "Product Description", dept: "E-commerce", words: ["colour", "color", "photo", "picture", "different from", "not as described", "looks different", "shade"] },
    { name: "Customer Service", dept: "Customer Service", words: ["no reply", "rude", "unhelpful", "ignored", "on hold", "no response"] },
  ];

  const NEG = { disappointed: 2, frustrating: 2, frustrated: 2, terrible: 3, awful: 3, worst: 3, angry: 3, unacceptable: 3, late: 1, delayed: 1, tight: 1, narrow: 1, "can't": 1, cannot: 1, stuck: 1, restricted: 1, faulty: 2, broken: 2, refund: 1, return: 0.5, returning: 0.5, "send it back": 1, again: 1, never: 2, poor: 2, bad: 2, "paid extra": 1.5, needed: 0.5, problem: 1, issue: 1, wrong: 1.5 };
  const POS = { lovely: 1.5, great: 1.5, love: 2, good: 1, nice: 1, happy: 1.5, thanks: 0.5, "thank you": 0.5, quality: 0.3, perfect: 2, excellent: 2 };
  const INTENSIFIERS = ["very", "really", "extremely", "so", "far too", "way too", "totally"];

  const COMP_WORDS = ["compensation", "compensate", "refund of", "money back", "reimburse", "goodwill", "voucher", "discount for", "want a refund", "refund the"];
  const BODY_AREAS = ["shoulder", "chest", "sleeve", "waist", "hip", "length", "arm", "neck"];

  const lc = (s) => (s || "").toLowerCase();
  const countHits = (text, words) => words.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0);

  function classify(text) {
    const t = lc(text);
    const scored = CATEGORIES.map((c) => ({ c, hits: countHits(t, c.words) })).sort((a, b) => b.hits - a.hits);
    const top = scored[0];
    if (!top.hits) return { name: "General Enquiry", dept: "Customer Service", confidence: 0.55, secondary: null };
    const total = scored.reduce((n, s) => n + s.hits, 0);
    const confidence = Math.min(0.98, 0.62 + (top.hits / total) * 0.25 + Math.min(top.hits, 4) * 0.03);
    const secondary = scored[1].hits ? scored[1].c.name : null;
    return { name: top.c.name, dept: top.c.dept, confidence, secondary };
  }

  function sentiment(text) {
    const t = lc(text);
    let neg = 0, pos = 0;
    Object.keys(NEG).forEach((w) => { if (t.includes(w)) neg += NEG[w]; });
    Object.keys(POS).forEach((w) => { if (t.includes(w)) pos += POS[w]; });
    const intens = countHits(t, INTENSIFIERS);
    const bangs = (text.match(/!/g) || []).length;
    neg *= 1 + intens * 0.15 + bangs * 0.2;
    let score = (pos - neg) / Math.max(4, pos + neg + 1);
    score = Math.max(-1, Math.min(1, score));
    let label = "Neutral";
    if (score <= -0.45) label = "Very negative";
    else if (score <= -0.15) label = "Negative";
    else if (score >= 0.3) label = "Positive";
    else if (score >= 0.1) label = "Mixed";
    return { score: Math.round(score * 100) / 100, label };
  }

  function extract(text, providedOrderId, db) {
    const t = lc(text);
    const orderId = (text.match(/SE-\d{6}/i) || [])[0]?.toUpperCase() || (providedOrderId || "").trim().toUpperCase() || null;
    const order = orderId && db.orders[orderId] ? db.orders[orderId] : null;
    let sku = (text.match(/SKU-\d{4}/i) || [])[0]?.toUpperCase() || (order ? order.sku : null);
    if (!sku) {
      // Fuzzy product match on product names
      Object.entries(db.products).forEach(([k, p]) => {
        const key = lc(p.name).split(" ").filter((w) => w.length > 4);
        if (!sku && key.some((w) => t.includes(w))) sku = k;
      });
      if (!sku && t.includes("winter jacket")) sku = "SKU-4092";
    }
    let hub = null;
    if (/hub south|southern hub|south hub/.test(t)) hub = "Hub South";
    else if (/hub north|northern hub/.test(t)) hub = "Hub North";
    else if (/hub central|central hub/.test(t)) hub = "Hub Central";
    if (!hub && order) hub = order.hub;

    const dm = t.match(/(\d+)\s*(?:days?)/);
    const delayDays = dm ? parseInt(dm[1], 10) : null;
    const bodyArea = BODY_AREAS.find((b) => t.includes(b)) || null;
    const compensationRequested = COMP_WORDS.some((w) => t.includes(w));
    const express = t.includes("express") || (order && order.shipping === "Express");

    return {
      orderId: orderId && order ? orderId : orderId,
      orderFound: !!order,
      sku,
      product: sku && db.products[sku] ? db.products[sku].name : null,
      size: order ? order.size : null,
      hub,
      shipping: order ? order.shipping : express ? "Express" : null,
      delayDays,
      bodyArea,
      compensationRequested,
    };
  }

  function keyPhrases(text) {
    const t = lc(text);
    const all = CATEGORIES.flatMap((c) => c.words).concat(COMP_WORDS, ["express", "paid extra", "event", "sized up"]);
    return [...new Set(all.filter((w) => w.length > 3 && t.includes(w)))].slice(0, 6);
  }

  function summarise(cat, ent, sent) {
    const bits = [];
    if (cat.name === "Sizing & Fit") bits.push(`Fit issue${ent.bodyArea ? " at the " + ent.bodyArea : ""}${ent.product ? " on " + ent.product : ""}${ent.size ? " (size " + ent.size + ")" : ""}.`);
    else if (cat.name === "Delivery Delay") bits.push(`${ent.shipping === "Express" ? "Express" : "Delivery"} order delayed${ent.delayDays ? " ~" + ent.delayDays + " days" : ""}${ent.hub ? ", last scanned at " + ent.hub : ""}.`);
    else if (cat.name === "Product Quality") bits.push(`Quality defect reported${ent.product ? " on " + ent.product : ""}.`);
    else if (cat.name === "Product Description") bits.push(`Item differs from listing${ent.product ? " (" + ent.product + ")" : ""}.`);
    else bits.push("General customer enquiry.");
    if (ent.compensationRequested) bits.push("Customer is requesting compensation.");
    bits.push(`Sentiment: ${sent.label.toLowerCase()}.`);
    return bits.join(" ");
  }

  /** Pure analysis of a single complaint. */
  function analyse(complaint, db) {
    const cat = classify(complaint.text);
    const sent = sentiment(complaint.text);
    const ent = extract(complaint.text, complaint.orderId, db);
    const urgency = ent.compensationRequested || sent.score <= -0.45 || (ent.delayDays && ent.delayDays >= 3) ? "High" : sent.score <= -0.15 ? "Medium" : "Low";
    return {
      category: cat.name,
      secondary: cat.secondary,
      department: cat.dept,
      confidence: Math.round(cat.confidence * 100) / 100,
      sentiment: sent,
      urgency,
      entities: ent,
      keyPhrases: keyPhrases(complaint.text),
      summary: summarise(cat, ent, sent),
      tier: ent.compensationRequested ? 4 : 1,
      analysedAt: new Date().toISOString(),
    };
  }

  /**
   * Pattern detection: link the analysed complaint to an existing pattern or create
   * an emerging one when the same SKU/hub + category reaches the threshold.
   * Mutates the patterns/recommendations arrays passed in and returns a description.
   */
  const THRESHOLD = 3;

  function detectPattern(complaint, analysis, db) {
    const ent = analysis.entities;
    const result = { matched: null, created: null, count: 0, threshold: THRESHOLD, newRecs: [] };

    // 1. Existing open patterns
    const existing = db.patterns.find((p) =>
      (p.sku && ent.sku === p.sku && analysis.category === "Sizing & Fit" && p.type === "Sizing anomaly") ||
      (p.hub && ent.hub === p.hub && analysis.category === "Delivery Delay" && p.type === "Logistics bottleneck") ||
      (p.key && p.key === keyFor(analysis))
    );
    if (existing) {
      if (!existing.complaintIds.includes(complaint.id)) existing.complaintIds.push(complaint.id);
      result.matched = existing;
      result.count = existing.complaintIds.length;
    } else {
      // 2. Count similar analysed complaints to see if a new pattern emerges
      const key = keyFor(analysis);
      const similar = key ? db.complaints.filter((c) => c.analysis && keyFor(c.analysis) === key) : [];
      result.count = similar.length;
      if (key && similar.length >= THRESHOLD) {
        const p = createEmergingPattern(analysis, similar, db);
        db.patterns.push(p);
        result.created = p;
        const rec = {
          id: "R-" + (300 + db.recommendations.length),
          patternId: p.id,
          title: `${analysis.department} to investigate ${p.title.split(" – ")[1] || p.title}`,
          owner: analysis.department,
          tier: 3,
          status: "Pending",
          created: new Date().toISOString(),
          rationale: `${similar.length} similar complaints detected in the current window, above the threshold of ${THRESHOLD}. Investigate the root cause before it scales.`,
          impact: "Early intervention on an emerging issue.",
        };
        db.recommendations.push(rec);
        result.newRecs.push(rec);
      }
    }

    // 3. Compensation requests always become a Tier 4 human-only decision
    if (ent.compensationRequested) {
      const rec = {
        id: "R-" + (400 + db.recommendations.length),
        patternId: result.matched ? result.matched.id : result.created ? result.created.id : null,
        complaintId: complaint.id,
        title: `Compensation decision for ${complaint.customer}${ent.orderId ? " (" + ent.orderId + ")" : ""}`,
        owner: "Customer Service",
        tier: 4,
        status: "Pending",
        created: new Date().toISOString(),
        rationale: "Customer has requested compensation. Under governance Tier 4 the AI cannot propose or issue compensation. Context supplied: " + analysis.summary,
        impact: "Human decision required.",
      };
      db.recommendations.push(rec);
      result.newRecs.push(rec);
    }
    return result;
  }

  function keyFor(a) {
    if (!a || !a.entities) return null;
    if (a.category === "Sizing & Fit" && a.entities.sku) return "fit|" + a.entities.sku;
    if (a.category === "Delivery Delay" && a.entities.hub) return "delay|" + a.entities.hub;
    if (a.category === "Product Quality" && a.entities.sku) return "quality|" + a.entities.sku;
    if (a.category === "Product Description" && a.entities.sku) return "desc|" + a.entities.sku;
    return null;
  }

  function createEmergingPattern(analysis, similar, db) {
    const e = analysis.entities;
    const subject = e.sku ? `${db.products[e.sku]?.name || e.sku} ${e.sku}` : e.hub;
    const typeMap = { "Sizing & Fit": "Sizing anomaly", "Delivery Delay": "Logistics bottleneck", "Product Quality": "Quality defect", "Product Description": "Listing mismatch" };
    return {
      id: "P-" + String(db.patterns.length + 1).padStart(2, "0"),
      key: keyFor(analysis),
      type: typeMap[analysis.category] || "Emerging issue",
      title: `${subject} – recurring ${analysis.category.toLowerCase()} complaints`,
      sku: e.sku || null,
      hub: e.hub || null,
      severity: "Medium",
      status: "Open",
      emerging: true,
      detected: new Date().toISOString(),
      complaintIds: similar.map((c) => c.id),
      signals: [
        { label: "Similar complaints", value: String(similar.length), note: `threshold ${THRESHOLD}` },
        { label: "Average sentiment", value: (similar.reduce((n, c) => n + c.analysis.sentiment.score, 0) / similar.length).toFixed(2), note: "-1 (very negative) to +1" },
      ],
      rootCause: "Emerging pattern. More data is needed for a confident root cause; the AI recommends a targeted investigation by the owning department.",
      confidence: 0.64,
      dataSources: ["Customer complaints", "Order & SKU data"],
    };
  }

  window.StyleSenseAI = { analyse, detectPattern, THRESHOLD };
})();
