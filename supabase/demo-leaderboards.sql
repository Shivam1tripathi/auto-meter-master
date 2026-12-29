-- Optional demo data. Each fictional driver has a time in ms and fares in paise.
-- Fixed IDs make repeated runs safe. No login credentials are issued.
insert into amm.browser_drivers (id,credential,display_name,best_ms,best_course,earnings_paise)
select ('a77de000-8ea3-45a7-93be-' || lpad(n::text,12,'0'))::uuid,
       sha256(uuid_send(gen_random_uuid())), name, ms, track, paise
from (values
 (1,'Aarav',615380,'pink-city',7500),
 (2,'Meera',636915,'harbour',13500),
 (3,'Kabir',665642,'ghats',5100),
 (4,'Zoya',702120,'pink-city',10900),
 (5,'Dev',737775,'harbour',8800),
 (6,'Simran',768510,'ghats',15000),
 (7,'Ishaan',804240,'pink-city',3500),
 (8,'Tara',851680,'harbour',9700),
 (9,'Arjun',899405,'ghats',6400),
 (10,'Naina',958990,'pink-city',12100)
) as sample(n,name,ms,track,paise)
on conflict(id) do nothing;
