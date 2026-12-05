ALTER TABLE public.link_scans ADD COLUMN scan_fingerprint text;
CREATE INDEX link_scans_dedupe_idx ON public.link_scans (slug, scan_fingerprint, scanned_at DESC);
CREATE OR REPLACE FUNCTION public.record_scan_once(p_slug text, p_fingerprint text, p_country text, p_device text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF p_slug !~ '^[A-Za-z0-9]{4,20}$' OR p_fingerprint !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid scan marker';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_slug || ':' || p_fingerprint, 0));
  IF EXISTS (SELECT 1 FROM public.link_scans WHERE slug = p_slug AND scan_fingerprint = p_fingerprint AND scanned_at > clock_timestamp() - interval '60 seconds') THEN
    RETURN false;
  END IF;
  INSERT INTO public.link_scans (slug, scan_fingerprint, country, device) VALUES (p_slug, p_fingerprint, p_country, p_device);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.record_scan_once(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_scan_once(text, text, text, text) TO service_role;