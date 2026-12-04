-- 교환점 겹치지 않는 닉네임 · 닉네임 검색
-- friends_messages.sql 다음에 Supabase SQL Editor에서 실행합니다. 여러 번 실행해도 안전합니다.
-- 띄어쓰기와 대소문자만 다른 이름은 같은 이름으로 봅니다. 가입 직후의 기본 이름 '교환학생'은 예외입니다.

create unique index if not exists people_nickname_unique_idx
  on public.people_profiles (lower(regexp_replace(nickname, '[\s\u200B-\u200D\uFEFF]+', '', 'g')))
  where lower(regexp_replace(nickname, '[\s\u200B-\u200D\uFEFF]+', '', 'g')) <> '교환학생';

create or replace function private.nickname_key(p_nickname text)
returns text language sql immutable set search_path = ''
as $$
  select lower(regexp_replace(coalesce(p_nickname, ''), '[\s\u200B-\u200D\uFEFF]+', '', 'g'));
$$;
revoke all on function private.nickname_key(text) from public, anon, authenticated;

-- 내가 쓰고 있는 이름은 쓸 수 있는 이름으로 봅니다.
create or replace function public.is_nickname_available(p_nickname text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare wanted text := private.nickname_key(p_nickname);
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if char_length(wanted) < 1 or char_length(trim(p_nickname)) > 32 or wanted in ('교환학생', '익명교환학생') then return false; end if;
  return not exists (
    select 1 from public.people_profiles p
    where lower(regexp_replace(p.nickname, '[\s\u200B-\u200D\uFEFF]+', '', 'g')) = wanted and p.user_id <> uid
  );
end $$;

-- 이름 일부로 찾으면 프로필을 공개하고 대학 인증을 마친 사람만 나옵니다.
-- 닉네임을 정확히 알면 누구든 찾을 수 있지만, 공개하지 않은 사람은 닉네임만 보입니다. 서로 차단한 사람은 나오지 않습니다.
drop function if exists public.search_people(text);
create function public.search_people(p_query text)
returns table (
  user_id uuid, nickname text, home_university text, intro text,
  interests text[], travel_style text[], university_id text,
  university_name text, city text, country text, country_code text,
  year integer, term text, latitude double precision, longitude double precision, is_public boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare wanted text := private.nickname_key(p_query);
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if char_length(wanted) < 1 or char_length(wanted) > 32 then return; end if;
  return query
    select p.user_id, p.nickname,
      case when open.yes and p.show_home_university then p.home_university end,
      case when open.yes then p.intro end,
      case when open.yes then p.interests end,
      case when open.yes then p.travel_style end,
      e.university_id, e.university_name, e.city, e.country, e.country_code, e.year, e.term, e.latitude, e.longitude,
      open.yes
    from public.people_profiles p
    cross join lateral (select p.discoverable and private.is_verified_student(p.user_id) as yes, private.nickname_key(p.nickname) as key) open
    left join public.exchange_assignments e on e.user_id = p.user_id and open.yes
    where p.user_id <> uid
      and not private.is_blocked_pair(uid, p.user_id)
      and ((open.key = wanted and open.key not in ('교환학생', '익명교환학생')) or (open.yes and position(wanted in open.key) > 0))
    order by open.key = wanted desc, position(wanted in open.key), char_length(p.nickname), p.nickname
    limit 30;
end $$;

-- 닉네임을 정한 사람이면 공개 여부와 상관없이 친구 요청을 받을 수 있습니다. 1:1 대화는 친구가 된 뒤에 시작됩니다.
create or replace function public.request_friend(p_user_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare existing public.friendships%rowtype;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if not private.is_verified_student(uid) then raise exception 'UNIVERSITY_NOT_VERIFIED'; end if;
  if p_user_id is null or p_user_id = uid then raise exception '나에게는 친구 요청을 보낼 수 없어요'; end if;
  if private.is_blocked_pair(uid, p_user_id) then raise exception '이 사용자에게는 보낼 수 없어요'; end if;

  select * into existing from public.friendships
    where (requester_id = uid and addressee_id = p_user_id) or (requester_id = p_user_id and addressee_id = uid)
    for update;
  if found then
    -- 상대가 먼저 보낸 요청이 있으면 바로 친구가 됩니다.
    if existing.status = 'pending' and existing.addressee_id = uid then
      update public.friendships set status = 'accepted'
        where requester_id = existing.requester_id and addressee_id = uid;
      return 'accepted';
    end if;
    return existing.status;
  end if;

  if not exists (select 1 from public.people_profiles p
    where p.user_id = p_user_id and private.nickname_key(p.nickname) not in ('교환학생', '익명교환학생'))
  then raise exception '사용자를 찾을 수 없어요'; end if;
  if (select count(*) from public.friendships
      where requester_id = uid and created_at > now() - interval '1 day') >= 30
  then raise exception '친구 요청은 하루에 30번까지 보낼 수 있어요'; end if;
  insert into public.friendships(requester_id, addressee_id) values (uid, p_user_id)
  on conflict do nothing;
  return 'pending';
end $$;

-- 비공개인 사람의 학교와 도시는 친구가 된 뒤에만 보입니다. 요청을 보내거나 받은 것만으로는 보이지 않습니다.
create or replace function public.list_friends()
returns table (user_id uuid, nickname text, university_name text, city text, status text, incoming boolean)
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  return query
    select other.id, coalesce(p.nickname, '교환학생'), coalesce(e.university_name, ''), coalesce(e.city, ''),
      f.status, f.addressee_id = uid
    from public.friendships f
    cross join lateral (select case when f.requester_id = uid then f.addressee_id else f.requester_id end as id) other
    left join public.people_profiles p on p.user_id = other.id
    left join public.exchange_assignments e on e.user_id = other.id and (f.status = 'accepted' or p.discoverable)
    where uid in (f.requester_id, f.addressee_id) and not private.is_blocked_pair(uid, other.id)
    order by f.created_at desc limit 500;
end $$;

revoke all on function public.is_nickname_available(text) from public, anon;
revoke all on function public.search_people(text) from public, anon;
grant execute on function public.is_nickname_available(text) to authenticated;
grant execute on function public.search_people(text) to authenticated;
