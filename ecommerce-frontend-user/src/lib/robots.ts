import { SITE_URL } from "./seo";

/** Private / transactional paths: never useful in search results or AI answers. Keep in sync with the backend's PRIVATE_PATHS. */
export const PRIVATE_PATHS = ["/api/", "/cart", "/checkout", "/dashboard", "/login", "/register", "/forgot-password", "/payment"];

/**
 * Built from VITE_SITE_URL so the Sitemap line always matches the real domain.
 *
 * All crawlers, including AI search / assistant crawlers (OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot,
 * Google-Extended, ...), may read the public pages: that is what lets shops be quoted and linked in AI answers.
 * To opt out of AI *training* only, add a separate group, for example:
 *   User-agent: GPTBot
 *   Disallow: /
 * (a crawler that has its own group ignores the "*" group, so repeat the Disallow lines you still need there).
 */
export const robotsTxt = () =>
  ["User-agent: *", "Allow: /", ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`), "", `Sitemap: ${SITE_URL}/sitemap.xml`, ""].join("\n");
