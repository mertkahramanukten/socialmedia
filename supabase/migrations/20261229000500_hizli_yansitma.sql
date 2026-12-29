-- YouTube'un kanal toplamı videoların sayacından bir iki gün geride kalabiliyor (yeni kanalda 0 görünür).
-- Videoların toplamı daha büyükse o yazılır; silinen videoların izlenmesi kanal toplamında kaldığı için küçükse yazılmaz.
create or replace function public.gunluk_kaydet(p_hesap uuid, p_toplam_gonderilerden boolean) returns void
language plpgsql volatile set search_path = '' as $$
begin
  update public.hesaplar h set
    toplam_izlenme = case when p_toplam_gonderilerden then t.izlenme else greatest(h.toplam_izlenme, t.izlenme) end,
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

-- Şimdiki toplamlar ve bugünün kaydı da düzelir; yoksa yarınki artış bu farkı bugün kazanılmış sayardı.
with t as (
  select p.hesap_id, sum(p.izlenme)::bigint as izlenme
  from public.gonderiler p join public.hesaplar h on h.id = p.hesap_id
  where h.platform = 'youtube' and p.yayinda group by p.hesap_id
), g as (
  update public.hesap_gunluk d set toplam_izlenme = greatest(d.toplam_izlenme, t.izlenme)
  from t where d.hesap_id = t.hesap_id and d.gun = public.bugun()
)
update public.hesaplar h set toplam_izlenme = greatest(h.toplam_izlenme, t.izlenme)
from t where h.id = t.hesap_id;

-- Önceki kaydı olmayan gönderi bugün yayınlandıysa bütün izlenmesi bugünün artışıdır. Dün son okumadan sonra
-- yayınlanan da öyle sayılır, ama yalnızca hesap dün de izleniyorduysa.
create or replace view public.gonderi_listesi with (security_invoker = on) as
select p.id, p.hesap_id, h.marka_id, h.platform, h.kullanici_adi, p.tur, p.baslik,
       p.url, p.kapak_url, p.yayin_tarihi, p.izlenme, p.begeni, p.yorum,
       p.paylasim, p.kaydetme, p.guncellendi,
       p.izlenme - case when o.gun is not null then o.izlenme
         when (p.yayin_tarihi at time zone 'Europe/Istanbul')::date >= public.bugun() then 0
         when (p.yayin_tarihi at time zone 'Europe/Istanbul')::date = public.bugun() - 1 and exists (
           select 1 from public.hesap_gunluk d where d.hesap_id = p.hesap_id and d.gun < public.bugun()) then 0
       end as izlenme_artis,
       p.grup
from public.gonderiler p
join public.hesaplar h on h.id = p.hesap_id
left join lateral (
  select g.gun, g.izlenme from public.gonderi_gunluk g
  where g.gonderi_id = p.id and g.gun < public.bugun()
  order by g.gun desc limit 1
) o on true
where p.yayinda;

-- Üç saat yerine 15 dakikada bir (aynı adla yazmak eski zamanlamanın yerine geçer).
select cron.schedule('hesaplari-yenile', '7,22,37,52 * * * *', 'select gizli.yenile_tetikle()');
