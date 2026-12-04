-- 교환점 프로필 사진 · 단톡방 기본 익명
-- market_location.sql 다음에 Supabase SQL Editor에서 실행합니다. 여러 번 실행해도 안전합니다.
-- 사진 파일 자체는 주소를 아는 사람이 볼 수 있고, 주소는 그 사람에게 말을 걸 수 있는 사용자에게만 알려 줍니다.
-- 익명으로 쓴 메시지에는 작성자 id가 없으므로 사진도 연결되지 않습니다.

alter table public.people_profiles add column if not exists avatar_path text;
alter table public.people_profiles drop constraint if exists avatar_owner_path;
alter table public.people_profiles add constraint avatar_owner_path check (
  avatar_path is null
  or (char_length(avatar_path) <= 200 and left(avatar_path, 37) = user_id::text || '/' and avatar_path like '%.jpg')
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatar_insert_own on storage.objects;
create policy avatar_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists avatar_delete_own on storage.objects;
create policy avatar_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Storage는 지울 파일을 먼저 찾으므로, 자기 폴더를 볼 수 있어야 예전 사진을 지울 수 있습니다.
drop policy if exists own_photo_select on storage.objects;
create policy own_photo_select on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'market-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 나와, 내가 말을 걸 수 있는 사람의 사진만 돌려줍니다.
create or replace function public.list_avatars(p_user_ids uuid[])
returns table (user_id uuid, avatar_path text) language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if coalesce(array_length(p_user_ids, 1), 0) > 100 then raise exception '한 번에 100명까지 볼 수 있어요'; end if;
  return query
    select p.user_id, p.avatar_path from public.people_profiles p
    where p.user_id = any (p_user_ids) and p.avatar_path is not null
      and (p.user_id = uid or (private.can_contact(uid, p.user_id) and not private.is_blocked_pair(uid, p.user_id)));
end $$;
revoke all on function public.list_avatars(uuid[]) from public, anon;
grant execute on function public.list_avatars(uuid[]) to authenticated;

-- 단톡방에 들어가면 기본은 익명입니다. 이미 들어가 있는 사람의 선택은 바꾸지 않습니다.
alter table public.open_chat_members alter column anonymous set default true;
