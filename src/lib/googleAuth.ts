import supabase from './supabase';

/**
 * Use Supabase Auth's official Google OAuth flow (Authorization Code + PKCE).
 * Google credentials and provider enablement are configured in Supabase Auth,
 * never in the public Vite bundle.
 */
export async function signInWithGoogle() {
  const redirectTo = new URL('/login', window.location.origin).toString();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
        access_type: 'offline',
      },
    },
  });

  if (error) throw error;
}
