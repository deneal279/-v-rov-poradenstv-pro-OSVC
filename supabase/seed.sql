-- Výchozí verze textů souhlasů (v1). Texty jsou zástupné – [DOPLNIT právníkem].
-- Na produkci publikuje nové verze admin; publikovaná verze se už nesmí měnit.
insert into public.consent_versions (consent_type, version, title, body_md, required, published_at) values
  ('zpracovani_udaju', 1, 'Souhlas se zpracováním osobních údajů',
   'Souhlasím se zpracováním svých osobních údajů a údajů o firmě za účelem posouzení úvěrové připravenosti a přípravy podkladů. [DOPLNIT právníkem – právní základ, rozsah, doba uložení, odkaz na zásady]',
   true, now()),
  ('predani_poradci', 1, 'Souhlas s předáním údajů poradci',
   'Souhlasím s předáním mých údajů, dokumentů a výsledku poradci – vázanému zástupci finanční skupiny – za účelem zprostředkování podnikatelského úvěru. [DOPLNIT právníkem]',
   false, now()),
  ('marketing', 1, 'Souhlas se zasíláním tipů a novinek',
   'Chci dostávat e-mailem tipy, jak zlepšit šanci na úvěr, a novinky ze služby. Souhlas mohu kdykoli odvolat. [DOPLNIT právníkem]',
   false, now())
on conflict (consent_type, version) do nothing;
