-- 교환점 단톡방 이름 선택(닉네임/익명)과 프로필에서 시작하는 1:1 채팅
-- nickname_search.sql 다음에 Supabase SQL Editor에서 실행합니다. 여러 번 실행해도 안전합니다.
-- 이 파일을 적용한 뒤에는 open_chat.sql, chat_moderation.sql, friends_messages.sql을 다시 실행하지 마세요(함수가 예전 것으로 돌아갑니다).
-- 익명으로 쓴 메시지는 작성자 id를 public 스키마에 남기지 않습니다. 방마다 '익명 번호'만 보입니다.
-- 익명으로 시작한 1:1 대화는 닉네임으로 하는 대화와 따로 저장되고, 상대에게 id를 알려 주지 않습니다.

-- 1. 단톡방 이름 선택 ---------------------------------------------------------
alter table public.open_chat_members add column if not exists anonymous boolean not null default false;
alter table public.open_chat_messages alter column sender_id drop not null;
alter table public.open_chat_messages add column if not exists anonymous boolean not null default false;
alter table public.open_chat_messages add column if not exists member_no integer;
alter table public.open_chat_messages drop constraint if exists open_chat_anonymous_has_no_sender;
alter table public.open_chat_messages add constraint open_chat_anonymous_has_no_sender
  check (anonymous = (sender_id is null));

create table if not exists private.open_chat_message_authors (
  message_id uuid primary key references public.open_chat_messages(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade
);
create index if not exists open_chat_message_author_idx on private.open_chat_message_authors (author_id);
insert into private.open_chat_message_authors(message_id, author_id)
select id, sender_id from public.open_chat_messages where sender_id is not null
on conflict do nothing;

-- 닉네임일 때와 익명일 때 번호가 달라서, 번호로 두 이름을 연결할 수 없습니다.
create table if not exists private.open_chat_handles (
  room_id uuid not null references public.open_chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  anonymous boolean not null,
  member_no integer not null,
  primary key (room_id, user_id, anonymous),
  unique (room_id, anonymous, member_no)
);
create table if not exists private.open_chat_handle_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  room_id uuid not null references public.open_chat_rooms(id) on delete cascade,
  member_no integer not null,
  primary key (blocker_id, room_id, member_no)
);
alter table private.open_chat_message_authors enable row level security;
alter table private.open_chat_handles enable row level security;
alter table private.open_chat_handle_blocks enable row level security;

create or replace function private.open_chat_handle(p_room_id uuid, p_user_id uuid, p_anonymous boolean)
returns integer language plpgsql security definer set search_path = ''
as $$
declare found_no integer;
begin
  select h.member_no into found_no from private.open_chat_handles h
    where h.room_id = p_room_id and h.user_id = p_user_id and h.anonymous = p_anonymous;
  if found_no is not null then return found_no; end if;
  perform pg_advisory_xact_lock(hashtext('openchat:' || p_room_id::text));
  insert into private.open_chat_handles(room_id, user_id, anonymous, member_no)
  select p_room_id, p_user_id, p_anonymous, coalesce(max(h.member_no), 0) + 1
    from private.open_chat_handles h where h.room_id = p_room_id and h.anonymous = p_anonymous
  on conflict (room_id, user_id, anonymous) do nothing;
  select h.member_no into found_no from private.open_chat_handles h
    where h.room_id = p_room_id and h.user_id = p_user_id and h.anonymous = p_anonymous;
  return found_no;
end $$;

create or replace function private.require_room_member(p_room_id uuid)
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if not exists (select 1 from public.open_chat_members where room_id = p_room_id and user_id = uid)
  then raise exception '먼저 방에 입장해 주세요'; end if;
  return uid;
