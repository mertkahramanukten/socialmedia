-- Sosyal medya paneli: tablolar ve erişim kuralları.
-- Kural: tarayıcı yalnızca panel sahibinin oturumuyla okur; platform verisini ve
-- izin anahtarlarını yalnızca sunucu işlevleri (service_role) yazar.

-- ---------------------------------------------------------------- sahiplik
create table public.panel_sahibi (
  kullanici_id uuid primary key references auth.users (id) on delete cascade
);

create function public.sahip_mi() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.panel_sahibi where kullanici_id = (select auth.uid())
  );
$$;

create function public.bugun() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Istanbul')::date;
$$;

-- ---------------------------------------------------------------- tablolar
create table public.markalar (
  id uuid primary key default gen_random_uuid(),
  ad text not null unique check (char_length(ad) between 1 and 60),
  renk text not null default '#5b6ee1' check (renk ~ '^#[0-9a-fA-F]{6}$'),
  sira integer not null default 0,
  olusturuldu timestamptz not null default now()
);

create table public.hesaplar (
  id uuid primary key default gen_random_uuid(),
  marka_id uuid references public.markalar (id) on delete set null,
  platform text not null check (platform in ('youtube', 'tiktok', 'instagram')),
  harici_id text not null,
  kullanici_adi text,
  gorunen_ad text,
  profil_url text,
  avatar_url text,
  durum text not null default 'bagli' check (durum in ('bagli', 'yeniden_bagla', 'hata')),
  hata_mesaji text,
  takipci bigint,
  toplam_izlenme bigint,
  toplam_begeni bigint,
  gonderi_sayisi bigint,
  son_guncelleme timestamptz,
  kilit_bitis timestamptz,
  olusturuldu timestamptz not null default now(),
  unique (platform, harici_id)
);
create index hesaplar_marka on public.hesaplar (marka_id);

create table public.gonderiler (
  id uuid primary key default gen_random_uuid(),
  hesap_id uuid not null references public.hesaplar (id) on delete cascade,
  harici_id text not null,
  tur text not null check (tur in ('video', 'kisa', 'reel', 'gorsel', 'album')),
  baslik text not null default '',
  url text,
  kapak_url text,
  yayin_tarihi timestamptz,
  izlenme bigint,
  begeni bigint,
  yorum bigint,
  paylasim bigint,
  kaydetme bigint,
  yayinda boolean not null default true,
  guncellendi timestamptz not null default now(),
  unique (hesap_id, harici_id)
);
create index gonderiler_tarih on public.gonderiler (yayin_tarihi desc);

create table public.hesap_gunluk (
  hesap_id uuid not null references public.hesaplar (id) on delete cascade,
  gun date not null,
  takipci bigint,
  toplam_izlenme bigint,
  toplam_begeni bigint,
  gonderi_sayisi bigint,
  primary key (hesap_id, gun)
);

create table public.gonderi_gunluk (
  gonderi_id uuid not null references public.gonderiler (id) on delete cascade,
  gun date not null,
  izlenme bigint,
  begeni bigint,
  yorum bigint,
  primary key (gonderi_id, gun)
);

create table public.video_plani (
  id uuid primary key default gen_random_uuid(),
  baslik text not null check (char_length(baslik) between 1 and 200),
  notlar text not null default '',
  marka_id uuid references public.markalar (id) on delete set null,
  platformlar text[] not null default '{}'
    check (platformlar <@ array['youtube', 'tiktok', 'instagram']),
  durum text not null default 'fikir'
    check (durum in ('fikir', 'cekim', 'kurgu', 'yayinlandi')),
  hedef_tarih date,
  sira double precision not null default 0,
  olusturuldu timestamptz not null default now()
);
create index video_plani_marka on public.video_plani (marka_id);

-- Yalnızca sunucunun gördüğü tablolar
create table public.hesap_izinleri (
  hesap_id uuid primary key references public.hesaplar (id) on delete cascade,
  erisim text not null,
  erisim_bitis timestamptz not null,
  yenileme text,
  yenileme_bitis timestamptz,
  guncellendi timestamptz not null default now()
);

