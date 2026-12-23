import { Storage } from "@plasmohq/storage";
import type { CrawledUserInfo, IService, MessageName } from "~types";
import { BSKY_DOMAIN, MESSAGE_NAMES, STORAGE_KEYS } from "../lib/constants";
import { scrapeListNameFromPage } from "../lib/domHelpers";

const USER_CELL_SELECTOR_MAP = {
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_FOLLOW_PAGE]:
    '[data-testid="primaryColumn"] [data-testid="UserCell"]',
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_LIST_MEMBERS_PAGE]:
    '[data-testid="cellInnerDiv"] [data-testid="UserCell"]',
  [MESSAGE_NAMES.SEARCH_BSKY_USER_ON_BLOCK_PAGE]: '[data-testid="UserCell"]',
};
const INDEXED_ROW_SELECTOR = 'li[data-index] > div[role="link"][data-href]';
const LIST_PAGE_SCROLL_TARGET_SELECTOR = 'div[data-viewportview="true"]';

function isVisibleRow(row: Element) {
  for (let node = row; node; node = node.parentElement) {
    const { display, visibility } = getComputedStyle(node);
    if (display === "none" || visibility === "hidden") return false;
  }
  return true;
}

function readProfile(row: Element) {
  const indexedPath = row.getAttribute("data-href");
  const path = indexedPath ?? row.querySelector("a")?.getAttribute("href");
  const accountName = path?.match(/^\/([a-z0-9_]{1,15})$/i)?.[1] ?? "";
  if (indexedPath === null) {
    return {
      accountName,
      displayName: row.querySelectorAll("a")[1]?.textContent.trim() ?? "",
      originalAvatar:
        row
          .querySelector('[data-testid^="UserAvatar-Container"] img')
          ?.getAttribute("src") ?? "",
    };
  }

  const profileLink = `a[href="/${accountName}" i]`;
  const avatar = row.querySelector(`${profileLink} img`);
  const links = Array.from(row.querySelectorAll(profileLink));
  const handle = `@${accountName.toLowerCase()}`;
  const hasProfile =
    avatar ||
    links.some((link) => link.textContent.trim().toLowerCase() === handle);
  const name = links.find(
    (link) =>
      link.getAttribute("aria-hidden") !== "true" &&
      link.getAttribute("tabindex") !== "-1" &&
      !link.contains(avatar),
  );
  return {
    accountName: hasProfile ? accountName : "",
    displayName: name?.textContent.trim() ?? "",
    originalAvatar: avatar?.getAttribute("src") ?? "",
  };
}

export class XService implements IService {
  messageName: MessageName;
  private readonly crawledProfiles = new Set<string>();

  constructor(
    messageName: MessageName,
    private readonly startAt: "top" | "current" = "top",
  ) {
    // Set the list name in the storage if it's a list members page
    if (messageName === MESSAGE_NAMES.SEARCH_BSKY_USER_ON_LIST_MEMBERS_PAGE) {
      const listName = scrapeListNameFromPage();
      new Storage({
        area: "local",
      }).set(STORAGE_KEYS.LIST_NAME, listName);
    }
    this.messageName = messageName;
  }

  // X determines the target page based on the URL on the popup side, so it always returns true
  isTargetPage(): [boolean, string] {
    return [true, ""];
  }

