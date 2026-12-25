import { BSKY_DOMAIN } from "./constants";

export const stripHandlePrefix = (value: string) =>
  value.trim().replace(/^@/, "");

export const isEmailIdentifier = (identifier: string) =>
  identifier.includes("@");

export const normalizeLoginIdentifier = (value: string) => {
  const identifier = stripHandlePrefix(value);
  if (
    !identifier ||
    identifier.includes(".") ||
    isEmailIdentifier(identifier)
  ) {
    return identifier;
  }
  return `${identifier}.${BSKY_DOMAIN}`;
};
