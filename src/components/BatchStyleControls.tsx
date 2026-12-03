import { useRef, useState } from "react";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { createBatchStyle, updateBatchStyle } from "@/lib/batch-style";
import { prepareLogoDataUrl, type QrStyle, type FrameStyle } from "@/lib/qr-render";

function BatchColor({ label, id, value, onChange }: { label: string; id: string; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  return <div className="min-w-0 space-y-2">
    <Label htmlFor={`${id}-hex`}>{label}</Label>
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2">
      <Input id={id} type="color" aria-label={label} value={value} className="h-10 w-10 cursor-pointer p-1" onChange={(e) => { onChange(e.target.value); setDraft(e.target.value); }} />
      <Input id={`${id}-hex`} aria-label={`${label} hex`} value={draft} maxLength={7} className="min-w-0 font-mono" onBlur={() => setDraft(value)} onChange={(e) => {
        setDraft(e.target.value);
        if (/^#[\da-f]{6}$/i.test(e.target.value)) onChange(e.target.value);
      }} />
    </div>
  </div>;
}

export function BatchStyleControls({ style, onChange }: { style: QrStyle; onChange: (style: QrStyle) => void }) {
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoName, setLogoName] = useState("");
  const [loading, setLoading] = useState(false);
  const uploadVersion = useRef(0);
  const update = (changes: Partial<QrStyle>) => onChange(updateBatchStyle(style, changes));
  const uploadLogo = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose an image file"); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error("Image must be under 2 MB"); return; }
    const version = ++uploadVersion.current;
    setLoading(true);
    const source = URL.createObjectURL(file);
    try {
      const logo = await prepareLogoDataUrl(source);
      if (version !== uploadVersion.current) return;
      update({ logoDataUrl: logo });
      setLogoName(file.name);
      toast.success("Quality locked to Max so the code still scans with a logo");
    } catch { toast.error("Could not prepare that image"); }
    finally { URL.revokeObjectURL(source); setLoading(false); }
  };
  return <fieldset className="@container/batchstyle min-w-0 space-y-5 border-t border-border pt-5" disabled={loading}>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <h3 className="text-base font-semibold">Batch styling</h3>
      <Button type="button" variant="ghost" size="icon" aria-label="Reset batch styling" title="Reset batch styling" onClick={() => { uploadVersion.current++; onChange(createBatchStyle()); setLogoName(""); if (logoInput.current) logoInput.current.value = ""; }}><RotateCcw className="size-4" /></Button>
    </div>
    <div className="grid gap-4 @min-[25rem]/batchstyle:grid-cols-2">
      <BatchColor key={`dark-${style.dark}`} id="batch-color" label="Batch QR color" value={style.dark} onChange={(dark) => update({ dark })} />
      <BatchColor key={`light-${style.light}`} id="batch-background" label="Batch background" value={style.light} onChange={(light) => update({ light })} />
    </div>
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><Label htmlFor="batch-size">Image Size</Label><span className="text-xs text-muted-foreground">{style.size} × {style.size} px</span></div>
      <Slider id="batch-size" value={[style.size]} min={192} max={512} step={64} onValueChange={(values) => { const size = values[0]; if (size !== undefined) update({ size }); }} />
      <div className="grid grid-cols-2 text-xs text-muted-foreground"><span>Small (192px)</span><span className="text-right">Large (512px)</span></div>
    </div>
    <div className="space-y-2">
      <Label>QR Quality</Label>
      <div role="radiogroup" aria-label="Batch QR quality" className="grid grid-cols-2 gap-2 @min-[25rem]/batchstyle:grid-cols-4">
        {([{ value: "L", label: "Low", recovery: "7%" }, { value: "M", label: "Medium", recovery: "15%" }, { value: "Q", label: "High", recovery: "25%" }, { value: "H", label: "Max", recovery: "30%" }] as const).map((q) => <Button key={q.value} type="button" role="radio" aria-checked={style.quality === q.value} disabled={!!style.logoDataUrl} title={style.logoDataUrl ? "Locked to Max while a logo is added" : undefined} variant={style.quality === q.value ? "brand" : "soft"} className="h-auto min-w-0 flex-col px-2 py-2 text-xs" onClick={() => update({ quality: q.value })}><span>{q.label}</span><span>{q.recovery}</span></Button>)}
      </div>
    </div>
    <div className="space-y-2">
      <Label>Center logo</Label>
      <input ref={logoInput} type="file" accept="image/*" className="hidden" aria-label="Batch logo upload" onChange={(e) => { void uploadLogo(e.target.files?.[0]); e.target.value = ""; }} />
      {style.logoDataUrl ? <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <img src={style.logoDataUrl} alt="Batch logo" className="size-10 object-contain" /><span className="truncate text-sm">{logoName}</span><Button type="button" variant="ghost" size="icon" aria-label="Remove batch logo" title="Remove batch logo" onClick={() => { update({ logoDataUrl: "" }); setLogoName(""); }}><Trash2 className="size-4" /></Button>
      </div> : <Button type="button" variant="outline" className="w-full border-dashed" onClick={() => logoInput.current?.click()}><ImagePlus className="size-4" />{loading ? "Preparing image…" : "Upload batch logo"}</Button>}
    </div>
    <div className="space-y-2">
      <Label>Frame</Label>
      <div role="radiogroup" aria-label="Batch frame style" className="grid grid-cols-2 gap-2 @min-[25rem]/batchstyle:grid-cols-4">
        {([{ value: "none", label: "None" }, { value: "simple", label: "Caption" }, { value: "pill", label: "Label" }, { value: "box", label: "Box" }] satisfies { value: FrameStyle; label: string }[]).map((frame) => <Button key={frame.value} role="radio" type="button" aria-checked={style.frameStyle === frame.value} variant={style.frameStyle === frame.value ? "brand" : "soft"} className="h-auto min-w-0 px-2 py-2 text-xs" onClick={() => update({ frameStyle: frame.value })}>{frame.label}</Button>)}
      </div>
      {style.frameStyle !== "none" && <div className="space-y-2 pt-2"><Label htmlFor="batch-caption">Caption</Label><Input id="batch-caption" value={style.frameCaption} maxLength={20} placeholder="SCAN ME" onChange={(e) => update({ frameCaption: e.target.value })} /></div>}
    </div>
  </fieldset>;
}