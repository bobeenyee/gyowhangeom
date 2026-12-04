-- 교환점 중고거래 위치 인증 · 사진 필수 · 거래 장소
-- chat_identity.sql과 market_photo_handoff.sql 다음에 Supabase SQL Editor에서 실행합니다. 여러 번 실행해도 안전합니다.
-- 내 위치는 약 1km 단위로 반올림해 본인만 볼 수 있게 저장합니다. 거래 장소는 약 100m 단위로 물건과 함께 공개됩니다.
-- 휴대폰이 보낸 위치를 믿는 방식이라, 위치를 속이는 앱까지 막지는 못합니다.

create table if not exists public.market_areas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 40),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  verified_at timestamptz not null default now()
);
alter table public.market_areas enable row level security;
revoke all on public.market_areas from public, anon, authenticated;
grant select on public.market_areas to authenticated;
drop policy if exists market_area_own on public.market_areas;
create policy market_area_own on public.market_areas for select to authenticated
  using (user_id = (select auth.uid()));

alter table public.market_listings add column if not exists place_name text not null default '';
alter table public.market_listings add column if not exists place_lat double precision;
alter table public.market_listings add column if not exists place_lng double precision;
alter table public.market_listings add column if not exists published boolean not null default true;
alter table public.market_listings drop constraint if exists market_place_valid;
alter table public.market_listings add constraint market_place_valid check (
  char_length(place_name) <= 60
  and (place_lat is null or place_lat between -90 and 90)
  and (place_lng is null or place_lng between -180 and 180)
);
-- 앞으로 공개되는 물건에는 사진이 꼭 있어야 합니다(예전 물건은 그대로 둡니다).
alter table public.market_listings drop constraint if exists market_published_has_photo;
alter table public.market_listings add constraint market_published_has_photo
  check (not published or photo_path is not null) not valid;

-- 사진을 올리기 전의 물건은 본인에게만 보입니다.
drop policy if exists listing_read on public.market_listings;
create policy listing_read on public.market_listings for select to authenticated
  using (published or seller_id = (select auth.uid()));

create or replace function private.distance_km(p_lat1 double precision, p_lng1 double precision, p_lat2 double precision, p_lng2 double precision)
returns double precision language sql immutable set search_path = ''
as $$
  select 6371 * 2 * asin(least(1, sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lng2 - p_lng1) / 2), 2))));
$$;
revoke all on function private.distance_km(double precision, double precision, double precision, double precision) from public, anon, authenticated;

create or replace function public.verify_market_area(p_lat double precision, p_lng double precision, p_accuracy double precision, p_label text)
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception '위치를 확인하지 못했어요'; end if;
  if p_accuracy is null or p_accuracy < 0 or p_accuracy > 3000 then raise exception '위치가 정확하지 않아요. 창가나 밖에서 다시 시도해 주세요'; end if;
  if char_length(trim(coalesce(p_label, ''))) not between 1 and 40 then raise exception '동네 이름을 40자 안으로 적어 주세요'; end if;
  insert into public.market_areas(user_id, label, lat, lng, verified_at)
  values (uid, trim(p_label), round(p_lat::numeric, 2), round(p_lng::numeric, 2), now())
  on conflict (user_id) do update set label = excluded.label, lat = excluded.lat, lng = excluded.lng, verified_at = now();
end $$;

