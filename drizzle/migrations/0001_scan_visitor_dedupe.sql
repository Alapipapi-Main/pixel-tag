ALTER TABLE public.link_scans
  ADD COLUMN visitor_id uuid;

CREATE UNIQUE INDEX link_scans_slug_visitor_id_idx
  ON public.link_scans (slug, visitor_id);
