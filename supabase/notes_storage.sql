-- Run this SQL in your Supabase Dashboard -> SQL Editor to enable direct
-- in-app file uploads for the Notes Vault (no Google Drive required).

-- 1. Create the public "notes" storage bucket (50 MB limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'notes',
  'notes',
  true,
  52428800,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'text/plain',
    'text/markdown',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Allow anyone to view/download uploaded notes directly inside the website
drop policy if exists "Public read access for notes bucket" on storage.objects;
create policy "Public read access for notes bucket"
  on storage.objects for select
  using (bucket_id = 'notes');

-- 3. Allow signed-in students and admins to upload notes
drop policy if exists "Authenticated users can upload notes" on storage.objects;
create policy "Authenticated users can upload notes"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'notes');

-- 4. Allow admins or file owners to update their uploaded notes
drop policy if exists "Admins or owners can update notes" on storage.objects;
create policy "Admins or owners can update notes"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'notes'
    and (
      owner = auth.uid()
      or exists (
        select 1 from public.profiles
        where profiles.id = auth.uid() and profiles.role = 'admin'
      )
    )
  );

-- 5. Allow admins or file owners to delete uploaded notes
drop policy if exists "Admins or owners can delete notes" on storage.objects;
create policy "Admins or owners can delete notes"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'notes'
    and (
      owner = auth.uid()
      or exists (
        select 1 from public.profiles
        where profiles.id = auth.uid() and profiles.role = 'admin'
      )
    )
  );
