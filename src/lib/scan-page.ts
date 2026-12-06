/** Small page shown after a tracked QR code is scanned. A scan is counted only
 * when a real browser opens it and runs the script — link previews made by
 * scanner apps fetch the page but never run it, so they are not counted. */

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** JSON that is safe to place inside an inline <script>. */
function scriptJson(value: string) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildScanPage(slug: string, destination: string) {
  const path = `/r/${slug}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Opening link…</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0}main{text-align:center;padding:24px}button{margin-top:16px;padding:12px 20px;border:0;border-radius:12px;background:#6366f1;color:#fff;font-size:16px}</style>
</head>
<body>
<main>
<p>Opening link…</p>
<noscript>
<form method="post" action="${escapeHtml(path)}"><button type="submit">Continue</button></form>
</noscript>
</main>
<script>
(function(){
var dest=${scriptJson(destination)};
var done=false;
function go(){if(done)return;done=true;location.replace(dest);}
function count(){
try{fetch(${scriptJson(path)},{method:"POST",keepalive:true,headers:{"x-pixel-tag-scan":"1"}}).then(go,go);}catch(e){go();}
setTimeout(go,1500);
}
if(document.visibilityState==="visible"){count();}
else{document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&!done)count();});}
})();
</script>
</body>
</html>`;
}

/** Automated visitors and background preloads never count as a scan. */
export function isAutomatedRequest(headers: Headers) {
  const ua = headers.get("user-agent") ?? "";
  if (!ua || /bot|crawler|spider|preview|facebookexternalhit|whatsapp|slack|telegram|discord|curl|wget|headless/i.test(ua)) return true;
  const purpose = `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""} ${headers.get("x-purpose") ?? ""}`;
  return /prefetch|preview|prerender/i.test(purpose);
}
