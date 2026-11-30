import { currentDemoUser, demoLogin, setDemoSession, updateDemoMfa } from "@/lib/demo-auth";
import { isApiAuth } from "@/lib/authApi";

class MfaError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
  get mustSignInAgain() { return this.status === 401; }
}

function readDemoUser(email) {
  try {
    return JSON.parse(localStorage.getItem("schoolpadi-demo-users") || "[]")
      .find((user) => user.email.toLowerCase() === String(email).toLowerCase());
  } catch { return null; }
}

export function mfaSession(challenge = {}) {
  const email = challenge.email || currentDemoUser()?.email || "demo@schoolpadi.ng";
  const verifyCode = (code) => {
    if (code !== "123456") throw new MfaError("Use the demo verification code 123456.");
    const user = updateDemoMfa({}, email);
    if (!user) throw new MfaError("Demo account not found.", 401);
    if (challenge.manage) return { mfa_management_token: "demo-management" };
    setDemoSession(user);
    return { access_token: "demo-session" };
  };
  return {
    verify: async (code) => verifyCode(code),
    sendSignInCode: async () => ({ sent: true, demoCode: "123456" }),
    setupAuthenticator: async () => ({ secret: "SCHOOLPADI-DEMO-123456", secret_formatted: "SCHOOLPADI-DEMO-123456", qr_code: "", provisioning_uri: "" }),
    confirmAuthenticator: async (code) => {
      if (code !== "123456") throw new MfaError("Use the demo verification code 123456.");
      const methods = [...new Set([...(readDemoUser(email)?.mfaMethods || []), "totp"])];
      const user = updateDemoMfa({ mfaEnabled: true, mfaMethods: methods }, email);
      if (!user) throw new MfaError("Demo account not found.", 401);
      if (challenge.manage) return { mfa_management_token: "demo-management" };
      setDemoSession(user);
      return { access_token: "demo-session" };
    },
    sendPhoneCode: async (phoneNumber) => {
      if (phoneNumber !== undefined && String(phoneNumber).replace(/\D/g, "").length < 8) throw new MfaError("Enter a valid phone number.");
      return { sent: true, demoCode: "123456" };
    },
    confirmPhone: async (code) => {
      if (code !== "123456") throw new MfaError("Use the demo verification code 123456.");
      const methods = [...new Set([...(readDemoUser(email)?.mfaMethods || []), "sms"])];
      const user = updateDemoMfa({ mfaEnabled: true, mfaMethods: methods, phone_hint: "*** *** 0184" }, email);
      if (!user) throw new MfaError("Demo account not found.", 401);
      if (challenge.manage) return { mfa_management_token: "demo-management" };
      setDemoSession(user);
      return { access_token: "demo-session" };
    },
    status: async () => ({ methods: readDemoUser(email)?.mfaMethods || [], phone_hint: readDemoUser(email)?.phone_hint || "" }),
    sendProofCode: async () => ({ sent: true, demoCode: "123456" }),
    removeMethod: async (method, code) => {
      if (code !== "123456") throw new MfaError("Use the demo verification code 123456.");
      const methods = (readDemoUser(email)?.mfaMethods || []).filter((item) => item !== method);
      updateDemoMfa({ mfaEnabled: methods.length > 0, mfaMethods: methods }, email);
      return { success: true };
    },
    forgetDevices: async () => ({ success: true }),
  };
}

export async function finishSignIn(_accessToken, returnTo) {
  window.location.href = returnTo || "/";
}

export function resumeMfa() {
  return Promise.resolve(null);
}

export async function loadSignInOptions() {
  return {
    name: "SchoolPadi Demo",
    auth_config: {
      enable_username_password: true,
      enable_google_login: true,
      enable_microsoft_login: true,
      enable_facebook_login: true,
      enable_apple_login: true,
      enable_sso_login: true,
    },
  };
}

export async function signInToManageMfa(email, password) {
  if (isApiAuth()) throw new Error("MFA management requires the school authentication service.");
  const result = demoLogin(email, password);
  if (!result.mfa_required) return { ...result, mfa_session_token: "demo-manage", mfa_methods: ["totp", "sms"], next_step: "verify", email, manage: true };
  return { ...result, manage: true };
}

export async function signInWithProvider(_provider, returnTo, { manage = false } = {}) {
  if (isApiAuth()) throw new Error("Social sign-in is unavailable until the school authentication service is configured.");
  if (demoLogin("demo@schoolpadi.ng", "SchoolpadiDemo123!").mfa_required || manage) {
    window.location.href = `/mfa?returnTo=${encodeURIComponent(returnTo || "/")}`;
    return;
  }
  window.location.href = returnTo || "/";
}
