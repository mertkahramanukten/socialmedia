-- Üç saatte bir "yenile" işlevini çağırır.
-- Adres ve sır Vault'ta durur (yenile_adresi, zamanlayici_sirri); kurulumda elle eklenir.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists gizli;
revoke all on schema gizli from public, anon, authenticated;

create function gizli.yenile_tetikle() returns void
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
    timeout_milliseconds := 5000
  );
end;
$$;
revoke execute on function gizli.yenile_tetikle() from public, anon, authenticated;

select cron.schedule('hesaplari-yenile', '7 */3 * * *', 'select gizli.yenile_tetikle()');
