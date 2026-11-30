// Sign-in. With Supabase configured (.env.local) accounts are email + password on
// Supabase and each account's data is saved to the cloud (see store/data.ts).
// Without it, the original local profiles stored in this browser are used.
// Local profiles made before the switch are kept so their data can be moved into an account.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { del, get as idbGet } from 'idb-keyval';
import type { User } from '@supabase/supabase-js';
import { sha256, uid } from '../lib/util';
import { supabase } from '../lib/supabase';
import { syncImages } from '../lib/images';
import { clearUserData, forgetUserData, initialData, loadUserData as loadData, useData } from './data';

// Load an account's data, then upload any of its photos that only exist on this device
async function loadUserData(id: string) {
  await loadData(id);
  if (!supabase) return;
  const d = useData.getState();
  void syncImages([...Object.values(d.photos), ...d.vision.map((b) => b.imageId).filter((x): x is string => !!x)]);
}

export interface Profile {
  id: string;
  name: string;
  passHash: string;
  createdAt: string;
  email?: string;
}

interface AuthState {
  profiles: Profile[]; // local profiles on this device
  currentId: string | null;
  account: Profile | null; // the signed-in Supabase account (cloud mode only)
  ready: boolean;
  signUp: (name: string, password: string, email?: string) => Promise<string | null>;
  signIn: (nameOrEmail: string, password: string) => Promise<string | null>;
  signOut: () => void;
  changePassword: (current: string, next: string) => Promise<string | null>;
  deleteProfile: () => Promise<void>;
  importLocalProfile: (profileId: string) => Promise<string | null>;
  boot: () => Promise<void>;
}

const hash = (id: string, pw: string) => sha256(`${id}:${pw}`);

const toProfile = (u: User): Profile => ({
  id: u.id,
  name: (u.user_metadata?.name as string | undefined)?.trim() || u.email?.split('@')[0] || 'You',
  email: u.email ?? undefined,
  passHash: '',
  createdAt: u.created_at,
});

