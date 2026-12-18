drop policy if exists "Project members can create their own project" on public.projects;
create policy "Project members can create their own project"
  on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can delete their projects" on public.projects;
create policy "Owners can delete their projects"
  on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()));

create index if not exists projects_owner_id_idx on public.projects(owner_id);
create index if not exists project_invitations_invited_by_idx on public.project_invitations(invited_by);
