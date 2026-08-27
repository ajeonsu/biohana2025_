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

def get(path: str):
    req = urllib.request.Request(
        base + path,
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req) as res:
        return res.read().decode()

print("AUTH USERS:")
print(get("/auth/v1/admin/users"))
print("\nADMIN_USERS TABLE:")
try:
    print(get("/rest/v1/admin_users?select=*"))
except Exception as e:
    err = getattr(e, "read", lambda: b"")()
    print("ERROR", e, err.decode() if err else "")
