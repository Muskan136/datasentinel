"""Builds docs/DataSentinel-Project-Report.pdf. Run from the repo root: python docs/build_pdf.py (needs reportlab and matplotlib)."""
import json, pathlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs"
INK, MUTE, RULE, BRAND, OK, CRIT, PAPER = "#0f1b2d", "#5b6b7f", "#dde3ea", "#2457d6", "#1b8a6b", "#c62f2f", "#f5f7fa"
res = json.loads((ROOT / "backend/benchmark/results.json").read_text())

# ---------- figures ----------
def arch():
    fig, ax = plt.subplots(figsize=(10, 4.6)); ax.axis("off"); ax.set_xlim(0, 100); ax.set_ylim(0, 46)
    def box(x, y, w, h, t, fc="#ffffff", ec=BRAND, sz=9, bold=False):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=1.2", fc=fc, ec=ec, lw=1.4))
        ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=sz, color=INK, weight="bold" if bold else "normal", linespacing=1.3)
    def arrow(x1, y1, x2, y2): ax.annotate("", (x2, y2), (x1, y1), arrowprops=dict(arrowstyle="-|>", color=MUTE, lw=1.3))
    box(1, 31, 17, 9, "Next.js dashboard\nTypeScript, Tailwind", PAPER)
    box(1, 17, 17, 9, "Python SDK /\nany HTTP client", PAPER)
    box(26, 22, 17, 14, "FastAPI\nauth, roles,\nAPI keys, limits,\nsecurity headers", "#eaf0ff", bold=True)
    box(50, 33, 16, 8, "Profiler\n(statistics only)")
    box(50, 21, 16, 8, "Checks engine\n6 detectors")
    box(50, 9, 16, 8, "Incident manager\nauto-resolve")
    box(74, 33, 23, 8, "Verified explainer\nand Ask-AI (optional key)")
    box(74, 21, 23, 8, "Webhook alerts\n(SSRF-safe)")
    box(74, 9, 23, 8, "Analytics and\nhealth overview")
    box(26, 4, 17, 9, "PostgreSQL\nusers, batches,\nincidents", "#e8f6f1", OK, bold=True)
    for a in [(18, 35, 26, 31), (18, 21, 26, 27), (43, 31, 50, 36), (58, 33, 58, 29), (58, 21, 58, 17), (66, 13, 74, 13), (66, 13, 74, 25), (66, 15, 74, 36), (34.5, 22, 34.5, 13)]:
        arrow(*a)
    ax.text(50, 1.2, "Raw rows are profiled and discarded: only compact statistics are stored.", ha="center", fontsize=8.5, color=MUTE, style="italic")
    fig.savefig(OUT / "_arch.png", dpi=170, bbox_inches="tight"); plt.close(fig)

def bench():
    names = {"null_spike": "Null spike", "column_dropped": "Column dropped", "type_change": "Type change", "volume_drop": "Volume drop", "volume_spike": "Volume spike",
             "unit_change": "Unit change x100", "major_drift": "Major drift (+1 sigma)", "subtle_drift": "Subtle drift (+0.3 sigma)", "category_shift": "Category shift"}
    labels = [names[k] for k in res["stats"]]; vals = [100 * v["detected"] / v["n"] for v in res["stats"].values()]
    fig, ax = plt.subplots(figsize=(8.4, 3.6))
    bars = ax.barh(labels[::-1], vals[::-1], color=[CRIT if v < 60 else OK for v in vals[::-1]])
    ax.set_xlim(0, 110); ax.set_xlabel("Faults detected (%)", color=MUTE)
    for b, v in zip(bars, vals[::-1]): ax.text(v + 1.5, b.get_y() + b.get_height() / 2, f"{v:.0f}%", va="center", fontsize=9, color=INK)
    for s in ("top", "right"): ax.spines[s].set_visible(False)
    ax.tick_params(colors=INK, labelsize=9); fig.savefig(OUT / "_bench.png", dpi=170, bbox_inches="tight"); plt.close(fig)

arch(); bench()

