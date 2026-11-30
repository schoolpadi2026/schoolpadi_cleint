const mode = import.meta.env?.VITE_AUTH_MODE || (import.meta.env?.PROD ? "api" : "demo");
const base = import.meta.env?.VITE_API_BASE_URL || "";
let csrfToken = "";

export const isApiAuth = () => mode === "api";

async function request(path, { method = "GET", body, csrf = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrf && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    {
      const tokenResponse = await fetch(`${base}/api/auth/csrf`, { credentials: "include" });
      const tokenBody = await tokenResponse.json().catch(() => ({}));
      if (!tokenResponse.ok) throw new Error(tokenBody.message || "Could not initialize request verification.");
      csrfToken = tokenBody.csrfToken || "";
    }
    headers["X-CSRF-Token"] = csrfToken;
  }
  const response = await fetch(`${base}/api/auth${path}`, { method, credentials: "include", headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) csrfToken = "";
    throw Object.assign(new Error(result.message || "The request could not be completed."), { status: response.status, code: result.code });
  }
  return result;
}

export const authApi = {
  request,
  register: (body) => request("/register", { method: "POST", body }),
  resendActivation: (body) => request("/activation/resend", { method: "POST", body }),
  activate: (body) => request("/activation/verify", { method: "POST", body }),
  login: (body) => request("/login", { method: "POST", body }),
  forgotPassword: (body) => request("/password/forgot", { method: "POST", body }),
  resetPassword: ({ token, newPassword }) => request("/password/reset", { method: "POST", body: { token, password: newPassword } }),
  me: async () => {
    try { return await request("/me", { csrf: false }); }
    catch (error) { if (error.status !== 401) throw error; await request("/refresh", { method: "POST" }); return request("/me", { csrf: false }); }
  },
  refresh: () => request("/refresh", { method: "POST" }),
  logout: () => request("/logout", { method: "POST" }),
  school: (body) => request("/school", { method: "POST", body }),
  acceptInvitation: (body) => request("/invitations/accept", { method: "POST", body }),
  management: (body) => request("/mfa/management", { method: "POST", body }),
};
