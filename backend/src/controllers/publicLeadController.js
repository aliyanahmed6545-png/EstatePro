import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { env } from "../config/env.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { createLead, resolveListing, autoAgentFor, isRecentDuplicate } from "../services/leadService.js";
import { uploadImage, deleteImage, looksLikeImage, leadImageFolder } from "../services/imageService.js";

// The website has no login: the agency comes from the server's configuration, and
// status / assignedAgent / notes are decided by the server, never by the visitor
// (the validators refuse those keys with .strict()).

const THANK_YOU = "Thank you! Our team will contact you soon.";

// Same answer for real and fake (honeypot) submissions, so a bot can't tell it was caught
const thankYou = (res) => res.status(201).json({ success: true, message: THANK_YOU });

// POST /api/public/inquiries
//   { customerName, phone, email?, message?, referenceCode?, preferredVisitDate?, consentGiven: true, website: "" }
export const submitInquiry = asyncHandler(async (req, res) => {
  const { website, referenceCode, projectSlug, ...fields } = req.body;
  if (website) return thankYou(res); // honeypot filled → a bot; save nothing

  const agency = await getCurrentAgency();

  // A listing / unit / project inquiry must point at something PUBLISHED of this agency (Module 9 adds units and projects)
  const target = await resolveListing({ agencyId: agency._id, referenceCode, projectSlug, publishedOnly: true });
  const type = target.inquiryType ?? "general_contact";

  // Double click or repeated spam within 10 minutes → don't create a second lead
  if (await isRecentDuplicate({ agencyId: agency._id, phone: fields.phone, inquiryType: type, ...target.links })) {
    return thankYou(res);
  }

  await createLead({
    agencyId: agency._id,
    data: {
      ...fields,
      inquiryType: type,
      source: "website",
      ...target.links,
      listingSnapshot: target.snapshot,
      assignedAgent: await autoAgentFor(target.assignee, agency._id), // the listing's / unit's agent, if active
    },
  });

  thankYou(res);
});

// Shared by the two website forms that may carry photos (listing request, construction inquiry):
// check the files are real images, upload them, save the lead with the photo list in the nested
// object (detailsKey), and remove the photos again if saving fails (no orphan files in Cloudinary).
const saveLeadWithPhotos = async (req, res, { inquiryType, detailsKey }) => {
  const { website, [detailsKey]: details, ...fields } = req.body;
  if (website) return thankYou(res); // honeypot

  const files = req.files ?? [];
  if (files.some((f) => !looksLikeImage(f.buffer))) throw new AppError("Only real JPG, PNG or WebP photos are allowed", 400);
  if (files.length > 0 && !env.cloudinary.isConfigured) {
    throw new AppError("Photo uploads are not available right now. Please send the form without photos.", 503);
  }

  const agency = await getCurrentAgency();
  if (await isRecentDuplicate({ agencyId: agency._id, phone: fields.phone, inquiryType })) return thankYou(res);

  const uploaded = [];
  try {
    for (const file of files) {
      const result = await uploadImage(file.buffer, leadImageFolder(agency._id));
      uploaded.push({ url: result.secure_url, publicId: result.public_id });
    }
    await createLead({
      agencyId: agency._id,
      // Only these keys reach the database; status / agent / agencyId are set by the server
      data: { ...fields, inquiryType, source: "website", [detailsKey]: { ...details, images: uploaded } },
    });
  } catch (error) {
    await Promise.all(uploaded.map((img) => deleteImage(img.publicId)));
    if (error instanceof AppError) throw error;
    console.error(`${inquiryType} failed:`, error?.message || error);
    throw new AppError("Your request could not be sent. Please try again.", 502);
  }
  thankYou(res);
};

// POST /api/public/listing-requests — "Sell or rent your property"
// JSON body, or multipart with "data" (JSON text) + up to 3 "images"
export const submitListingRequest = asyncHandler((req, res) =>
  saveLeadWithPhotos(req, res, { inquiryType: "property_listing_request", detailsKey: "listingRequestDetails" })
);

// POST /api/public/construction-inquiries — Module 10 "Build my house"
// JSON body, or multipart with "data" (JSON text) + up to 5 "images" (site / plot / reference photos)
export const submitConstructionInquiry = asyncHandler((req, res) =>
  saveLeadWithPhotos(req, res, { inquiryType: "construction_service", detailsKey: "constructionDetails" })
);
