/** Stoa's origin, fixed at build time from WXT_STOA_ORIGIN (.env.development / .env.production). */
declare const __STOA_ORIGIN__: string;
/** The Stoa page origins allowed to talk to the extension (the origin, plus the bare domain for a www one). */
declare const __STOA_PAGES__: string[];
