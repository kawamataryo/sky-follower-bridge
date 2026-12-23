import { afterEach, describe, expect, it, vi } from "vitest";
import { MESSAGE_NAMES, TARGET_URLS_REGEX } from "../../lib/constants";
import { XService } from "../xService";

vi.mock("@plasmohq/storage", () => ({
  Storage: class {
    set() {}
  },
}));

const follow = MESSAGE_NAMES.SEARCH_BSKY_USER_ON_FOLLOW_PAGE;
const members = MESSAGE_NAMES.SEARCH_BSKY_USER_ON_LIST_MEMBERS_PAGE;
const block = MESSAGE_NAMES.SEARCH_BSKY_USER_ON_BLOCK_PAGE;

const indexedRow = (handle: string, name: string) => `
  <li data-index="0"><div role="link" data-href="/${handle}">
    <a aria-hidden="true" tabindex="-1" href="/${handle}"></a>
    <a href="/${handle}"><img src="/${handle}.jpg"></a>
    <div><span><a href="/${handle}"><span dir="auto">${name}</span></a>
      <svg aria-label="Verified"></svg></span>
      <span><a href="/${handle}" tabindex="-1">@${handle}</a>Follows you</span>
    </div>
    <button>Following</button>
    <div dir="auto">See alice.bsky.social and <a href="/other">@other</a></div>
  </div></li>`;
const timeline = (rows: string) => `<section><ul>${rows}</ul></section>`;

const legacyRow = (handle: string) => `<div data-testid="UserCell">
  <div data-testid="UserAvatar-Container-${handle}">
    <a href="/${handle}"><img src="/old.jpg"></a>
  </div>
  <a href="/${handle}">Alice</a><a href="/${handle}">@${handle}</a>
  <div>See bsky.app/profile/alice.example</div>
</div>`;

