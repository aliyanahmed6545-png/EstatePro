// Pakistani phone numbers are typed in many ways: "0300-1234567", "+92 300 1234567",
// "3001234567", "051 1234567". We store ONE format, country code first, digits only:
// "923001234567". The same format is used later to match repeat customers (Module 6)
// and to build WhatsApp links (wa.me/923001234567).
export const normalizePhone = (input) => {
  if (input === undefined || input === null) return null;

  let digits = String(input).replace(/\D/g, ""); // keep digits only

  if (digits.startsWith("0092")) digits = digits.slice(2); // 0092 300... → 92300...
  if (digits.startsWith("92")) digits = digits.slice(2); // 92300... → 300...
  if (digits.startsWith("0")) digits = digits.slice(1); // 0300... → 300...

  // Mobile: 3XX XXXXXXX (10 digits). Landline: area code + number (9–10 digits).
  if (!/^\d{9,10}$/.test(digits)) return null;

  return `92${digits}`;
};
