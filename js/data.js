/* Style Sense – Operations Intelligence
 * Illustrative seed data for Style Express (fictional figures for demonstration).
 * Everything here is loaded into localStorage on first run and can be reset from the UI.
 */
(function () {
  "use strict";

  const now = Date.now();
  const H = 3600 * 1000;
  const D = 24 * H;
  const iso = (offsetMs) => new Date(now - offsetMs).toISOString();

  /* ---------- Reference data: products / SKUs ---------- */
  const products = {
    "SKU-4092": { name: "Alpine Quilted Winter Jacket", category: "Outerwear", supplier: "Nordline Apparel", sizeRun: "XS–XXL", unitsSold30d: 1840, returns30d: 571, categoryReturnRate: 0.09, price: 129 },
    "SKU-4088": { name: "Harbour Wool Coat", category: "Outerwear", supplier: "Nordline Apparel", sizeRun: "XS–XL", unitsSold30d: 960, returns30d: 96, categoryReturnRate: 0.09, price: 165 },
    "SKU-2215": { name: "Essential Slim Denim", category: "Denim", supplier: "Blue Mill Co.", sizeRun: "26–36", unitsSold30d: 3120, returns30d: 437, categoryReturnRate: 0.13, price: 59 },
    "SKU-3307": { name: "Merino Crew Knit", category: "Knitwear", supplier: "Fibre & Loom", sizeRun: "XS–XXL", unitsSold30d: 2210, returns30d: 177, categoryReturnRate: 0.08, price: 69 },
    "SKU-5120": { name: "Trail Runner Sneaker", category: "Footwear", supplier: "Stride Works", sizeRun: "36–46", unitsSold30d: 1530, returns30d: 199, categoryReturnRate: 0.12, price: 89 },
    "SKU-6031": { name: "Silk Wrap Midi Dress", category: "Dresses", supplier: "Atelier Rosa", sizeRun: "6–18", unitsSold30d: 1270, returns30d: 165, categoryReturnRate: 0.14, price: 99 },
  };

  /* ---------- Reference data: logistics hubs ---------- */
  const hubs = {
    "Hub North": { region: "North", onTimeRate: 0.96, avgDelayHrs: 2.1, capacityUtil: 0.71, expressVolume7d: 2350, spareCapacity: 1400 },
    "Hub South": { region: "South", onTimeRate: 0.78, avgDelayHrs: 31.5, capacityUtil: 0.97, expressVolume7d: 3180, spareCapacity: 40 },
    "Hub Central": { region: "Central", onTimeRate: 0.94, avgDelayHrs: 3.4, capacityUtil: 0.82, expressVolume7d: 2760, spareCapacity: 520 },
  };

  /* ---------- Reference data: orders (joined during AI analysis) ---------- */
  const orders = {
    "SE-100481": { sku: "SKU-4092", size: "M", hub: "Hub Central", shipping: "Standard", customer: "Amelia Clarke", status: "Returned", value: 129 },
    "SE-100502": { sku: "SKU-4092", size: "L", hub: "Hub North", shipping: "Standard", customer: "James Okafor", status: "Return requested", value: 129 },
    "SE-100517": { sku: "SKU-4092", size: "S", hub: "Hub Central", shipping: "Express", customer: "Priya Nair", status: "Returned", value: 129 },
    "SE-100533": { sku: "SKU-4092", size: "M", hub: "Hub South", shipping: "Standard", customer: "Lucas Moreau", status: "Delivered", value: 129 },
    "SE-100558": { sku: "SKU-4092", size: "XL", hub: "Hub North", shipping: "Standard", customer: "Hannah Becker", status: "Return requested", value: 129 },
    "SE-100604": { sku: "SKU-2215", size: "30", hub: "Hub South", shipping: "Express", customer: "Daniel Mensah", status: "In transit – delayed", value: 59 },
    "SE-100611": { sku: "SKU-3307", size: "M", hub: "Hub South", shipping: "Express", customer: "Sofia Rossi", status: "In transit – delayed", value: 69 },
    "SE-100625": { sku: "SKU-6031", size: "10", hub: "Hub South", shipping: "Express", customer: "Grace Liu", status: "In transit – delayed", value: 99 },
    "SE-100639": { sku: "SKU-5120", size: "42", hub: "Hub South", shipping: "Express", customer: "Oliver Wright", status: "Delivered late", value: 89 },
    "SE-100652": { sku: "SKU-4088", size: "S", hub: "Hub North", shipping: "Standard", customer: "Chloe Martin", status: "Delivered", value: 165 },
    "SE-100667": { sku: "SKU-6031", size: "12", hub: "Hub Central", shipping: "Standard", customer: "Ethan Brooks", status: "Delivered", value: 99 },
    "SE-100690": { sku: "SKU-2215", size: "32", hub: "Hub South", shipping: "Express", customer: "Mia Johnson", status: "In transit – delayed", value: 59 },
    "SE-100670": { sku: "SKU-6031", size: "14", hub: "Hub Central", shipping: "Standard", customer: "Lily Evans", status: "Return requested", value: 99 },
    "SE-100671": { sku: "SKU-6031", size: "10", hub: "Hub North", shipping: "Standard", customer: "Ruby Clarke", status: "Return requested", value: 99 },
    // Demo orders used by the quick-fill sample complaints
    "SE-100712": { sku: "SKU-4092", size: "M", hub: "Hub Central", shipping: "Standard", customer: "Noah Williams", status: "Return requested", value: 129 },
    "SE-100728": { sku: "SKU-3307", size: "L", hub: "Hub South", shipping: "Express", customer: "Isla Thompson", status: "In transit – delayed", value: 69 },
    "SE-100745": { sku: "SKU-6031", size: "8", hub: "Hub South", shipping: "Express", customer: "Ava Patel", status: "Delivered late", value: 99 },
    "SE-100760": { sku: "SKU-6031", size: "12", hub: "Hub North", shipping: "Standard", customer: "Zara Ahmed", status: "Return requested", value: 99 },
  };

  /* ---------- Seed complaints (some already analysed) ---------- */
  const complaints = [
    { id: "C-2041", channel: "Return form", customer: "Amelia Clarke", orderId: "SE-100481", received: iso(2 * D + 3 * H), text: "Returning the Alpine winter jacket. Fits fine on the chest but the shoulders are far too narrow, I can't lift my arms. Ordered my usual M." },
    { id: "C-2043", channel: "Email", customer: "James Okafor", orderId: "SE-100502", received: iso(2 * D), text: "Very disappointed with the winter jacket SKU-4092. The shoulder seams sit way too tight even in L. Had to send it back." },
    { id: "C-2047", channel: "Chat", customer: "Daniel Mensah", orderId: "SE-100604", received: iso(40 * H), text: "My express delivery is 3 days late. Tracking has said 'at Hub South' since Monday. I paid extra for express!" },
    { id: "C-2049", channel: "Return form", customer: "Priya Nair", orderId: "SE-100517", received: iso(36 * H), text: "Jacket too tight across the shoulders, sleeves pull. Lovely fabric though. Return for refund." },
    { id: "C-2052", channel: "Email", customer: "Sofia Rossi", orderId: "SE-100611", received: iso(30 * H), text: "Order SE-100611 still not delivered. Express shipping, promised in 1 day, now 4 days. Stuck at the southern hub. Really frustrating." },
    { id: "C-2055", channel: "Chat", customer: "Grace Liu", orderId: "SE-100625", received: iso(26 * H), text: "Where is my dress? Express order delayed again, tracking stuck at Hub South. I needed it for an event this weekend." },
    { id: "C-2058", channel: "Email", customer: "Hannah Becker", orderId: "SE-100558", received: iso(20 * H), text: "The winter jacket shoulders are cut really narrow, I sized up to XL and still restricted. Please fix your sizing guide." },
    { id: "C-2061", channel: "Chat", customer: "Oliver Wright", orderId: "SE-100639", received: iso(14 * H), text: "Sneakers arrived 3 days late via express from Hub South. I want a refund of the express shipping fee and some compensation." },
    { id: "C-2059", channel: "Email", customer: "Ruby Clarke", orderId: "SE-100671", received: iso(18 * H), text: "The wrap dress I received is a different shade to the picture online. The colour looks brownish rather than coral." },
    { id: "C-2062", channel: "Return form", customer: "Lily Evans", orderId: "SE-100670", received: iso(11 * H), text: "Silk wrap dress colour is not as shown in the photo, it looks much darker in person. Returning for refund." },
    { id: "C-2064", channel: "Email", customer: "Chloe Martin", orderId: "SE-100652", received: iso(9 * H), text: "Harbour wool coat arrived with a loose button. Otherwise great quality, would like a replacement button sent." },
    { id: "C-2066", channel: "Chat", customer: "Mia Johnson", orderId: "SE-100690", received: iso(5 * H), text: "Express jeans order delayed, it's at Hub South for 3 days now. Please update me." },
    { id: "C-2068", channel: "Return form", customer: "Ethan Brooks", orderId: "SE-100667", received: iso(2 * H), text: "Dress colour looks different from the website photo, more orange than coral. Returning." },
  ];

  /* ---------- Detected patterns / root-cause alerts ---------- */
  const patterns = [
    {
      id: "P-01",
      type: "Sizing anomaly",
      title: "Winter Jacket SKU-4092 – shoulder-fit complaints & high returns",
      sku: "SKU-4092",
      hub: null,
      severity: "High",
      status: "Open",
      detected: iso(26 * H),
      complaintIds: ["C-2041", "C-2043", "C-2049", "C-2058"],
      signals: [
        { label: "Return rate (30d)", value: "31.0%", note: "vs 9.0% outerwear average (3.4×)" },
        { label: "Fit complaints mentioning 'shoulder'", value: "68%", note: "of SKU-4092 complaints" },
        { label: "Sizes affected", value: "S–XL", note: "consistent across all sizes, not a single batch" },
        { label: "Complaints (14d)", value: "47", note: "up from 6 in the previous 14 days" },
      ],
      rootCause: "Shoulder width on the current Nordline production pattern (v2, introduced 6 weeks ago) appears ~3 cm narrower than the grading spec. Complaints span every size and every hub, which rules out logistics or a single faulty batch and points to the pattern itself.",
      confidence: 0.87,
      dataSources: ["Return forms", "Customer emails", "Chat transcripts", "Order & SKU data", "Supplier tech-pack"],
    },
    {
      id: "P-02",
      type: "Logistics bottleneck",
      title: "Hub South – repeated express delivery delays",
      sku: null,
      hub: "Hub South",
      severity: "Critical",
      status: "Open",
      detected: iso(22 * H),
      complaintIds: ["C-2047", "C-2052", "C-2055", "C-2061", "C-2066"],
      signals: [
        { label: "On-time rate (7d)", value: "78%", note: "vs 95% network target" },
        { label: "Avg express delay", value: "31.5 h", note: "Hub North 2.1 h · Hub Central 3.4 h" },
        { label: "Capacity utilisation", value: "97%", note: "sustained above 95% for 9 days" },
        { label: "Delay complaints (7d)", value: "112", note: "83% from express orders" },
      ],
      rootCause: "Hub South is operating at 97% capacity following the regional seasonal surge, creating a sortation backlog that hits time-critical express parcels hardest. Hub North has ~1,400 parcels/week of spare express capacity and an on-time rate of 96%.",
      confidence: 0.91,
      dataSources: ["Chat transcripts", "Customer emails", "Carrier tracking events", "Hub capacity data"],
    },
  ];

  /* ---------- Recommended actions ---------- */
  // tier: 1 Automated · 2 AI-assisted (notify) · 3 Manager approval · 4 Human-only (restricted)
  const recommendations = [
    {
      id: "R-101",
      patternId: "P-01",
      title: "Merchandising to review SKU-4092 sizing and shoulder grading",
      owner: "Merchandising",
      tier: 3,
      status: "Pending",
      created: iso(25 * H),
      rationale: "Return rate 3.4× category average with shoulder-fit cited across all sizes. Review the v2 pattern with Nordline Apparel, update the size guide, and add a 'size up for layering' fit note while the review runs.",
      impact: "Projected return reduction 31% → ~14%; ~£38k monthly margin protected.",
    },
    {
      id: "R-102",
      patternId: "P-01",
      title: "Add interim fit note to SKU-4092 product page",
      owner: "E-commerce",
      tier: 2,
      status: "Pending",
      created: iso(25 * H),
      rationale: "Low-risk, reversible content change that reduces wrong-size orders while Merchandising completes the review.",
      impact: "Typically lowers fit-related returns by 10–15% within two weeks.",
    },
    {
      id: "R-201",
      patternId: "P-02",
      title: "Supply Chain to investigate Hub South and reroute express deliveries to Hub North",
      owner: "Supply Chain",
      tier: 3,
      status: "Pending",
      created: iso(21 * H),
      rationale: "Hub South at 97% capacity with 31.5 h average express delay. Hub North has spare express capacity and a 96% on-time rate. Reroute express parcels for affected postcodes for 14 days while Hub South capacity is reviewed.",
      impact: "Projected express on-time rate 78% → 93%; est. +£1.20 per parcel line-haul cost.",
    },
    {
      id: "R-202",
      patternId: "P-02",
      title: "Goodwill compensation for customers affected by Hub South delays",
      owner: "Customer Service",
      tier: 4,
      status: "Pending",
      created: iso(13 * H),
      rationale: "AI has identified 38 express customers delayed 48 h+. AI does not propose amounts or issue compensation: a manager must decide eligibility and value under the compensation policy.",
      impact: "Human decision required. AI supplies the affected customer list and order context only.",
    },
  ];

  /* ---------- Audit trail (seed) ---------- */
  const audit = [
    { ts: iso(26 * H), actor: "Style Sense AI", role: "System", tier: 1, action: "Pattern detected", detail: "P-01 sizing anomaly on SKU-4092 flagged (4 linked complaints, return rate 31%)." },
    { ts: iso(25 * H), actor: "Style Sense AI", role: "System", tier: 2, action: "Recommendation created", detail: "R-101 sent to Merchandising queue for manager approval." },
    { ts: iso(22 * H), actor: "Style Sense AI", role: "System", tier: 1, action: "Pattern detected", detail: "P-02 logistics bottleneck at Hub South flagged (on-time 78%)." },
    { ts: iso(21 * H), actor: "Style Sense AI", role: "System", tier: 2, action: "Recommendation created", detail: "R-201 sent to Supply Chain queue for manager approval." },
    { ts: iso(13 * H), actor: "Style Sense AI", role: "System", tier: 4, action: "Escalated to human", detail: "Compensation request detected (C-2061). Routed to Customer Service manager – AI blocked from deciding." },
  ];

  /* ---------- Governance model ---------- */
  const governance = [
    { tier: 1, name: "Automated", who: "AI acts autonomously", color: "tier1", examples: ["Categorise & tag complaints", "Sentiment scoring", "Link complaints to orders, SKUs and hubs", "Flag statistical anomalies"], control: "Logged; sampled weekly for accuracy." },
    { tier: 2, name: "AI-assisted", who: "AI recommends, human informed", color: "tier2", examples: ["Low-risk, reversible content changes", "Routing complaints to the right team", "Raising alerts to department leads"], control: "Department lead can reverse at any time." },
    { tier: 3, name: "Manager approval", who: "Human must approve before action", color: "tier3", examples: ["Product sizing reviews", "Supplier escalations", "Rerouting deliveries between hubs"], control: "Named manager approves or rejects with a reason; recorded in audit trail." },
    { tier: 4, name: "Human-only", who: "Restricted – AI cannot decide", color: "tier4", examples: ["Customer compensation & goodwill payments", "Refunds outside policy", "Pricing and policy changes"], control: "AI provides context only. Manager sets outcome and value." },
  ];

  /* ---------- Performance analytics (illustrative, weekly over 90-day pilot) ---------- */
  const analytics = {
    weeks: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12", "W13"],
    complaintRate: [14.8, 14.5, 14.9, 14.2, 13.6, 12.9, 12.1, 11.4, 10.8, 10.2, 9.9, 9.6, 9.4], // per 1,000 orders
    complaintBaseline: 14.6,
    returnRate: [16.2, 16.4, 16.0, 15.8, 15.1, 14.6, 13.9, 13.4, 12.9, 12.6, 12.3, 12.1, 11.9], // %
    returnBaseline: 16.1,
    decisionTimeBefore: 9.5, // days from first complaint to decision
    decisionTimeAfter: 1.8,
    decisionTimeByMonth: [{ label: "Month 1", value: 4.6 }, { label: "Month 2", value: 2.7 }, { label: "Month 3", value: 1.8 }],
    acceptance: { approved: 41, rejected: 7, modified: 6 },
    aiAccuracy: 0.93,
  };

  /* ---------- 90-day pilot overview ---------- */
  const pilot = {
    start: "2026-09-21",
    end: "2026-12-19",
    day: 88,
    phases: [
      { name: "Phase 1 · Days 1–30", title: "Connect & baseline", items: ["Connect email, chat and return-form feeds", "Join order, SKU and hub data", "Baseline KPIs and governance sign-off"], status: "done" },
      { name: "Phase 2 · Days 31–60", title: "Detect & recommend", items: ["AI categorisation live (Tier 1)", "Pattern detection and root-cause alerts", "Manager approval workflow (Tiers 3–4)"], status: "done" },
      { name: "Phase 3 · Days 61–90", title: "Measure & scale", items: ["Measure KPI impact against baseline", "Accuracy review of AI classification", "Scale-up decision for all categories"], status: "active" },
    ],
    targets: [
      { kpi: "Complaint rate per 1,000 orders", baseline: "14.6", target: "≤ 11.0", current: "9.4", met: true },
      { kpi: "Overall return rate", baseline: "16.1%", target: "≤ 13.0%", current: "11.9%", met: true },
      { kpi: "Time to operational decision", baseline: "9.5 days", target: "≤ 3 days", current: "1.8 days", met: true },
      { kpi: "Recommendation acceptance", baseline: "n/a", target: "≥ 70%", current: "76%", met: true },
      { kpi: "AI classification accuracy", baseline: "n/a", target: "≥ 90%", current: "93%", met: true },
      { kpi: "Compensation decisions by humans", baseline: "100%", target: "100%", current: "100%", met: true },
    ],
  };

  window.STYLE_SENSE_SEED = { products, hubs, orders, complaints, patterns, recommendations, audit, governance, analytics, pilot };
})();