end $$;
revoke all on function private.open_chat_handle(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function private.require_room_member(uuid) from public, anon, authenticated;

create or replace function public.set_open_chat_identity(p_room_id uuid, p_anonymous boolean)
returns text language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_room_member(p_room_id);
begin
  update public.open_chat_members set anonymous = coalesce(p_anonymous, false) where room_id = p_room_id and user_id = uid;
  if p_anonymous then return '익명' || private.open_chat_handle(p_room_id, uid, true); end if;
  return (select nickname from public.people_profiles where user_id = uid);
end $$;

create or replace function public.get_open_chat_identity(p_room_id uuid)
returns table (anonymous boolean, name text) language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_room_member(p_room_id);
declare is_anon boolean;
begin
  select m.anonymous into is_anon from public.open_chat_members m where m.room_id = p_room_id and m.user_id = uid;
  return query select is_anon, case when is_anon then '익명' || private.open_chat_handle(p_room_id, uid, true)
    else (select p.nickname from public.people_profiles p where p.user_id = uid) end;
end $$;

create or replace function public.send_open_chat_message(p_room_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare nick text;
declare is_anon boolean;
declare handle integer;
declare new_id uuid;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if not exists (select 1 from public.university_verifications where user_id = uid and status = 'verified')
  then raise exception 'UNIVERSITY_NOT_VERIFIED'; end if;
  select m.anonymous into is_anon from public.open_chat_members m where m.room_id = p_room_id and m.user_id = uid;
  if not found then raise exception '먼저 방에 입장해 주세요'; end if;
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 1000 then raise exception '메시지 내용을 확인해 주세요'; end if;
  if (select count(*) from private.open_chat_message_authors a join public.open_chat_messages m on m.id = a.message_id
      where a.author_id = uid and m.created_at > now() - interval '1 hour') >= 300
  then raise exception '한 시간 메시지 전송 제한에 도달했습니다'; end if;
  handle := private.open_chat_handle(p_room_id, uid, is_anon);
  select nickname into nick from public.people_profiles where user_id = uid;
  insert into public.open_chat_messages(room_id, sender_id, sender_nickname, body, anonymous, member_no)
  values (p_room_id, case when is_anon then null else uid end,
    case when is_anon then '익명' || handle else coalesce(nick, '교환학생') end, trim(p_body), is_anon, handle)
  returning id into new_id;
  insert into private.open_chat_message_authors(message_id, author_id) values (new_id, uid);
  return new_id;
end $$;

-- 이름으로 차단한 사람은 닉네임 메시지만, 번호로 차단한 사람은 그 번호의 메시지만 가립니다.
-- 둘을 섞으면 차단을 이용해 익명인 사람이 누구인지 알아낼 수 있습니다.
create or replace function public.list_open_chat_messages(p_room_id uuid)
returns table (id uuid, member_no integer, is_mine boolean, anonymous boolean, user_id uuid, nickname text, body text, created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_room_member(p_room_id);
begin
  return query select latest.* from (
    select m.id, m.member_no, a.author_id = uid, m.anonymous, m.sender_id, m.sender_nickname, m.body, m.created_at
    from public.open_chat_messages m
    join private.open_chat_message_authors a on a.message_id = m.id
    where m.room_id = p_room_id
      and not exists (select 1 from public.open_chat_user_blocks b where b.blocker_id = uid and b.blocked_id = m.sender_id)
      and not (m.anonymous and exists (select 1 from private.open_chat_handle_blocks h
        where h.blocker_id = uid and h.room_id = m.room_id and h.member_no = m.member_no))
    order by m.created_at desc, m.id limit 500
  ) latest order by latest.created_at, latest.id;
end $$;

create or replace function public.set_open_chat_handle_block(p_room_id uuid, p_member_no integer, p_blocked boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_room_member(p_room_id);
begin
  if not p_blocked then
    delete from private.open_chat_handle_blocks b where b.blocker_id = uid and b.room_id = p_room_id and b.member_no = p_member_no;
    return;
  end if;
  if not exists (select 1 from private.open_chat_handles h
    where h.room_id = p_room_id and h.anonymous and h.member_no = p_member_no and h.user_id <> uid)
  then raise exception '차단할 사용자를 찾을 수 없어요'; end if;
  insert into private.open_chat_handle_blocks(blocker_id, room_id, member_no) values (uid, p_room_id, p_member_no) on conflict do nothing;
end $$;

create or replace function public.list_open_chat_handle_blocks(p_room_id uuid)
returns table (member_no integer) language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_room_member(p_room_id);
begin
  return query select b.member_no from private.open_chat_handle_blocks b where b.blocker_id = uid and b.room_id = p_room_id order by 1;
end $$;

-- 익명 메시지에는 sender_id가 없으므로 작성자를 비공개 표에서 확인합니다.
create or replace function public.report_open_chat_message(p_message_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare message_room uuid;
declare author uuid;
begin
  if uid is null then raise exception '로그인이 필요해요'; end if;
  if p_reason is null or p_reason not in ('spam', 'harassment', 'privacy', 'other') then raise exception '신고 사유를 선택해 주세요'; end if;
  select m.room_id, a.author_id into message_room, author
    from public.open_chat_messages m join private.open_chat_message_authors a on a.message_id = m.id where m.id = p_message_id;
  if not found then raise exception '메시지를 찾을 수 없어요'; end if;
  if author = uid then raise exception '본인 메시지는 신고할 수 없어요'; end if;
  if not exists (select 1 from public.open_chat_members member where member.room_id = message_room and member.user_id = uid)
  then raise exception '참여 중인 채팅방에서만 신고할 수 있어요'; end if;
  insert into public.open_chat_message_reports (reporter_id, message_id, reason) values (uid, p_message_id, p_reason)
  on conflict (reporter_id, message_id) do nothing;
end $$;

-- 2. 1:1 대화 -----------------------------------------------------------------
alter table public.direct_conversations add column if not exists context text not null default '';
alter table public.direct_conversations add column if not exists label_a text;
alter table public.direct_conversations add column if not exists label_b text;
alter table public.direct_conversations drop constraint if exists direct_conversations_user_a_user_b_key;
create unique index if not exists direct_pair_context_idx on public.direct_conversations (user_a, user_b, context);

create table if not exists private.direct_blocks (
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  blocker_id uuid not null references auth.users(id) on delete cascade,
  primary key (conversation_id, blocker_id)
);
alter table private.direct_blocks enable row level security;

-- 익명 대화는 표에서 직접 읽을 수 없고 아래 함수로만 읽습니다.
drop policy if exists direct_conversation_read on public.direct_conversations;
create policy direct_conversation_read on public.direct_conversations for select to authenticated
  using (context = '' and (select auth.uid()) in (user_a, user_b));
drop policy if exists direct_message_read on public.direct_messages;
create policy direct_message_read on public.direct_messages for select to authenticated
  using (
    exists (select 1 from public.direct_conversations c
      where c.id = conversation_id and c.context = '' and (select auth.uid()) in (c.user_a, c.user_b))
    and not exists (select 1 from public.open_chat_user_blocks b
      where b.blocker_id = (select auth.uid()) and b.blocked_id = direct_messages.sender_id)
  );

-- 프로필을 공개한 사람, 친구, 물건을 올린 사람, 같은 방에서 닉네임으로 말한 사람에게 말을 걸 수 있습니다.
create or replace function private.can_contact(p_me uuid, p_other uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.people_profiles where user_id = p_other and discoverable)
    or exists (select 1 from public.friendships f where f.status = 'accepted'
      and ((f.requester_id = p_me and f.addressee_id = p_other) or (f.requester_id = p_other and f.addressee_id = p_me)))
    or exists (select 1 from public.market_listings l where l.seller_id = p_other)
    or exists (select 1 from public.market_conversations c
      where (c.buyer_id = p_other and c.seller_id = p_me) or (c.buyer_id = p_me and c.seller_id = p_other))
    or exists (select 1 from public.open_chat_messages m
      join public.open_chat_members mine on mine.room_id = m.room_id and mine.user_id = p_me
      where m.sender_id = p_other);
$$;
revoke all on function private.can_contact(uuid, uuid) from public, anon, authenticated;

-- 비공개 프로필은 닉네임만 보여 줍니다.
create or replace function public.get_person(p_user_id uuid)
returns table (
  user_id uuid, nickname text, home_university text, intro text,
  interests text[], travel_style text[], university_id text,
  university_name text, city text, country text, country_code text,
  year integer, term text, latitude double precision, longitude double precision, is_public boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if private.is_blocked_pair(uid, p_user_id) or not private.can_contact(uid, p_user_id) then return; end if;
  return query
    select p.user_id, p.nickname,
      case when p.discoverable and p.show_home_university then p.home_university end,
      case when p.discoverable then p.intro end,
      case when p.discoverable then p.interests end,
      case when p.discoverable then p.travel_style end,
      e.university_id, e.university_name, e.city, e.country, e.country_code, e.year, e.term, e.latitude, e.longitude,
      p.discoverable
    from public.people_profiles p
    left join public.exchange_assignments e on e.user_id = p.user_id and p.discoverable
    where p.user_id = p_user_id;
end $$;

create or replace function private.open_direct(p_me uuid, p_other uuid, p_context text, p_label_me text, p_label_other text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare chat_id uuid;
begin
  select id into chat_id from public.direct_conversations
    where user_a = least(p_me, p_other) and user_b = greatest(p_me, p_other) and context = p_context;
  if chat_id is not null then return chat_id; end if;
  if (select count(*) from public.direct_conversations
      where started_by = p_me and created_at > now() - interval '1 day') >= 20
  then raise exception '새 대화는 하루에 20개까지 시작할 수 있어요'; end if;
  insert into public.direct_conversations(user_a, user_b, started_by, context, label_a, label_b)
  values (least(p_me, p_other), greatest(p_me, p_other), p_me, p_context,
    case when p_me < p_other then p_label_me else p_label_other end,
    case when p_me < p_other then p_label_other else p_label_me end)
  on conflict (user_a, user_b, context) do update set context = excluded.context
  returning id into chat_id;
  return chat_id;
end $$;
revoke all on function private.open_direct(uuid, uuid, text, text, text) from public, anon, authenticated;

create or replace function public.start_direct_chat(p_user_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if not private.is_verified_student(uid) then raise exception 'UNIVERSITY_NOT_VERIFIED'; end if;
  if p_user_id is null or p_user_id = uid then raise exception '나와는 대화할 수 없어요'; end if;
  if private.is_blocked_pair(uid, p_user_id) then raise exception '이 사용자에게는 보낼 수 없어요'; end if;
  if not private.can_contact(uid, p_user_id) then raise exception '프로필을 공개한 사용자나 친구에게만 보낼 수 있어요'; end if;
  return private.open_direct(uid, p_user_id, '', null, null);
end $$;

-- 단톡방 메시지를 눌러 시작합니다. 둘 중 한 명이라도 익명이면 그 방의 이름으로만 이어집니다.
create or replace function public.start_room_direct_chat(p_message_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
declare msg public.open_chat_messages%rowtype;
declare author uuid;
declare me_anon boolean;
declare my_no integer;
declare room_title text;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  select * into msg from public.open_chat_messages where id = p_message_id;
  if not found then raise exception '메시지를 찾을 수 없어요'; end if;
  perform private.require_room_member(msg.room_id);
  if not private.is_verified_student(uid) then raise exception 'UNIVERSITY_NOT_VERIFIED'; end if;
  select a.author_id into author from private.open_chat_message_authors a where a.message_id = p_message_id;
  if author is null or author = uid then raise exception '나와는 대화할 수 없어요'; end if;
  select m.anonymous into me_anon from public.open_chat_members m where m.room_id = msg.room_id and m.user_id = uid;
  if not me_anon and not msg.anonymous then return public.start_direct_chat(author); end if;
  if msg.anonymous and exists (select 1 from private.open_chat_handle_blocks h
    where h.blocker_id = uid and h.room_id = msg.room_id and h.member_no = msg.member_no)
  then raise exception '이 사용자에게는 보낼 수 없어요'; end if;
  my_no := private.open_chat_handle(msg.room_id, uid, me_anon);
  select title into room_title from public.open_chat_rooms where id = msg.room_id;
  return private.open_direct(uid, author,
    'room:' || msg.room_id::text || ':'
      || case when uid < author then (case when me_anon then 'a' else 'n' end) || my_no else (case when msg.anonymous then 'a' else 'n' end) || msg.member_no end
      || ':' || case when uid < author then (case when msg.anonymous then 'a' else 'n' end) || msg.member_no else (case when me_anon then 'a' else 'n' end) || my_no end,
    case when me_anon then '익명' || my_no || ' · ' || room_title end,
    case when msg.anonymous then '익명' || msg.member_no || ' · ' || room_title end);
end $$;

create or replace function private.require_direct_member(p_conversation_id uuid)
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if not exists (select 1 from public.direct_conversations c where c.id = p_conversation_id and uid in (c.user_a, c.user_b))
  then raise exception '대화를 찾을 수 없어요'; end if;
  return uid;
end $$;
revoke all on function private.require_direct_member(uuid) from public, anon, authenticated;

create or replace function public.send_direct_message(p_conversation_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_direct_member(p_conversation_id);
declare chat public.direct_conversations%rowtype;
declare new_id uuid;
begin
  select * into chat from public.direct_conversations where id = p_conversation_id;
  if not private.is_verified_student(uid) then raise exception 'UNIVERSITY_NOT_VERIFIED'; end if;
  -- 익명 대화에서 이름 차단까지 확인하면 상대가 누구인지 드러나므로 대화 차단만 봅니다.
  if exists (select 1 from private.direct_blocks where conversation_id = p_conversation_id)
    or (chat.context = '' and private.is_blocked_pair(chat.user_a, chat.user_b))
  then raise exception '이 사용자에게는 보낼 수 없어요'; end if;
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 1000 then raise exception '메시지 내용을 확인해 주세요'; end if;
  if (select count(*) from public.direct_messages
      where sender_id = uid and created_at > now() - interval '1 hour') >= 300
  then raise exception '한 시간 메시지 전송 제한에 도달했습니다'; end if;
  insert into public.direct_messages(conversation_id, sender_id, body)
  values (p_conversation_id, uid, trim(p_body)) returning id into new_id;
  return new_id;
end $$;

create or replace function public.list_direct_messages(p_conversation_id uuid)
returns table (id uuid, is_mine boolean, body text, created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_direct_member(p_conversation_id);
begin
  return query select latest.* from (
    select m.id, m.sender_id = uid, m.body, m.created_at
    from public.direct_messages m join public.direct_conversations c on c.id = m.conversation_id
    where m.conversation_id = p_conversation_id
      and (m.sender_id = uid or not exists (select 1 from private.direct_blocks b where b.conversation_id = c.id and b.blocker_id = uid))
      and (c.context <> '' or not exists (select 1 from public.open_chat_user_blocks b where b.blocker_id = uid and b.blocked_id = m.sender_id))
    order by m.created_at desc, m.id limit 500
  ) latest order by latest.created_at, latest.id;
end $$;

-- 익명 대화 차단은 그 대화에만 적용되고 상대가 누구인지 알려 주지 않습니다.
create or replace function public.set_direct_block(p_conversation_id uuid, p_blocked boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_direct_member(p_conversation_id);
begin
  if p_blocked then
    insert into private.direct_blocks(conversation_id, blocker_id) values (p_conversation_id, uid) on conflict do nothing;
  else
    delete from private.direct_blocks where conversation_id = p_conversation_id and blocker_id = uid;
  end if;
end $$;

create or replace function public.is_direct_blocked(p_conversation_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_direct_member(p_conversation_id);
begin
  return exists (select 1 from private.direct_blocks where conversation_id = p_conversation_id and blocker_id = uid);
end $$;

-- 익명 대화에서는 상대의 id를 돌려주지 않습니다. my_label은 상대에게 보이는 내 이름입니다(null이면 닉네임).
drop function if exists public.list_direct_chats();
create function public.list_direct_chats()
returns table (id uuid, other_id uuid, other_nickname text, last_body text, last_at timestamptz, my_label text, is_anonymous boolean)
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  return query
    select c.id,
      case when side.other_label is null and c.context = '' then side.other end,
      coalesce(side.other_label, p.nickname, '교환학생'), m.body, coalesce(m.created_at, c.created_at), side.mine_label, c.context <> ''
    from public.direct_conversations c
    cross join lateral (select
      case when c.user_a = uid then c.user_b else c.user_a end as other,
      case when c.user_a = uid then c.label_b else c.label_a end as other_label,
      case when c.user_a = uid then c.label_a else c.label_b end as mine_label) side
    left join public.people_profiles p on p.user_id = side.other
    left join lateral (
      select dm.body, dm.created_at from public.direct_messages dm
      where dm.conversation_id = c.id order by dm.created_at desc limit 1
    ) m on true
    where uid in (c.user_a, c.user_b)
      and (m.body is not null or c.started_by = uid)
      and (c.context <> '' or not exists (select 1 from public.open_chat_user_blocks b where b.blocker_id = uid and b.blocked_id = side.other))
    order by 5 desc limit 200;
end $$;

-- 채팅 탭: 1:1 대화, 중고거래 대화, 내가 들어간 단톡방을 최근 순서로 한 번에 돌려줍니다.
create or replace function public.list_my_chats()
returns table (
  kind text, id uuid, title text, subtitle text, last_body text, last_is_mine boolean, last_at timestamptz,
  other_id uuid, my_label text, is_anonymous boolean, member_count bigint, country text, city text
)
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  return query
  select chats.* from (
    select 'direct'::text,
      c.id, coalesce(side.other_label, p.nickname, '교환학생'), ''::text, m.body, coalesce(m.mine, true), coalesce(m.created_at, c.created_at) as at,
      case when c.context = '' then side.other end, side.mine_label, c.context <> '', 2::bigint, ''::text, ''::text
    from public.direct_conversations c
    cross join lateral (select
      case when c.user_a = uid then c.user_b else c.user_a end as other,
      case when c.user_a = uid then c.label_b else c.label_a end as other_label,
      case when c.user_a = uid then c.label_a else c.label_b end as mine_label) side
    left join public.people_profiles p on p.user_id = side.other
    left join lateral (
      select dm.body, dm.created_at, dm.sender_id = uid as mine from public.direct_messages dm
      where dm.conversation_id = c.id
        and (dm.sender_id = uid or not exists (select 1 from private.direct_blocks b where b.conversation_id = c.id and b.blocker_id = uid))
      order by dm.created_at desc limit 1
    ) m on true
    where uid in (c.user_a, c.user_b) and (m.body is not null or c.started_by = uid)
      and (c.context <> '' or not exists (select 1 from public.open_chat_user_blocks b where b.blocker_id = uid and b.blocked_id = side.other))
    union all
    select 'market', c.id, coalesce(p.nickname, '교환학생'), l.title, m.body, coalesce(m.mine, true), coalesce(m.created_at, c.created_at),
      side.other, null, false, 2, l.country, l.city
    from public.market_conversations c
    join public.market_listings l on l.id = c.listing_id
    cross join lateral (select case when c.buyer_id = uid then c.seller_id else c.buyer_id end as other) side
    left join public.people_profiles p on p.user_id = side.other
    left join lateral (
      select mm.body, mm.created_at, mm.sender_id = uid as mine from public.market_messages mm
      where mm.conversation_id = c.id order by mm.created_at desc limit 1
    ) m on true
    where uid in (c.buyer_id, c.seller_id) and (m.body is not null or c.buyer_id = uid)
      and not exists (select 1 from public.open_chat_user_blocks b where b.blocker_id = uid and b.blocked_id = side.other)
    union all
    select 'room', r.id, r.title, coalesce(m.sender_nickname, ''), m.body, coalesce(m.mine, true), coalesce(m.created_at, me.joined_at),
      null, null, me.anonymous, (select count(*) from public.open_chat_members om where om.room_id = r.id), r.country, r.city
    from public.open_chat_members me
    join public.open_chat_rooms r on r.id = me.room_id
    left join lateral (
      select om.body, om.created_at, om.sender_nickname, a.author_id = uid as mine
      from public.open_chat_messages om join private.open_chat_message_authors a on a.message_id = om.id
      where om.room_id = r.id
        and not exists (select 1 from public.open_chat_user_blocks b where b.blocker_id = uid and b.blocked_id = om.sender_id)
        and not (om.anonymous and exists (select 1 from private.open_chat_handle_blocks h
          where h.blocker_id = uid and h.room_id = om.room_id and h.member_no = om.member_no))
      order by om.created_at desc limit 1
    ) m on true
    where me.user_id = uid
  ) chats order by chats.at desc limit 300;
end $$;

-- 3. 중고거래 -----------------------------------------------------------------
-- 물건을 올릴 때는 기본 이름 대신 나만의 닉네임이 있어야 합니다.
create or replace function private.require_real_nickname()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and private.nickname_key(new.seller_nickname) in ('교환학생', '익명교환학생')
  then raise exception 'NICKNAME_REQUIRED'; end if;
  return new;
end $$;
revoke all on function private.require_real_nickname() from public, anon, authenticated;
drop trigger if exists require_real_nickname on public.market_listings;
create trigger require_real_nickname before insert on public.market_listings
  for each row execute function private.require_real_nickname();

do $$
declare fn text;
begin
  foreach fn in array array[
    'set_open_chat_identity(uuid, boolean)', 'get_open_chat_identity(uuid)', 'send_open_chat_message(uuid, text)',
    'list_open_chat_messages(uuid)', 'set_open_chat_handle_block(uuid, integer, boolean)', 'list_open_chat_handle_blocks(uuid)',
    'report_open_chat_message(uuid, text)', 'get_person(uuid)', 'start_direct_chat(uuid)', 'start_room_direct_chat(uuid)',
    'send_direct_message(uuid, text)', 'list_direct_messages(uuid)', 'set_direct_block(uuid, boolean)', 'is_direct_blocked(uuid)', 'list_direct_chats()', 'list_my_chats()'
  ] loop
    execute 'revoke all on function public.' || fn || ' from public, anon';
    execute 'grant execute on function public.' || fn || ' to authenticated';
  end loop;
end $$;
