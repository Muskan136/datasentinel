# Python SDK

One file, standard library only (pandas is used only if you pass a DataFrame).

```python
from datasentinel import Client
c = Client("https://datasentinel-9gp9.onrender.com", api_key="ds_...")      # key from the Settings page
r = c.send("orders", dataframe_or_list_of_dicts)                            # creates the dataset if needed
for incident in r["incidents"]:
    print(incident["severity"], incident["message"])
```
Or sign in with `Client(url, email, password)`.
