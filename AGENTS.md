<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep multi-item responsive rows on a grid with shrinkable text columns and fixed controls to prevent narrow-screen overlap.
- Use named container queries for generator columns, QR type buttons and color/action rows, because the editor can be narrow even on a wide desktop viewport; keep QR types in balanced two- or four-column grids.
- Keep the homepage introduction, history, and generator in one centered, width-constrained column at every viewport size; this preserves the same section order and readable controls on large screens.
- Store recent QR variants by their complete visual configuration and keep uploaded logos compact so device history stays restorable without a backend.
- Tracked short links: server functions use the admin client and scope every query by the caller's device key; link tables have RLS with no policies so browsers cannot read them directly.
- Scan request deduplication uses a service-only atomic database function keyed by code and hashed edge-provided IP, plus a short-lived cookie; this prevents concurrent camera/browser requests from inflating counts without storing raw IPs.
- PDF exports use browser-only lazy-loaded pdf-lib with millimetre layouts in src/lib/print-sheet.ts and the shared QR renderer at print resolution, so frames and logos remain consistent without changing image downloads.
- Keep readability color and payload checks in src/lib/qr-readability.ts with a lazy-loaded browser decoder; inspect complete rendered images and gate image exports through one warning confirmation to avoid inconsistent safety checks.

- Share logo and frame rendering in src/lib/qr-render.ts between individual and batch exports; keep batch styling in local state independent of main styling and key completed archives by batch inputs and style to prevent stale downloads.
