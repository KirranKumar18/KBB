import { create } from 'zustand';
import { AppUser, UserRole, signIn as supaSignIn, signUp as supaSignUp, signOut as supaSignOut, getSession, getCurrentUser, fetchUserRole, demoEnabled } from '../services/supabase';

interface AuthState {
  user: AppUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, role?: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
  restoreSession: () => Promise<void>;
  clearError: () => void;
  loginAsDemo: (role: UserRole) => void;

  // Role helpers
  isBoss: () => boolean;
  isManager: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true, // Start loading to check for existing session
  error: null,

  signIn: async (nameOrEmail: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const { user } = await supaSignIn(nameOrEmail, password);
      if (!user) throw new Error('Login failed. Please check your credentials.');

      const role = await fetchUserRole(user.id);
      const displayName =
        user.user_metadata?.name ||
        (user.email ? user.email.split('@')[0] : nameOrEmail);

      const appUser: AppUser = {
        id: user.id,
        email: user.email || `${nameOrEmail}@kbb.local`,
        name: displayName,
        role,
      };

      set({ user: appUser, isAuthenticated: true, isLoading: false, error: null });
    } catch (err: any) {
      const message = err?.message || 'Login failed. Please check your username and password.';
      set({ user: null, isAuthenticated: false, isLoading: false, error: message });
      throw err;
    }
  },

  signUp: async (nameOrEmail: string, password: string, role: UserRole = 'manager') => {
    set({ isLoading: true, error: null });
    try {
      const { user, session } = await supaSignUp(nameOrEmail, password, role);
      if (!user) throw new Error('Registration failed. Please try again.');
      if (!session) throw new Error('Account created. Confirm your email and ask the owner to approve your staff access.');

      const assignedRole = await fetchUserRole(user.id);
      const displayName =
        user.user_metadata?.name ||
        (user.email ? user.email.split('@')[0] : nameOrEmail);

      const appUser: AppUser = {
        id: user.id,
        email: user.email || `${nameOrEmail}@kbb.local`,
        name: displayName,
        role: assignedRole,
      };

      set({ user: appUser, isAuthenticated: true, isLoading: false, error: null });
    } catch (err: any) {
      const message = err?.message || 'Registration failed. Please try again.';
      set({ user: null, isAuthenticated: false, isLoading: false, error: message });
      throw err;
    }
  },

  signOut: async () => {
    set({ isLoading: true });
    try {
      await supaSignOut();
    } catch (err) {
      console.error('Sign out error:', err);
    } finally {
      set({ user: null, isAuthenticated: false, isLoading: false, error: null });
    }
  },

  restoreSession: async () => {
    set({ isLoading: true });
    try {
      const session = await getSession();
      if (session?.user) {
        const role = await fetchUserRole(session.user.id);
        const displayName =
          session.user.user_metadata?.name ||
          (session.user.email ? session.user.email.split('@')[0] : '');

        const appUser: AppUser = {
          id: session.user.id,
          email: session.user.email || '',
          name: displayName,
          role,
        };
        set({ user: appUser, isAuthenticated: true, isLoading: false });
      } else {
        set({ user: null, isAuthenticated: false, isLoading: false });
      }
    } catch (err) {
      console.error('Restore session error:', err);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  clearError: () => set({ error: null }),

  loginAsDemo: (role: UserRole) => {
    if (!demoEnabled) return;
    const demoUser: AppUser = {
      id: role === 'boss' ? 'demo-boss-001' : 'demo-manager-002',
      email: role === 'boss' ? 'boss@preformtracker.local' : 'manager@preformtracker.local',
      role,
    };
    set({ user: demoUser, isAuthenticated: true, isLoading: false, error: null });
  },

  isBoss: () => get().user?.role === 'boss',
  isManager: () => get().user?.role === 'manager',
}));
