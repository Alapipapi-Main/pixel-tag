import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { printLayouts, type PrintLayout } from "@/lib/print-sheet";

export function PrintSheetExport({ disabled, onDownload }: {
  disabled: boolean;
  onDownload: (layout: PrintLayout) => Promise<void>;
}) {
  const [layout, setLayout] = useState<PrintLayout>("business-card");
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      await onDownload(layout);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 gap-3 border-t border-border pt-4">
      <Label htmlFor="print-layout">PDF print sheet</Label>
      <Select value={layout} disabled={busy} onValueChange={(value) => {
        const option = printLayouts.find((item) => item.value === value);
        if (option) setLayout(option.value);
      }}>
        <SelectTrigger id="print-layout" aria-label="Print layout" className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {printLayouts.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="button" variant="outline" className="min-w-0" disabled={disabled || busy} onClick={() => void download()}>
        {busy ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <FileDown className="size-4 shrink-0" />}
        {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
    </div>
  );
}