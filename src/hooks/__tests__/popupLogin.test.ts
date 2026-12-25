import { sendToBackground } from "@plasmohq/messaging";
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import loginHandler from "~background/messages/login";
import { STORAGE_KEYS } from "~lib/constants";
import { type AuthMethod, useAuth } from "../useAuth";
import { useTypeaheadSearch } from "../useTypeaheadSearch";

vi.mock("@plasmohq/messaging", () => ({ sendToBackground: vi.fn() }));
vi.mock("~lib/bskyOAuthClient", () => ({ loginWithOAuth: vi.fn() }));

const send = vi.mocked(sendToBackground);
const write = vi.fn();
const read = vi.fn();
const email = "alice+bridge@example.test";
let root: Root;
let auth: ReturnType<typeof useAuth>;
let search: ReturnType<typeof useTypeaheadSearch>;

function Popup() {
  auth = useAuth();
  search = useTypeaheadSearch({
    ...auth,
    onLogin: (handle) => auth.login(undefined, handle),
  });
  return null;
}

async function open(savedIdentifier?: string) {
  read.mockResolvedValue({
    [STORAGE_KEYS.BSKY_USER_ID]: savedIdentifier,
  });
  await act(async () => root.render(createElement(Popup)));
}

function enterAppCredentials() {
  act(() => {
    auth.setAuthMethod("app-password");
    auth.setPassword("test-app-password");
    auth.setService("https://pds.example.test");
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("chrome", {
    storage: { local: { set: write.mockReset(), get: read, remove: vi.fn() } },
    i18n: { getMessage: (key: string) => key },
  });
  send.mockReset().mockResolvedValue({ error: { message: "Server error" } });
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("does not guess a server for a saved email without a session", async () => {
  await open(email);
  expect(auth.identifier).toBe("");
  expect(auth.authMethod).toBe("oauth");
  act(() => auth.setPassword("test-app-password"));
  await act(() => auth.login());
  expect(send).not.toHaveBeenCalled();
});

it("keeps the email and its original service together when a session expires", async () => {
  const service = "https://pds.example.test";
  read.mockResolvedValue({
    [STORAGE_KEYS.BSKY_USER_ID]: email,
    [STORAGE_KEYS.BSKY_CLIENT_SESSION]: {
      authMethod: "app-password",
      service,
      session: "{}",
    },
  });
  await act(async () => root.render(createElement(Popup)));
  expect(auth.identifier).toBe(email);
  expect(auth.authMethod).toBe("app-password");
  expect(auth.service).toBe(service);
  act(() => auth.setPassword("test-app-password"));
  await act(() => auth.login());
  expect(send.mock.lastCall?.[0]).toMatchObject({
    name: "login",
    body: { service },
  });
});

it("rejects OAuth email before login or storage and clears the error when switching methods", async () => {
  await open();
  act(() => auth.setIdentifier(email));
  await act(() => auth.login());
  expect(send).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  expect(auth.errorMessage?.message).toBe("error_oauth_requires_handle");
  enterAppCredentials();
  expect(auth.errorMessage).toBeNull();
  expect(auth.identifier).toBe(email);
});

it.each([
  " @ ",
  email,
])("validates a selected identifier before saving it (%s)", async (override) => {
  await open();
  act(() => auth.setIdentifier("previous"));
  await act(() => auth.login(undefined, override));
  expect(send).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  expect(auth.errorMessage).toBeTruthy();
});

it("saves and submits the selected short handle with its domain", async () => {
  await open();
  act(() => search.onInputChange("alice"));
  await act(async () => search.onSelect("  @alice2  "));
  expect(send).toHaveBeenCalledWith({
    name: "login",
    body: { authMethod: "oauth", identifier: "alice2.bsky.social" },
  });
  expect(write).toHaveBeenCalledWith({
    [STORAGE_KEYS.BSKY_USER_ID]: "alice2.bsky.social",
  });
});

it.each([
  ["  @custom.example.test  ", "custom.example.test"],
  [`  ${email}  `, email],
])("preserves the App Password identifier and PDS for %s", async (input, identifier) => {
  await open();
  enterAppCredentials();
  act(() => auth.setIdentifier(input));
  await act(() => auth.login());
  expect(send).toHaveBeenCalledWith({
    name: "login",
    body: {
      authMethod: "app-password",
      identifier,
      password: "test-app-password",
      service: "https://pds.example.test",
      authFactorToken: undefined,
    },
  });
  expect(write).not.toHaveBeenCalled();
  expect(auth.errorMessage?.message).toBe("Server error");
});

it.each([
  "oauth",
  "app-password",
] as const)("gives extension recovery guidance on missing or rejected %s replies", async (method: AuthMethod) => {
  await open();
  if (method === "app-password") enterAppCredentials();
  act(() => auth.setIdentifier("alice"));
  send
    .mockRejectedValueOnce(new Error("private transport detail"))
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce({});
  for (let attempt = 1; attempt <= 3; attempt++) {
    await act(() => auth.login());
    expect(auth.errorMessage?.message).toBe("error_extension_sign_in");
    expect(send).toHaveBeenCalledTimes(attempt);
    expect(auth.isLoading).toBe(false);
    expect(auth.isAuthenticated).toBe(false);
  }
  const savedKeys = write.mock.calls.flatMap(([entry]) => Object.keys(entry));
  expect(savedKeys).not.toContain(STORAGE_KEYS.BSKY_CLIENT_SESSION);
});

it.each([
  "email",
  "tab",
] as const)("cancels queued actor searches on a change of %s", async (change) => {
  await open();
  act(() => search.onInputChange("alice"));
  act(() => {
    if (change === "email") search.onInputChange(email);
    else auth.setAuthMethod("app-password");
  });
  await act(() => vi.runAllTimersAsync());
  expect(send).not.toHaveBeenCalled();
  expect(search.showDropdown).toBe(false);
});

it.each([
  "email",
  "tab",
] as const)("discards an in-flight actor result on a change of %s", async (change) => {
  await open();
  let finish!: (value: unknown) => void;
  send.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  act(() => search.onInputChange("alice"));
  await act(() => vi.runAllTimersAsync());
  expect(send).toHaveBeenCalledWith({
    name: "searchActorsTypeahead",
    body: { q: "alice", limit: 8 },
  });
  act(() => {
    if (change === "email") search.onInputChange(email);
    else auth.setAuthMethod("app-password");
  });
  await act(async () => finish({ actors: [{ handle: "alice.example.test" }] }));
  act(() => auth.setAuthMethod("oauth"));
  expect(search.suggestions).toEqual([]);
  expect(search.showDropdown).toBe(false);
});

it.each([
  ["AuthFactorTokenRequiredError", "error_two_factor_authentication_required"],
  ["Invalid identifier or password", "error_invalid_identifier_or_password"],
])("keeps the App Password guidance for %s", async (message, expected) => {
  await open();
  enterAppCredentials();
  act(() => auth.setIdentifier(email));
  send.mockResolvedValueOnce({ error: { message } });
  await act(() => auth.login());
  expect(auth.errorMessage?.message).toBe(expected);
});

it.each([
  "identifier",
  "password",
  "service",
  "method",
] as const)("discards the confirmation code when the %s changes", async (field) => {
  await open();
  enterAppCredentials();
  act(() => auth.setIdentifier(email));
  send.mockResolvedValueOnce({
    error: { code: "AuthFactorTokenRequired", message: "Check your email" },
  });
  await act(() => auth.login());
  expect(auth.isShowAuthFactorTokenInput).toBe(true);
  act(() => auth.setAuthFactorToken("test-code"));
  act(() => {
    if (field === "identifier") auth.setIdentifier("other.bsky.social");
    if (field === "password") auth.setPassword("changed-password");
    if (field === "service") auth.setService("https://elsewhere.example.test");
    if (field === "method") auth.setAuthMethod("oauth");
  });
  expect(auth.isShowAuthFactorTokenInput).toBe(false);
  expect(auth.authFactorToken).toBe("");
  expect(auth.errorMessage).toBeNull();
  if (field === "method") act(() => auth.setAuthMethod("app-password"));
  act(() => auth.setPassword("next-password"));
  await act(() => auth.login());
  expect(send.mock.lastCall?.[0]).toMatchObject({
    name: "login",
    body: { authFactorToken: undefined },
  });
});

it("accepts a confirmation code after a structured createSession challenge crosses the background message boundary", async () => {
  await open();
  enterAppCredentials();
  act(() => auth.setIdentifier(email));
  const fetch = vi.fn().mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          error: "AuthFactorTokenRequired",
          message: "A sign in code has been sent to your email address.",
        }),
        { status: 401, headers: { "content-type": "application/json" } },
      ),
  );
  vi.stubGlobal("fetch", fetch);
  send.mockImplementationOnce(async (request) => {
    const reply = vi.fn();
    await loginHandler(request, { send: reply });
    return structuredClone(reply.mock.calls[0][0]);
  });
  await act(() => auth.login());
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(auth.isShowAuthFactorTokenInput).toBe(true);
  expect(auth.errorMessage?.message).toBe(
    "error_two_factor_authentication_required",
  );

  const session = {
    authMethod: "app-password",
    service: "https://pds.example.test",
    session: "{}",
  };
  send.mockResolvedValueOnce({ session, profile: { displayName: "Alice" } });
  act(() => auth.setAuthFactorToken("test-code"));
  await act(() => auth.login());
  expect(send).toHaveBeenLastCalledWith({
    name: "login",
    body: {
      authMethod: "app-password",
      identifier: email,
      password: "test-app-password",
      service: session.service,
      authFactorToken: "test-code",
    },
  });
  expect(write).toHaveBeenCalledWith({
    [STORAGE_KEYS.BSKY_USER_ID]: email,
    [STORAGE_KEYS.BSKY_CLIENT_SESSION]: session,
  });
  expect(auth.isAuthenticated).toBe(true);
  expect(auth.authFactorToken).toBe("");
  expect(auth.password).toBe("");
  read.mockResolvedValue({
    [STORAGE_KEYS.BSKY_USER_ID]: email,
    [STORAGE_KEYS.BSKY_CLIENT_SESSION]: session,
  });
  send.mockResolvedValueOnce({});
  await act(() => auth.logout());
  expect(auth.isAuthenticated).toBe(false);
  expect(auth.isShowAuthFactorTokenInput).toBe(false);
  act(() => auth.setPassword("another-password"));
  await act(() => auth.login());
  expect(send.mock.lastCall?.[0]).toMatchObject({
    name: "login",
    body: { authFactorToken: undefined },
  });
});
