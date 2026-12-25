export const MESSAGE_NAMES = {
  SEARCH_BSKY_USER_ON_FOLLOW_PAGE: "search_bsky_user_on_follow_page",
  SEARCH_BSKY_USER_ON_LIST_MEMBERS_PAGE:
    "search_bsky_user_on_list_members_page",
  SEARCH_BSKY_USER_ON_BLOCK_PAGE: "search_bsky_user_on_block_page",
  SEARCH_BSKY_USER_ON_THREADS_PAGE: "search_bsky_user_on_threads_page",
  SEARCH_BSKY_USER_ON_INSTAGRAM_PAGE: "search_bsky_user_on_instagram_page",
  SEARCH_BSKY_USER_ON_TIKTOK_PAGE: "search_bsky_user_on_tiktok_page",
  SEARCH_BSKY_USER_ON_FACEBOOK_PAGE: "search_bsky_user_on_facebook_page",
} as const;

export const ACTION_MODE = {
  FOLLOW: "follow",
  BLOCK: "block",
  IMPORT_LIST: "import_list",
};

export const MESSAGE_NAME_TO_ACTION_MODE_MAP = {
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_FOLLOW_PAGE]: ACTION_MODE.FOLLOW,
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_LIST_MEMBERS_PAGE]:
    ACTION_MODE.IMPORT_LIST,
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_BLOCK_PAGE]: ACTION_MODE.BLOCK,
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_THREADS_PAGE]: ACTION_MODE.FOLLOW,
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_INSTAGRAM_PAGE]: ACTION_MODE.FOLLOW,
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_TIKTOK_PAGE]: ACTION_MODE.FOLLOW,
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_FACEBOOK_PAGE]: ACTION_MODE.FOLLOW,
};

const STORAGE_PREFIX = "sky_follower_bridge_storage";
export const STORAGE_KEYS = {
  BSKY_USER_ID: `${STORAGE_PREFIX}_bsky_user_id`,
  BSKY_CLIENT_SESSION: `${STORAGE_PREFIX}_bsky_client_session`,
  BSKY_OAUTH_SUB: `${STORAGE_PREFIX}_bsky_oauth_sub`,
  BSKY_MESSAGE_NAME: `${STORAGE_PREFIX}_bsky_message_name`,
  DETECTED_BSKY_USERS: `${STORAGE_PREFIX}_detected_bsky_users`,
  LIST_NAME: `${STORAGE_PREFIX}_list_name`,
  RENDER_KEY: `${STORAGE_PREFIX}_render_key`,
  DONATION_CARD_USER_CLOSED: `${STORAGE_PREFIX}_donation_card_user_closed`,
} as const;