const friendly = (msg: string) => {
  if (/invalid login credentials/i.test(msg)) return 'The email or password is incorrect.';
  if (/already registered|already exists/i.test(msg)) return 'An account with this email already exists. Please use Sign in instead.';
  if (/password should be at least/i.test(msg)) return 'The password must contain at least 6 characters.';
  if (/valid email|invalid email|unable to validate email/i.test(msg)) return 'Please enter a valid email address.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email address first, using the link in your inbox.';
  if (/failed to fetch|network/i.test(msg)) return 'Could not reach the server. Please check your connection.';
  return msg;
};

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      profiles: [],
      currentId: null,
      account: null,
      ready: false,

      boot: async () => {
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          const u = data.session?.user;
          if (u) {
            await loadUserData(u.id);
            set({ account: toProfile(u), currentId: u.id });
          } else set({ account: null, currentId: null });
          supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_OUT' && get().account) { clearUserData(); set({ account: null, currentId: null }); }
            if (event === 'USER_UPDATED' && session?.user) set({ account: toProfile(session.user) });
          });
          set({ ready: true });
          return;
        }
        const id = get().currentId;
        if (id && get().profiles.some((p) => p.id === id)) await loadUserData(id);
        else set({ currentId: null });
        set({ ready: true });
      },

      signUp: async (name, password, email) => {
        name = name.trim();
        if (!name) return 'Please enter a name.';
        if (supabase) {
          if (!email?.trim()) return 'Please enter your email address.';
          if (password.length < 6) return 'The password must contain at least 6 characters.';
          const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name } } });
          if (error) return friendly(error.message);
          if (!data.session || !data.user) return 'Check your inbox: we sent a link to confirm your email address, then sign in.';
          await loadUserData(data.user.id);
          set({ account: toProfile(data.user), currentId: data.user.id });
          return null;
        }
        if (password.length < 4) return 'The password must contain at least 4 characters.';
        if (get().profiles.some((p) => p.name.toLowerCase() === name.toLowerCase()))
          return 'A profile with this name already exists.';
        const id = uid();
        const profile: Profile = { id, name, passHash: await hash(id, password), createdAt: new Date().toISOString() };
        await loadUserData(id);
        set((s) => ({ profiles: [...s.profiles, profile], currentId: id }));
        return null;
      },

      signIn: async (nameOrEmail, password) => {
        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({ email: nameOrEmail.trim(), password });
          if (error || !data.user) return friendly(error?.message ?? 'Sign-in failed.');
          await loadUserData(data.user.id);
          set({ account: toProfile(data.user), currentId: data.user.id });
          return null;
        }
        const p = get().profiles.find((x) => x.name.toLowerCase() === nameOrEmail.trim().toLowerCase());
        if (!p || (await hash(p.id, password)) !== p.passHash) return 'The name or password is incorrect.';
        await loadUserData(p.id);
        set({ currentId: p.id });
        return null;
      },

      signOut: () => {
        clearUserData();
        if (supabase) { set({ account: null, currentId: null }); void supabase.auth.signOut(); return; }
        set({ currentId: null });
      },

      changePassword: async (current, next) => {
        if (supabase) {
          const acc = get().account;
          if (!acc?.email) return 'No account is signed in.';
          const check = await supabase.auth.signInWithPassword({ email: acc.email, password: current });
          if (check.error) return 'The current password is incorrect.';
          if (next.length < 6) return 'The new password must contain at least 6 characters.';
          const { error } = await supabase.auth.updateUser({ password: next });
          return error ? friendly(error.message) : null;
        }
        const id = get().currentId;
        const p = get().profiles.find((x) => x.id === id);
        if (!p) return 'No active profile.';
        if ((await hash(p.id, current)) !== p.passHash) return 'The current password is incorrect.';
        if (next.length < 4) return 'The new password must contain at least 4 characters.';
        const passHash = await hash(p.id, next);
        set((s) => ({ profiles: s.profiles.map((x) => (x.id === p.id ? { ...x, passHash } : x)) }));
        return null;
      },

      deleteProfile: async () => {
        const id = get().currentId;
        if (!id) return;
        if (supabase) {
          // Deletes all of this account's saved data; the sign-in itself stays (removable in the Supabase dashboard).
          await forgetUserData(id, true);
          const { data: files } = await supabase.storage.from('images').list(id, { limit: 1000 });
          if (files?.length) await supabase.storage.from('images').remove(files.map((f) => `${id}/${f.name}`));
          set({ account: null, currentId: null });
          await supabase.auth.signOut();
          return;
        }
        clearUserData();
        await del(`minxag-data:${id}`);
        set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id), currentId: null }));
      },

      // Copy a local profile's data (from before the switch to Supabase) into the signed-in account.
      importLocalProfile: async (profileId) => {
        const raw = await idbGet<string>(`minxag-data:${profileId}`);
        if (!raw) return 'This profile has no saved data on this device.';
        try {
          const state = (JSON.parse(raw) as { state?: object }).state ?? {};
          useData.setState({ ...initialData(), ...state });
          const d = useData.getState();
          void syncImages([...Object.values(d.photos), ...d.vision.map((b) => b.imageId).filter((x): x is string => !!x)]);
          return null;
        } catch {
          return 'The saved data of this profile could not be read.';
        }
      },
    }),
    {
      name: 'minxag-auth',
      partialize: (s) => ({ profiles: s.profiles, currentId: supabase ? null : s.currentId }) as AuthState,
    },
  ),
);

export const useCurrentProfile = () =>
  useAuth((s) => (supabase ? s.account : s.profiles.find((p) => p.id === s.currentId) ?? null));

// While the app is being developed: reload the page when this file changes, instead of swapping in
// a new copy of the sign-in state that no longer matches the data (see the end of store/data.ts).
if (import.meta.hot) import.meta.hot.accept(() => { (window as { __minxagReloading?: boolean }).__minxagReloading = true; window.location.reload(); });
