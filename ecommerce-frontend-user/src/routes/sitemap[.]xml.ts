import { createFileRoute } from "@tanstack/react-router";
import { API_BASE } from "@/lib/api";

/**
 * /sitemap.xml on the SHOP's own domain. The XML is built by the backend (GET /sitemap.xml, cached in Redis);
 * this route only passes it through so the sitemap lives on the same host as the pages it lists
 * (search engines ignore sitemaps that list URLs of another host).
 * The backend must have SITE_URL set to this site's public address, otherwise it lists API-host URLs.
 */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const r = await fetch(`${API_BASE}/sitemap.xml`, { headers: { Accept: "application/xml" } });
          if (r.ok) {
            return new Response(await r.text(), {
              headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
            });
          }
        } catch {
          /* backend unreachable: fall through to 503 */
        }
        return new Response("Sitemap temporarily unavailable", { status: 503, headers: { "Retry-After": "600" } });
      },
    },
  },
});
