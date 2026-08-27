export function getBaseConfig() {
  const clientId = process.env.BASE_CLIENT_ID?.trim();
  const clientSecret = process.env.BASE_CLIENT_SECRET?.trim();
  const redirectUri =
    process.env.BASE_REDIRECT_URI?.trim() ||
    `${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "")}/api/base/callback`;
  const shopUrl =
    process.env.BASE_SHOP_URL?.trim() || "https://tetsuchokin.base.shop/";
  const productUrl =
    process.env.BASE_PRODUCT_URL?.trim() || shopUrl;

  if (!clientId || !clientSecret) {
    throw new Error("Missing BASE_CLIENT_ID or BASE_CLIENT_SECRET");
  }
  if (!redirectUri) {
    throw new Error("Missing BASE_REDIRECT_URI / NEXT_PUBLIC_SITE_URL");
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    shopUrl,
    productUrl,
    apiBase: "https://api.thebase.in/1",
    /** Matches App rights: shop / products / orders (read only) */
    scope: "read_users read_items read_orders",
  };
}
