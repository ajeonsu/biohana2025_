# -*- coding: utf-8 -*-
from pathlib import Path
import json
import urllib.request

env = {}
for line in (Path(__file__).resolve().parents[1] / ".env.local").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.strip().startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()

base = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
key = env["SUPABASE_SERVICE_ROLE_KEY"]
uid = "5fa58074-b884-4f82-851f-2cf6f5a19ba5"
email = "aj@gmail.com"

# Delete wrong rows, then insert correct admin
def req(method: str, path: str, body=None):
    data = None if body is None else json.dumps(body).encode()
    r = urllib.request.Request(
        base + path,
        data=data,
        method=method,
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
    )
    try:
        with urllib.request.urlopen(r) as res:
            return res.status, res.read().decode()
    except Exception as e:
        err = getattr(e, "read", lambda: b"")()
        return "ERR", (err.decode() if err else str(e))

print("delete all admin_users:", req("DELETE", "/rest/v1/admin_users?id=neq.00000000-0000-0000-0000-000000000000"))
print("insert:", req("POST", "/rest/v1/admin_users", [{"email": email, "user_id": uid}]))
print("list:", req("GET", "/rest/v1/admin_users?select=*"))
