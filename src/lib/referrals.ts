const REF_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Admin / app origin (Vercel). */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://admin.biohana2025.com").replace(
    /\/$/,
    ""
  );
}

/** Public LP where agencies send customers (XServer). */
export function lpUrl() {
  return (
    process.env.NEXT_PUBLIC_LP_URL ||
    "https://biohana2025.com"
  ).replace(/\/$/, "");
}

export function dedicatedUrl(referralCode: string) {
  return `${lpUrl()}/?ref=${encodeURIComponent(referralCode)}`;
}

export function normalizeReferralCode(raw: string) {
  return raw.trim().toUpperCase();
}

export function validateReferralCode(code: string): string | null {
  if (!code) return "Referral code is required";
  if (/\s/.test(code)) return "Referral code cannot contain spaces";
  if (!REF_PATTERN.test(code)) {
    return "Referral code may only contain letters, numbers, hyphens, and underscores";
  }
  if (code.length < 2 || code.length > 32) {
    return "Referral code must be 2–32 characters";
  }
  return null;
}

/** Generate next BH0001-style code from existing list. */
export function suggestNextCode(existing: string[]) {
  let max = 0;
  for (const c of existing) {
    const m = /^BH(\d+)$/i.exec(c);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `BH${String(max + 1).padStart(4, "0")}`;
}

export function yen(amount: number) {
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function monthsAgo(n: number) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}
