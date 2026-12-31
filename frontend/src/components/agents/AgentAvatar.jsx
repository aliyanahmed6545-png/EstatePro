import { initial } from "../../utils/format.js";
import { avatarUrl } from "../../utils/agent.js";

const SIZES = { sm: "size-10 text-sm", md: "size-14 text-lg", lg: "size-24 text-3xl" };
const PIXELS = { sm: 80, md: 112, lg: 192 };

// Round profile photo, or the first letter of the name when there is no photo
export default function AgentAvatar({ user, size = "sm" }) {
  return user?.avatar?.url ? (
    <img
      src={avatarUrl(user.avatar.url, PIXELS[size])}
      alt=""
      loading="lazy"
      className={`${SIZES[size]} shrink-0 rounded-full bg-photo object-cover`}
    />
  ) : (
    <span aria-hidden="true" className={`${SIZES[size]} flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-bold text-white`}>
      {initial(user?.name)}
    </span>
  );
}
