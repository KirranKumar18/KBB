import { createClient } from '@supabase/supabase-js';

// ─── Supabase Configuration (Project: KBB) ──────────────────────────
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_ANON_KEY) &&
    SUPABASE_URL !== 'https://YOUR_PROJECT_ID.supabase.co' &&
    SUPABASE_ANON_KEY !== 'YOUR_ANON_KEY' &&
    SUPABASE_URL.startsWith('https://')
  );
}

// ─── Auth Helpers ──────────────────────────────────────────────────

export function formatUsernameToEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const cleanUsername = trimmed.replace(/\s+/g, '.');
  return `${cleanUsername}@kbb.local`;
}

export async function signIn(nameOrEmail: string, password: string) {
  const email = formatUsernameToEmail(nameOrEmail);
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUp(nameOrEmail: string, password: string, role: UserRole = 'manager') {
  const email = formatUsernameToEmail(nameOrEmail);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { role, name: nameOrEmail.trim() },
    },
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

import { UserRole, AppUser } from '../types';
export type { UserRole, AppUser };

/**
 * Fetch the user's role from the `user_profiles` table in Supabase.
 * This table should have: id (FK to auth.users), role TEXT, created_at TIMESTAMP
 */
export async function fetchUserRole(userId: string): Promise<UserRole> {
  try {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data?.role) {
      return data.role as UserRole;
    }
  } catch (err) {
    console.warn('user_profiles lookup error:', err);
  }

  // Fallback to checking active user session metadata
  try {
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user?.user_metadata?.role) {
      return userData.user.user_metadata.role as UserRole;
    }
  } catch {}

  return 'manager';
}