create table public.izin_istekleri (
  durum_kodu text primary key,
  platform text not null check (platform in ('tiktok', 'instagram')),
  marka_id uuid references public.markalar (id) on delete cascade,
  kullanici_id uuid not null references auth.users (id) on delete cascade,
  bitis timestamptz not null default now() + interval '10 minutes'
);

-- ---------------------------------------------------------------- görünümler
-- Artış = şimdiki değer - bugünden önceki son günlük kayıt. Önceki kayıt yoksa boş.
create view public.hesap_listesi with (security_invoker = on) as
select h.id, h.marka_id, h.platform, h.kullanici_adi, h.gorunen_ad, h.profil_url,
       h.avatar_url, h.durum, h.hata_mesaji, h.takipci, h.toplam_izlenme,
       h.toplam_begeni, h.gonderi_sayisi, h.son_guncelleme,
       h.takipci - o.takipci as takipci_artis,
       h.toplam_izlenme - o.toplam_izlenme as izlenme_artis,
       h.toplam_begeni - o.toplam_begeni as begeni_artis
from public.hesaplar h
left join lateral (
  select g.takipci, g.toplam_izlenme, g.toplam_begeni
  from public.hesap_gunluk g
  where g.hesap_id = h.id and g.gun < public.bugun()
  order by g.gun desc limit 1
) o on true;

create view public.gonderi_listesi with (security_invoker = on) as
select p.id, p.hesap_id, h.marka_id, h.platform, h.kullanici_adi, p.tur, p.baslik,
       p.url, p.kapak_url, p.yayin_tarihi, p.izlenme, p.begeni, p.yorum,
       p.paylasim, p.kaydetme, p.guncellendi,
       p.izlenme - o.izlenme as izlenme_artis
from public.gonderiler p
join public.hesaplar h on h.id = p.hesap_id
left join lateral (
  select g.izlenme from public.gonderi_gunluk g
  where g.gonderi_id = p.id and g.gun < public.bugun()
  order by g.gun desc limit 1
) o on true
where p.yayinda;

-- ---------------------------------------------------------------- sunucu işlevleri
-- Aynı hesabı iki güncelleme birden işlemesin (TikTok yenileme izni tek kullanımlık).
create function public.hesap_kilitle(p_hesap uuid) returns boolean
language sql volatile set search_path = '' as $$
  with k as (
    update public.hesaplar set kilit_bitis = now() + interval '3 minutes'
    where id = p_hesap and (kilit_bitis is null or kilit_bitis < now())
    returning 1
  )
  select exists (select 1 from k);
$$;

-- Gönderileri tek seferde yazar. Bu turda alınamayan (null) sayı, bilinen son değeri silmez.
-- p_tam: bütün liste okunduysa, listede olmayan gönderiler yayından kalkmış sayılır.
create function public.gonderileri_yaz(p_hesap uuid, p_satirlar jsonb, p_tam boolean) returns void
language plpgsql volatile set search_path = '' as $$
declare
  damga timestamptz := clock_timestamp();
begin
  insert into public.gonderiler as g (hesap_id, harici_id, tur, baslik, url, kapak_url, yayin_tarihi,
    izlenme, begeni, yorum, paylasim, kaydetme, yayinda, guncellendi)
  select p_hesap, s.harici_id, s.tur, coalesce(s.baslik, ''), s.url, s.kapak_url, s.yayin_tarihi,
    s.izlenme, s.begeni, s.yorum, s.paylasim, s.kaydetme, true, damga
  from (
    select distinct on (r.harici_id) r.* from jsonb_to_recordset(p_satirlar) as r(
      harici_id text, tur text, baslik text, url text, kapak_url text, yayin_tarihi timestamptz,
      izlenme bigint, begeni bigint, yorum bigint, paylasim bigint, kaydetme bigint)
    order by r.harici_id
  ) s
  on conflict (hesap_id, harici_id) do update set
    tur = excluded.tur, baslik = excluded.baslik, url = excluded.url,
    kapak_url = coalesce(excluded.kapak_url, g.kapak_url),
    yayin_tarihi = coalesce(excluded.yayin_tarihi, g.yayin_tarihi),
    izlenme = coalesce(excluded.izlenme, g.izlenme),
    begeni = coalesce(excluded.begeni, g.begeni),
    yorum = coalesce(excluded.yorum, g.yorum),
    paylasim = coalesce(excluded.paylasim, g.paylasim),
    kaydetme = coalesce(excluded.kaydetme, g.kaydetme),
    yayinda = true, guncellendi = excluded.guncellendi;

  if p_tam then
    update public.gonderiler set yayinda = false
    where hesap_id = p_hesap and yayinda and guncellendi < damga;
  end if;
