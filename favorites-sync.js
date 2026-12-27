/* Sync Supreme Beauty favorites across devices for signed-in customers.
   Guest favorites remain available locally. Row access is enforced by Supabase RLS. */
(() => {
  const KEY = "supremeBeautyFavorites";
  const OWNER_KEY = "supremeBeautyFavoritesOwner";
  const client = () => window.supabaseClient || null;
  let activeUserId = null;
  let knownIds = new Set();
  let syncing = false;
  let queued = false;

  function safeImage(value) {
    if (typeof value !== "string" || !value.trim() || value.length > 2048) return "";
    try {
      const url = new URL(value, window.location.origin);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch { return ""; }
  }

  function normalizeItem(item) {
    if (!item || typeof item.id !== "string" || !item.id.trim() || item.id.length > 120 ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 160) return null;
    return {
      id: item.id,
      name: item.name,
      detail: typeof item.detail === "string" ? item.detail.slice(0, 240) : "",
      image: safeImage(item.image)
    };
  }

  function readLocal() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value.map(normalizeItem).filter(Boolean) : [];
    } catch { return []; }
  }

  function clearSignedInCache() {
    try {
      if (localStorage.getItem(OWNER_KEY)) {
        localStorage.removeItem(KEY);
        localStorage.removeItem(OWNER_KEY);
        announce([]);
      }
    } catch (error) {
      console.warn("The previous account's local favorites could not be cleared.", error);
    }
  }

  function writeLocal(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); }
    catch (error) { console.warn("Favorites could not be saved on this device.", error); }
  }

  function announce(items) {
    document.dispatchEvent(new CustomEvent("supremebeauty:favorites-updated", { detail: { items } }));
  }

  async function syncForUser(user) {
    const supabase = client();
    if (!supabase || !user?.id) return;
    if (syncing) { queued = true; return; }
    syncing = true;
    try {
      const { data, error } = await supabase
        .from("favorites")
        .select("product_id, product_name, product_detail, product_image")
        .eq("user_id", user.id);
      if (error) throw error;

      const local = readLocal();
      let previousOwner = null;
      try { previousOwner = localStorage.getItem(OWNER_KEY); } catch {}
      const mayMergeLocal = !previousOwner || previousOwner === user.id;
      const merged = new Map((data || []).map(row => normalizeItem({
        id: row.product_id,
        name: row.product_name,
        detail: row.product_detail || "",
        image: row.product_image || ""
      })).filter(Boolean).map(item => [item.id, item]));
      if (mayMergeLocal) for (const item of local) merged.set(item.id, item);
      const items = [...merged.values()];
      if (items.length) {
        const rows = items.map(item => ({
          user_id: user.id,
          product_id: item.id,
          product_name: item.name,
          product_detail: item.detail || null,
          product_image: item.image || null
        }));
        const { error: saveError } = await supabase
          .from("favorites")
          .upsert(rows, { onConflict: "user_id,product_id" });
        if (saveError) throw saveError;
      }
      writeLocal(items);
      try { localStorage.setItem(OWNER_KEY, user.id); } catch {}
      activeUserId = user.id;
      knownIds = new Set(items.map(item => item.id));
      announce(items);
    } catch (error) {
      console.warn("Favorites cloud sync did not complete. Local favorites are still available.", error?.message || error);
    } finally {
      syncing = false;
      if (queued) {
        queued = false;
        const { data } = await supabase.auth.getUser();
        if (data?.user?.id && data.user.id !== activeUserId) {
          await syncForUser(data.user);
        } else if (!data?.user) {
          activeUserId = null;
          knownIds = new Set();
          clearSignedInCache();
        }
      }
    }
  }

  async function syncLocalChanges() {
    const supabase = client();
    if (!supabase || !activeUserId) return;
    const items = readLocal();
    const currentIds = new Set(items.map(item => item.id));
    const removed = [...knownIds].filter(id => !currentIds.has(id));
    try {
      if (removed.length) {
        const { error } = await supabase.from("favorites")
          .delete().eq("user_id", activeUserId).in("product_id", removed);
        if (error) throw error;
      }
      if (items.length) {
        const rows = items.map(item => ({
          user_id: activeUserId,
          product_id: item.id,
          product_name: item.name,
          product_detail: item.detail || null,
          product_image: item.image || null
        }));
        const { error } = await supabase.from("favorites")
          .upsert(rows, { onConflict: "user_id,product_id" });
        if (error) throw error;
      }
      knownIds = currentIds;
    } catch (error) {
      console.warn("A favorites change could not sync to your account yet.", error?.message || error);
    }
  }

  document.addEventListener("supremebeauty:favorites-updated", () => {
    if (activeUserId) syncLocalChanges();
  });

  window.addEventListener("storage", event => {
    if (event.key === KEY && activeUserId) syncLocalChanges();
  });

  async function initialize() {
    const supabase = client();
    if (!supabase) return;
    const { data, error } = await supabase.auth.getSession();
    if (error) console.warn("Favorites session check failed:", error.message);
    if (data?.session?.user) await syncForUser(data.session.user);
    else clearSignedInCache();
    supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user && event !== "TOKEN_REFRESHED") {
        setTimeout(() => syncForUser(session.user), 0);
      } else if (event === "SIGNED_OUT") {
        activeUserId = null;
        knownIds = new Set();
        clearSignedInCache();
      }
    });
  }

  initialize();
})();
