import { sendToBackground } from "@plasmohq/messaging";
import destr from "destr";
import { useCallback, useEffect, useState } from "react";
import {
  getChromeStorage,
  removeChromeStorageItems,
  setToChromeStorage,
} from "~lib/chromeHelper";
import {
  AUTH_FACTOR_TOKEN_REQUIRED,
  AUTH_FACTOR_TOKEN_REQUIRED_ERROR_MESSAGE,
  BSKY_DOMAIN,
  BSKY_OAUTH_CLIENT_ID,
  BSKY_OAUTH_REDIRECT_URI,
  DOCUMENT_LINK,
  INVALID_IDENTIFIER_OR_PASSWORD_ERROR_MESSAGE,
  STORAGE_KEYS,
} from "~lib/constants";
import {
  isEmailIdentifier,
  normalizeLoginIdentifier,
} from "~lib/loginIdentifier";
import { debugLog } from "~lib/utils";
import type { SessionData } from "~types";
import { useErrorMessage } from "./useErrorMessage";

export type AuthMethod = "oauth" | "app-password";

export const useAuth = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [authFactorToken, setAuthFactorToken] = useState<string | null>(null);
  const [authMethod, setAuthMethodState] = useState<AuthMethod>("oauth");
  const [service, setService] = useState(`https://${BSKY_DOMAIN}`);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthenticatedLoading, setIsAuthenticatedLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [avatar, setAvatar] = useState("");
  const { errorMessage, setErrorMessage, clearErrorMessage } =
    useErrorMessage();

  const resetChallenge = () => {
    setAuthFactorToken(null);
    clearErrorMessage();
  };

  const setAuthMethod = (method: AuthMethod) => {
    if (method === authMethod) return;
    setAuthMethodState(method);
    setPassword("");
    resetChallenge();
  };

  const applyProfile = useCallback(
    (profile: { avatar?: string; displayName?: string }) => {
      setDisplayName(profile.displayName || "");
      setAvatar(profile.avatar || "");
    },
    [],
  );

  const loadCredentialsFromStorage = useCallback(async () => {
    const storage = await getChromeStorage<{
      [STORAGE_KEYS.BSKY_USER_ID]: string;
      [STORAGE_KEYS.BSKY_CLIENT_SESSION]?: SessionData | { sub: string };
    }>([STORAGE_KEYS.BSKY_USER_ID, STORAGE_KEYS.BSKY_CLIENT_SESSION]);

    const savedSession = storage?.[STORAGE_KEYS.BSKY_CLIENT_SESSION];
    let session: SessionData | undefined;
    if (savedSession) {
      session =
        "authMethod" in savedSession
          ? savedSession
          : { authMethod: "oauth", sub: savedSession.sub };
    }
    const savedIdentifier = normalizeLoginIdentifier(
      storage?.[STORAGE_KEYS.BSKY_USER_ID] || "",
    );
    if (session?.authMethod === "app-password" && session.service) {
      setService(session.service);
      setAuthMethodState("app-password");
      setIdentifier(savedIdentifier);
    } else {
      setIdentifier(isEmailIdentifier(savedIdentifier) ? "" : savedIdentifier);
    }
    return session;
  }, []);

  const validateForm = (loginIdentifier: string) => {
    if (!loginIdentifier) {
      setErrorMessage(chrome.i18n.getMessage("error_enter_identifier"));
      return false;
    }
    if (authMethod === "oauth") {
      if (isEmailIdentifier(loginIdentifier)) {
        setErrorMessage(chrome.i18n.getMessage("error_oauth_requires_handle"));
        return false;
      }
      if (!BSKY_OAUTH_CLIENT_ID || !BSKY_OAUTH_REDIRECT_URI) {
        setErrorMessage("OAuth is not configured.", DOCUMENT_LINK.OTHER_ERROR);
        return false;
      }
    } else {
      if (!password) {
        setErrorMessage(chrome.i18n.getMessage("error_enter_password"));
        return false;
      }
    }
    return true;
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      const session = await loadCredentialsFromStorage();

      const { error } = await sendToBackground({
        name: "logout",
        body: { authMethod: session?.authMethod ?? "oauth" },
      });
      if (error) {
        throw new Error(error.message);
      }
      await removeChromeStorageItems([STORAGE_KEYS.BSKY_CLIENT_SESSION]);
      setIsAuthenticated(false);
      setPassword("");
      resetChallenge();
    } catch (e) {
      debugLog(e);
      setErrorMessage(
        chrome.i18n.getMessage("error_something_went_wrong"),
        DOCUMENT_LINK.OTHER_ERROR,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const loadAndSetProfile = useCallback(
    async (session: SessionData) => {
      const { result, error } = await sendToBackground({
        name: "getMyProfile",
        body: {
          session,
        },
      });
      if (error) {
        debugLog(error);
        return false;
      }
      const parsedResult = destr<{
        displayName: string;
        avatar: string;
      }>(result);
      debugLog(parsedResult);
      applyProfile(parsedResult);
      return true;
    },
    [applyProfile],
  );

  const login = async (e?: React.FormEvent, identifierOverride?: string) => {
    if (e) {
      e.preventDefault();
    }
    const loginIdentifier = normalizeLoginIdentifier(
      identifierOverride ?? identifier,
    );
    if (isLoading || !validateForm(loginIdentifier)) return;

    setIdentifier(loginIdentifier);
    clearErrorMessage();
    setIsLoading(true);
    try {
      if (authMethod === "oauth") {
        await setToChromeStorage(STORAGE_KEYS.BSKY_USER_ID, loginIdentifier);
      }
      const reply = await sendToBackground({
        name: "login",
        body: {
          authMethod,
          identifier: loginIdentifier,
          ...(authMethod === "app-password" && {
            password,
            service,
            authFactorToken: authFactorToken || undefined,
          }),
        },
      });

      if (reply?.error?.message) {
        const { error } = reply;
        if (
          authMethod === "app-password" &&
          (error.code === AUTH_FACTOR_TOKEN_REQUIRED ||
            error.message.includes(AUTH_FACTOR_TOKEN_REQUIRED_ERROR_MESSAGE))
        ) {
          setAuthFactorToken("");
          setErrorMessage(
            chrome.i18n.getMessage("error_two_factor_authentication_required"),
            DOCUMENT_LINK.TWO_FACTOR_AUTHENTICATION,
          );
          return;
        }
        const message =
          authMethod === "app-password" &&
          error.message.includes(INVALID_IDENTIFIER_OR_PASSWORD_ERROR_MESSAGE)
            ? chrome.i18n.getMessage("error_invalid_identifier_or_password")
            : error.message;
        setErrorMessage(message, DOCUMENT_LINK.LOGIN_ERROR);
        return;
      }
      if (!reply?.session) {
        setErrorMessage(
          chrome.i18n.getMessage("error_extension_sign_in"),
          DOCUMENT_LINK.LOGIN_ERROR,
        );
        return;
      }

      const { session, profile } = reply;
      setPassword("");
      setAuthFactorToken(null);
      await chrome.storage.local.set({
        [STORAGE_KEYS.BSKY_USER_ID]: loginIdentifier,
        [STORAGE_KEYS.BSKY_CLIENT_SESSION]: session,
      });
      if (profile) {
        applyProfile(profile);
        setIsAuthenticated(true);
        return;
      }
      const isProfileLoaded = await loadAndSetProfile(session);
      if (!isProfileLoaded) {
        await removeChromeStorageItems([STORAGE_KEYS.BSKY_CLIENT_SESSION]);
        setErrorMessage(
          chrome.i18n.getMessage("error_something_went_wrong"),
          DOCUMENT_LINK.OTHER_ERROR,
        );
      }
      setIsAuthenticated(isProfileLoaded);
    } catch {
      setErrorMessage(
        chrome.i18n.getMessage("error_extension_sign_in"),
        DOCUMENT_LINK.LOGIN_ERROR,
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const initialize = async () => {
      const session = await loadCredentialsFromStorage();
      if (!session) {
        setIsAuthenticated(false);
        return;
      }
      const isProfileLoaded = await loadAndSetProfile(session);
      if (!isProfileLoaded) {
        await removeChromeStorageItems([STORAGE_KEYS.BSKY_CLIENT_SESSION]);
        setIsAuthenticated(false);
        return;
      }
      setIsAuthenticated(true);
    };

    initialize()
      .catch(() => {
        setIsAuthenticated(false);
      })
      .finally(() => {
        setIsAuthenticatedLoading(false);
      });
  }, [loadCredentialsFromStorage, loadAndSetProfile]);

  return {
    isLoading,
    identifier,
    setIdentifier: (value: string) => {
      if (authFactorToken !== null) setPassword("");
      resetChallenge();
      setIdentifier(value);
    },
    password,
    setPassword: (value: string) => {
      resetChallenge();
      setPassword(value);
    },
    authFactorToken: authFactorToken ?? "",
    setAuthFactorToken,
    isShowAuthFactorTokenInput: authFactorToken !== null,
    authMethod,
    setAuthMethod,
    errorMessage,
    isAuthenticated,
    isAuthenticatedLoading,
    displayName,
    avatar,
    service,
    setService: (value: string) => {
      if (authFactorToken !== null) setPassword("");
      resetChallenge();
      setService(value);
    },
    login,
    logout,
  };
};