describe("X relationship lists", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.scrollTop = 0;
  });

  it("distinguishes list members from suggestions for the same list", () => {
    const membersUrl = "https://x.com/i/lists/123/members";
    expect(TARGET_URLS_REGEX.LIST.test(membersUrl)).toBe(true);
    expect(TARGET_URLS_REGEX.LIST.test(`${membersUrl}/?lang=ja`)).toBe(true);
    expect(TARGET_URLS_REGEX.LIST.test(`${membersUrl}/suggested`)).toBe(false);
  });

  it.each([
    [follow, "primaryColumn"],
    [members, "cellInnerDiv"],
    [block, "blockedAccounts"],
  ] as const)("reads legacy UserCells for %s", (mode, container) => {
    document.body.innerHTML = `<main><div data-testid="${container}">${legacyRow("Alice_1")}</div></main>`;
    if (mode !== block) {
      document.body.insertAdjacentHTML("beforeend", legacyRow("outside"));
    }
    expect(new XService(mode).getCrawledUsers()).toMatchObject([
      {
        accountName: "Alice_1",
        displayName: "Alice",
        originalAvatar: "/old.jpg",
        bskyHandleInDescription: "alice.example",
      },
    ]);
  });

  it("reads indexed profiles, excluding posts, bio links and sidebar suggestions", () => {
    const profile = indexedRow("Alice_1", "アリス").replace(
      "<a aria-hidden",
      '<a href="/other"><img src="/other.jpg"></a><a aria-hidden',
    );
    const post = indexedRow("bob/status/123", "Post");
    const suggested = timeline(indexedRow("suggested", "Suggested"));
    document.body.innerHTML = `<main>${timeline(profile + post)}<aside>${suggested}</aside></main><aside>${suggested}</aside>`;

    expect(new XService(follow).getCrawledUsers()).toEqual([
      {
        accountName: "Alice_1",
        accountNameRemoveUnderscore: "Alice1",
        accountNameReplaceUnderscore: "Alice-1",
        displayName: "アリス",
        originalAvatar: "/Alice_1.jpg",
        originalAvatarDataUrl: "",
        originalProfileLink: "https://x.com/Alice_1",
        bskyHandleInDescription: "alice.bsky.social",
      },
    ]);
  });

  it("keeps accounts with an image-only name and ignores self-links in the bio", () => {
    const old = legacyRow("emoji").replace(">Alice<", '><img alt="🌊"><');
    const current = indexedRow("Bob", "").replace(
      '<a href="/other">@other</a>',
      '<a href="/Bob">my profile</a>',
    );
    document.body.innerHTML = `<main><div data-testid="primaryColumn">${old}</div>${timeline(current)}</main>`;
    expect(new XService(follow).getCrawledUsers()).toMatchObject([
      { accountName: "emoji", displayName: "" },
      { accountName: "Bob", displayName: "" },
    ]);
  });

  it("reads a Bluesky handle at the start of a bio without HTML whitespace", () => {
    const row = indexedRow("alice", "Alice")
      .replace("See alice.bsky.social", "different.bsky.social")
      .replace(/>\s+</g, "><");
    document.body.innerHTML = `<main>${timeline(row)}</main>`;
    expect(new XService(follow).getCrawledUsers()).toMatchObject([
      { bskyHandleInDescription: "different.bsky.social" },
    ]);
  });

  it("does not require a second text link to identify the display name", () => {
    const complete = indexedRow("Alice", "@Alice");
    const unlinkedHandle = indexedRow("Bob", "ボブ")
      .replace('<a href="/Bob" tabindex="-1">@Bob</a>', "<span>@Bob</span>")
      .replace('<img src="/Bob.jpg"', '<img alt="@Bob" src="/Bob.jpg"');
    document.body.innerHTML = `<main>${timeline(complete + unlinkedHandle)}</main>`;
    expect(new XService(follow).getCrawledUsers()).toMatchObject([
      { accountName: "Alice", displayName: "@Alice" },
      { accountName: "Bob", displayName: "ボブ" },
    ]);
  });

  it("retries incomplete rows, handles recycled nodes and deduplicates profiles", () => {
    document.body.innerHTML = `<main>${timeline(indexedRow("Alice", "Alice"))}</main>`;
    const service = new XService(follow);
    const row = document.querySelector("[data-href]");
    const content = row.innerHTML;
    row.replaceChildren();
    expect(service.getCrawledUsers()).toEqual([]);
    row.innerHTML = content;
    expect(service.getCrawledUsers().map((u) => u.accountName)).toEqual([
      "Alice",
    ]);
    row.setAttribute("data-href", "/Bob");
    row.innerHTML = row.innerHTML.replaceAll("Alice", "Bob");
    row.parentElement.insertAdjacentHTML(
      "afterend",
      indexedRow("ALICE", "Alice"),
    );
    expect(service.getCrawledUsers().map((u) => u.accountName)).toEqual([
      "Bob",
    ]);
    expect(service.getCrawledUsers()).toEqual([]);
  });

  it("finds profiles after unrelated sections and ignores hidden or secondary lists", () => {
    const other = timeline(indexedRow("other", "Other"));
    document.body.innerHTML = `
      <main>
        ${timeline(indexedRow("bob/status/1", "Post"))}
        <aside>${other}</aside>
        <div role="complementary">${other}</div>
        <article>${other}</article>
        ${timeline(indexedRow("shown", "Shown"))}
      </main>
      <div role="dialog" aria-hidden="true">${other}</div>
      <div style="display:none"><div role="dialog">${other}</div></div>
      <div role="dialog" style="visibility:hidden">${other}</div>`;
    for (const mode of [follow, members, block]) {
      expect(new XService(mode).getCrawledUsers()).toMatchObject([
        { accountName: "shown" },
      ]);
    }
  });

  it.each([
    members,
    block,
  ])("reads indexed profiles in the active list for %s", (mode) => {
    document.body.innerHTML = `<main>${timeline(indexedRow("page", "Page"))}</main>`;
    expect(
      new XService(mode).getCrawledUsers().map((u) => u.accountName),
    ).toEqual(["page"]);
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div role="dialog">${timeline(indexedRow("dialog", "Dialog"))}</div>`,
    );
    expect(
      new XService(mode).getCrawledUsers().map((u) => u.accountName),
    ).toEqual(["dialog"]);
  });

  it("uses the legacy list viewport and scrolls the page for the indexed list", () => {
    const service = new XService(members);
    document.body.innerHTML = "<main></main>";
    expect(service.getScrollTarget()).toBeNull();
    document.querySelector("main").innerHTML = timeline(
      indexedRow("alice", "Alice"),
    );
    expect(service.getScrollTarget()).toBe(document.documentElement);
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div data-viewportview="true"></div>',
    );
    expect(service.getScrollTarget()).toBe(
      document.querySelector("[data-viewportview]"),
    );
  });

  it("waits for the first readable profile before scrolling a loading list", async () => {
    document.body.innerHTML = "<main><section><ul></ul></section></main>";
    const page = document.documentElement;
    vi.spyOn(page, "scrollHeight", "get").mockReturnValue(300);
    vi.spyOn(page, "clientHeight", "get").mockReturnValue(100);
    const service = new XService(follow);
    expect(service.getCrawledUsers()).toEqual([]);
    await service.scrollToBottom();
    expect(page.scrollTop).toBe(0);
    expect(service.checkEnd()).toBe(true);
    document.querySelector("ul").innerHTML = indexedRow("first", "First");
    expect(service.checkEnd()).toBe(false);
    expect(service.getCrawledUsers()).toMatchObject([{ accountName: "first" }]);
  });

  it("starts a fresh indexed scan at the top and resumes at the current position", async () => {
    document.body.innerHTML = `<main>${timeline(indexedRow("middle", "Middle"))}</main>`;
    const page = document.documentElement;
    vi.spyOn(page, "scrollHeight", "get").mockReturnValue(300);
    vi.spyOn(page, "clientHeight", "get").mockReturnValue(100);
    page.scrollTop = 100;
    const fresh = new XService(follow);
    expect(fresh.getCrawledUsers()).toEqual([]);
    await fresh.scrollToBottom();
    expect(page.scrollTop).toBe(0);
    document.querySelector("ul").innerHTML = indexedRow("first", "First");
    expect(fresh.getCrawledUsers()).toMatchObject([{ accountName: "first" }]);
    await fresh.scrollToBottom();
    document.querySelector("ul").innerHTML = indexedRow("middle", "Middle");
    const resumed = new XService(follow, "current");
    expect(resumed.getCrawledUsers()).toMatchObject([
      { accountName: "middle" },
    ]);
    expect(page.scrollTop).toBe(100);
  });

  it("advances at most one screen in an indexed list with three screens", async () => {
    document.body.innerHTML = `<main>${timeline(indexedRow("Alice", "Alice"))}</main>`;
    const page = document.documentElement;
    vi.spyOn(page, "scrollHeight", "get").mockReturnValue(300);
    vi.spyOn(page, "clientHeight", "get").mockReturnValue(100);

    const service = new XService(follow);
    service.getCrawledUsers();
    await service.scrollToBottom();
    expect(page.scrollTop).toBeGreaterThan(0);
    expect(page.scrollTop).toBeLessThanOrEqual(100);
  });

  it("finishes after reading the last recycled account at a fixed scroll height", () => {
    document.body.innerHTML = `<main>${timeline(indexedRow("Alice", "Alice") + indexedRow("Bob", "Bob"))}</main>`;
    const page = document.documentElement;
    vi.spyOn(page, "scrollHeight", "get").mockReturnValue(200);
    vi.spyOn(page, "clientHeight", "get").mockReturnValue(100);
    const service = new XService(follow);
    expect(service.getCrawledUsers().map((user) => user.accountName)).toEqual([
      "Alice",
      "Bob",
    ]);

    page.scrollTop = 100;
    const recycled = document.querySelector("[data-href]");
    recycled.innerHTML = recycled.innerHTML.replaceAll("Alice", "Charlie");
    recycled.setAttribute("data-href", "/Charlie");
    document
      .querySelector("ul")
      .insertAdjacentHTML(
        "beforeend",
        indexedRow("ALICE", "Alice") +
          indexedRow("bob/status/1", "Post") +
          '<li data-index="3"><div role="link" data-href="/loading"></div></li>',
      );
    expect(service.checkEnd()).toBe(false);
    expect(service.checkEnd()).toBe(false);
    expect(service.getCrawledUsers().map((user) => user.accountName)).toEqual([
      "Charlie",
    ]);
    expect(service.checkEnd()).toBe(true);
  });

  it("recognizes the bottom when the browser rounds scroll dimensions", () => {
    document.body.innerHTML = `<main>${timeline(indexedRow("Alice", "Alice"))}</main>`;
    const page = document.documentElement;
    vi.spyOn(page, "scrollHeight", "get").mockReturnValue(931);
    vi.spyOn(page, "clientHeight", "get").mockReturnValue(215);
    const service = new XService(follow);
    service.getCrawledUsers();
    page.scrollTop = 700;
    expect(service.checkEnd()).toBe(false);
    page.scrollTop = 715;
    expect(service.checkEnd()).toBe(true);
  });

  it("scrolls the nearest list viewport in the block settings dialog", async () => {
    document.body.innerHTML = `<main>${timeline(indexedRow("page", "Page"))}</main>
      <div role="dialog" style="overflow-y: auto"><div id="blocked" style="overflow-y: auto">
        ${timeline(indexedRow("blocked", "Blocked"))}</div></div>`;
    const viewport = document.getElementById("blocked");
    const dialog = viewport.parentElement;
    for (const element of [document.documentElement, dialog, viewport]) {
      vi.spyOn(element, "scrollHeight", "get").mockReturnValue(300);
      vi.spyOn(element, "clientHeight", "get").mockReturnValue(100);
    }
    const service = new XService(block);
    expect(service.getCrawledUsers()).toMatchObject([
      { accountName: "blocked" },
    ]);
    await service.scrollToBottom();
    expect(viewport.scrollTop).toBeGreaterThan(0);
    expect(dialog.scrollTop).toBe(0);
    expect(document.documentElement.scrollTop).toBe(0);
    viewport.scrollTop = 200;
    expect(service.checkEnd()).toBe(true);
  });
});
