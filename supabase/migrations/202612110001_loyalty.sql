-- Stage in a test project before deploying the wallet integrations.
create schema medrak_loyalty;
grant usage on schema medrak_loyalty to anon, authenticated;

create table medrak_loyalty.rules (
 id bigint generated always as identity primary key,
 target int not null check (target between 2 and 30),
 eligible text[] not null check (cardinality(eligible)>0),
 gifts text[] not null check (cardinality(gifts)>0)
);
insert into medrak_loyalty.rules(target,eligible,gifts)
values (6, array['MAHbeSXE8nY','MAHbeYznl88','MAHbeTLsXgI','MAHbeYf-HCk','MAHbeVZuTDM'],
           array['MAHbeSXE8nY','MAHbeYznl88']);

create table medrak_loyalty.staff (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table medrak_loyalty.cards (
 id uuid primary key default gen_random_uuid(),
 view_key uuid not null unique default gen_random_uuid(),
 rule_id bigint references medrak_loyalty.rules,
 stamps int not null default 0 check (stamps >= 0)
);
create table medrak_loyalty.purchases (
 invoice text primary key,
 card_id uuid not null references medrak_loyalty.cards,
 lines jsonb not null,
 counted int not null default 0,
 cashier_id uuid not null,
 created_at timestamptz not null default now()
);
create table medrak_loyalty.rewards (
 id uuid primary key default gen_random_uuid(),
 card_id uuid not null references medrak_loyalty.cards,
 rule_id bigint not null references medrak_loyalty.rules,
 redeemed_at timestamptz,
 redeemed_by uuid,
 redeemed_item text
);
create index loyalty_rewards_available on medrak_loyalty.rewards(card_id) where redeemed_at is null;

alter table medrak_loyalty.rules enable row level security;
alter table medrak_loyalty.staff enable row level security;
alter table medrak_loyalty.cards enable row level security;
alter table medrak_loyalty.purchases enable row level security;
alter table medrak_loyalty.rewards enable row level security;
revoke all on all tables in schema medrak_loyalty from public, anon, authenticated;

create function medrak_loyalty.state(card uuid, cashier boolean)
returns jsonb language sql security invoker set search_path = '' as $$
 select jsonb_build_object('card', c.id, 'stamps', c.stamps, 'target', r.target,
   'eligible', to_jsonb(r.eligible),
   'rewards', coalesce((select jsonb_agg(
     case when cashier then jsonb_build_object('id', g.id, 'gifts', rr.gifts)
     else jsonb_build_object('gifts', rr.gifts) end order by g.id)
     from medrak_loyalty.rewards g join medrak_loyalty.rules rr on rr.id=g.rule_id
     where g.card_id=c.id and g.redeemed_at is null), '[]'::jsonb))
 from medrak_loyalty.cards c join medrak_loyalty.rules r
   on r.id=coalesce(c.rule_id,(select max(id) from medrak_loyalty.rules))
 where c.id=card;
$$;

-- Private implementation only. The exposed function below is a security invoker.
create function medrak_loyalty.perform(action_name text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := auth.uid();
 card medrak_loyalty.cards%rowtype;
 current_rule medrak_loyalty.rules%rowtype;
 gift medrak_loyalty.rewards%rowtype;
 line record;
 item text;
 receipt text;
 quantity int;
 earned int := 0;
 staff_member boolean;
 administrator boolean;
begin
 if action_name='join' then
   insert into medrak_loyalty.cards default values returning * into card;
   return medrak_loyalty.state(card.id,false) || jsonb_build_object('viewKey',card.view_key);
 end if;
 if action_name='view' then
   return medrak_loyalty.state((select c.id from medrak_loyalty.cards c
     where c.view_key=(payload->>'viewKey')::uuid),false);
 end if;

 select exists(select 1 from public.menu_editors e where e.user_id=actor) into administrator;
 select (administrator or exists(select 1 from medrak_loyalty.staff s where s.user_id=actor))
 into staff_member;
 if not staff_member then raise exception 'STAFF_ACCESS_REQUIRED' using errcode='42501'; end if;
 if action_name='staff' then return jsonb_build_object('canConfigure',administrator); end if;

 if action_name='rule' or action_name='configure' then
   if not administrator then raise exception 'ADMIN_ACCESS_REQUIRED' using errcode='42501'; end if;
   if action_name='configure' then
     if jsonb_typeof(payload->'eligible') is distinct from 'array' or
        jsonb_typeof(payload->'gifts') is distinct from 'array' then raise exception 'INVALID_RULE'; end if;
     -- Independent cycles are pinned to a version when the first stamp is earned.
     insert into medrak_loyalty.rules(target,eligible,gifts)
     values ((payload->>'target')::int,
       array(select distinct value from jsonb_array_elements_text(payload->'eligible')),
       array(select distinct value from jsonb_array_elements_text(payload->'gifts')));
   end if;
   select * into current_rule from medrak_loyalty.rules order by id desc limit 1;
   return jsonb_build_object('target',current_rule.target,'eligible',current_rule.eligible,'gifts',current_rule.gifts);
 end if;

 select * into card from medrak_loyalty.cards c where c.id=(payload->>'card')::uuid for update;
 if not found then raise exception 'CARD_NOT_FOUND'; end if;
 if action_name='lookup' then return medrak_loyalty.state(card.id,true); end if;
 if action_name='redeem' then
   select * into gift from medrak_loyalty.rewards g where g.id=(payload->>'reward')::uuid
     and g.card_id=card.id and g.redeemed_at is null for update;
   if not found then raise exception 'REWARD_UNAVAILABLE'; end if;
   select * into current_rule from medrak_loyalty.rules r where r.id=gift.rule_id;
   item := payload->>'item';
   if item is null or not (item=any(current_rule.gifts)) then raise exception 'INELIGIBLE_REWARD'; end if;
   update medrak_loyalty.rewards set redeemed_at=now(), redeemed_by=actor, redeemed_item=item where id=gift.id;
   return medrak_loyalty.state(card.id,true);
 end if;
 if action_name<>'stamp' then raise exception 'UNKNOWN_ACTION'; end if;

 receipt := upper(btrim(payload->>'invoice'));
 if receipt is null or char_length(receipt) not between 1 and 80 or
    jsonb_typeof(payload->'lines') is distinct from 'array' then raise exception 'INVALID_PURCHASE'; end if;
 if jsonb_array_length(payload->'lines') not between 1 and 30 then raise exception 'INVALID_PURCHASE'; end if;
 insert into medrak_loyalty.purchases(invoice,card_id,lines,cashier_id)
 values (receipt,card.id,payload->'lines',actor) on conflict (invoice) do nothing;
 if not found then raise exception 'DUPLICATE_INVOICE'; end if;
 for line in select value from jsonb_array_elements(payload->'lines') loop
   item := line.value->>'item';
   quantity := (line.value->>'quantity')::int;
   if item is null or quantity is null or quantity not between 1 and 30 then raise exception 'INVALID_PURCHASE'; end if;
   for unit in 1..quantity loop
     select * into current_rule from medrak_loyalty.rules
       where id=coalesce(card.rule_id,(select max(id) from medrak_loyalty.rules));
     if item=any(current_rule.eligible) then
       earned := earned+1;
       card.rule_id := current_rule.id;
       card.stamps := card.stamps+1;
       if card.stamps=current_rule.target then
         insert into medrak_loyalty.rewards(card_id,rule_id) values (card.id,current_rule.id);
         card.rule_id := null;
         card.stamps := 0;
       end if;
     end if;
   end loop;
 end loop;
 if earned=0 then raise exception 'NO_ELIGIBLE_ITEMS'; end if;
 update medrak_loyalty.cards set rule_id=card.rule_id,stamps=card.stamps where id=card.id;
 update medrak_loyalty.purchases set counted=earned where invoice=receipt;
 return medrak_loyalty.state(card.id,true) || jsonb_build_object('added',earned);
end;
$$;

revoke execute on all functions in schema medrak_loyalty from public, anon, authenticated;
grant execute on function medrak_loyalty.perform(text,jsonb) to anon,authenticated;
create function public.medrak_loyalty_action(action_name text,payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select medrak_loyalty.perform(action_name,payload);
$$;
revoke execute on function public.medrak_loyalty_action(text,jsonb) from public;
grant execute on function public.medrak_loyalty_action(text,jsonb) to anon,authenticated;
