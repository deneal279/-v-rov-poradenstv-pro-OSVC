-- Privátní úložiště dokumentů (Supabase Storage). Na produkci; v demu/testech schéma storage neexistuje.
-- Cesta: {organization_id}/{case_id}/{document_id}. Přístup jen přes podepsané URL generované serverem.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage')
     and exists (select 1 from pg_tables where schemaname = 'storage' and tablename = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('documents', 'documents', false, 20971520)
    on conflict (id) do update set public = false;

    -- Klient nemá přímý přístup k objektům: nahrává i čte jen server (service role).
    -- Žádné politiky pro authenticated/anon = zakázáno.
  end if;
end;
$$;
