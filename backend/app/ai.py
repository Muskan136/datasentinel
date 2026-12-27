"""'Ask about this dataset': an LLM answers from a compact JSON context, and every number it writes is verified against that context."""
import json
from .explain import ungrounded_numbers

SYSTEM = ("You are a data-reliability assistant for one dataset. Answer ONLY from the CONTEXT JSON. If the answer is not in the context, "
          "say you cannot tell from the available monitoring data. Be concise (under 120 words). Use only numbers that appear in the context. "
          "Present causes as hypotheses, never as facts.")


def build_context(summary: dict, incidents: list[dict]) -> dict:
    series = summary["series"][-12:]
    return {
        "dataset": summary["dataset"]["name"], "health_score": summary["health"], "batches_total": summary["batches"],
        "last_batch_at": summary["last_batch_at"],
        "recent_batches": [{"batch_id": p["batch_id"], "rows": p["row_count"],
                            "null_rates_above_zero": {k: round(v, 3) for k, v in p["null_rates"].items() if v > 0},
                            "psi": {k: round(v, 3) for k, v in p["psi"].items()}} for p in series],
        "incidents": [{"check": i["check"], "severity": i["severity"], "column": i["column"], "status": i["status"],
                       "message": i["message"], "seen": i["occurrences"], "evidence": i["evidence"]} for i in incidents[:20]],
    }


def ask(question: str, context: dict, client, model: str = "claude-sonnet-5-5") -> dict:
    r = client.messages.create(model=model, max_tokens=400, system=SYSTEM, messages=[{
        "role": "user", "content": f"CONTEXT:\n{json.dumps(context)}\n\nQUESTION: {question}"}])
    text = "".join(b.text for b in r.content if getattr(b, "type", "") == "text").strip()
    bad = ungrounded_numbers(text, context)
    return {"answer": text, "grounded": not bad, "ungrounded_numbers": bad}
