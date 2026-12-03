import type { AtpPersistSessionHandler, AtpSessionData } from "@atproto/api";
import { Agent, AtpAgent, AtUri, type ProfileView } from "@atproto/api";
import destr from "destr";
import type {
  AppPasswordSessionData,
  OAuthSessionData,
  SessionData,
} from "~types";
import { restoreOAuthSession } from "./bskyOAuthClient";
import { getChromeStorage, setToChromeStorage } from "./chromeHelper";
import { STORAGE_KEYS } from "./constants";
import { debugLog } from "./utils";

// Bumped on every login and logout so persisters created before it stop
// writing to storage.
let authGeneration = 0;

/**
 * Returns the stored app password session if it belongs to `did`.
 */
const readStoredAppPasswordSession = async (
  did: string,
): Promise<AppPasswordSessionData | undefined> => {
  const storage = await getChromeStorage<{
    [STORAGE_KEYS.BSKY_CLIENT_SESSION]: SessionData;
  }>(STORAGE_KEYS.BSKY_CLIENT_SESSION);
  const stored = storage?.[STORAGE_KEYS.BSKY_CLIENT_SESSION];
  if (stored?.authMethod !== "app-password") {
    return undefined;
  }
  if (destr<AtpSessionData>(stored.session)?.did !== did) {
    return undefined;
  }
  return stored;
};

/**
 * AtpAgent refreshes its tokens on its own, and each refresh invalidates the
 * previous refresh token. Write the new tokens back to storage, otherwise the
 * stored session goes stale and the next background restart fails to resume it.
 */
type PersisterOwner = { generation: number };

const createAppPasswordSessionPersister = (
  service: string,
  owner: PersisterOwner,
): AtpPersistSessionHandler => {
  return async (event, session) => {
    if (event !== "update" || !session) {
      return;
    }
    try {
      // Leave storage alone if the user has logged out or switched account
      // or auth method since this agent was created.
      if (!(await readStoredAppPasswordSession(session.did))) {
        return;
      }
      // Logout and login bump authGeneration before the popup changes
      // storage. Checking it here, with no await before the write, stops a
      // refresh that was in flight from restoring the previous session.
      if (owner.generation !== authGeneration) {
        return;
      }
      const updated: AppPasswordSessionData = {
        authMethod: "app-password",
        service,
        session: JSON.stringify(session),
      };
      await setToChromeStorage(STORAGE_KEYS.BSKY_CLIENT_SESSION, updated);
    } catch (e) {
      debugLog(e);
    }
  };
};

// try and cut down the amount of session resumes by caching the clients
const clientCache = new Map<string, BskyClient>();
const clientLoadPromiseCache = new Map<string, Promise<BskyClient>>();

export const clearBskyClientCache = (id?: string) => {
  authGeneration++;
  if (id) {
    clientCache.delete(id);
    clientLoadPromiseCache.delete(id);
    return;
  }

  clientCache.clear();
  clientLoadPromiseCache.clear();
};

export class BskyClient {
  me: {
    did: string;
    handle: string;
  };
  agent: Agent;
  session = {};

  private constructor() {}

  public static async createAgent({
    identifier,
    password,
    authFactorToken,
    service,
  }: {
    identifier: string;
    password: string;
    authFactorToken?: string;
    service: string;
  }): Promise<{
    client: BskyClient;
    sessionData: AtpSessionData;
  }> {
    // Inactive until the login succeeds; see below.
    const owner: PersisterOwner = { generation: -1 };
    const atpAgent = new AtpAgent({
      service,
      persistSession: createAppPasswordSessionPersister(service, owner),
    });
    const response = await atpAgent.login({
      identifier,
      password,
      ...(authFactorToken ? { authFactorToken } : {}),
    });
    // The new session replaces whatever was stored before it. Bumping only
    // after a successful login keeps a failed attempt from disabling the
    // existing session's persister.
    authGeneration++;
    owner.generation = authGeneration;
    const client = new BskyClient();
    client.agent = atpAgent as unknown as Agent;
    client.me = {
      did: response.data.did,
      handle: response.data.handle,
    };
    const cacheKey = response.data.did;
    clientCache.set(cacheKey, client);
    return {
      client,
      sessionData: atpAgent.session as AtpSessionData,
    };
  }

  public static async createAgentFromSession(
    session?: SessionData | string,
  ): Promise<BskyClient> {
    const parsedSession =
      typeof session === "string" ? destr<SessionData>(session) : session;

    if (!parsedSession) {
      throw new Error("No active session found.");
    }

    // Normalize legacy sessions (no authMethod field) as OAuth
    const authMethod = parsedSession.authMethod ?? "oauth";

    if (authMethod === "app-password") {
      return BskyClient.createAgentFromAppPasswordSession(
        parsedSession as AppPasswordSessionData,
      );
    }

    return BskyClient.createAgentFromOAuthSession(
      parsedSession as OAuthSessionData,
    );
  }

  private static async createAgentFromOAuthSession(
    session: OAuthSessionData,
  ): Promise<BskyClient> {
    const sub = session.sub;
    if (!sub) {
      throw new Error("No active OAuth session found.");
    }

    const cachedClient = clientCache.get(sub);
    if (cachedClient) {
      return cachedClient;
    }

    let clientPromise = clientLoadPromiseCache.get(sub);
    if (!clientPromise) {
      clientPromise = (async () => {
        const oauthSession = await restoreOAuthSession();
        if (!oauthSession) {
          throw new Error("No active OAuth session found.");
        }

        let client = clientCache.get(sub);
        if (!client) {
          client = new BskyClient();
          client.agent = new Agent(
            oauthSession as ConstructorParameters<typeof Agent>[0],
          );
          const profile = await client.agent.getProfile({ actor: sub });
          client.me = {
            did: sub,
            handle: profile.data.handle,
          };
          clientCache.set(sub, client);
        }
        return client;
      })().finally(() => {
        clientLoadPromiseCache.delete(sub);
      });
      clientLoadPromiseCache.set(sub, clientPromise);
    }

    return await clientPromise;
  }

