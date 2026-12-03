import JSZip from "jszip";
import { renderStyledQr } from "@/lib/qr-render";
import { createBatchStyle } from "@/lib/batch-style";
import { BatchStyleControls } from "@/components/BatchStyleControls";
import { FileSpreadsheet, Download, Upload, X, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { parseBatchCsv, safeFileName, type BatchRow } from "@/lib/batch";

type Format = "png" | "svg";
const BATCH_PREVIEW_PAYLOAD = "https://example.com";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function BatchGenerator() {
  const [style, setStyle] = useState(createBatchStyle);
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<{ id: string; name: string; rows: BatchRow[] }[]>([]);
  const rows = files.flatMap((f) => f.rows).slice(0, 500);
  const hasFiles = files.length > 0;
  const [preview, setPreview] = useState("");
  const [previewError, setPreviewError] = useState(false);
  const [format, setFormat] = useState<Format>("png");
  const [busy, setBusy] = useState(false);
  const [archiveResult, setArchiveResult] = useState<{ blob: Blob; key: string } | null>(null);
  const configurationKey = JSON.stringify({ files, format, style });
  const zip = archiveResult?.key === configurationKey ? archiveResult.blob : null;
  const setZip = () => setArchiveResult(null);

  useEffect(() => {
    if (!hasFiles) return;
    let cancelled = false;
    setPreviewError(false);
    void renderStyledQr(BATCH_PREVIEW_PAYLOAD, style, "png")
      .then((image) => {
        if (!cancelled) setPreview(image);
      })
      .catch(() => {
        if (!cancelled) {
          setPreview("");
          setPreviewError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hasFiles, style]);

  const onFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error("CSV must be under 2MB"); return; }
    const parsed = parseBatchCsv(await file.text());
    if (!parsed.length) { toast.error("No rows found in that CSV"); return; }
    setFiles((prev) => [...prev, { id: crypto.randomUUID(), name: file.name, rows: parsed }]);
    setZip();
  };

  const generate = async () => {
    setBusy(true);
    try {
      const archive = new JSZip();
      const used = new Set<string>();
      const key = configurationKey;
      for (const [i, row] of rows.entries()) {
        const name = safeFileName(row.name, i, used);
        if (format === "svg") {
          archive.file(`${name}.svg`, await renderStyledQr(row.content, style, "svg"));
        } else {
          const url = await renderStyledQr(row.content, style, "png");
          archive.file(`${name}.png`, url.split(",")[1] ?? "", { base64: true });
        }
      }
      setArchiveResult({ blob: await archive.generateAsync({ type: "blob", compression: "STORE" }), key });
      toast.success(`${rows.length} QR codes ready`);
    } catch {
      toast.error("Could not generate the batch. Check your rows and chosen image.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Batch generator" className="@container/batch w-full animate-soft-in rounded-3xl border border-border/80 bg-card/90 p-4 shadow-soft backdrop-blur-xl sm:p-6">
      <div className="grid gap-5">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold text-brand">Batch</p>
          <h2 className="font-display text-2xl font-bold">Make many codes from a CSV</h2>
          <p className="text-sm text-muted-foreground">
            One code per row. Use a <b>content</b> column (link or text) and an optional <b>name</b> column for file names, or leave it out and all columns in a row are combined. Up to 500 rows. 
          </p>
          <div className="space-y-3">
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
            <Button variant="outline" className="w-full" onClick={() => inputRef.current?.click()}>
              <Upload /> {hasFiles ? "Add another CSV" : "Upload CSV"}
            </Button>
            {hasFiles && (
              <div className="space-y-2">
                <ul className="space-y-1">
                  {files.map((f) => (
                    <li key={f.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl border border-border px-3 py-1.5 text-sm text-muted-foreground">
                      <FileSpreadsheet className="size-4" />
                      <span className="truncate">{f.name}</span>
                      <span>{f.rows.length} rows</span>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${f.name}`} className="size-7" onClick={() => { setFiles((p) => p.filter((x) => x.id !== f.id)); setZip(); }}>
                        <X className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
                <Button variant="ghost" size="sm" className="w-full" onClick={() => { setFiles([]); setZip(); }}>
                  <Trash2 /> Clear all CSV files
                </Button>
              </div>
            )}
          </div>
          {hasFiles && (
            <>
              <BatchStyleControls style={style} onChange={setStyle} />
              <div className="rounded-2xl border border-border bg-surface p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="text-sm font-semibold">Example preview</p>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">Sample only</span>
                </div>
                <div className="mt-3 grid grid-cols-1 items-center gap-4 @min-[28rem]/batch:grid-cols-[8rem_minmax(0,1fr)]">
                  <div className="mx-auto grid w-32 min-h-32 place-items-center rounded-xl border border-border bg-background p-2 @min-[28rem]/batch:mx-0">
                    {preview ? (
                      <img src={preview} alt="Sample QR code preview, not from the uploaded CSV" className="block h-auto w-full object-contain" />
                    ) : (
                      <span className="text-center text-xs text-muted-foreground">
                        {previewError ? "Preview unavailable" : "Rendering preview…"}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">https://example.com</p>
                    <p className="mt-1 text-xs text-muted-foreground">Updates with your batch styling. This sample is not included in your download.</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Batch format">
            {(["png", "svg"] as Format[]).map((f) => (
              <Button
                key={f}
                type="button"
                role="radio"
                aria-checked={format === f}
                variant={format === f ? "brand" : "soft"}
                onClick={() => { setFormat(f); setZip(); }}
                className="h-auto rounded-xl border px-3 py-2 text-sm font-semibold transition"
              >
                {f.toUpperCase()}
              </Button>
            ))}
          </div>
          {zip ? (
            <Button className="w-full" onClick={() => downloadBlob(zip, `pixel-tag-batch-${format}.zip`)}>
              <Download /> Download ZIP
            </Button>
          ) : (
            <Button className="w-full" disabled={!rows.length || busy} onClick={() => void generate()}>
              {busy ? "Generating…" : `Generate ${rows.length || ""} codes`}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
