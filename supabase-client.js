/* Supreme Beauty public Supabase client configuration.
   This file contains only the project URL and publishable key.
   Never place a Supabase service-role or secret key in browser code. */
(() => {
  if (!window.supabase?.createClient) {
    console.error("Supabase JS did not load.");
    return;
  }

  const SUPABASE_URL = "https://awarthwydspusmjbjujc.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_-p5cZRVBpeTOBsZ7ehOs0w_3XyJU3qu";

  window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: "implicit"
      }
    }
  );
})();
