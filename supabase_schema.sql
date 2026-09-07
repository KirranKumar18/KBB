-- =============================================================================
-- Preform Tracker - Supabase Database Schema & Security Policies
-- Run this SQL in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- =============================================================================

-- 1. Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. User Profiles Table (Stores user roles: 'boss' or 'manager')
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('boss', 'manager')) DEFAULT 'manager',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS on user_profiles
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access user_profiles"
  ON public.user_profiles FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Helper function to get current user role
CREATE OR REPLACE FUNCTION public.get_current_role()
RETURNS TEXT AS $$
  SELECT role FROM public.user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 3. Raw Materials Table (Preforms, caps, labels, shrink rolls, etc.)
CREATE TABLE IF NOT EXISTS public.raw_materials (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  unit_label TEXT NOT NULL DEFAULT 'units',
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  low_stock_threshold INT NOT NULL DEFAULT 500,
  conversion_factor NUMERIC NOT NULL DEFAULT 1,
  conversion_unit_label TEXT NOT NULL DEFAULT 'units',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.raw_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access raw_materials"
  ON public.raw_materials FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 4. Purchases Table
CREATE TABLE IF NOT EXISTS public.purchases (
  id BIGINT PRIMARY KEY,
  preform_type_id BIGINT NOT NULL REFERENCES public.raw_materials(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL DEFAULT '',
  quantity NUMERIC NOT NULL,
  rate NUMERIC NOT NULL,
  supplier TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access purchases"
  ON public.purchases FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Sales Table (Both Boss and Manager can view & record sales)
CREATE TABLE IF NOT EXISTS public.sales (
  id BIGINT PRIMARY KEY,
  preform_type_id BIGINT NOT NULL REFERENCES public.raw_materials(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL DEFAULT '',
  quantity NUMERIC NOT NULL,
  rate NUMERIC NOT NULL,
  customer TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access sales"
  ON public.sales FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 6. Stock Adjustments Table (Both Boss and Manager can adjust stock)
CREATE TABLE IF NOT EXISTS public.stock_adjustments (
  id BIGINT PRIMARY KEY,
  preform_type_id BIGINT NOT NULL REFERENCES public.raw_materials(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL DEFAULT '',
  quantity_delta NUMERIC NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.stock_adjustments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access stock_adjustments"
  ON public.stock_adjustments FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 7. Realtime Synchronization
-- Add tables to the supabase_realtime publication to enable instant cross-device updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.raw_materials;
ALTER PUBLICATION supabase_realtime ADD TABLE public.purchases;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sales;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stock_adjustments;

-- 8. Auto-create user profile trigger on signup (Optional helper)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'manager')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-confirm any newly created users (no verification email needed)
CREATE OR REPLACE FUNCTION public.auto_confirm_user()
RETURNS TRIGGER AS $$
BEGIN
  NEW.email_confirmed_at = COALESCE(NEW.email_confirmed_at, NOW());
  NEW.confirmed_at = COALESCE(NEW.confirmed_at, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_confirm ON auth.users;
CREATE TRIGGER on_auth_user_created_confirm
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.auto_confirm_user();

-- 9. Backend Helper Function: Create Staff / Boss using only Name and Password
-- Example: SELECT public.create_staff_user('ramu', 'pass123', 'manager');
-- Example: SELECT public.create_staff_user('kirran', 'bossPass', 'boss');
CREATE OR REPLACE FUNCTION public.create_staff_user(
  p_username TEXT,
  p_password TEXT,
  p_role TEXT DEFAULT 'manager'
)
RETURNS UUID AS $$
DECLARE
  v_user_id UUID := gen_random_uuid();
  v_email TEXT;
BEGIN
  IF POSITION('@' IN p_username) > 0 THEN
    v_email := LOWER(TRIM(p_username));
  ELSE
    v_email := LOWER(REGEXP_REPLACE(TRIM(p_username), '\s+', '.', 'g')) || '@kbb.local';
  END IF;

  DELETE FROM auth.identities WHERE email = v_email;
  DELETE FROM public.user_profiles WHERE email = v_email;
  DELETE FROM auth.users WHERE email = v_email;

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change,
    email_change_token_new,
    email_change_token_current,
    phone_change,
    phone_change_token,
    reauthentication_token,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    is_sso_user,
    is_anonymous,
    created_at,
    updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    NOW(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    json_build_object('role', p_role, 'name', p_username)::jsonb,
    false,
    false,
    false,
    NOW(),
    NOW()
  );

  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    v_user_id,
    v_user_id,
    format('{"sub":"%s","email":"%s"}', v_user_id::text, v_email)::jsonb,
    'email',
    v_user_id::text,
    NOW(),
    NOW(),
    NOW()
  );

  INSERT INTO public.user_profiles (id, email, role, created_at)
  VALUES (v_user_id, v_email, p_role, NOW())
  ON CONFLICT (id) DO UPDATE SET role = p_role;

  RETURN v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

