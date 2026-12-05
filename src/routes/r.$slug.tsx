import { createFileRoute } from "@tanstack/react-router";
import {
  hasRecentScan,
  isMarkedScan,
  isScanConfirmation,
  scanCookie,
  scanFingerprint,
  scanLandingHtml,
} from "@/lib/scan-dedupe";

function deviceFromUa(ua: string) {
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/windows/i.test(ua)) return "Windows";
  if (/macintosh|mac os/i.test(ua)) return "Mac";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

const NO_STORE = {
  "Cache-Control": "no-store, private, max-age=0",
  "CDN-Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
  "Referrer-Policy": "no-referrer",
};

async function findDestination(slug: string) {
  if (!/^[A-Za-z0-9]{4,20}$/.test(slug)) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("short_links")
    .select("destination")
    .eq("slug", slug)
    .maybeSingle();
  return data?.destination ?? null;
}

export const Route = createFileRoute("/r/$slug")({
  server: {
    handlers: {
      // Opening the link never counts by itself. QR-marked openings get a tiny page that
      // confirms the scan from the visitor's browser; everything else redirects straight away.
      GET: async ({ params, request }) => {
        const destination = await findDestination(params.slug);
        if (!destination) return new Response("Link not found", { status: 404 });
        const ua = request.headers.get("user-agent") ?? "";
        const alreadyCounted = hasRecentScan(request.headers.get("cookie"), params.slug, Date.now());
        if (!isMarkedScan(request.url, ua) || alreadyCounted) {
          return new Response(null, { status: 302, headers: { ...NO_STORE, Location: destination } });
        }
        return new Response(scanLandingHtml(destination), {
          status: 200,
          headers: { ...NO_STORE, "Content-Type": "text/html; charset=utf-8" },
        });
      },
      POST: async ({ params, request }) => {
        const slug = params.slug;
        const ua = request.headers.get("user-agent") ?? "";
        if (!isMarkedScan(request.url, ua) || !isScanConfirmation(request.url, request.headers)) {
          return new Response(null, { status: 403, headers: NO_STORE });
        }
        if (!(await findDestination(slug))) return new Response(null, { status: 404, headers: NO_STORE });
        const now = Date.now();
        if (hasRecentScan(request.headers.get("cookie"), slug, now)) {
          return new Response(null, { status: 204, headers: NO_STORE });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const country = request.headers.get("cf-ipcountry");
        const fingerprint = await scanFingerprint(slug, request.headers.get("cf-connecting-ip"), crypto.randomUUID());
        const { error } = await supabaseAdmin.rpc("record_scan_once", {
          p_slug: slug,
          p_fingerprint: fingerprint,
          p_country: country && country !== "XX" ? country.toUpperCase().slice(0, 2) : "",
          p_device: deviceFromUa(ua),
        });
        const headers = new Headers(NO_STORE);
        if (error) console.error("Could not record QR scan", error.code);
        else headers.set("Set-Cookie", scanCookie(slug, now, new URL(request.url).protocol === "https:"));
        return new Response(null, { status: 204, headers });
      },
    },
  },
});
