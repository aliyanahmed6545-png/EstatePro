// THE one place where Pakistani rupee amounts are turned into text (Module 1).
// Pakistanis read big amounts in Lakh (100,000) and Crore (10,000,000):
//   7300000  → "PKR 73 Lakh"
//   14500000 → "PKR 1.45 Crore"
//   35000    → "PKR 35,000"
// Every price on the website and dashboard goes through formatPKR, so one change here changes all.

const trim = (n) => Number(n.toFixed(2)).toString(); // 1.50 → "1.5", 73.00 → "73"

export const formatPKR = (amount, { perMonth = false } = {}) => {
  if (amount == null || Number.isNaN(Number(amount))) return "";
  const n = Number(amount);
  let text;
  if (n >= 10_000_000) text = `PKR ${trim(n / 10_000_000)} Crore`;
  else if (n >= 100_000) text = `PKR ${trim(n / 100_000)} Lakh`;
  else text = `PKR ${n.toLocaleString("en-PK")}`;
  return perMonth ? `${text} / month` : text;
};

// A listing's price line: handles "Price on request", missing prices and rent
export const listingPrice = ({ price, priceOnRequest, purpose } = {}) => {
  if (priceOnRequest) return "Price on request";
  if (!(price > 0)) return "Price on request";
  return formatPKR(price, { perMonth: purpose === "rent" });
};

// Exact digits for the "PKR 7,300,000" line under the headline price
export const exactPKR = (amount) => (amount > 0 ? `PKR ${Number(amount).toLocaleString("en-PK")}` : "");