# ---------- styles ----------
ss = getSampleStyleSheet()
H1 = ParagraphStyle("H1", parent=ss["Heading1"], fontName="Helvetica-Bold", fontSize=19, textColor=colors.HexColor(INK), spaceBefore=4, spaceAfter=8)
H2 = ParagraphStyle("H2", parent=ss["Heading2"], fontName="Helvetica-Bold", fontSize=12.5, textColor=colors.HexColor(BRAND), spaceBefore=10, spaceAfter=4)
B = ParagraphStyle("B", parent=ss["BodyText"], fontName="Helvetica", fontSize=10, leading=14.5, textColor=colors.HexColor(INK), alignment=TA_LEFT, spaceAfter=5)
SM = ParagraphStyle("SM", parent=B, fontSize=8.5, leading=11.5, textColor=colors.HexColor(MUTE))
CELL = ParagraphStyle("CELL", parent=B, fontSize=8.8, leading=11.8, spaceAfter=0)
CELLB = ParagraphStyle("CELLB", parent=CELL, fontName="Helvetica-Bold")
BUL = ParagraphStyle("BUL", parent=B, leftIndent=12, bulletIndent=2, spaceAfter=2.5)

def P(t, s=B): return Paragraph(t, s)
def bullets(items): return [Paragraph(t, BUL, bulletText="-") for t in items]
def table(rows, widths, head=True):
    data = [[Paragraph(str(c), CELLB if (head and i == 0) else CELL) for c in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=[w * mm for w in widths], repeatRows=1 if head else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(RULE)), ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4)]
    if head: st += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(PAPER))]
    t.setStyle(TableStyle(st)); return t

def footer(c, d):
    c.saveState(); c.setFont("Helvetica", 8); c.setFillColor(colors.HexColor(MUTE))
    c.drawString(18 * mm, 10 * mm, "DataSentinel project report"); c.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {d.page}")
    c.restoreState()

def cover(c, d):
    c.saveState(); w, h = A4
    c.setFillColor(colors.HexColor(PAPER)); c.rect(0, 0, w, h, fill=1, stroke=0)
    c.setFillColor(colors.HexColor(BRAND)); c.rect(0, h - 14 * mm, w, 14 * mm, fill=1, stroke=0)
    # batch-history strip motif: green clean batches, two incidents
    pattern = [0] * 6 + [2] + [0] * 5 + [1] + [0] * 8 + [2] + [0] * 4
    x = 18 * mm
    for p in pattern:
        c.setFillColor(colors.HexColor({0: OK, 1: "#b7791f", 2: CRIT}[p])); c.roundRect(x, h - 118 * mm, 3.6 * mm, 9 * mm, 0.8 * mm, fill=1, stroke=0); x += 5.6 * mm
    c.setFillColor(colors.HexColor(INK)); c.setFont("Helvetica-Bold", 38); c.drawString(18 * mm, h - 70 * mm, "DataSentinel")
    c.setFont("Helvetica", 15); c.setFillColor(colors.HexColor(MUTE)); c.drawString(18 * mm, h - 82 * mm, "Data and ML monitoring that explains what broke")
    c.setFont("Helvetica-Bold", 11); c.setFillColor(colors.HexColor(INK)); c.drawString(18 * mm, h - 140 * mm, "Project report: architecture, features, technology, results")
    c.setFont("Helvetica", 10); c.setFillColor(colors.HexColor(MUTE))
    for i, t in enumerate(["Author: Muskan", "Live demo: datasentinel-psi.vercel.app", "Source code: github.com/Muskan136/datasentinel", "December 2026"]):
        c.drawString(18 * mm, h - (150 + 7 * i) * mm, t)
    c.restoreState()

S = []
S += [Spacer(1, 150 * mm), PageBreak()]

