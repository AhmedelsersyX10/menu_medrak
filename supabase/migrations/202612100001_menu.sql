create table public.menu_editors (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.menu_branches (slug text primary key, name text not null, active boolean not null default false);
insert into public.menu_branches values ('main','مدراك',true);
create table public.menu_snapshots (
 branch_slug text primary key references public.menu_branches(slug),
 items jsonb not null check (jsonb_typeof(items)='array'),
 updated_at timestamptz not null default now()
);
create table public.menu_drafts (like public.menu_snapshots including defaults including constraints including indexes);
alter table public.menu_drafts add foreign key (branch_slug) references public.menu_branches(slug);
create table public.menu_branch_overrides (
 branch_slug text references public.menu_branches(slug),
 item_id text not null,
 price numeric(9,2) check (price >= 0),
 available boolean,
 primary key (branch_slug,item_id)
);
alter table public.menu_editors enable row level security;
alter table public.menu_branches enable row level security;
alter table public.menu_snapshots enable row level security;
alter table public.menu_drafts enable row level security;
alter table public.menu_branch_overrides enable row level security;
revoke all on public.menu_editors,public.menu_branches,public.menu_snapshots,public.menu_drafts,public.menu_branch_overrides from anon, authenticated;
grant select on public.menu_editors to authenticated;
grant select on public.menu_branches,public.menu_snapshots,public.menu_branch_overrides to anon,authenticated;
grant insert,update on public.menu_snapshots to authenticated;
grant select,insert,update on public.menu_drafts to authenticated;
create policy own_editor on public.menu_editors for select to authenticated using (user_id=(select auth.uid()));
create policy active_branch on public.menu_branches for select using (active);
create policy live_menu on public.menu_snapshots for select using (exists(select 1 from public.menu_branches b where b.slug=branch_slug and active));
create policy live_overrides on public.menu_branch_overrides for select using (exists(select 1 from public.menu_branches b where b.slug=branch_slug and active));
create policy editors_insert_snapshot on public.menu_snapshots for insert to authenticated with check (exists (select 1 from public.menu_editors e where e.user_id = (select auth.uid())));
create policy editors_update_snapshot on public.menu_snapshots for update to authenticated using (exists (select 1 from public.menu_editors e where e.user_id = (select auth.uid()))) with check (exists (select 1 from public.menu_editors e where e.user_id = (select auth.uid())));
create policy editors_drafts on public.menu_drafts for all to authenticated using (exists (select 1 from public.menu_editors e where e.user_id = (select auth.uid()))) with check (exists (select 1 from public.menu_editors e where e.user_id = (select auth.uid())));
create function public.read_branch_menu(requested_branch text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(case when o.item_id is null then p.item else p.item ||
    jsonb_strip_nulls(jsonb_build_object('price',o.price,'available',o.available)) end order by p.ord),'[]'::jsonb)
  from public.menu_snapshots s join public.menu_branches b on b.slug=requested_branch and b.active
  cross join lateral jsonb_array_elements(s.items) with ordinality p(item,ord)
  left join public.menu_branch_overrides o on o.branch_slug=b.slug and o.item_id=p.item->>'id'
  where s.branch_slug='main' and not coalesce((p.item->>'hidden')::boolean,false)
$$;
revoke all on function public.read_branch_menu(text) from public;
grant execute on function public.read_branch_menu(text) to anon,authenticated;
