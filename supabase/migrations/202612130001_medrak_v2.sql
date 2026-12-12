alter table public.menu_snapshots add column settings jsonb not null default '{}';
alter table public.menu_drafts add column settings jsonb not null default '{}';

create table public.menu_history(
 revision bigint generated always as identity primary key,
 items jsonb not null, settings jsonb not null,
 saved_at timestamptz not null, source text not null
);
alter table public.menu_history enable row level security;
revoke all on public.menu_history from public,anon,authenticated;
grant select on public.menu_history to authenticated;
create policy editor_history on public.menu_history for select to authenticated using
(exists(select 1 from public.menu_editors e where e.user_id=(select auth.uid())));
insert into public.menu_history(items,settings,saved_at,source)
select items,settings,updated_at,'draft' from public.menu_drafts where branch_slug='main'
union all select items,settings,updated_at,'published' from public.menu_snapshots where branch_slug='main';

create function public.save_medrak(p_items jsonb,p_settings jsonb,p_live timestamptz,p_draft timestamptz,p_publish boolean)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare a timestamptz; b timestamptz; stamp timestamptz;
begin
 if not exists(select from public.menu_editors where user_id=auth.uid()) then raise exception 'editor only'; end if;
 select updated_at into a from public.menu_snapshots where branch_slug='main' for update;
 select updated_at into b from public.menu_drafts where branch_slug='main' for update;
 if a is null or a is distinct from p_live or b is distinct from p_draft then raise exception 'version conflict'; end if;
 if jsonb_typeof(p_settings)<>'object' or jsonb_array_length(p_items)<1 or exists(
 select from jsonb_array_elements(p_items) x where jsonb_typeof(x->'price') is distinct from 'number' or jsonb_typeof(x->'kcal') is distinct from 'number'
 or (x->>'price')::numeric<0 or (x->>'kcal')::numeric<0 or not exists(select from jsonb_array_elements(p_settings->'categories') c where c->>0=x->>'category')) then raise exception 'invalid menu'; end if;
 stamp:=clock_timestamp();
 insert into public.menu_drafts(branch_slug,items,settings,updated_at) values('main',p_items,p_settings,stamp)
 on conflict(branch_slug) do update set items=excluded.items,settings=excluded.settings,updated_at=stamp;
 if p_publish then
 update public.menu_snapshots set items=p_items,settings=p_settings,updated_at=stamp where branch_slug='main';
 insert into public.menu_history(items,settings,saved_at,source) values(p_items,p_settings,stamp,'published');
 end if;
 return stamp;
end $$;
revoke all on function public.save_medrak from public,anon;
grant execute on function public.save_medrak to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('medrak-menu','medrak-menu',true,2097152,array['image/webp']);
create policy medrak_upload on storage.objects for insert to authenticated
 with check(bucket_id='medrak-menu' and exists(select from public.menu_editors where user_id=(select auth.uid())));

create table public.menu_counts(
 day date not null,hour smallint not null,event text not null, item text not null, total bigint not null default 1,
 primary key(day,hour,event,item)
);
alter table public.menu_counts enable row level security;
revoke all on public.menu_counts from public,anon,authenticated;
grant select on public.menu_counts to authenticated;
create policy editor_counts on public.menu_counts for select to authenticated using
(exists(select from public.menu_editors where user_id=(select auth.uid())));
create function public.medrak_hit(kind text, product text default '') returns void
language plpgsql security definer set search_path='' as $$
declare local_time timestamp:=now() at time zone 'Asia/Riyadh';
begin
 if kind in ('view_ar','view_en','reward','miss','search') then product:='';
 elsif kind in ('open','match') and length(product)<=64 and exists(
 select from public.menu_snapshots s,jsonb_array_elements(s.items) x where s.branch_slug='main' and x->>'id'=product and not coalesce((x->>'hidden')::boolean,false)) then null;
 else return; end if;
 insert into public.menu_counts(day,hour,event,item) values(local_time::date,extract(hour from local_time)::int,kind,product)
 on conflict(day,hour,event,item) do update set total=public.menu_counts.total+1;
end $$;
revoke all on function public.medrak_hit from public;
grant execute on function public.medrak_hit to anon,authenticated;