S += [P("1. The problem and the idea", H1),
      P("Data pipelines and machine-learning models rarely fail loudly. A column quietly turns empty, a price field changes from rupees to paise, a nightly job stops, or half of yesterday's rows never arrive. Nothing crashes; reports and predictions just become wrong, and people find out days later from a confused customer or a strange chart."),
      P("<b>DataSentinel</b> sits at the point where data enters a system. Every batch is profiled and compared with recent history the moment it arrives. When something is off, it raises an incident that names the column, shows the measured evidence, scores the dataset's health, alerts the team, and explains the likely causes in plain language, using only numbers that were actually measured."),
      P("What makes it different from a simple script is the combination: six independent detectors, an incident workflow with automation, a verified AI explainer, a live dashboard, and a measured accuracy benchmark, all backed by tests and deployed publicly."),
      P("Key facts", H2),
      table([["Item", "Value"], ["Detection checks", "6 (schema, volume, nulls, drift, freshness, anomaly)"], ["API endpoints", "32, documented automatically"],
             ["Automated tests", "42 unit and integration tests, plus 81 end-to-end checks against a running server"], ["Fault recall (synthetic benchmark)", f"{res['recall']*100:.1f}% ({sum(v['detected'] for v in res['stats'].values())} of {sum(v['n'] for v in res['stats'].values())} injected faults)"],
             ["False alarms on clean batches", f"{res['false_alarms']} of {res['clean_batches']:,}"], ["Hosting", "Vercel (website), Render (API), Neon (PostgreSQL), all on free tiers"]], [62, 108]),
      PageBreak()]

S += [P("2. Features", H1),
      table([["Area", "What it does"],
             ["Detection", "Schema changes, volume drops and spikes, null spikes, distribution drift (PSI), stale data, and combined multi-metric anomalies (Isolation Forest)."],
             ["Incidents", "Open, acknowledged, resolved lifecycle; repeats are merged; critical issues send a webhook; incidents <b>auto-resolve</b> after 3 clean batches."],
             ["Explanations", "Each incident gets a plain-language explanation. A language model may be used, but every number it writes is checked against the measured evidence. Without an API key a deterministic template is used."],
             ["Ask the data", "Ask a question in plain English about one dataset. Answers come only from its measured data, with the same number check. Switched off (and says so) when no API key is configured."],
             ["Dashboard", "Live auto-refresh, animated health gauge, a batch-history strip, trend charts with incident markers, batch inspector, light and dark themes, command palette (Ctrl+K), mobile tab bar."],
             ["Analytics", "Incidents per day, which checks fire most, most affected columns, average time to resolve, batches checked per day."],
             ["Bring your own data", "Drag-and-drop CSV upload, JSON API, Python SDK, and long-lived API keys for pipelines."],
             ["Operations", "Accept current data as the new normal, export incidents to CSV, per-dataset alert webhooks with a test button, scheduled freshness sweeps."],
             ["Accounts", "Sign-up and sign-in, three roles (admin, engineer, viewer), team management, password change, and a one-click public demo with safe limits."],
             ["Demo", "A fault simulator lets visitors inject nine kinds of faults and watch them being caught in real time."]], [32, 138]),
      Spacer(1, 4), P("Everything listed is implemented and covered by tests. Features that need outside credentials (AI answers) are disabled until configured, and the interface says so.", SM), PageBreak()]

S += [P("3. Architecture", H1), Image(str(OUT / "_arch.png"), width=170 * mm, height=170 * mm * 4.6 / 10 * 0.98),
      P("How one batch flows", H2)] + bullets([
        "A client sends records (JSON or CSV). The caller is identified by a login token or API key and the role is checked.",
        "The <b>profiler</b> reduces the records to compact statistics (row count; per column type, null rate, distinct count, mean, spread, range, and drift against a fixed reference). The raw rows are then discarded.",
        "The <b>checks engine</b>, a set of pure functions with no database access, compares the profile with recent history. Being pure makes it easy to unit-test and benchmark.",
        "Findings become <b>incidents</b>. Repeats update the existing incident rather than creating noise; critical ones trigger a webhook; clean batches eventually close them.",
        "The dashboard reads cheap summary endpoints (one request lists every dataset) and refreshes automatically."]) + [
      P("Design decisions", H2),
      table([["Decision", "Reason"], ["Store profiles, not rows", "Small database and no sensitive data kept"], ["Majority-schema baseline", "One bad batch must not become the new normal"],
             ["PSI against a fixed reference", "Comparable over time; identifier-like columns are excluded to avoid false alarms"], ["Verified explanations", "A model may phrase findings but must not invent numbers"],
             ["Template fallback and honest AI switch", "Works with no paid service and never pretends an AI answer exists"]], [55, 115]), PageBreak()]

