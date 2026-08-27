# -*- coding: utf-8 -*-
"""Seed admin_users using service role from .env.local"""
from pathlib import Path
import json
import urllib.request

env = {}
for line in (Path(__file__).resolve().parents[1] / ".env.local").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.strip().startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()

url = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/") + "/rest/v1/admin_users?on_conflict=email"
key = env["SUPABASE_SERVICE_ROLE_KEY"]
body = json.dumps(
    [{"email": "aj@gmail.com", "user_id": "5fa58074-b884-4f82-851f-2c16f5af9ba5"}]
).encode()

req = urllib.request.Request(
    url,
    data=body,
    method="POST",
    headers={
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=representation",
    },
)
try:
    with urllib.request.urlopen(req) as res:
        print(res.status, res.read().decode())
except Exception as e:
    err = getattr(e, "read", lambda: b"")()
    print("ERROR", e, err.decode() if err else "")