  private static async createAgentFromAppPasswordSession(
    session: AppPasswordSessionData,
  ): Promise<BskyClient> {
    const atpSession = destr<AtpSessionData>(session.session);
    if (!atpSession?.did) {
      throw new Error("No active app password session found.");
    }

    const cacheKey = atpSession.did;
    const cachedClient = clientCache.get(cacheKey);
    if (cachedClient) {
      return cachedClient;
    }

    let clientPromise = clientLoadPromiseCache.get(cacheKey);
    if (!clientPromise) {
      clientPromise = (async () => {
        let client = clientCache.get(cacheKey);
        if (!client) {
          // The caller's copy may be older than storage (e.g. a tab opened
          // before a refresh), so resume from the latest stored tokens.
          // The generation is captured before the read, so a logout or login
          // that lands during it marks the result as superseded.
          let owner: PersisterOwner = { generation: authGeneration };
          let stored = await readStoredAppPasswordSession(cacheKey);
          while (owner.generation !== authGeneration) {
            // The read may have returned either session. Never resume it,
            // because resuming rotates its tokens. Use the newer login's
            // client if there is one, otherwise read again.
            const newerClient = clientCache.get(cacheKey);
            if (newerClient) {
              return newerClient;
            }
            owner = { generation: authGeneration };
            stored = await readStoredAppPasswordSession(cacheKey);
          }
          const latestSession = stored
            ? destr<AtpSessionData>(stored.session)
            : atpSession;
          const service = stored?.service ?? session.service;
          const atpAgent = new AtpAgent({
            service,
            persistSession: createAppPasswordSessionPersister(service, owner),
          });
          await atpAgent.resumeSession(latestSession);
          client = new BskyClient();
          client.agent = atpAgent as unknown as Agent;
          client.me = {
            did: atpSession.did,
            handle: atpSession.handle,
          };
          // If a logout or login landed during the resume itself, the session
          // resumed was the one current at read time, not the newer one. This
          // client still answers its own request, but it is not cached and its
          // persister never writes, so it cannot replace the newer session.
          // It does not throw, so callers do not treat it as a failed session
          // and clear storage.
          if (owner.generation === authGeneration) {
            clientCache.set(cacheKey, client);
          }
        }
        return client;
      })().finally(() => {
        clientLoadPromiseCache.delete(cacheKey);
      });
      clientLoadPromiseCache.set(cacheKey, clientPromise);
    }

    return await clientPromise;
  }

  public searchUser = async ({
    term,
    limit,
  }: {
    term: string;
    limit: number;
  }) => {
    const result = await this.agent.searchActors({
      term,
      limit,
    });
    return result.data.actors;
  };

  public getProfile = async (actor: string): Promise<ProfileView> => {
    const result = await this.agent.getProfile({ actor });
    return result.data as ProfileView;
  };

  public follow = async (subjectDid: string) => {
    return await this.agent.follow(subjectDid);
  };

  public unfollow = async (followUri: string) => {
    return await this.agent.deleteFollow(followUri);
  };

  public block = async (subjectDid: string) => {
    return await this.agent.app.bsky.graph.block.create(
      {
        repo: this.me.did,
        collection: "app.bsky.graph.block",
      },
      {
        subject: subjectDid,
        createdAt: new Date().toISOString(),
      },
    );
  };

  public unblock = async (blockUri: string) => {
    // TODO: unblock is not working. Need to fix it.
    const { rkey } = new AtUri(blockUri);
    return await this.agent.app.bsky.graph.block.delete({
      repo: this.me.did,
      collection: "app.bsky.graph.block",
      rkey,
    });
  };

  public createList = async ({
    name,
    description,
  }: {
    name: string;
    description: string;
  }) => {
    const result = await this.agent.com.atproto.repo.createRecord({
      repo: this.me.did,
      collection: "app.bsky.graph.list",
      record: {
        $type: "app.bsky.graph.list",
        purpose: "app.bsky.graph.defs#curatelist",
        name,
        description,
        createdAt: new Date().toISOString(),
      },
    });
    return result.data.uri;
  };

  public addUserToList = async ({
    userDid,
    listUri,
  }: {
    userDid: string;
    listUri: string;
  }) => {
    return await this.agent.com.atproto.repo.createRecord({
      repo: this.me.did,
      collection: "app.bsky.graph.listitem",
      record: {
        $type: "app.bsky.graph.listitem",
        subject: userDid,
        list: listUri,
        createdAt: new Date().toISOString(),
      },
    });
  };

  public createListAndAddUsers = async ({
    name,
    description,
    userDids,
  }: {
    name: string;
    description: string;
    userDids: string[];
  }) => {
    const listUri = await this.createList({ name, description });
    for (const userDid of userDids) {
      await this.addUserToList({ userDid, listUri });
    }
  };

  public getMyProfile = async () => {
    const actorDid = this.me?.did || this.agent.session?.did;
    const profile = await this.agent.getProfile({
      actor: actorDid,
    });
    return {
      pdsUrl: this.agent.pdsUrl,
      did: actorDid,
      handle: this.me?.handle || profile.data.handle,
      displayName: profile.data.displayName,
      avatar: profile.data.avatar,
    };
  };
}
