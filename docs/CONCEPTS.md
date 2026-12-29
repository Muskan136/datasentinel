# Concepts in plain language

**Batch.** One delivery of data: a file, a day of rows, an API call.

**Profile.** A small summary of a batch (row count, null rate per column, average, spread, category mix). DataSentinel keeps the profile, not the rows.

**Reference.** The first batch's shape, used as the fixed yardstick for drift.

**Baseline.** The recent batches a new batch is compared with.

**Median and MAD.** The median is the middle value; MAD (median absolute deviation) is the typical distance from it. Both ignore outliers, so one bad batch does not distort "normal". The volume check scales this into a robust z-score.

**PSI (Population Stability Index).** Splits a column into ten ranges using the reference and compares what share of today's values falls in each range with the reference share. About 0 means no change; 0.10 is a warning and 0.25 is critical here. With small batches PSI is inflated by sampling noise, so the expected noise is subtracted, and a reference is only built from a batch of at least 100 rows.

**Isolation Forest.** An unsupervised model that isolates unusual points quickly. It looks at all batch metrics together, so it can notice several small shifts that no single rule would flag. It is a weak signal and is shown only when no sharper check fired.

**Fault injection.** Testing a detector by deliberately breaking data in known ways and measuring how many breaks it catches and how often it raises false alarms.

**Verified explanation.** Any text with numbers, written by a model or a template, is checked: each number must match the measured evidence, or the app says it could not verify it.