S += [P("4. Detection engine", H1),
      table([["Check", "Catches", "Method", "Thresholds"],
             ["Schema", "Column removed, added or retyped", "Compared with the majority schema of the last 10 batches", "Removed or retyped is critical; added is a warning"],
             ["Volume", "Partial loads, replayed data", "Robust z-score (median and MAD) plus ratio to the usual row count", "Under 0.5x or over 2x is critical"],
             ["Nulls", "Broken joins, unfilled fields", "Null-rate jump versus a robust baseline", "Rise of 20 points is critical"],
             ["Drift", "Unit changes, population shifts", "Population Stability Index against a fixed reference (decile bins, or category mix)", "PSI 0.10 warning, 0.25 critical (small-sample corrected)"],
             ["Freshness", "Stalled pipelines", "Age of newest batch versus the dataset's own cadence", "3x warning, 6x critical"],
             ["Anomaly", "Several metrics shifting together", "Isolation Forest over batch-level metrics, shown only if nothing sharper fired", "Low-confidence signal"]], [24, 40, 62, 44]),
      Spacer(1, 6), P("Health score", H2),
      P("Each open incident lowers a 0 to 100 health score with diminishing returns (critical costs the most), so one problem is visible but a handful do not flatten the score to zero. When the data returns to normal for three batches in a row, incidents close automatically and the score recovers."),
      P("Explanations you can trust", H2),
      P("Language models can state wrong numbers confidently. DataSentinel never shows a model's number unchecked: every figure in an explanation or an answer is compared with the measured evidence, and the interface states whether all numbers were verified or lists the ones that could not be."), PageBreak()]

S += [P("5. Results and honest limits", H1),
      P(f"The detectors were measured by <b>fault injection</b>: 60 synthetic streams of 30 batches, {sum(v['n'] for v in res['stats'].values())} faults injected into random batches, and {res['clean_batches']:,} clean batches, using the real profiler and checks."),
      Image(str(OUT / "_bench.png"), width=150 * mm, height=150 * mm * 3.6 / 8.4 * 0.97),
      table([["Measure", "Result"], ["Overall recall", f"{res['recall']*100:.1f}%"], ["False alarms on clean batches", f"{res['false_alarms']} of {res['clean_batches']:,}"],
             ["Detected faults attributed to the right check", "100%"], ["Detection delay", "0 batches (evaluated on arrival)"]], [75, 95]),
      P("Limits, stated plainly", H2)] + bullets([
        "The data is synthetic, and thresholds were tuned on this generator. Real data needs its own validation.",
        "Subtle drift (+0.3 sigma) is detected only 33% of the time; the thresholds favour few false alarms.",
        "An early version raised false alarms on 19% of clean batches (it flagged identifier columns and recovery batches). Fixing that is what produced the zero false-alarm result.",
        "Drift is measured against the first batch; a deliberate long-term change needs the 'accept as new normal' action."]) + [PageBreak()]

S += [P("6. Security and quality", H1),
      P("Before this release the project was audited with a static security scanner, a dependency audit, a code read-through and the end-to-end verifier. Twelve problems were found; each was fixed and each fix has an automated test."),
      table([["Problem found", "Fix"],
             ["Webhook URLs could reach internal addresses (server-side request forgery)", "Public http(s) addresses only, checked on save and on send, redirects refused"],
             ["No rate limit on login, register, demo", "Per-IP sliding-window limits with Retry-After"],
             ["Public default signing key if none configured", "Private key derived from database credentials, with a warning"],
             ["No security headers; request size checked late", "Standard headers on API and site; early size limit"],
             ["Weak passwords; no way to change one", "Strength rules and a password-change form"],
             ["Dashboard made one request per dataset (N+1)", "Single overview endpoint"],
             ["Health score collapsed to 0; incidents never closed", "Smooth score and automatic resolution"],
             ["Upgrading an existing database broke the app", "Idempotent startup migration for new columns and indexes"]], [90, 80]),
      P("Remaining known risks are listed in docs/AUDIT.md: the login token is stored in the browser, the rate limiter is per server instance, there is no Content-Security-Policy yet, and migrations are a small helper rather than Alembic.", SM),
      P("Testing", H2)] + bullets([
        "42 automated tests cover accounts and roles, profiling, every detector, incident lifecycle, auto-resolve, analytics, rate limiting, webhook safety, password rules, migrations and the AI features' number verification.",
        "A single script, <b>verify_all.py</b>, runs 81 end-to-end checks against any running instance (including the live site) and writes an HTML report.",
        "Continuous integration runs the tests and builds the website on every commit."]) + [PageBreak()]

