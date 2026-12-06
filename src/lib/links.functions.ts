import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { destinationUpdate, trackedDestinationSchema } from "./link-destination";
import type { ScanRecord } from "./scan-analytics";

const deviceSchema = z.string().uuid();
const slugSchema = z.string().regex(/^[A-Za-z0-9]{6,20}$/);

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const createShortLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        deviceId: deviceSchema,
        destination: trackedDestinationSchema,
        label: z.string().max(80).optional(),
        slug: slugSchema,
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { count } = await db
      .from("short_links")
      .select("slug", { count: "exact", head: true })
      .eq("device_id", data.deviceId);
    if ((count ?? 0) >= 200) throw new Error("This device has reached 200 tracked links");

    const { data: existing } = await db
      .from("short_links")
      .select("device_id")
      .eq("slug", data.slug)
      .maybeSingle();
    if (existing) {
      if (existing.device_id === data.deviceId) return { slug: data.slug };
      throw new Error("Could not create tracked link");
    }
    const { error } = await db.from("short_links").insert({
      slug: data.slug,
      device_id: data.deviceId,
      destination: data.destination,
      label: data.label ?? "",
    });
    if (error) {
      console.error("createShortLink", error);
      throw new Error("Could not create tracked link");
    }
    return { slug: data.slug };
  });

export const listDeviceLinks = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({
    deviceId: deviceSchema,
    since: z.string().datetime().optional(),
    until: z.string().datetime().optional(),
  }).parse(input))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: links, error } = await db
      .from("short_links")
      .select("slug, destination, label, created_at")
      .eq("device_id", data.deviceId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Could not load links");
    const slugs = (links ?? []).map((l) => l.slug);
    const scans: ScanRecord[] = [];
    const until = data.until ?? new Date().toISOString();
    // The Data API caps each response. Read every page, scoped to owned slugs,
    // so totals and CSV exports never silently lose older scans.
    if (slugs.length) {
      for (let offset = 0; ; offset += 1000) {
        let request = db.from("link_scans")
          .select("slug, scanned_at, country, device")
          .in("slug", slugs)
          .lte("scanned_at", until)
          .order("scanned_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + 999);
        if (data.since) request = request.gte("scanned_at", data.since);
        const { data: page, error: scanError } = await request;
        if (scanError) throw new Error("Could not load scans");
        scans.push(...(page ?? []));
        if ((page?.length ?? 0) < 1000) break;
      }
    }
    return (links ?? []).map((link) => {
      const own = scans.filter((s) => s.slug === link.slug);
      const tally = (key: "country" | "device") => {
        const map: Record<string, number> = {};
        for (const s of own) {
          const k = s[key] || "Unknown";
          map[k] = (map[k] ?? 0) + 1;
        }
        return Object.entries(map)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([name, count]) => ({ name, count }));
      };
      return {
        ...link,
        total: own.length,
        records: own,
        lastScan: own[0]?.scanned_at ?? null,
        countries: tally("country"),
        devices: tally("device"),
        recent: own.slice(0, 5).map((s) => ({ at: s.scanned_at, country: s.country, device: s.device })),
      };
    });
  });

export const updateDeviceLinkDestination = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        deviceId: deviceSchema,
        slug: slugSchema,
        destination: trackedDestinationSchema,
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: updated, error } = await db
      .from("short_links")
      .update(destinationUpdate(data.destination))
      .eq("slug", data.slug)
      .eq("device_id", data.deviceId)
      .select("slug, destination")
      .maybeSingle();
    if (error) {
      console.error("updateDeviceLinkDestination", error);
      throw new Error("Could not update destination");
    }
    if (!updated) throw new Error("Tracked link not found");
    return updated;
  });

export const deleteDeviceLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ deviceId: deviceSchema, slug: z.string().min(1).max(20) }).parse(input),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { error } = await db
      .from("short_links")
      .delete()
      .eq("slug", data.slug)
      .eq("device_id", data.deviceId);
    if (error) throw new Error("Could not delete link");
    return { ok: true };
  });
