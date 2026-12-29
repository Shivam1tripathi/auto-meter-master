create schema if not exists amm;
revoke all on schema amm from public, anon, authenticated;
create table amm.drivers(
 id uuid primary key references auth.users(id) on delete cascade,
 handle text not null check(handle ~ '^[A-Za-z0-9_]{3,20}$'),
 backup jsonb check(jsonb_typeof(backup)='object' and octet_length(backup::text)<=8192),
 saved_at timestamptz
);
create unique index driver_handle on amm.drivers(lower(handle));
create table amm.starts(
 driver uuid primary key references amm.drivers(id) on delete cascade,
 ticket uuid not null default gen_random_uuid(),
 track text not null check(track in ('pink-city','ghats','harbour')),
 started timestamptz not null default now()
);
create table amm.results(
 ticket uuid primary key,
 driver uuid not null references amm.drivers(id) on delete cascade,
 track text not null,
 elapsed integer not null check(elapsed between 150000 and 7200000),
 place smallint not null check(place between 1 and 12),
 finished timestamptz not null default now()
);
create index race_times on amm.results(track,finished,driver,elapsed);
create index race_wins on amm.results(finished,driver) where place=1;
alter table amm.drivers enable row level security;
alter table amm.starts enable row level security;
alter table amm.results enable row level security;

create function public.amm_profile(new_handle text default null, progress jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Sign in first'; end if;
 if new_handle is not null then
  insert into amm.drivers(id,handle) values(uid,trim(new_handle))
    on conflict(id) do update set handle=excluded.handle;
 end if;
 if progress is not null then
  update amm.drivers set backup=progress,saved_at=now() where id=uid;
  if not found then raise exception 'Choose a driver name'; end if;
 end if;
 return (select jsonb_build_object('handle',handle,'backup',backup,'saved_at',saved_at)
 from amm.drivers where id=uid);
end $$;

create function public.amm_start(course text) returns uuid
language sql security definer set search_path='' as $$
 insert into amm.starts(driver,track) values(auth.uid(),course)
 on conflict(driver) do update set ticket=excluded.ticket,track=excluded.track,started=now()
 returning ticket
$$;
create function public.amm_finish(run_id uuid, duration_ms integer, position_no integer)
returns void language plpgsql security definer set search_path='' as $$
declare run amm.starts;
begin
 delete from amm.starts where driver=auth.uid() and ticket=run_id returning * into run;
 if not found or now()-run.started > interval '3 hours'
   or duration_ms > extract(epoch from now()-run.started)*1000+3000 then
   raise exception 'Invalid race session';
 end if;
 insert into amm.results(ticket,driver,track,elapsed,place)
 values(run.ticket,run.driver,run.track,duration_ms,position_no);
end $$;

-- Only public names and ranked scores leave the private schema.
create function public.amm_board(course text,period text)
returns table(standing bigint,handle text,score bigint,mine boolean)
language sql stable security definer set search_path='' as $$
 with scores as (
  select driver, case when course='wins' then count(*) else min(elapsed)::bigint end as value
  from amm.results
  where ((course='wins' and place=1) or track=course)
  and finished >= case period
    when 'today' then date_trunc('day',now(),'Asia/Kolkata')
    when 'week' then date_trunc('week',now(),'Asia/Kolkata')
    when 'all' then '-infinity'::timestamptz else 'infinity'::timestamptz end
  group by driver
 ), ranked as (
  select rank() over(order by case when course='wins' then -value else value end) as pos,
   d.handle,value,coalesce(driver=auth.uid(),false) as own
  from scores join amm.drivers d on d.id=driver
 ), numbered as (
  select *,row_number() over(order by pos,handle) as n from ranked
 )
 select pos,handle,value,own from numbered where n<=50 or own order by n
$$;
revoke all on function public.amm_profile(text,jsonb), public.amm_start(text),
 public.amm_finish(uuid,integer,integer),public.amm_board(text,text) from public,anon,authenticated;
grant execute on function public.amm_profile(text,jsonb),public.amm_start(text),
 public.amm_finish(uuid,integer,integer) to authenticated;
grant execute on function public.amm_board(text,text) to anon,authenticated;
