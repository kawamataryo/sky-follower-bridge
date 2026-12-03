import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";

const {
  mockAgentGetProfile,
  mockRestoreOAuthSession,
  mockResumeSession,
  mockLogin,
  atpAgentOptions,
} = vi.hoisted(() => ({
  mockAgentGetProfile: vi.fn(),
  mockRestoreOAuthSession: vi.fn(),
  mockResumeSession: vi.fn(),
  mockLogin: vi.fn(),
  atpAgentOptions: [] as Array<{
    service: string;
    persistSession?: (event: string, session: unknown) => Promise<void>;
  }>,
}));

vi.mock("@atproto/api", () => {
  class MockAtpAgent {
    session = {};
    pdsUrl = "https://pds.example";
    resumeSession = mockResumeSession;
    login = mockLogin;

    constructor(options: (typeof atpAgentOptions)[number]) {
      atpAgentOptions.push(options);
    }
  }

  return {
    Agent: function MockAgent() {
      return {
        getProfile: mockAgentGetProfile,
        session: {},
        pdsUrl: "https://pds.example",
      };
    },
    AtpAgent: MockAtpAgent,
    AtUri: class MockAtUri {},
  };
});

vi.mock("../bskyOAuthClient", () => ({
  restoreOAuthSession: mockRestoreOAuthSession,
}));

import type { AppPasswordSessionData } from "~types";
import { BskyClient, clearBskyClientCache } from "../bskyClient";
import { STORAGE_KEYS } from "../constants";

const SERVICE = "https://bsky.social";

const makeAtpSession = (did: string, refreshJwt: string) => ({
  did,
  handle: "alice.bsky.social",
  accessJwt: `access-${refreshJwt}`,
  refreshJwt,
  active: true,
});

const makeAppPasswordSession = (
  did: string,
  refreshJwt: string,
): AppPasswordSessionData => ({
  authMethod: "app-password",
  service: SERVICE,
  session: JSON.stringify(makeAtpSession(did, refreshJwt)),
});

const mockStoredSession = (session: unknown) => {
  (chrome.storage.local.get as Mock).mockResolvedValue(
    session === undefined
      ? {}
      : { [STORAGE_KEYS.BSKY_CLIENT_SESSION]: session },
  );
};

