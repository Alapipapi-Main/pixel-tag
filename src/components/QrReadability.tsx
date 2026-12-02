import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { inspectQrImage, type ReadabilityReport } from "@/lib/qr-readability";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";

export function useQrReadability(image: string, payload: string, dark: string, light: string) {
  const [result, setResult] = useState<{ image: string; payload: string; dark: string; light: string; report: ReadabilityReport } | null>(null);
  const [warning, setWarning] = useState<ReadabilityReport | null>(null);
  const resolveRef = useRef<((allow: boolean) => void) | null>(null);
  const report = result?.image === image && result.payload === payload && result.dark === dark && result.light === light ? result.report : null;

  useEffect(() => {
    if (!image || !payload) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void inspectQrImage(image, payload, dark, light).then((next) => {
        if (!cancelled) setResult({ image, payload, dark, light, report: next });
      });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [image, payload, dark, light]);

  const settle = (allow: boolean) => {
    resolveRef.current?.(allow);
    resolveRef.current = null;
    setWarning(null);
  };

  useEffect(() => () => { resolveRef.current?.(false); }, []);

  const confirmExport = async (source: string) => {
    const check = source === image && report ? report : await inspectQrImage(source, payload, dark, light);
    if (!check.warnings.length) return true;
    if (resolveRef.current) return false;
    setWarning(check);
    return new Promise<boolean>((resolve) => { resolveRef.current = resolve; });
  };

  const warningDialog = (
    <AlertDialog open={!!warning} onOpenChange={(open) => { if (!open) settle(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Check this QR code before sharing</AlertDialogTitle>
          <AlertDialogDescription>{warning?.warnings.join(" ")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => settle(false)}>Keep editing</AlertDialogCancel>
          <AlertDialogAction onClick={() => settle(true)}>Continue anyway</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { report, confirmExport, warningDialog };
}

export function QrReadability({ report }: { report: ReadabilityReport | null }) {
  const warned = !!report?.warnings.length;
  const Icon = !report ? Loader2 : warned ? AlertTriangle : CheckCircle2;
  return (
    <section aria-label="QR readability" aria-live="polite" className="mt-5 min-w-0 border-t border-border pt-4">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className={`size-4 shrink-0 ${!report ? "animate-spin text-muted-foreground" : warned ? "text-warning" : "text-success"}`} />
        <span>{!report ? "Checking readability…" : warned ? "Readability needs attention" : "Readability checks passed"}</span>
      </div>
      {report ? <>
        <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Color contrast</dt><dd className="font-semibold">{report.contrast.toFixed(2)}:1</dd>
          <dt className="text-muted-foreground">Image decoding</dt><dd className="font-semibold">{report.decoded === null ? "Unavailable" : report.decoded ? "Passed" : "Failed"}</dd>
        </dl>
        {warned ? <ul className="mt-3 space-y-2 text-sm text-muted-foreground">{report.warnings.map((text) => <li key={text}>{text}</li>)}</ul> : null}
        <p className="mt-3 text-xs text-muted-foreground">A digital check is not a guarantee. Test with your phone before printing.</p>
      </> : null}
    </section>
  );
}