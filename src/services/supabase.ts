import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

// ─── Supabase Configuration (Project: KBB) ──────────────────────────
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(SUPABASE_URL || 'https://unconfigured.invalid', SUPABASE_ANON_KEY || 'unconfigured', {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: Storage } : {}),
    persistSession: true, autoRefreshToken: true, detectSessionInUrl: Platform.OS === 'web',
  },
});

// Keep instant demo access available while the app is being developed.
// Set the flag to false when the owner is ready to retire demo login.
export const demoEnabled = process.env.EXPO_PUBLIC_ENABLE_DEMO !== 'false';
export const sharedCacheName = `kbb-shared-${(SUPABASE_URL.split('//')[1]?.split('.')[0] || 'unconfigured').replace(/[^a-z0-9-]/gi, '')}.db`;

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
      data: { name: nameOrEmail.trim() },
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
  const { data, error } = await supabase.from('user_profiles').select('role,active').eq('id', userId).maybeSingle();
  if (error) throw new Error('Your staff profile could not be verified. Please contact the owner.');
  if (!data || !data.active) throw new Error('Your staff access is waiting for owner approval.');
  if (data.role !== 'boss' && data.role !== 'manager') throw new Error('This account has no inventory access.');
  return data.role;
}