describe("BskyClient", () => {
  beforeEach(() => {
    clearBskyClientCache();
    mockAgentGetProfile.mockReset();
    mockRestoreOAuthSession.mockReset();
    mockResumeSession.mockReset();
    mockLogin.mockReset();
    atpAgentOptions.length = 0;
    vi.mocked(chrome.storage.local.get).mockReset();
    vi.mocked(chrome.storage.local.set).mockReset();
  });

  describe("app password sessions", () => {
    it("writes refreshed tokens back to storage", async () => {
      const stored = makeAppPasswordSession("did:plc:alice", "refresh-1");
      mockStoredSession(stored);

      await BskyClient.createAgentFromSession(stored);
      const { persistSession } = atpAgentOptions[0];
      await persistSession(
        "update",
        makeAtpSession("did:plc:alice", "refresh-2"),
      );

      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        [STORAGE_KEYS.BSKY_CLIENT_SESSION]: makeAppPasswordSession(
          "did:plc:alice",
          "refresh-2",
        ),
      });
    });

    it("does not write tokens after logout or an account switch", async () => {
      const stored = makeAppPasswordSession("did:plc:alice", "refresh-1");
      mockStoredSession(stored);
      await BskyClient.createAgentFromSession(stored);
      const { persistSession } = atpAgentOptions[0];

      for (const current of [
        undefined,
        { authMethod: "oauth", sub: "did:plc:alice" },
        makeAppPasswordSession("did:plc:bob", "refresh-9"),
      ]) {
        mockStoredSession(current);
        await persistSession(
          "update",
          makeAtpSession("did:plc:alice", "refresh-2"),
        );
      }

      expect(chrome.storage.local.set).not.toHaveBeenCalled();
    });

    it.each([
      ["logout", () => clearBskyClientCache()],
      [
        "a new login",
        async () => {
          mockLogin.mockResolvedValue({
            data: { did: "did:plc:bob", handle: "bob.bsky.social" },
          });
          await BskyClient.createAgent({
            identifier: "bob.bsky.social",
            password: "app-password",
            service: SERVICE,
          });
        },
      ],
    ])("does not write tokens when %s happens while the storage read is pending", async (_name, authChange) => {
      const stored = makeAppPasswordSession("did:plc:alice", "refresh-1");
      mockStoredSession(stored);
      await BskyClient.createAgentFromSession(stored);
      const { persistSession } = atpAgentOptions[0];

      // Hold the persister's storage read open, still showing alice's session.
      let finishRead: (value: unknown) => void;
      (chrome.storage.local.get as Mock).mockReturnValueOnce(
        new Promise((resolve) => {
          finishRead = resolve;
        }),
      );
      const persisting = persistSession(
        "update",
        makeAtpSession("did:plc:alice", "refresh-2"),
      );

      await authChange();
      finishRead({ [STORAGE_KEYS.BSKY_CLIENT_SESSION]: stored });
      await persisting;

      expect(chrome.storage.local.set).not.toHaveBeenCalled();
    });

    it("keeps writing tokens for the existing session after a failed login", async () => {
      const stored = makeAppPasswordSession("did:plc:alice", "refresh-1");
      mockStoredSession(stored);
      await BskyClient.createAgentFromSession(stored);
      const { persistSession } = atpAgentOptions[0];

      mockLogin.mockRejectedValue(new Error("Invalid identifier or password"));
      await expect(
        BskyClient.createAgent({
          identifier: "alice.bsky.social",
          password: "wrong",
          service: SERVICE,
        }),
      ).rejects.toThrow();

      await persistSession(
        "update",
        makeAtpSession("did:plc:alice", "refresh-2"),
      );
      expect(chrome.storage.local.set).toHaveBeenCalledTimes(1);
    });

    const logOutAndBackIn = async () => {
      clearBskyClientCache();
      mockLogin.mockResolvedValue({
        data: { did: "did:plc:alice", handle: "alice.bsky.social" },
      });
      const { client } = await BskyClient.createAgent({
        identifier: "alice.bsky.social",
        password: "app-password",
        service: SERVICE,
      });
      mockStoredSession(makeAppPasswordSession("did:plc:alice", "refresh-new"));
      return client;
    };

    it.each([
      ["the old session", "refresh-1"],
      ["the new login's session", "refresh-new"],
    ])("does not resume when logout and login happen during the storage read and it returns %s", async (_name, readRefreshJwt) => {
      // Hold the restore's storage read open.
      let finishRead: (value: unknown) => void;
      (chrome.storage.local.get as Mock).mockReturnValueOnce(
        new Promise((resolve) => {
          finishRead = resolve;
        }),
      );
      const restoring = BskyClient.createAgentFromSession(
        makeAppPasswordSession("did:plc:alice", "refresh-1"),
      );

      const loginClient = await logOutAndBackIn();
      finishRead({
        [STORAGE_KEYS.BSKY_CLIENT_SESSION]: makeAppPasswordSession(
          "did:plc:alice",
          readRefreshJwt,
        ),
      });

      // Resuming would rotate whichever tokens the read returned, so the
      // superseded restore hands back the new login's client instead.
      expect(await restoring).toBe(loginClient);
      expect(mockResumeSession).not.toHaveBeenCalled();
    });

    it("does not cache or persist a restore superseded during its resume", async () => {
      const oldSession = makeAppPasswordSession("did:plc:alice", "refresh-1");
      mockStoredSession(oldSession);
      // Hold the resume (the network refresh) open.
      let finishResume: (value: unknown) => void;
      mockResumeSession.mockReturnValueOnce(
        new Promise((resolve) => {
          finishResume = resolve;
        }),
      );
      const restoring = BskyClient.createAgentFromSession(oldSession);
      await vi.waitFor(() => expect(mockResumeSession).toHaveBeenCalled());
      const { persistSession } = atpAgentOptions[0];

      const loginClient = await logOutAndBackIn();
      finishResume(undefined);
      expect(await restoring).not.toBe(loginClient);

      // Its refreshes must not be saved, and the cache keeps the new login.
      await persistSession(
        "update",
        makeAtpSession("did:plc:alice", "refresh-2"),
      );
      expect(chrome.storage.local.set).not.toHaveBeenCalled();
      expect(
        await BskyClient.createAgentFromSession(
          makeAppPasswordSession("did:plc:alice", "refresh-new"),
        ),
      ).toBe(loginClient);
    });

    it("resumes from the stored tokens rather than a stale caller copy", async () => {
      mockStoredSession(makeAppPasswordSession("did:plc:alice", "refresh-2"));

      await BskyClient.createAgentFromSession(
        makeAppPasswordSession("did:plc:alice", "refresh-1"),
      );

      expect(mockResumeSession).toHaveBeenCalledWith(
        makeAtpSession("did:plc:alice", "refresh-2"),
      );
    });
  });

  it("restores OAuth clients without relying on agent.session.did", async () => {
    mockRestoreOAuthSession.mockResolvedValue({
      sub: "did:plc:alice",
    });
    mockAgentGetProfile.mockResolvedValue({
      data: {
        handle: "alice.bsky.social",
        displayName: "Alice",
        avatar: "https://example.com/alice.png",
      },
    });

    const client = await BskyClient.createAgentFromSession({
      sub: "did:plc:alice",
    });
    const profile = await client.getMyProfile();

    expect(mockAgentGetProfile).toHaveBeenNthCalledWith(1, {
      actor: "did:plc:alice",
    });
    expect(mockAgentGetProfile).toHaveBeenNthCalledWith(2, {
      actor: "did:plc:alice",
    });
    expect(profile).toEqual({
      pdsUrl: "https://pds.example",
      did: "did:plc:alice",
      handle: "alice.bsky.social",
      displayName: "Alice",
      avatar: "https://example.com/alice.png",
    });
  });
});
