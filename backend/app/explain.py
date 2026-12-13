"""Incident explanations grounded in evidence.

The model is told to use only numbers from the evidence JSON. We then *verify* that: any number in the
output that cannot be traced to the evidence marks the explanation grounded=False. Without an API key a
deterministic template is used, so the feature always works.
"""
import json, os, re

SYSTEM = ("You are a data-reliability assistant. Explain the incident in 3 short sentences: what happened, the most likely "
          "causes to investigate, and the first check to run. Use ONLY numbers that appear in the evidence JSON. Do not invent "
          "numbers, system names or root causes as facts; phrase causes as hypotheses.")

CAUSES = {
    "schema": "an upstream schema change, a renamed/dropped field, or a broken export job",
    "volume": "a failed or partial upstream load, a filter change, or duplicate/replayed data",
    "nulls": "a broken join, a source field that stopped being populated, or a parsing error",
    "drift": "a change in the data source, a unit/scale change, or a real shift in the population",
    "freshness": "a stalled pipeline, a failed scheduler run, or an upstream outage",
    "anomaly": "several metrics moving together, often a partial upstream change",
}
FIRST = {
    "schema": "Compare the latest export against the previous schema and check recent upstream deploys.",
    "volume": "Check the upstream job logs and row counts at the source for this window.",
    "nulls": "Inspect a sample of the affected rows and the join/parse step that fills this column.",
    "drift": "Plot this column for the last few batches and check for unit, currency or encoding changes.",
    "freshness": "Check whether the scheduler or upstream job ran, and its last success time.",
    "anomaly": "Open the batch profile and compare each metric to the previous batch.",
}


def template_explanation(check: str, message: str, evidence: dict) -> str:
    return f"{message}. Likely causes to investigate: {CAUSES.get(check, 'an upstream change')}. First step: {FIRST.get(check, 'compare with the previous batch')}"


def _numbers(obj, acc):
    if isinstance(obj, bool):
        return
    if isinstance(obj, (int, float)):
        x = float(obj)
        acc.update({x, round(x, 1), round(x, 2), round(x * 100, 1), round(x * 100), round(x / 60, 0), round(x / 60, 1)})
    elif isinstance(obj, dict):
        for v in obj.values():
            _numbers(v, acc)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            _numbers(v, acc)


def ungrounded_numbers(text: str, evidence: dict) -> list[str]:
    allowed: set[float] = set()
    _numbers(evidence, allowed)
    bad = []
    for tok in re.findall(r"\d+(?:\.\d+)?", text):
        x = float(tok)
        if x <= 3:          # "3 sentences", "first 2 batches" - trivial counts
            continue
        if not any(abs(x - a) <= max(0.011, 0.01 * abs(a)) for a in allowed):
            bad.append(tok)
    return bad


def explain(check: str, message: str, evidence: dict, client=None, model: str = "claude-sonnet-5-5") -> dict:
    if client is None and os.getenv("ANTHROPIC_API_KEY"):
        try:
            import anthropic
            client = anthropic.Anthropic()
        except Exception:
            client = None
    if client is None:
        text, source = template_explanation(check, message, evidence), "template"
    else:
        try:
            r = client.messages.create(model=model, max_tokens=300, system=SYSTEM, messages=[{
                "role": "user", "content": f"Check: {check}\nSummary: {message}\nEvidence JSON:\n{json.dumps(evidence)}"}])
            text, source = "".join(b.text for b in r.content if getattr(b, "type", "") == "text").strip(), "llm"
        except Exception:
            text, source = template_explanation(check, message, evidence), "template"
    bad = ungrounded_numbers(text, {**evidence, "_msg": message})
    return {"text": text, "source": source, "grounded": not bad, "ungrounded_numbers": bad}
