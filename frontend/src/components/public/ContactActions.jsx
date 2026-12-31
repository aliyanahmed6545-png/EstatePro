import { useState } from "react";
import useBrand from "../../hooks/useBrand.js";
import Modal from "../ui/Modal.jsx";
import InquiryForm from "./InquiryForm.jsx";
import { btn, WhatsAppIcon, PhoneIcon } from "./PublicUI.jsx";
import { whatsappLink, telLink } from "../../utils/contact.js";

// THE three contact options used on every detail page, the Construction page and the Contact page.
//
//   <ContactActions
//     whatsappMessage="Hi, I'm interested in EP-1042, …"     ← pre-filled WhatsApp text
//     inquiry={{ target: { referenceCode: "EP-1042" }, title: "Ask about EP-1042", defaultMessage: "…" }}
//     onInquiry={() => …}                                     ← optional: scroll to an inline form instead of a pop-up
//   />
//
// 1. WhatsApp   → https://wa.me/<agency WhatsApp from Settings>?text=… (opens WhatsApp; NO lead is created)
// 2. Send inquiry → a form in a pop-up; on submit the server saves a Lead
// 3. Call now   → tel:+<agency phone from Settings>
// If Settings has no WhatsApp / phone yet, that button is simply not shown.
export default function ContactActions({ whatsappMessage, inquiry, onInquiry, stacked = false, dark = false, testId = "contact-actions" }) {
  const { whatsappNumber, phone } = useBrand();
  const [open, setOpen] = useState(false);
  const wa = whatsappLink(whatsappNumber, whatsappMessage);
  const tel = telLink(phone);

  return (
    <>
      <div className={`flex gap-3 ${stacked ? "flex-col" : "flex-wrap"}`} data-testid={testId}>
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className={btn.whatsapp} data-testid="whatsapp-link">
            <WhatsAppIcon /> WhatsApp
          </a>
        )}
        {(inquiry || onInquiry) && (
          <button type="button" onClick={onInquiry ?? (() => setOpen(true))} className={`${dark ? btn.brass : btn.primary} cursor-pointer`}>
            Send inquiry
          </button>
        )}
        {tel && (
          <a href={tel} className={dark ? btn.ghostDark : btn.outline} data-testid="call-link">
            <PhoneIcon /> Call now
          </a>
        )}
      </div>
      {inquiry && !onInquiry && (
        <Modal open={open} title={inquiry.title ?? "Send an inquiry"} onClose={() => setOpen(false)}>
          {open && <InquiryForm target={inquiry.target} defaultMessage={inquiry.defaultMessage} showVisitDate={inquiry.showVisitDate ?? true} requireMessage={inquiry.requireMessage} idPrefix="modal" />}
        </Modal>
      )}
    </>
  );
}
