import { coverImage, thumbnailUrl } from "../../utils/property.js";

// Small cover photo for list tables (properties and plots)
export default function ListingThumbnail({ property }) {
  const cover = coverImage(property);
  return cover ? (
    <img
      src={thumbnailUrl(cover.url)}
      alt=""
      loading="lazy"
      className="h-[54px] w-[72px] shrink-0 rounded-md bg-photo object-cover"
    />
  ) : (
    <span className="flex h-[54px] w-[72px] shrink-0 items-center justify-center rounded-md bg-photo text-[11px] text-muted">
      No photo
    </span>
  );
}
