-- 011_myauth: people who sign in with MyAuth. They are found by the ID that MyAuth gave them (its `sub`), because an email
-- address can change. Someone who came that way has no password.
alter table users
  alter column password_hash drop not null,
  add column myauth_sub text unique check (char_length(myauth_sub) between 1 and 255),
  add constraint users_can_sign_in check (password_hash is not null or myauth_sub is not null);
