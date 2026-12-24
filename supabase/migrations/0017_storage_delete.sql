-- 作業を削除したとき、写真ファイルも消せるようにする(ログインした事務所の利用者だけ)。
drop policy if exists "captures authenticated delete" on storage.objects;
create policy "captures authenticated delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'captures');