end;
$$;

-- Toplamları tamamlar, bugünün kaydını yazar, kilidi bırakır.
-- p_toplam_gonderilerden: platform hesap toplamı vermiyorsa (TikTok, Instagram) izlenme gönderilerden toplanır.
create function public.gunluk_kaydet(p_hesap uuid, p_toplam_gonderilerden boolean) returns void
language plpgsql volatile set search_path = '' as $$
begin
  update public.hesaplar h set
    toplam_izlenme = case when p_toplam_gonderilerden then t.izlenme else h.toplam_izlenme end,
    toplam_begeni = coalesce(h.toplam_begeni, t.begeni),
    son_guncelleme = now(), durum = 'bagli', hata_mesaji = null, kilit_bitis = null
  from (
    select sum(izlenme)::bigint as izlenme, sum(begeni)::bigint as begeni
    from public.gonderiler where hesap_id = p_hesap and yayinda
  ) t
  where h.id = p_hesap;

  insert into public.hesap_gunluk (hesap_id, gun, takipci, toplam_izlenme, toplam_begeni, gonderi_sayisi)
  select id, public.bugun(), takipci, toplam_izlenme, toplam_begeni, gonderi_sayisi
  from public.hesaplar where id = p_hesap
  on conflict (hesap_id, gun) do update set
    takipci = excluded.takipci, toplam_izlenme = excluded.toplam_izlenme,
    toplam_begeni = excluded.toplam_begeni, gonderi_sayisi = excluded.gonderi_sayisi;

  insert into public.gonderi_gunluk (gonderi_id, gun, izlenme, begeni, yorum)
  select id, public.bugun(), izlenme, begeni, yorum
  from public.gonderiler where hesap_id = p_hesap and yayinda
  on conflict (gonderi_id, gun) do update set
    izlenme = excluded.izlenme, begeni = excluded.begeni, yorum = excluded.yorum;
end;
$$;

-- ---------------------------------------------------------------- erişim
alter table public.panel_sahibi enable row level security;
alter table public.markalar enable row level security;
alter table public.hesaplar enable row level security;
alter table public.gonderiler enable row level security;
alter table public.hesap_gunluk enable row level security;
alter table public.gonderi_gunluk enable row level security;
alter table public.video_plani enable row level security;
alter table public.hesap_izinleri enable row level security;
alter table public.izin_istekleri enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select, insert, update, delete on public.markalar, public.video_plani to authenticated;
grant select, delete on public.hesaplar to authenticated;
grant update (marka_id) on public.hesaplar to authenticated;
grant select on public.gonderiler, public.hesap_gunluk, public.gonderi_gunluk,
  public.hesap_listesi, public.gonderi_listesi to authenticated;
grant execute on function public.sahip_mi(), public.bugun() to authenticated;

grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

create policy sahip on public.markalar for all to authenticated
  using ((select public.sahip_mi())) with check ((select public.sahip_mi()));
create policy sahip on public.video_plani for all to authenticated
  using ((select public.sahip_mi())) with check ((select public.sahip_mi()));
create policy sahip_okur on public.hesaplar for select to authenticated
  using ((select public.sahip_mi()));
create policy sahip_tasir on public.hesaplar for update to authenticated
  using ((select public.sahip_mi())) with check ((select public.sahip_mi()));
create policy sahip_siler on public.hesaplar for delete to authenticated
  using ((select public.sahip_mi()));
create policy sahip_okur on public.gonderiler for select to authenticated
  using ((select public.sahip_mi()));
create policy sahip_okur on public.hesap_gunluk for select to authenticated
  using ((select public.sahip_mi()));
create policy sahip_okur on public.gonderi_gunluk for select to authenticated
  using ((select public.sahip_mi()));
-- panel_sahibi, hesap_izinleri, izin_istekleri: kural yok, tarayıcıdan hiç okunmaz.
