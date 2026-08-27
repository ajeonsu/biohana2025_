const fs = require("fs");
const path = require("path");

const env = {};
for (const line of fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/)) {
  if (!line || line.startsWith("#") || !line.includes("=")) continue;
  const i = line.indexOf("=");
  env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}

const base = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const h = { apikey: key, Authorization: "Bearer " + key };

(async () => {
  const agencies = await fetch(
    base + "/rest/v1/agencies?select=id,agency_name,referral_code,status,base_item_url&order=issued_at.desc",
    { headers: h }
  ).then((r) => r.json());
  console.log("AGENCIES", JSON.stringify(agencies, null, 2));

  const code = (agencies[0] && agencies[0].referral_code) || "BH0001";
  const go = "https://admin.biohana2025.com/api/go/" + encodeURIComponent(code);
  const res = await fetch(go, { redirect: "manual" });
  console.log("GO_STATUS", res.status);
  console.log("GO_LOCATION", res.headers.get("location"));

  const jsRes = await fetch("https://biohana2025.com/assets/js/referral.js");
  const jsText = await jsRes.text();
  console.log("LP_JS_STATUS", jsRes.status);
  console.log("LP_JS_HAS_GO", jsText.includes("/api/go/"));
  console.log("LP_JS_NO_COUPON_BANNER", !/クーポンコード/.test(jsText));

  const tok = await fetch(
    base + "/rest/v1/base_tokens?select=access_token,refresh_token,expires_at,updated_at&shop_label=eq.default",
    { headers: h }
  ).then((r) => r.json());
  const row = tok[0];
  console.log("TOKEN_EXPIRES", row && row.expires_at);

  let access = row && row.access_token;
  if (row && row.refresh_token) {
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.BASE_CLIENT_ID,
      client_secret: env.BASE_CLIENT_SECRET,
      refresh_token: row.refresh_token,
    });
    const tr = await fetch("https://api.thebase.in/1/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const tj = await tr.json();
    console.log("REFRESH_STATUS", tr.status, tj.access_token ? "ok" : "fail", tj.error_description || "");
    if (tj.access_token) {
      access = tj.access_token;
      await fetch(base + "/rest/v1/base_tokens?shop_label=eq.default", {
        method: "PATCH",
        headers: { ...h, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          access_token: tj.access_token,
          refresh_token: tj.refresh_token || row.refresh_token,
          expires_at: new Date(Date.now() + (tj.expires_in || 3600) * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
    }
  }

  if (access) {
    const or = await fetch("https://api.thebase.in/1/orders?limit=5&offset=0", {
      headers: { Authorization: "Bearer " + access },
    });
    const oj = await or.json();
    console.log("ORDERS_STATUS", or.status);
    console.log("ORDERS_COUNT", (oj.orders || []).length);
    if (oj.orders && oj.orders[0]) console.log("ORDER0_KEYS", Object.keys(oj.orders[0]));
    if (oj.error_description) console.log("ORDERS_ERR", oj.error_description);

    const sales = await fetch(base + "/rest/v1/sales?select=order_number,referral_code,sale_amount&limit=5", {
      headers: h,
    }).then((r) => r.json());
    console.log("SALES_ROWS", JSON.stringify(sales, null, 2));
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