-- 사진을 붙이기 전의 초안을 만듭니다. 30일 안에 위치를 인증했고, 거래 장소가 그 위치에서 30km 안이어야 합니다.
create or replace function public.create_market_item(
  p_title text, p_description text, p_price_text text, p_category text,
  p_place_name text, p_place_lat double precision, p_place_lng double precision,
  p_handoff_date date, p_handoff_note text, p_can_hold boolean
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare area public.market_areas%rowtype;
declare new_id uuid;
declare nick text;
declare place_country text := '';
declare place_code text := '';
declare place_city text := '';
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if not exists (select 1 from public.university_verifications where user_id = uid and status = 'verified')
  then raise exception 'UNIVERSITY_NOT_VERIFIED'; end if;
  select * into area from public.market_areas where user_id = uid;
  if not found or area.verified_at < now() - interval '30 days' then raise exception 'AREA_NOT_VERIFIED'; end if;
  if char_length(trim(coalesce(p_place_name, ''))) not between 1 and 60 or p_place_lat is null or p_place_lng is null
    or p_place_lat not between -90 and 90 or p_place_lng not between -180 and 180
  then raise exception '거래할 장소를 정해 주세요'; end if;
  if private.distance_km(area.lat, area.lng, p_place_lat, p_place_lng) > 30
  then raise exception '거래 장소는 인증한 위치에서 30km 안이어야 해요'; end if;
  if (select count(*) from public.market_listings where seller_id = uid and created_at > now() - interval '1 hour') >= 20
  then raise exception '한 시간 게시글 작성 제한에 도달했습니다'; end if;
  select nickname into nick from public.people_profiles where user_id = uid;
  select country, country_code, city into place_country, place_code, place_city from public.exchange_assignments where user_id = uid;
  if not found then
    select country, country_code, city into place_country, place_code, place_city from public.exchange_interests where user_id = uid;
  end if;
  insert into public.market_listings(seller_id, seller_nickname, title, description, price_text, category, country, country_code, city,
    place_name, place_lat, place_lng, handoff_date, handoff_note, can_hold, published)
  values (uid, coalesce(nick, '교환학생'), trim(p_title), trim(coalesce(p_description, '')), trim(p_price_text), p_category,
    coalesce(place_country, ''), coalesce(place_code, ''), coalesce(place_city, ''),
    trim(p_place_name), round(p_place_lat::numeric, 3), round(p_place_lng::numeric, 3),
    p_handoff_date, left(trim(coalesce(p_handoff_note, '')), 250), coalesce(p_can_hold, false), false)
  returning id into new_id;
  return new_id;
end $$;

-- 사진이 실제로 올라갔을 때만 공개합니다.
create or replace function public.publish_market_item(p_listing_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare path text;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  select photo_path into path from public.market_listings where id = p_listing_id and seller_id = uid;
  if not found then raise exception '물건을 찾을 수 없어요'; end if;
  if path is null or not exists (select 1 from storage.objects where bucket_id = 'market-photos' and name = path)
  then raise exception '사진을 꼭 올려 주세요'; end if;
  update public.market_listings set published = true where id = p_listing_id;
end $$;

-- 물건을 지우면 그 물건의 거래 대화도 함께 지워집니다.
create or replace function public.delete_market_item(p_listing_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare path text;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  delete from public.market_listings where id = p_listing_id and seller_id = uid returning photo_path into path;
  if not found then raise exception '물건을 찾을 수 없어요'; end if;
  return path;
end $$;

-- 예전 앱은 사진과 거래 장소 없이 올리므로 더 이상 받지 않습니다.
create or replace function public.create_market_listing(p_title text, p_description text, p_price_text text, p_category text)
returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  raise exception '앱을 최신 버전으로 업데이트해 주세요. 이제 사진과 거래 장소가 필요해요';
end $$;

-- 공개되지 않은 초안만 있는 사람에게는 말을 걸 수 없습니다.
create or replace function private.can_contact(p_me uuid, p_other uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.people_profiles where user_id = p_other and discoverable)
    or exists (select 1 from public.friendships f where f.status = 'accepted'
      and ((f.requester_id = p_me and f.addressee_id = p_other) or (f.requester_id = p_other and f.addressee_id = p_me)))
    or exists (select 1 from public.market_listings l where l.seller_id = p_other and l.published)
    or exists (select 1 from public.market_conversations c
      where (c.buyer_id = p_other and c.seller_id = p_me) or (c.buyer_id = p_me and c.seller_id = p_other))
    or exists (select 1 from public.open_chat_messages m
      join public.open_chat_members mine on mine.room_id = m.room_id and mine.user_id = p_me
      where m.sender_id = p_other);
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'verify_market_area(double precision, double precision, double precision, text)',
    'create_market_item(text, text, text, text, text, double precision, double precision, date, text, boolean)',
    'publish_market_item(uuid)', 'delete_market_item(uuid)', 'create_market_listing(text, text, text, text)'
  ] loop
    execute 'revoke all on function public.' || fn || ' from public, anon';
    execute 'grant execute on function public.' || fn || ' to authenticated';
  end loop;
end $$;
