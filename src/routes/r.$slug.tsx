import { createFileRoute } from "@tanstack/react-router";
import { getNetworkScanVisitor, getScanVisitor, scanVisitorCookieHeader } from "@/lib/scan-visitor";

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
        if (!/^[A-Za-z0-9]{4,20}$/.test(slug))
          return new Response("Link not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin
          .from("short_links")
          .select("destination")
          .eq("slug", slug)
          .maybeSingle();
        if (!data) return new Response("Link not found", { status: 404 });

        const ua = request.headers.get("user-agent") ?? "";
        const fromScan = new URL(request.url).searchParams.get("s") === "1";
        const headers: Record<string, string> = {
          Location: data.destination,
          "Cache-Control": "no-store",
        };
        if (fromScan && !/bot|crawler|spider|preview/i.test(ua)) {
          const ip = request.headers.get("cf-connecting-ip");
          const visitorId = ip
            ? await getNetworkScanVisitor(ip, ua)
            : getScanVisitor(request.headers.get("cookie"), () => crypto.randomUUID());
          headers["Set-Cookie"] = scanVisitorCookieHeader(
            visitorId,
            new URL(request.url).protocol === "https:",
          );
          const country = request.headers.get("cf-ipcountry");
          const { error } = await supabaseAdmin.from("link_scans").upsert(
            {
              slug,
              visitor_id: visitorId,
              country: country && country !== "XX" ? country.toUpperCase().slice(0, 2) : null,
              device: deviceFromUa(ua),
            },
            { onConflict: "slug,visitor_id", ignoreDuplicates: true },
          );
          if (error) console.error("record QR scan", error);
        }
        return new Response(null, { status: 302, headers });
      },
    },
  },
});
