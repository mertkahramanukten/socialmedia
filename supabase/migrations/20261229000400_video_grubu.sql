-- Aynı videonun farklı platformlardaki gönderileri panelde metinlerinden eşleşir.
-- grup yalnızca elle birleştirme ya da ayırma yapılınca dolar: aynı grup birlikte, farklı gruplar ayrı durur.
alter table public.gonderiler add column grup uuid;

grant update (grup) on public.gonderiler to authenticated;
create policy sahip_gruplar on public.gonderiler for update to authenticated
  using ((select public.sahip_mi())) with check ((select public.sahip_mi()));

create or replace view public.gonderi_listesi with (security_invoker = on) as
select p.id, p.hesap_id, h.marka_id, h.platform, h.kullanici_adi, p.tur, p.baslik,
       p.url, p.kapak_url, p.yayin_tarihi, p.izlenme, p.begeni, p.yorum,
       p.paylasim, p.kaydetme, p.guncellendi,
       p.izlenme - o.izlenme as izlenme_artis,
       p.grup
from public.gonderiler p
join public.hesaplar h on h.id = p.hesap_id
left join lateral (
  select g.izlenme from public.gonderi_gunluk g
  where g.gonderi_id = p.id and g.gun < public.bugun()
  order by g.gun desc limit 1
) o on true
where p.yayinda;