export const TARGET_URLS_REGEX = {
  FOLLOW: /https:\/\/(twitter|x)\.com\/[^/]+\/(verified_follow|follow)/,
  LIST: /^https:\/\/(twitter|x)\.com\/[^/?#]+\/lists\/[^/?#]+\/members\/?(?:[?#].*)?$/,
  BLOCK: /^https:\/\/(twitter|x)\.com\/settings\/blocked/,
  THREADS: /^https:\/\/www\.threads\.(net|com)/,
  INSTAGRAM:
    /^https:\/\/www\.instagram\.com\/(?!accounts(?:[/?#]|$)|explore(?:[/?#]|$)|direct(?:[/?#]|$)|reels?(?:[/?#]|$)|p(?:[/?#]|$))[^/?#]+(?:\/(?:followers|following))?\/?(?:[?#].*)?$/,
  TIKTOK: /^https:\/\/www\.tiktok\.com/,
  FACEBOOK: /^https:\/\/www\.facebook\.com\/friends\/list/,
} as const;

export const MESSAGE_TYPE = {
  ERROR: "error",
  SUCCESS: "success",
} as const;

export const VIEWER_STATE = {
  BLOCKING: "blocking",
  FOLLOWING: "following",
} as const;

export const BSKY_USER_MATCH_TYPE = {
  HANDLE: "handle",
  DISPLAY_NAME: "display_name",
  DESCRIPTION: "description",
  NONE: "none",
} as const;

export const FILTER_TYPE = {
  HANDLE: "handle",
  DISPLAY_NAME: "display_name",
  DESCRIPTION: "description",
  FOLLOWING: "following",
  AVATAR_NOT_SIMILAR: "avatar_not_similar",
} as const;

export const MAX_RELOAD_COUNT = 1;

export const FILTER_TYPE_LABEL_AND_COLOR = {
  [FILTER_TYPE.HANDLE]: {
    label: chrome.i18n.getMessage("same_handle_name"),
    color: "info",
  },
  [FILTER_TYPE.DISPLAY_NAME]: {
    label: chrome.i18n.getMessage("same_display_name"),
    color: "warning",
  },
  [FILTER_TYPE.DESCRIPTION]: {
    label: chrome.i18n.getMessage("included_handle_in_description"),
    color: "secondary",
  },
  [FILTER_TYPE.FOLLOWING]: {
    label: chrome.i18n.getMessage("followed_users"),
    color: "success",
  },
  [FILTER_TYPE.AVATAR_NOT_SIMILAR]: {
    label: chrome.i18n.getMessage("filter_type_avatar_not_similar"),
    color: "danger",
  },
};

export const DOCUMENT_LINK = {
  OTHER_ERROR: "https://www.sky-follower-bridge.dev/troubleshooting.html",
  LOGIN_ERROR:
    "https://www.sky-follower-bridge.dev/troubleshooting.html#login-issues",
  TWO_FACTOR_AUTHENTICATION:
    "https://www.sky-follower-bridge.dev/troubleshooting.html#two-factor-authentication-required",
  RATE_LIMIT_ERROR:
    "https://www.sky-follower-bridge.dev/troubleshooting.html#rate-limit-errors",
  PAGE_ERROR:
    "https://www.sky-follower-bridge.dev/troubleshooting.html#page-errors",
} as const;

export const BSKY_DOMAIN =
  process.env.PLASMO_PUBLIC_BSKY_DOMAIN || "bsky.social";

export const BSKY_OAUTH_CLIENT_ID =
  process.env.PLASMO_PUBLIC_BSKY_OAUTH_CLIENT_ID ||
  "https://server.sky-follower-bridge.dev/oauth/client-metadata.json";

export const BSKY_OAUTH_REDIRECT_URI =
  process.env.PLASMO_PUBLIC_BSKY_OAUTH_REDIRECT_URI ||
  "https://server.sky-follower-bridge.dev/oauth/callback";

export const BSKY_OAUTH_SCOPE =
  process.env.PLASMO_PUBLIC_BSKY_OAUTH_SCOPE || "atproto transition:generic";

export const BSKY_OAUTH_HANDLE_RESOLVER =
  process.env.PLASMO_PUBLIC_BSKY_OAUTH_HANDLE_RESOLVER ||
  `https://${BSKY_DOMAIN}`;

export const BSKY_PROFILE_LABEL = {
  IMPERSONATION: "impersonation",
} as const;

export const DEFAULT_LIST_NAME = "Imported List from X";

export const SERVICE_TYPE = {
  X: "x",
  THREADS: "threads",
  INSTAGRAM: "instagram",
  TIKTOK: "tiktok",
  FACEBOOK: "facebook",
} as const;

export const AVATAR_SIMILARITY_SCORE_THRESHOLD = 0.6;

export const AUTH_FACTOR_TOKEN_REQUIRED = "AuthFactorTokenRequired";

export const AUTH_FACTOR_TOKEN_REQUIRED_ERROR_MESSAGE =
  "AuthFactorTokenRequiredError";

export const INVALID_IDENTIFIER_OR_PASSWORD_ERROR_MESSAGE =
  "Invalid identifier or password";
