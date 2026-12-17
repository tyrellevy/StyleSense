# Style Sense – Operations Intelligence


An interactive dashboard for **Style Express**, a fictional e-commerce fashion retailer. It shows how AI can turn customer complaints into operational intelligence:

**Customer Complaint → AI Analysis → Pattern Detection → Root-Cause Identification → Recommended Action → Human Approval**

Built with plain HTML, CSS and JavaScript. It has no frameworks and no build step. All data lives in the browser's `localStorage`.

## Running it

Open `index.html` in a browser. To serve it locally instead:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## What's inside

| View | What it shows |
|---|---|
| Overview | KPI cards, root-cause alert centre, latest complaints, decisions awaiting approval, recent audit activity |
| Complaints & AI | Submit a complaint (email, chat or return form), the complaint feed, and the step-by-step AI analysis panel (category, sentiment, extracted entities, joined order/SKU/hub data, pattern match, governance tier) |
| Root-Cause Alerts | Detected patterns with signals, AI root-cause analysis, linked complaints and recommended actions |
| Recommended Actions | Approve or reject recommendations. Reasons are required for rejections, and permissions depend on the manager's role |
| Governance | The four-tier model. Customer compensation is Tier 4, which means the AI cannot decide it |
| Performance | Complaint rate, return rate, decision time, recommendation acceptance and return rate by SKU |
| 90-Day Pilot | Phases, progress and success criteria |
| Audit Trail | Every AI and human action, with filters and CSV export |

## The two main scenarios

1. **Sizing anomaly, Winter Jacket SKU-4092.** Shoulder-fit complaints come from every size, and the return rate is 31% against a 9% category average. The recommendation is for Merchandising to review product sizing (Tier 3).
2. **Logistics bottleneck at Hub South.** Express parcels are repeatedly delayed, the hub runs at 97% capacity and its on-time rate is 78%. The recommendation is for Supply Chain to investigate and reroute express deliveries to Hub North (Tier 3).

## Live demo script

1. Open **Complaints & AI**, click **Jacket shoulder fit**, then **Submit**. The AI analyses the complaint and links it to pattern P-01.
2. Click **Compensation request**, then **Submit**. The complaint is linked to Hub South (P-02) and escalated as a **Tier 4** human-only decision.
3. Click **Colour mismatch**, then **Submit**. This is the third similar complaint, so a new emerging pattern (P-03) is detected.
4. Open **Root-Cause Alerts** to see the evidence and root causes.
5. Open **Recommended Actions**. Approve R-101 (sizing review), then make the Tier 4 compensation decision by entering an amount and a note.
6. Open **Audit Trail** to see each decision recorded against the manager's name.
7. Switch the signed-in manager in the sidebar to show role-based permissions.
8. Use **Reset demo data** in the sidebar before presenting again.

## Files

- `index.html`: layout and views
- `css/styles.css`: navy, white and teal theme
- `js/data.js`: illustrative seed data
- `js/store.js`: the `localStorage` data store (keys are prefixed `styleSense.`)
- `js/ai.js`: the simulated AI engine (categorisation, sentiment, entity extraction, pattern detection). It runs in the browser so the demo works offline.
- `js/charts.js`: dependency-free SVG charts
- `js/app.js`: UI logic and interactions

All customers, orders and figures are illustrative.
