# FAQ

**Does it store my data?** Only compact statistics per batch (counts, averages, null rates, category frequencies). Raw rows are discarded after profiling.

**Why does a quiet night raise a volume incident?** Baselines are not seasonality-aware yet. See the roadmap and the real-data example.

**Why does the AI box say it is off?** The server has no `ANTHROPIC_API_KEY`. Everything else works without it, and explanations fall back to a template.

**Can the AI make up numbers?** Every number in an explanation or answer is compared with the measured evidence. If one cannot be matched, the interface says so.

**What is the demo account?** A shared account that can explore and inject faults into the sample dataset. It cannot create datasets, upload data, create keys or use AI.

**How do I reset what counts as normal?** Open the dataset and click **Accept current data as new normal**.

**Why is the first load slow?** The free server sleeps after 15 minutes without visitors. A monitor pinging `/health` every 5 minutes keeps it awake.
