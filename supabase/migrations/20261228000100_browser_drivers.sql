-- Browser drivers are separate from any legacy email accounts.
create table amm.browser_drivers (
 id uuid primary key,
 credential bytea not null,
 display_name text check (char_length(display_name) between 1 and 24 and display_name !~ '[[:cntrl:]]'),
 best_ms integer,
 best_course text,
 earnings_paise bigint not null default 0,
 backup jsonb check(jsonb_typeof(backup)='object' and octet_length(backup::text)<=8192),
 saved_at timestamptz
);
create table amm.browser_runs (
 driver uuid references amm.browser_drivers(id) on delete cascade,
 mode text check(mode in ('race','normal')),
 course text,
 ticket uuid not null default gen_random_uuid(),
 started timestamptz not null default now(),
 primary key(driver,mode)
);
alter table amm.browser_drivers enable row level security;
alter table amm.browser_runs enable row level security;
create index browser_times on amm.browser_drivers(best_ms,id) where display_name is not null and best_ms is not null;
create index browser_earnings on amm.browser_drivers(earnings_paise desc,id) where display_name is not null and earnings_paise>0;

-- Only these routines have table privileges. A browser must prove ownership
-- on each write, even when the driver has no public name yet.
create function amm.browser_action(driver_id uuid,proof text,action_name text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 digest bytea;
 mode_name text:=payload->>'mode';
 course_name text:=payload->>'course';
 result_ticket uuid;
 active_run amm.browser_runs;
 amount integer;
begin
 if driver_id is null or proof is null or proof !~ '^[0-9a-f]{64}$' then raise exception 'Invalid credentials'; end if;
 digest:=sha256(convert_to(proof,'UTF8'));
 if action_name in ('start','name') then
   insert into amm.browser_drivers(id,credential) values(driver_id,digest) on conflict do nothing;
 end if;
 perform 1 from amm.browser_drivers where id=driver_id and credential=digest for update;
 if not found then
   if action_name='profile' then return null; end if;
   raise exception 'Unknown driver';
 end if;
 if action_name='name' then
   if nullif(trim(payload->>'name'),'') is null then raise exception 'Enter a name'; end if;
   update amm.browser_drivers set display_name=trim(payload->>'name') where id=driver_id;
 elsif action_name='backup' then
   update amm.browser_drivers set backup=payload->'progress',saved_at=now() where id=driver_id;
 elsif action_name='start' then
   if mode_name='race' and coalesce(course_name,'') not in ('pink-city','ghats','harbour') then raise exception 'Invalid course'; end if;
   insert into amm.browser_runs(driver,mode,course) values(driver_id,mode_name,course_name)
   on conflict(driver,mode) do update set ticket=excluded.ticket,course=excluded.course,started=now()
   returning ticket into result_ticket;
   return to_jsonb(result_ticket);
 elsif action_name='finish' then
   delete from amm.browser_runs where driver=driver_id and mode=mode_name and ticket=(payload->>'ticket')::uuid returning * into active_run;
   if not found or now()-active_run.started>interval '3 hours' then raise exception 'Invalid ticket'; end if;
   amount:=(payload->>'amount')::integer;
   if amount is null then raise exception 'Missing score'; end if;
   if mode_name='race' then
     if amount not between 150000 and 7200000 or amount>extract(epoch from now()-active_run.started)*1000+3000 then raise exception 'Invalid time'; end if;
     update amm.browser_drivers set best_ms=amount,best_course=active_run.course where id=driver_id and (best_ms is null or amount<best_ms);
   else
     if amount not between 1 and 1000000 or now()-active_run.started<interval '2 seconds' then raise exception 'Invalid fare'; end if;
     update amm.browser_drivers set earnings_paise=earnings_paise+amount where id=driver_id;
   end if;
   return to_jsonb((select display_name is not null from amm.browser_drivers where id=driver_id));
 elsif action_name<>'profile' then raise exception 'Unknown action';
 end if;
 return (select jsonb_build_object('name',display_name,'backup',backup,'saved_at',saved_at,'earnings',earnings_paise,'best',best_ms)
 from amm.browser_drivers where id=driver_id);
end $$;

create function amm.top_ten(category text,viewer uuid)
returns table(handle text,score bigint,course text,mine boolean)
language sql stable security definer set search_path='' as $$
 (select display_name,best_ms::bigint,best_course,id=viewer from amm.browser_drivers
  where category='race' and display_name is not null and best_ms is not null order by best_ms,id limit 10)
 union all
 (select display_name,earnings_paise,null::text,id=viewer from amm.browser_drivers
  where category='normal' and display_name is not null and earnings_paise>0 order by earnings_paise desc,id limit 10)
$$;
create function public.amm_driver(driver_id uuid,proof text,action_name text,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select amm.browser_action(driver_id,proof,action_name,payload)
$$;
create function public.amm_top_ten(category text,viewer uuid)
returns table(handle text,score bigint,course text,mine boolean)
language sql stable security invoker set search_path='' as $$
 select * from amm.top_ten(category,viewer)
$$;
revoke all on all tables in schema amm from public,anon,authenticated;
grant usage on schema amm to anon,authenticated;
revoke execute on function amm.browser_action(uuid,text,text,jsonb),amm.top_ten(text,uuid),public.amm_driver(uuid,text,text,jsonb),public.amm_top_ten(text,uuid) from public;
grant execute on function amm.browser_action(uuid,text,text,jsonb),amm.top_ten(text,uuid),public.amm_driver(uuid,text,text,jsonb),public.amm_top_ten(text,uuid) to anon,authenticated;
-- Retire the unused email-based endpoints without deleting old records.
revoke execute on function public.amm_profile(text,jsonb),public.amm_start(text),public.amm_finish(uuid,integer,integer),public.amm_board(text,text) from anon,authenticated;
