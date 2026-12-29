-- Okuma 7-10 saniye sürüyor; 5 saniyede kesilen istek yarım kalmasın ve sonucu kayda geçsin.
create or replace function gizli.yenile_tetikle() returns void
language plpgsql set search_path = '' as $$
declare
  adres text := (select decrypted_secret from vault.decrypted_secrets where name = 'yenile_adresi');
  sir text := (select decrypted_secret from vault.decrypted_secrets where name = 'zamanlayici_sirri');
begin
  if adres is null or sir is null then
    raise warning 'yenile_adresi veya zamanlayici_sirri tanımlı değil';
    return;
  end if;
  perform net.http_post(
    url := adres,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-zamanlayici', sir),
    timeout_milliseconds := 120000
  );
end;
$$;
