// Module 1 — building the three contact links. Numbers come from Settings, stored as "923001234567".

// WhatsApp click-to-chat: https://wa.me/<country code + number, digits only>?text=<URL-encoded message>
// encodeURIComponent turns spaces into %20, "&" into %26, line breaks into %0A … so the message arrives intact.
// Opening this link does NOT create a lead: the chat happens in WhatsApp, staff may record it by hand.
export const whatsappLink = (number, message = "") => {
  const digits = String(number ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
};

// tel: link — the "+" makes it work from any country
export const telLink = (number) => {
  const digits = String(number ?? "").replace(/\D/g, "");
  return digits ? `tel:+${digits}` : null;
};

// "Hi, I'm interested in EP-1042, 5 Marla house in Taxila Gardens (PKR 73 Lakh). Please share details or arrange a visit."
// The price is left out when it is "on request".
export const listingMessage = ({ referenceCode, name, place, priceText }) => {
  const what = [referenceCode, name].filter(Boolean).join(", ");
  const where = place ? ` in ${place}` : "";
  const price = priceText && priceText !== "Price on request" ? ` (${priceText})` : "";
  return `Hi, I'm interested in ${what}${where}${price}. Please share details or arrange a visit.`;
};

// "923001234567" → "0300 1234567"
export const displayPhone = (stored) => {
  if (!stored) return "";
  const local = `0${String(stored).replace(/^92/, "")}`;
  return local.length === 11 ? `${local.slice(0, 4)} ${local.slice(4)}` : local;
};
