# Getting started

## Try it online (no setup)
Open the live demo, click **Try the live demo**, open **orders-demo**, then click **Null spike** in the "Try it" panel.
The first visit can take about 30 seconds because the free server sleeps when idle.

## Use your own data (5 minutes)
1. Create an account on the website (the demo account is read-only for real data).
2. **Datasets**, type a name, **Add dataset**, open it.
3. Drop a CSV file in the upload box. Send at least 4 normal batches first so a baseline exists.
4. Upload a changed file and watch the incident appear.

Ready-made files with known faults are in [`examples/`](../examples/README.md).

## From Python
Create an API key in **Settings**, then:
```python
from datasentinel import Client          # sdk/datasentinel.py
c = Client("https://datasentinel-9gp9.onrender.com", api_key="ds_...")
result = c.send("my-dataset", dataframe)  # creates the dataset if it does not exist
```

## Run it on your laptop
```bash
docker compose up --build      # dashboard http://localhost:3000, API http://localhost:8000/docs
```
or see `CONTRIBUTING.md` for the non-Docker setup.
