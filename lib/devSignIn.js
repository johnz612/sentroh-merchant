import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * DEV-only sign-in without a number, password or code (testing on hatid_dev).
 * Shown only in development builds (__DEV__); the API decides whether it works (hatid_dev,
 * `next dev`, SENTROH_DEV_SIGN_IN=true; see marketplace-api lib/auth/devSignIn.js).
 * The chosen account is remembered on this phone until Sign out.
 */
const KEY = "sentroh_dev_user";
const BASE = (process.env.EXPO_PUBLIC_MARKETPLACE_API_URL || "").replace(/\/$/, "");

export const devSignInShown = typeof __DEV__ !== "undefined" && __DEV__;

let current; // undefined = not read yet

export async function loadDevUser() {
  if (!devSignInShown) return (current = null);
  if (current !== undefined) return current;
  try { current = JSON.parse((await AsyncStorage.getItem(KEY)) || "null"); } catch { current = null; }
  return current;
}

/** The DEV account (after loadDevUser), or null. */
export const getDevUser = () => current || null;

export async function setDevUser(user) {
  current = user;
  await AsyncStorage.setItem(KEY, JSON.stringify(user)).catch(() => {});
}

export async function clearDevUser() {
  current = null;
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

/** Accounts to sign in as: role ADMIN | STORE | DRIVER | CUSTOMER. Empty when the API does not allow it. */
export async function listDevAccounts(role) {
  if (!devSignInShown || !BASE) return [];
  try {
    const res = await fetch(`${BASE}/api/dev/accounts?role=${role}`);
    if (!res.ok) return [];
    const json = await res.json();
    return json?.ok ? json.accounts : [];
  } catch {
    return [];
  }
}
