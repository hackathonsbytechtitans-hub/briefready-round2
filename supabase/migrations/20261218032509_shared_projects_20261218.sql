create extension if not exists pgcrypto;

create table if not exists public.projects (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('client', 'freelancer')),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table if not exists public.project_invitations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  email text not null,
  role text not null check (role in ('client', 'freelancer')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists project_members_user_id_idx on public.project_members(user_id);
create index if not exists project_invitations_project_id_idx on public.project_invitations(project_id);
create index if not exists projects_owner_id_idx on public.projects(owner_id);
create index if not exists project_invitations_invited_by_idx on public.project_invitations(invited_by);

alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_invitations enable row level security;

drop policy if exists "Project members can view shared projects" on public.projects;
create policy "Project members can view shared projects"
  on public.projects for select to authenticated
  using (exists (
    select 1 from public.project_members member
    where member.project_id = projects.id and member.user_id = (select auth.uid())
  ));

drop policy if exists "Project members can create their own project" on public.projects;
create policy "Project members can create their own project"
  on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Project members can update shared projects" on public.projects;
create policy "Project members can update shared projects"
  on public.projects for update to authenticated
  using (exists (
    select 1 from public.project_members member
    where member.project_id = projects.id and member.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.project_members member
    where member.project_id = projects.id and member.user_id = (select auth.uid())
  ));

drop policy if exists "Owners can delete their projects" on public.projects;
create policy "Owners can delete their projects"
  on public.projects for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Members can view their membership" on public.project_members;
create policy "Members can view their membership"
  on public.project_members for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Invitees can view their invitations" on public.project_invitations;
create policy "Invitees can view their invitations"
  on public.project_invitations for select to authenticated
  using (lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

create or replace function public.add_project_owner_as_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'client')
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists projects_add_owner_member on public.projects;
create trigger projects_add_owner_member
  after insert on public.projects
  for each row execute function public.add_project_owner_as_client();
revoke all on function public.add_project_owner_as_client() from public, anon, authenticated;

create or replace function public.keep_project_owner_unchanged()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'Project ownership cannot be changed.';
  end if;
  return new;
end;
$$;

drop trigger if exists projects_owner_is_immutable on public.projects;
create trigger projects_owner_is_immutable
  before update of owner_id on public.projects
  for each row execute function public.keep_project_owner_unchanged();
revoke all on function public.keep_project_owner_unchanged() from public, anon, authenticated;

create or replace function public.accept_project_invitation(invite_hash text, accepting_user uuid, accepting_email text)
returns table(project_id uuid, role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.project_invitations%rowtype;
begin
  update public.project_invitations
    set accepted_at = now()
    where token_hash = invite_hash
      and lower(email) = lower(accepting_email)
      and accepted_at is null
      and expires_at > now()
    returning * into invite;
  if not found then
    raise exception 'Invitation is invalid, expired, already used, or belongs to another email.';
  end if;
  insert into public.project_members (project_id, user_id, role)
    values (invite.project_id, accepting_user, invite.role)
    on conflict (project_id, user_id) do update set role = excluded.role;
  return query select invite.project_id, invite.role;
end;
$$;

revoke all on function public.accept_project_invitation(text, uuid, text) from public, anon, authenticated;
grant execute on function public.accept_project_invitation(text, uuid, text) to service_role;

revoke all on public.projects, public.project_members, public.project_invitations from anon;
grant select, insert, delete on public.projects to authenticated;
revoke update on public.projects from authenticated;
grant select on public.project_members, public.project_invitations to authenticated;
