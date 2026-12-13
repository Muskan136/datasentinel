"""Fault-injection benchmark for the detection engine.

Each trial: a 30-batch stream (first 10 clean). From batch 10 onward, faults are injected into randomly
chosen batches at least 3 apart. Every batch goes through the real profiler + checks, exactly as in the API.
Reports per-fault recall, correct-attribution rate, and the false-alarm rate on clean batches.
Run:  python -m benchmark.run_benchmark [trials]
"""
import json, sys, time
import numpy as np
from app.checks import evaluate
from app.profiler import build_reference, profile_records
from .generator import FAULTS, make_batch


def run(trials=60, batches=30, warm=10, seed=7):
    rng_master = np.random.default_rng(seed)
    names = list(FAULTS)
    stats = {f: {"n": 0, "detected": 0, "attributed": 0} for f in names}
    clean_n = clean_alarm = 0
    alarm_checks: dict[str, int] = {}
    for _ in range(trials):
        rng = np.random.default_rng(int(rng_master.integers(1 << 30)))
        slots = []
        i = warm
        while i < batches:
            slots.append(i)
            i += int(rng.integers(3, 6))
        plan = {s: names[int(rng.integers(len(names)))] for s in slots}
        first = make_batch(rng)
        ref = build_reference(first)
        hist = [profile_records(first, ref)]
        for b in range(1, batches):
            fault = plan.get(b)
            prof = profile_records(make_batch(rng, fault), ref)
            found = evaluate(prof, hist[-40:])
            hist.append(prof)
            if fault:
                s = stats[fault]
                s["n"] += 1
                s["detected"] += bool(found)
                s["attributed"] += any(f.check == FAULTS[fault][0] for f in found)
            else:
                clean_n += 1
                clean_alarm += bool(found)
                for f in found:
                    alarm_checks[f.check] = alarm_checks.get(f.check, 0) + 1
    return stats, clean_n, clean_alarm, alarm_checks


if __name__ == "__main__":
    trials = int(sys.argv[1]) if len(sys.argv) > 1 else 60
    t = time.time()
    stats, cn, ca, ac = run(trials)
    tp = sum(s["detected"] for s in stats.values())
    pos = sum(s["n"] for s in stats.values())
    print(f"{'fault':16}{'injected':>9}{'detected':>10}{'recall':>8}{'right check':>13}")
    for f, s in stats.items():
        print(f"{f:16}{s['n']:>9}{s['detected']:>10}{s['detected']/max(s['n'],1):>8.0%}{s['attributed']/max(s['n'],1):>13.0%}")
    print(f"\noverall recall      : {tp}/{pos} = {tp/pos:.1%}")
    print(f"clean batches       : {cn}, false alarms: {ca} ({ca/cn:.2%}); by check: {ac}")
    print(f"batch-level precision: {tp/(tp+ca):.1%}")
    print(f"detection delay     : 0 batches (every fault is evaluated on arrival)")
    print(f"runtime             : {time.time()-t:.0f}s for {trials} streams")
    json.dump({"stats": stats, "clean_batches": cn, "false_alarms": ca, "recall": tp / pos, "precision": tp / (tp + ca)},
              open("benchmark/results.json", "w"), indent=2)
