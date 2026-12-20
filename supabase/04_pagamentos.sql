-- Pagamentos: guarda quando a pessoa aceitou perder a desistência de 14 dias.
-- Corre uma vez no SQL Editor.
alter table public.purchases add column if not exists consent_at timestamptz;
