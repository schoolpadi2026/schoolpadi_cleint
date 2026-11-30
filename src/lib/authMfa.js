import { demoLogin, setDemoSession } from "@/lib/demo-auth";
import { authApi, isApiAuth } from "@/lib/authApi";

export async function loginWithMfa(email, password) {
  return isApiAuth() ? authApi.login({ email, password }) : demoLogin(email, password);
}

export async function continueMfa(result) {
  return result;
}

export async function loginWithSocial(provider, returnTo) {
  const result = demoLogin("demo@schoolpadi.ng", "SchoolpadiDemo123!");
  if (result.mfa_required) {
    const query = new URLSearchParams({ demo_mfa: "1", returnTo, provider });
    window.location.href = `/mfa?${query}`;
  } else {
    window.location.href = returnTo || "/";
  }
}

export function loginWithGoogle(returnTo) {
  return loginWithSocial("google", returnTo);
}

export function completeDemoMfa(email) {
  const users = JSON.parse(localStorage.getItem("schoolpadi-demo-users") || "[]");
  const user = users.find((item) => item.email.toLowerCase() === String(email).toLowerCase());
  if (!user) throw new Error("Demo account not found.");
  return setDemoSession(user);
}