S += [P("7. Technology", H1),
      table([["Layer", "Technology", "Why it was chosen"],
             ["API", "Python, FastAPI, SQLAlchemy", "Fast to build, automatic API documentation, strong typing and validation"],
             ["Data and ML", "pandas, NumPy, scikit-learn", "Profiling and Isolation Forest; the same ecosystem data teams already use"],
             ["Database", "PostgreSQL (Neon)", "Reliable relational store with JSON columns for profiles and evidence"],
             ["Website", "Next.js, TypeScript, Tailwind CSS", "Server-rendered landing page for search engines, typed client code"],
             ["Charts and motion", "Recharts, Motion", "Interactive charts and smooth, accessible animation (reduced-motion respected)"],
             ["AI", "Anthropic Claude API (optional)", "Explanations and Q&amp;A, always number-verified"],
             ["Delivery", "Docker, GitHub Actions, Vercel, Render", "Repeatable builds, tests on every commit, free public hosting"]], [28, 56, 86]), Spacer(1, 6),
      P("8. Real-world applications", H1),
      P("The same pattern, checking data as it arrives and explaining what changed, applies wherever decisions or models depend on regularly delivered data:"),
      table([["Setting", "What goes wrong without monitoring", "What DataSentinel would catch"],
             ["E-commerce and retail", "A price feed switches currency or a product table loses a column", "Drift on price, schema change"],
             ["Banking and payments", "A transaction export is half-empty before a fraud model scores it", "Volume drop, null spike"],
             ["Logistics and operations", "A sensor or partner feed goes silent", "Freshness, volume"],
             ["Healthcare administration", "Appointment or billing extracts change format overnight", "Schema and type changes"],
             ["Machine-learning teams", "Input features drift away from the training data and accuracy decays quietly", "Per-feature drift (PSI), combined anomalies"],
             ["Analytics and BI teams", "A dashboard shows wrong numbers because an upstream table changed", "Early incident with named column and evidence"]], [38, 74, 58]),
      Spacer(1, 4), P("These are realistic uses of the technique. The project itself has been validated on synthetic data and a demo dataset, not on production systems.", SM), PageBreak()]

S += [P("9. Deployment, roadmap and how to verify", H1),
      P("Deployment", H2), P("Neon hosts the PostgreSQL database, Render runs the Docker image of the API, and Vercel serves the website. A free uptime monitor pings the API so it stays awake. <b>docker compose up</b> runs the whole stack locally."),
      P("Roadmap", H2)] + bullets(["Same-origin proxy with HTTP-only cookie sessions and a Content-Security-Policy", "Alembic migrations and a shared (Redis) rate-limit store", "Per-column thresholds and scheduled connectors to databases and cloud storage", "Dense-embedding drift for text columns, email alerts and digests"]) + [
      P("Verify it yourself", H2),
      table([["Step", "Command or link"], ["Run the tests", "cd backend; pip install -r requirements-dev.txt; pytest -q"], ["End-to-end check of the live system", "python backend/verify_all.py https://datasentinel-9gp9.onrender.com --email you --password pass --web https://datasentinel-psi.vercel.app"],
             ["Reproduce the benchmark", "cd backend; python -m benchmark.run_benchmark 60"], ["Try the product", "https://datasentinel-psi.vercel.app (Try the live demo)"], ["Read the code", "https://github.com/Muskan136/datasentinel"]], [50, 120])]

doc = SimpleDocTemplate(str(OUT / "DataSentinel-Project-Report.pdf"), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm,
                        title="DataSentinel project report", author="Muskan", subject="Data and ML monitoring platform")
doc.build(S, onFirstPage=cover, onLaterPages=footer)
for f in ("_arch.png", "_bench.png"): (OUT / f).unlink()
print("built", OUT / "DataSentinel-Project-Report.pdf")
