import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BarChart3, Copy, Download, ExternalLink, Pencil, RefreshCw, Save, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDeviceId } from "@/lib/device-id";
import { trackedDestinationSchema } from "@/lib/link-destination";
import { deleteDeviceLink, listDeviceLinks, updateDeviceLinkDestination } from "@/lib/links.functions";
import { downloadScanCsv, scanDateWindow, type ScanPeriod } from "@/lib/scan-analytics";

const periods: { value: ScanPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7days", label: "Last 7 days" },
  { value: "30days", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

export const Route = createFileRoute("/scans")({
  head: () => ({
    meta: [
      { title: "Scan Dashboard — Pixel Tag" },
      { name: "description", content: "Filter your Pixel Tag QR scans by date, compare countries and devices, and export scan records to CSV. No account needed." },
      { property: "og:title", content: "Scan Dashboard — Pixel Tag" },
      { property: "og:description", content: "Filter QR scans by date and export country and device analytics to CSV, with no sign-up." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ScansPage,
});

function ScansPage() {
  const [deviceId, setDeviceId] = useState("");
  const [period, setPeriod] = useState<ScanPeriod>("all");
  const [dateWindow, setDateWindow] = useState<{ since?: string; until?: string }>({});
  useEffect(() => setDeviceId(getDeviceId()), []);
  const list = useServerFn(listDeviceLinks);
  const remove = useServerFn(deleteDeviceLink);
  const updateDestination = useServerFn(updateDeviceLinkDestination);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [destinationDraft, setDestinationDraft] = useState("");
  const [savingDestination, setSavingDestination] = useState(false);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["device-links", deviceId, dateWindow],
    queryFn: () => list({ data: { deviceId, ...dateWindow } }),
    enabled: !!deviceId,
  });
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const onDelete = async (slug: string) => {
    if (!window.confirm("Delete this tracked link? Printed codes using it will stop working.")) return;
    try {
      await remove({ data: { deviceId, slug } });
      toast.success("Tracked link deleted");
      qc.invalidateQueries({ queryKey: ["device-links", deviceId] });
    } catch {
      toast.error("Could not delete link");
    }
  };

  const onSaveDestination = async (event: FormEvent<HTMLFormElement>, slug: string) => {
    event.preventDefault();
    const parsed = trackedDestinationSchema.safeParse(destinationDraft);
    if (!parsed.success) {
      toast.error("Enter a valid http:// or https:// destination");
      return;
    }
    setSavingDestination(true);
    try {
      await updateDestination({ data: { deviceId, slug, destination: parsed.data } });
      await qc.invalidateQueries({ queryKey: ["device-links", deviceId] });
      setEditingSlug(null);
      toast.success("Destination updated — your QR code and scan history are unchanged");
    } catch {
      toast.error("Could not update destination");
    } finally {
      setSavingDestination(false);
    }
  };

  const links = query.data ?? [];
  const totalScans = links.reduce((sum, l) => sum + l.total, 0);
  const records = links.flatMap((link) => link.records);
  const selectedLabel = periods.find((option) => option.value === period)?.label ?? "All time";
  const refresh = () => setDateWindow(scanDateWindow(period));

  return (
    <main className="mx-auto w-full max-w-[1920px] overflow-x-clip px-4 py-8 sm:px-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <Link to="/" className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4 shrink-0" /> Back to generator
        </Link>
        <Button variant="soft" size="sm" onClick={refresh} disabled={query.isFetching}>
          <RefreshCw className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <h1 className="mt-6 font-display text-3xl font-bold text-foreground sm:text-4xl">Scan dashboard</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Tracked codes made on this device. No account — your links are tied to this browser, so clearing site data hides them.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p id="scan-period-label" className="mb-2 text-sm font-medium text-foreground">Scan period</p>
          <div role="group" aria-labelledby="scan-period-label" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {periods.map((option) => (
              <Button key={option.value} size="sm" variant={period === option.value ? "default" : "outline"}
                aria-pressed={period === option.value}
                onClick={() => { setPeriod(option.value); setDateWindow(scanDateWindow(option.value)); }}>
                {option.label}
              </Button>
            ))}
          </div>
        </div>
        <Button variant="soft" size="sm" disabled={query.isFetching || query.isError || records.length === 0}
          onClick={() => { void downloadScanCsv(records, `pixel-tag-scans-${period}.csv`).catch(() => toast.error("Could not download scans")); }}>
          <Download className="size-4" /> Export CSV
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{selectedLabel} · Dates follow your local timezone · CSV timestamps use UTC</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2" aria-busy={query.isFetching}>
        <Stat label="Tracked links" value={links.length} />
        <Stat label={`Scans · ${selectedLabel}`} value={totalScans} />
      </div>

      {!query.isFetching && !query.isError && links.length > 0 && totalScans === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">No scans in this period.</p>
      )}

      <div className="mt-8 grid gap-4">
        {query.isLoading || !deviceId ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : query.isError ? (
          <p className="text-destructive">Could not load your links. Try Refresh.</p>
        ) : links.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <BarChart3 className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-semibold text-foreground">No tracked codes yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Pick Website URL, turn on “Track scans”, and your code will show up here.</p>
            <Button asChild className="mt-4"><Link to="/">Create a tracked code</Link></Button>
          </div>
        ) : (
          links.map((link) => {
            const short = `${origin}/r/${link.slug}`;
            return (
              <article key={link.slug} className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-semibold text-primary">{short.replace(/^https?:\/\//, "")}</p>
                    <a href={link.destination} target="_blank" rel="noreferrer" className="mt-1 flex min-w-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                      <span className="truncate">{link.destination}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Created {new Date(link.created_at).toLocaleDateString()}
                        {link.lastScan ? ` · Last scan in period ${new Date(link.lastScan).toLocaleString()}` : " · No scans in this period"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-3xl font-bold text-foreground">{link.total}</p>
                    <p className="text-xs text-muted-foreground">scans</p>
                  </div>
                </div>
                {link.total > 0 && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Breakdown title="Countries" rows={link.countries} total={link.total} />
                    <Breakdown title="Devices" rows={link.devices} total={link.total} />
                  </div>
                )}
                {editingSlug === link.slug && (
                  <form className="mt-4 grid gap-3 rounded-xl border border-border bg-surface p-4" onSubmit={(event) => onSaveDestination(event, link.slug)}>
                    <Label htmlFor={`destination-${link.slug}`}>Edit destination</Label>
                    <Input
                      id={`destination-${link.slug}`}
                      type="url"
                      inputMode="url"
                      required
                      maxLength={2048}
                      autoFocus
                      disabled={savingDestination}
                      value={destinationDraft}
                      onChange={(event) => setDestinationDraft(event.target.value)}
                      placeholder="https://example.com/new-page"
                      className="min-w-0"
                    />
                    <p className="text-xs text-muted-foreground">The short link, printed QR code, and existing scans stay the same.</p>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm" disabled={savingDestination}>
                        <Save className="size-4" /> {savingDestination ? "Saving…" : "Save destination"}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" disabled={savingDestination} onClick={() => setEditingSlug(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="soft" onClick={async () => { await navigator.clipboard.writeText(short); toast.success("Short link copied"); }}>
                    <Copy className="size-4" /> Copy link
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingSlug(link.slug); setDestinationDraft(link.destination); }}>
                    <Pencil className="size-4" /> Edit destination
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onDelete(link.slug)}>
                    <Trash2 className="size-4" /> Delete
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function Breakdown({ title, rows, total }: { title: string; rows: { name: string; count: number }[]; total: number }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="mt-2 grid gap-2">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
            <div className="min-w-0">
              <span className="truncate text-foreground">{r.name}</span>
              <div className="mt-1 h-1.5 rounded-full bg-muted">
                <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(r.count / total) * 100}%` }} />
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{r.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
