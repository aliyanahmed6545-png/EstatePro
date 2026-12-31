// Same rules as backend/src/utils/phone.js: any Pakistani format → "923001234567"
export const normalizePhone = (input) => {
  if (input === undefined || input === null) return null;

  let digits = String(input).replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(2);
  if (digits.startsWith("92")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);

  if (!/^\d{9,10}$/.test(digits)) return null;
  return `92${digits}`;
};

// Stored "923001234567" → shown as "0300 1234567" (how people in Pakistan write it)
export const formatPhone = (stored) => {
  if (!stored) return "";
  const local = `0${String(stored).replace(/^92/, "")}`;
  return local.length === 11 ? `${local.slice(0, 4)} ${local.slice(4)}` : local;
};
