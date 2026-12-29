-- Marka logosu: markanın hesaplarından birinin profil resmi. Boşsa panel kendisi seçer.
alter table public.markalar
  add column logo_hesap_id uuid references public.hesaplar (id) on delete set null;
