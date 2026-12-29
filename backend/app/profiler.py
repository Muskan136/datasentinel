"""Batch profiling.

A *reference* is built once from a dataset's first batch (decile cut-points for numeric
columns, category proportions for text columns). Every later batch is binned against that
fixed reference so drift (PSI) is comparable over time. Only compact statistics are stored,
never raw rows.
"""
import numpy as np
import pandas as pd

OTHER = "__other__"
EPS = 1e-4


def _f(x):
    return None if x is None or not np.isfinite(x) else float(x)


def _kind(s: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(s):
        return "bool"
    return "numeric" if pd.api.types.is_numeric_dtype(s) else "category"


def _id_like(s, kind, n, nu) -> bool:
    """Near-unique integer or text columns (ids, emails) - not continuous floats like amounts."""
    if n < 50 or nu < 0.95 * max(int(s.notna().sum()), 1):
        return False
    if kind == "numeric":
        v = s.dropna().astype(float)
        return bool(len(v) and (v % 1 == 0).all())
    return kind == "category"


def build_reference(records: list[dict]) -> dict:
    df = pd.DataFrame.from_records(records)
    ref = {}
    for c in df.columns:
        s, kind = df[c], _kind(df[c])
        if kind == "numeric" and s.notna().sum() >= 10:
            v = s.dropna().astype(float)
            cuts = np.unique(np.quantile(v, np.linspace(0.1, 0.9, 9)))
            props = np.bincount(np.searchsorted(cuts, v, side="right"), minlength=len(cuts) + 1) / len(v)
            ref[str(c)] = {"kind": "numeric", "cuts": [float(x) for x in cuts], "props": [float(p) for p in props], "n": int(len(v))}
        elif kind == "category" and s.notna().sum() >= 10:
            vc = s.dropna().astype(str).value_counts(normalize=True).head(20)
            ref[str(c)] = {"kind": "category", "props": {k: float(p) for k, p in vc.items()}, "n": int(s.notna().sum())}
    return ref


def psi(expected, actual, n_ref: int | None = None, n_cur: int | None = None) -> float:
    """Population Stability Index. With small samples PSI is inflated by sampling noise of about (bins-1)*(1/n_ref + 1/n_cur),
    so that expected noise is subtracted (Yurdakul's correction) when both sample sizes are known."""
    e = np.clip(np.asarray(expected, float), EPS, None)
    a = np.clip(np.asarray(actual, float), EPS, None)
    raw = float(np.sum((a - e) * np.log(a / e)))
    if n_ref and n_cur:
        raw -= (len(e) - 1) * (1.0 / n_ref + 1.0 / n_cur)
    return max(0.0, raw)


def profile_records(records: list[dict], reference: dict | None = None) -> dict:
    df = pd.DataFrame.from_records(records)
    n = len(df)
    cols = {}
    for c in df.columns:
        s, kind = df[c], _kind(df[c])
        nu = int(s.nunique(dropna=True))
        info = {"dtype": kind, "null_rate": float(s.isna().mean()) if n else 0.0, "n_unique": nu,
                "id_like": _id_like(s, kind, n, nu)}   # identifiers are not monitored for drift
        ref = (reference or {}).get(str(c))
        if kind == "numeric":
            v = s.dropna().astype(float)
            if len(v):
                info.update(mean=_f(v.mean()), std=_f(v.std(ddof=0)), min=_f(v.min()), max=_f(v.max()), p50=_f(v.quantile(0.5)))
                if ref and ref["kind"] == "numeric":
                    props = np.bincount(np.searchsorted(ref["cuts"], v, side="right"), minlength=len(ref["cuts"]) + 1) / len(v)
                    info["bins"] = [float(p) for p in props]
                    info["psi"] = psi(ref["props"], props, ref.get("n"), len(v))
        elif kind == "category":
            vc = s.dropna().astype(str).value_counts()
            info["top_values"] = {k: int(x) for k, x in vc.head(10).items()}
            if ref and ref["kind"] == "category" and len(vc):
                keys = list(ref["props"])
                tot = vc.sum()
                act = [vc.get(k, 0) / tot for k in keys] + [max(0.0, 1 - sum(vc.get(k, 0) for k in keys) / tot)]
                exp = [ref["props"][k] for k in keys] + [max(0.0, 1 - sum(ref["props"].values()))]
                info["psi"] = psi(exp, act, ref.get("n"), int(tot))
        cols[str(c)] = info
    return {"row_count": n, "columns": cols}
