"""Tiny client for the DataSentinel API (stdlib only).

    from datasentinel import Client
    c = Client("https://your-api", api_key="ds_...")      # or Client(url, "you@x.com", "password")
    c.send("orders", df)            # pandas DataFrame or list of dicts; dataset is created if missing
"""
import json, urllib.error, urllib.request


class Client:
    def __init__(self, base_url, email=None, password=None, api_key=None):
        """Use either an API key (Settings page) or an email and password."""
        self.base = base_url.rstrip("/")
        self.token = api_key or self._call("POST", "/auth/login", {"email": email, "password": password}, auth=False)["access_token"]

    def _call(self, method, path, body=None, auth=True):
        req = urllib.request.Request(self.base + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={"content-type": "application/json", **({"authorization": f"Bearer {self.token}"} if auth else {})})
        try:
            return json.loads(urllib.request.urlopen(req, timeout=60).read())
        except urllib.error.HTTPError as e:
            raise RuntimeError(f"{method} {path} -> {e.code}: {e.read().decode()[:300]}") from None

    def dataset_id(self, name):
        for d in self._call("GET", "/datasets"):
            if d["name"] == name:
                return d["id"]
        return self._call("POST", "/datasets", {"name": name})["id"]

    def send(self, dataset, data):
        if hasattr(data, "to_dict"):                      # pandas DataFrame -> JSON-safe records
            data = json.loads(data.to_json(orient="records"))
        return self._call("POST", f"/datasets/{self.dataset_id(dataset)}/batches", {"records": data})
