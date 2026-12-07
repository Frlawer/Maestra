-- ============================================================================
-- MIGRACIÓN IDEMPOTENTE: Columna de Siglas / Acrónimos en tabla areas
-- Ejecutar en Supabase SQL Editor para almacenar siglas directamente en PostgreSQL
-- ============================================================================

ALTER TABLE public.areas
  ADD COLUMN IF NOT EXISTS siglas VARCHAR(30);

GRANT ALL ON TABLE public.areas TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
