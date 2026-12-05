import { createFileRoute } from "@tanstack/react-router";
import { hasRecentScan, isMarkedScan, scanCookie, scanFingerprint } from "@/lib/scan-dedupe";

function deviceFromUa(ua: string) {
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/windows/i.test(ua)) return "Windows";
  if (/macintosh|mac os/i.test(ua)) return "Mac";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

export const Route = createFileRoute("/r/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const slug = params.slug;
        if (!/^[A-Za-z0-9]{4,20}$/.test(slug)) return new Response("Link not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin
          .from("short_links")
          .select("destination")
          .eq("slug", slug)
          .maybeSingle();
        if (!data) return new Response("Link not found", { status: 404 });

        const ua = request.headers.get("user-agent") ?? "";
        const now = Date.now();
        const headers = new Headers({
          Location: data.destination,
          "Cache-Control": "no-store, private, max-age=0",
          "CDN-Cache-Control": "no-store",
        });
        if (isMarkedScan(request.url, ua) && !hasRecentScan(request.headers.get("cookie"), slug, now)) {
          const country = request.headers.get("cf-ipcountry");
          const fingerprint = await scanFingerprint(slug, request.headers.get("cf-connecting-ip"), crypto.randomUUID());
          const { error } = await supabaseAdmin.rpc("record_scan_once", {
            p_slug: slug,
            p_fingerprint: fingerprint,
            p_country: country && country !== "XX" ? country.toUpperCase().slice(0, 2) : "",
            p_device: deviceFromUa(ua),
          });
          if (error) {
            console.error("Could not record QR scan", error.code);
          } else {
            headers.set("Set-Cookie", scanCookie(slug, now, new URL(request.url).protocol === "https:"));
          }
        }
        return new Response(null, {
          status: 302,
          headers,
        });
      },
    },
  },
});
