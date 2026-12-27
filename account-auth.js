/* Supreme Beauty account authentication. Keeps the existing account-page design. */
(() => {
  const supabase = window.supabaseClient;
  const $ = (id) => document.getElementById(id);

  if (!supabase) {
    const status = $("loginStatus");
    if (status) status.textContent = "We couldn't load the secure sign-in service. Please refresh and try again.";
    return;
  }

  const signinView = $("signinView");
  const signupView = $("signupView");
  const resetView = $("resetView");
  const signedInView = $("signedInView");
  const accountUrl = () => `${window.location.origin}${window.location.pathname}`;

  function show(view) {
    [signinView, signupView, resetView, signedInView].forEach((section) => {
      if (section) section.hidden = section !== view;
    });
  }

  function showHashView() {
    if (location.hash === "#create-account") show(signupView);
    else if (location.hash === "#reset-password") show(resetView);
    else show(signinView);
  }

  function setStatus(id, message, isError = false) {
    const element = $(id);
    if (!element) return;
    element.textContent = message;
    element.style.color = isError ? "#9b3d32" : "";
  }

  function setBusy(form, busy, busyLabel) {
    const button = form?.querySelector('button[type="submit"]');
    if (!button) return;
    if (busy) {
      button.dataset.originalLabel = button.textContent;
      button.textContent = busyLabel;
      button.disabled = true;
    } else {
      button.textContent = button.dataset.originalLabel || button.textContent;
      button.disabled = false;
    }
  }

  async function saveProfile(user) {
    const metadata = user.user_metadata || {};
    const profile = {
      id: user.id,
      first_name: typeof metadata.first_name === "string" ? metadata.first_name : "",
      last_name: typeof metadata.last_name === "string" ? metadata.last_name : "",
      marketing_opt_in: metadata.marketing_opt_in === true,
      updated_at: new Date().toISOString()
    };
    const { error } = await supabase.from("profiles").upsert(profile, { onConflict: "id" }).catch((cause) => ({ error: { message: cause?.message || "Network request failed." } }));
    if (error) {
      console.error("Profile sync failed:", error.message);
      return false;
    }
    return true;
  }

  function showAccount(user) {
    show(signedInView);
    const firstName = user.user_metadata?.first_name;
    $("accountGreeting").textContent = firstName ? `Welcome, ${firstName}.` : "You're signed in.";
    $("accountEmail").textContent = user.email || "";
  }

  const password = $("password");
  const confirmPassword = $("confirm");
  function validatePasswordMatch() {
    if (!password || !confirmPassword) return;
    confirmPassword.setCustomValidity(
      confirmPassword.value === password.value ? "" : "Passwords do not match."
    );
  }
  password?.addEventListener("input", validatePasswordMatch);
  confirmPassword?.addEventListener("input", validatePasswordMatch);

  $("show")?.addEventListener("change", (event) => {
    const type = event.target.checked ? "text" : "password";
    if (password) password.type = type;
    if (confirmPassword) confirmPassword.type = type;
  });

  $("signup")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    validatePasswordMatch();
    if (!form.reportValidity()) return;
    setStatus("status", "");
    setBusy(form, true, "Creating account…");
    const fields = new FormData(form);
    const { data, error } = await supabase.auth.signUp({
      email: String(fields.get("email") || "").trim(),
      password: String(fields.get("password") || ""),
      options: {
        emailRedirectTo: accountUrl(),
        data: {
          first_name: String(fields.get("first") || "").trim(),
          last_name: String(fields.get("last") || "").trim(),
          marketing_opt_in: fields.get("marketing") === "on"
        }
      }
    }).catch((cause) => ({ data: null, error: { message: cause?.message || "We couldn't reach the sign-in service. Check your connection and try again." } }));
    setBusy(form, false);
    if (error) {
      setStatus("status", error.message, true);
      return;
    }
    if (data.session && data.user) {
      await saveProfile(data.user);
      showAccount(data.user);
      setStatus("accountStatus", "Your account has been created.");
      return;
    }
    setStatus("status", "Almost there — check your email for the confirmation link. Once you confirm, return here to sign in.");
    form.reset();
  });

  $("login")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    setStatus("loginStatus", "");
    setBusy(form, true, "Signing in…");
    const fields = new FormData(form);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(fields.get("email") || "").trim(),
      password: String(fields.get("password") || "")
    }).catch((cause) => ({ data: null, error: { message: cause?.message || "We couldn't reach the sign-in service. Check your connection and try again." } }));
    setBusy(form, false);
    if (error) {
      setStatus("loginStatus", error.message, true);
      return;
    }
    if (data.user) {
      const saved = await saveProfile(data.user);
      showAccount(data.user);
      setStatus("accountStatus", saved ? "You're signed in securely." : "You're signed in, but we couldn't sync your profile details. Please try again later.");
    }
    form.reset();
  });

  $("forgot-password")?.addEventListener("click", async () => {
    const email = $("login")?.elements.email?.value.trim();
    if (!email) {
      setStatus("loginStatus", "Enter your email address above, then select Forgot password.", true);
      $("login")?.elements.email?.focus();
      return;
    }
    const button = $("forgot-password");
    button.disabled = true;
    setStatus("loginStatus", "Sending password reset email…");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: accountUrl()
    }).catch((cause) => ({ error: { message: cause?.message || "We couldn't send the reset email. Check your connection and try again." } }));
    button.disabled = false;
    setStatus(
      "loginStatus",
      error ? error.message : "If an account exists for that email, a password reset link is on its way. Check your inbox."
    , Boolean(error));
  });

  $("resetPassword")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const next = $("newPassword");
    const confirm = $("newPasswordConfirm");
    confirm.setCustomValidity(confirm.value === next.value ? "" : "Passwords do not match.");
    if (!form.reportValidity()) return;
    setStatus("resetStatus", "");
    setBusy(form, true, "Updating password…");
    const { error } = await supabase.auth.updateUser({ password: next.value }).catch((cause) => ({ error: { message: cause?.message || "We couldn't update your password. Check your connection and try again." } }));
    setBusy(form, false);
    if (error) {
      setStatus("resetStatus", error.message, true);
      return;
    }
    form.reset();
    history.replaceState(null, "", accountUrl() + "#signin");
    show(signinView);
    setStatus("loginStatus", "Your password has been updated. Please sign in.");
  });
  $("newPassword")?.addEventListener("input", () => {
    const confirm = $("newPasswordConfirm");
    if (confirm) confirm.setCustomValidity(confirm.value === $("newPassword").value ? "" : "Passwords do not match.");
  });
  $("newPasswordConfirm")?.addEventListener("input", () => {
    const confirm = $("newPasswordConfirm");
    confirm.setCustomValidity(confirm.value === $("newPassword").value ? "" : "Passwords do not match.");
  });

  $("signout")?.addEventListener("click", async () => {
    $("signout").disabled = true;
    const { error } = await supabase.auth.signOut().catch((cause) => ({ error: { message: cause?.message || "We couldn't complete sign out. Check your connection and try again." } }));
    $("signout").disabled = false;
    if (error) {
      setStatus("accountStatus", error.message, true);
      return;
    }
    show(signinView);
    history.replaceState(null, "", accountUrl() + "#signin");
    setStatus("loginStatus", "You've been signed out.");
  });

  document.querySelectorAll(".switch").forEach((button) => {
    button.addEventListener("click", () => {
      const destination = button.dataset.go;
      history.replaceState(null, "", accountUrl() + (destination === "create-account" ? "#create-account" : "#signin"));
      setStatus("loginStatus", "");
      setStatus("status", "");
      show(destination === "create-account" ? signupView : signinView);
    });
  });

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session?.user) {
      history.replaceState(null, "", accountUrl() + "#reset-password");
      show(resetView);
    } else if (session?.user && event !== "TOKEN_REFRESHED") {
      showAccount(session.user);
    } else if (!session && event === "SIGNED_OUT") {
      show(signinView);
    }
  });

  (async () => {
    const { data, error } = await supabase.auth.getSession().catch((cause) => ({ data: { session: null }, error: { message: cause?.message || "Session check failed." } }));
    if (error) console.error("Session check failed:", error.message);
    if (data.session?.user) {
      await saveProfile(data.session.user);
      showAccount(data.session.user);
    } else {
      showHashView();
    }
  })();
})();