  async processExtractedData(user: CrawledUserInfo): Promise<CrawledUserInfo> {
    const avatarUrl = user.originalAvatar;
    if (avatarUrl) {
      try {
        const response = await fetch(avatarUrl);
        const blob = await response.blob();
        const reader = new FileReader();
        const base64Url = await new Promise<string>((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        user.originalAvatarDataUrl = base64Url;
      } catch (error) {
        console.error("Failed to convert avatar to base64:", error);
      }
    }
    return user;
  }

  extractUserData(userCell: Element): CrawledUserInfo {
    const { accountName, displayName, originalAvatar } = readProfile(userCell);
    const accountNameRemoveUnderscore = accountName.replaceAll("_", "");
    const accountNameReplaceUnderscore = accountName.replaceAll("_", "-");
    const description =
      userCell instanceof HTMLElement
        ? userCell.innerText
        : userCell.textContent;
    const bskyHandleInDescription =
      description?.match(new RegExp(`([^/\\s]+\\.${BSKY_DOMAIN})`))?.[1] ??
      description
        ?.match(/bsky\.app\/profile\/([^/\s]+)…?/)?.[1]
        ?.replace("…", "") ??
      "";
    return {
      accountName,
      displayName,
      accountNameRemoveUnderscore,
      accountNameReplaceUnderscore,
      bskyHandleInDescription,
      originalAvatar,
      originalAvatarDataUrl: "",
      originalProfileLink: `https://x.com/${accountName}`,
    };
  }

  private getUserRows() {
    const legacy = USER_CELL_SELECTOR_MAP[this.messageName];
    const rows = Array.from(
      document.querySelectorAll(
        `${legacy}, main ${INDEXED_ROW_SELECTOR}, [role="dialog"] ${INDEXED_ROW_SELECTOR}`,
      ),
    ).filter(
      (row) =>
        !row.closest(
          'aside, article, [role="complementary"], [hidden], [aria-hidden="true"], [inert]',
        ) && isVisibleRow(row),
    );
    if (this.messageName === MESSAGE_NAMES.SEARCH_BSKY_USER_ON_FOLLOW_PAGE) {
      return rows.filter((row) => !row.closest('[role="dialog"]'));
    }
    const dialogRows = rows.filter((row) => row.closest('[role="dialog"]'));
    return dialogRows.length ? dialogRows : rows;
  }

  getCrawledUsers(): CrawledUserInfo[] {
    const rows = this.getUserRows();
    if (!this.crawledProfiles.size && this.startAt === "top") {
      const first = this.getIndexedRow(rows);
      const target = first && this.getScrollTarget(first);
      if (target?.scrollTop > 0) {
        target.scrollTop = 0;
        return [];
      }
    }

    const users: CrawledUserInfo[] = [];
    for (const row of rows) {
      const user = this.extractUserData(row);
      const key = user.accountName.toLowerCase();
      if (key && !this.crawledProfiles.has(key)) {
        this.crawledProfiles.add(key);
        users.push(user);
      }
    }
    return users;
  }

  private getIndexedRow(rows = this.getUserRows()) {
    return rows.find((row) => row.matches(INDEXED_ROW_SELECTOR)) ?? null;
  }

  getScrollTarget(indexedRow = this.getIndexedRow()) {
    const dialog = indexedRow?.closest('[role="dialog"]');
    if (dialog) {
      for (
        let parent = indexedRow.parentElement;
        parent && parent !== dialog.parentElement;
        parent = parent.parentElement
      ) {
        if (
          parent.scrollHeight > parent.clientHeight &&
          ["auto", "scroll"].includes(getComputedStyle(parent).overflowY)
        ) {
          return parent;
        }
      }
      return null;
    }

    if (
      this.messageName !== MESSAGE_NAMES.SEARCH_BSKY_USER_ON_LIST_MEMBERS_PAGE
    ) {
      return document.documentElement;
    }
    const viewport = document.querySelector<HTMLElement>(
      LIST_PAGE_SCROLL_TARGET_SELECTOR,
    );
    if (viewport) return viewport;
    return indexedRow ? document.documentElement : null;
  }

  async scrollToBottom(): Promise<void> {
    const rows = this.getUserRows();
    if (!this.crawledProfiles.size || !rows.length) return;
    const indexedRow = this.getIndexedRow(rows);
    const scrollTarget = this.getScrollTarget(indexedRow);
    if (!scrollTarget) {
      return;
    }

    scrollTarget.scrollTop +=
      indexedRow && scrollTarget.clientHeight > 0
        ? scrollTarget.clientHeight
        : scrollTarget.scrollHeight;
  }

  checkEnd(): boolean {
    const rows = this.getUserRows();
    if (!rows.length) return true;
    const scrollTarget = this.getScrollTarget(this.getIndexedRow(rows));
    if (this.crawledProfiles.size && scrollTarget) {
      const { scrollHeight, clientHeight, scrollTop } = scrollTarget;
      if (scrollHeight - clientHeight - scrollTop > 1) return false;
    }
    return !rows.some((row) => {
      const key = readProfile(row).accountName.toLowerCase();
      return key && !this.crawledProfiles.has(key);
    });
  }
}
