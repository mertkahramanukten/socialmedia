-- Platformlarda haftanın en çok izlenenleri: her liste tek satır, yenisi eskisinin yerine yazılır.
create table public.trend_listeleri (
  bolge text not null check (bolge in ('tr', 'dunya')),
  liste text not null check (liste in ('kisa', 'video', 'tiktok', 'instagram')),
  satirlar jsonb not null check (jsonb_typeof(satirlar) = 'array'),
  guncellendi timestamptz not null default now(),
  primary key (bolge, liste)
);

alter table public.trend_listeleri enable row level security;
revoke all on public.trend_listeleri from anon, authenticated;
grant select on public.trend_listeleri to authenticated;
grant all on public.trend_listeleri to service_role;
create policy sahip_okur on public.trend_listeleri for select to authenticated
  using ((select public.sahip_mi()));

-- Adres, "yenile" işlevininkinden türetilir; Vault'a yeni kayıt gerekmez.
create function gizli.trend_tetikle() returns void
language plpgsql set search_path = '' as $$
declare
  adres text := (select decrypted_secret from vault.decrypted_secrets where name = 'yenile_adresi');
  sir text := (select decrypted_secret from vault.decrypted_secrets where name = 'zamanlayici_sirri');
begin
  if adres is null or sir is null or adres !~ '/yenile/?$' then
    raise warning 'yenile_adresi veya zamanlayici_sirri tanımlı değil ya da beklenen biçimde değil';
    return;
  end if;
  perform net.http_post(
    url := regexp_replace(adres, '/yenile/?$', '/trendler'),
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-zamanlayici', sir),
    timeout_milliseconds := 120000
  );
end;
$$;
revoke execute on function gizli.trend_tetikle() from public, anon, authenticated;

-- Her gün 06.41 ve 18.41 (Türkiye). İkincisi, sabah yanıt vermeyen kaynağa yeniden sorar.
select cron.schedule('trendleri-yenile', '41 3,15 * * *', 'select gizli.trend_tetikle()');
