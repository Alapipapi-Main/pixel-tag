import { createFileRoute } from "@tanstack/react-router";
import { buildScanPage, isAutomatedRequest } from "@/lib/scan-page";

function deviceFromUa(ua: string) {
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/windows/i.test(ua)) return "Windows";
  if (/macintosh|mac os/i.test(ua)) return "Mac";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

const notFound = () => new Response("Link not found", { status: 404 });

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
      // Opening the link never counts by itself. Scanned codes (?s=1) get a tiny
      // page that confirms the scan from the person's browser, so previews made
      // by scanner apps before the link is tapped are not counted.
      GET: async ({ params, request }) => {
        const destination = await findDestination(params.slug);
        if (!destination) return notFound();
        const fromScan = new URL(request.url).searchParams.get("s") === "1";
        if (fromScan && !isAutomatedRequest(request.headers)) {
          return new Response(buildScanPage(params.slug, destination), {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Robots-Tag": "noindex, nofollow",
            },
          });
        }
        return new Response(null, {
          status: 302,
          headers: { Location: destination, "Cache-Control": "no-store" },
        });
      },
      // Sent by the scan page once a real browser has opened it.
      POST: async ({ params, request }) => {
        const destination = await findDestination(params.slug);
        if (!destination) return notFound();
        if (!isAutomatedRequest(request.headers)) {
          const ua = request.headers.get("user-agent") ?? "";
          const country = request.headers.get("cf-ipcountry");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("link_scans").insert({
            slug: params.slug,
            country: country && country !== "XX" ? country.toUpperCase().slice(0, 2) : null,
            device: deviceFromUa(ua),
          });
        }
        if (request.headers.get("x-pixel-tag-scan") === "1") {
          return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
        }
        return new Response(null, {
          status: 303,
          headers: { Location: destination, "Cache-Control": "no-store" },
        });
      },
    },
  },
});
