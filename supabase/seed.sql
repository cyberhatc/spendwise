-- SpendWise local seed
-- Creates a real local admin user for device-local development.
-- No dummy/demo transaction data is inserted.
-- Safety: only seeds when there are no existing auth users (fresh local DB/reset).

create extension if not exists pgcrypto;

do $$
declare
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  admin_email text := 'admin@spendwise.local';
  admin_password text := 'SpendWise@123';
begin
  -- Only seed a default local admin on a fresh database.
  if exists (select 1 from auth.users limit 1) then
    return;
  end if;

  -- Create auth user.
  if not exists (select 1 from auth.users where id = admin_id) then
    insert into auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_sent_at,
      recovery_sent_at,
      last_sign_in_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      admin_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      admin_email,
      crypt(admin_password, gen_salt('bf')),
      now(),
      now(),
      now(),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', 'SpendWise Admin', 'role', 'admin'),
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  end if;

  -- Create identity if missing.
  if not exists (
    select 1 from auth.identities
    where provider = 'email' and provider_id = admin_id::text
  ) then
    insert into auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      admin_id,
      admin_id::text,
      jsonb_build_object('sub', admin_id::text, 'email', admin_email, 'email_verified', true),
      'email',
      now(),
      now(),
      now()
    );
  end if;

  -- Ensure profile exists and is marked admin.
  insert into public.profiles (id, full_name, currency, theme, role)
  values (admin_id, 'SpendWise Admin', 'INR', 'light', 'admin')
  on conflict (id) do update
    set full_name = excluded.full_name,
        role = 'admin';
end $$;
