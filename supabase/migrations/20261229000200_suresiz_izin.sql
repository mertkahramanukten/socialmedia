-- Instagram izni süresizdir: bitiş tarihi boş olabilir.
alter table public.hesap_izinleri alter column erisim_bitis drop not null;
