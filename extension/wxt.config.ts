import { defineConfig } from "wxt";

/**
 * The Stoa extension for YouTube. Permissions are deliberately narrow: the
 * YouTube host (to read the transcript and draw the card beside the video)
 * and storage (taps, the session, Quiet mode). Calls to Stoa go through
 * Stoa's own CORS allow-list for this extension's id, so no Stoa host
 * permission is needed.
 *
 * `key` pins the extension id (STOA_EXTENSION_ID in the app) so an unpacked
 * copy on any machine has the id the site talks to. It is a public key; the
 * private half is not in the repository and is not needed to load it.
 */
/** The Chrome Web Store build: no `key` (the store refuses one and assigns its own id). */
const STORE = process.env.WXT_STORE === "1";

/**
 * The one Stoa address for this build, from WXT_STOA_ORIGIN:
 * .env.development for `wxt dev` (localhost), .env.production for
 * `wxt build` / `wxt zip` (the live site). A value set in the shell wins.
 * WXT loads those files after this file's top level runs, so this is only
 * called from the functions below, never at the top.
 */
function stoaOrigin(): string {
  const raw = process.env.WXT_STOA_ORIGIN;
  if (!raw) throw new Error("WXT_STOA_ORIGIN is not set. It comes from extension/.env.development or extension/.env.production.");
  return new URL(raw).origin;
}

/** Only the Stoa this build talks to may hand it a session or read its taps: its origin, and the bare domain when it is a www one. */
function stoaPages(): string[] {
  const url = new URL(stoaOrigin());
  if (!url.hostname.startsWith("www.")) return [url.origin];
  return [url.origin, `${url.protocol}//${url.hostname.slice(4)}`];
}

export default defineConfig({
  srcDir: "src",
  outDir: STORE ? ".output-store" : ".output",
  manifest: () => ({
    name: "Stoa Interest Cart",
    description: "Spot the stocks a finance video discusses and tap a bull or a bear into your Stoa Interest Cart. Works with YouTube.",
    ...(STORE ? {} : { key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA43399C7l5NPg1oqLpDvFIb13brfwupyGMaNhiK2DWx4eMDK7DaSD0Rpt2GYYBBPfAKUbJrLs4LxmVRdy2M6vkjxKaN3WtYHPy4lrQBkJZYY0BFZAquy8RpmEWE8kvJwrOZoDzSDCGExAcIGInpz6k4ePb3XWCSTnfRAsKu4nFoqvpJrynwBRx22rbeBKNhpg2WNZaMW8IWJmlQP5AX1hK/96imeBbiXqh9X3R3Q+dyALT0ZY3luyFRB0fJ/i37/N/ZodQ6ts2XMs2NF6LCBdip1sTNROZuLc2qEPXYMLwwXc+/pKIG2NMNhJBAWbG9lajYZ299yQP9cRZousnaSLfQIDAQAB" }),
    permissions: ["storage"],
    host_permissions: ["*://www.youtube.com/*"],
    externally_connectable: {
      matches: stoaPages().map((origin) => `${origin}/*`),
    },
    action: { default_title: "Stoa Interest Cart" },
    commands: {
      _execute_action: { suggested_key: { default: "Alt+Shift+S" }, description: "Open Stoa" },
      "toggle-quiet": { suggested_key: { default: "Alt+Shift+Q" }, description: "Turn Quiet mode on or off" },
    },
    web_accessible_resources: [{ resources: ["fonts/*.woff2"], matches: ["*://www.youtube.com/*"] }],
  }),
  vite: () => ({
    define: {
      __STOA_ORIGIN__: JSON.stringify(stoaOrigin()),
      __STOA_PAGES__: JSON.stringify(stoaPages()),
    },
  }),
});
