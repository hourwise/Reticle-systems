import { create } from 'zustand';
import { supabase } from '@/lib/supabaseClient';
import type { User, Session } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: string | null;

  // Whether the current user's email address has been confirmed.
  // null user → false. Confirmation disabled in the project → true immediately.
  emailVerified: boolean;

  // Actions
  signUp: (email: string, password: string) => Promise<User | null>;
  signIn: (email: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
  clearError: () => void;
  resendVerification: (email: string) => Promise<void>;
  refreshSession: () => Promise<void>;
}

function applyUser(
  set: (partial: Partial<AuthState>) => void,
  user: User | null,
  session: Session | null
) {
  set({
    user,
    session,
    emailVerified: user?.email_confirmed_at != null,
    loading: false,
  });
}

// Initialize the auth listener immediately
supabase.auth.onAuthStateChange((_event, session) => {
  applyUser(useAuthStore.setState, session?.user ?? null, session);
});

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  loading: true,
  error: null,
  emailVerified: false,

  signUp: async (email: string, password: string) => {
    set({ error: null });
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      set({ error: error.message });
      throw error;
    }

    // With email confirmation enabled, signUp returns a user without a session.
    // With it disabled, a session is returned and the user is signed in directly.
    const user = data.user ?? null;
    applyUser(set, user, data.session ?? null);
    return user;
  },

  signIn: async (email: string, password: string) => {
    set({ error: null });
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      set({ error: error.message });
      throw error;
    }
    applyUser(set, data.user ?? null, data.session);
  },

  logOut: async () => {
    set({ error: null });
    const { error } = await supabase.auth.signOut();
    if (error) {
      set({ error: error.message });
      throw error;
    }
    applyUser(set, null, null);
  },

  resendVerification: async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) throw error;
  },

  refreshSession: async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    const user = data.session?.user ?? null;
    applyUser(set, user, data.session ?? null);
  },

  clearError: () => set({ error: null }),
}));
