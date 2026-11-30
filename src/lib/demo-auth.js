// Browser-only demo authentication. These credentials and flows are for the
// SchoolPadi UI demonstration; they do not authenticate a user with a server.
const USERS_KEY = "schoolpadi-demo-users";
const SESSION_KEY = "schoolpadi-demo-user";
const DEMO_PASSWORD = "SchoolpadiDemo123!";

const seedUsers = () => [
  { id: "demo-user", email: "demo@schoolpadi.ng", full_name: "School Administrator", password: DEMO_PASSWORD, verified: true, mfaMethods: [] },
  { id: "teacher-user", email: "teacher1@greenfield.edu.ng", full_name: "Aisha Yusuf", password: DEMO_PASSWORD, verified: true, mfaMethods: [] },
  { id: "parent-user", email: "parent1@example.ng", full_name: "Ada Okafor", password: DEMO_PASSWORD, verified: true, mfaMethods: [] },
];

function readUsers() {
  if (typeof localStorage === "undefined") return seedUsers();
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || "null");
    if (Array.isArray(users)) return users;
  } catch { /* restore the local demo accounts */ }
  const users = seedUsers();
  writeUsers(users);
  return users;
}

function writeUsers(users) {
  try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch { /* local demo storage may be unavailable */ }
}

function publicUser(user) {
  const { password: _password, ...safe } = user;
  return safe;
}

export function currentDemoUser() {
  try {
    const raw = typeof localStorage !== "undefined" && localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function setDemoSession(user) {
  const safe = publicUser(user);
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(safe));
    window.dispatchEvent(new Event("schoolpadi-demo-auth"));
  } catch { /* session is only used in the browser demo */ }
  return safe;
}

export function endDemoSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event("schoolpadi-demo-auth"));
  } catch { /* no-op */ }
}

export function demoLogin(email, password) {
  const normalized = String(email || "").trim().toLowerCase();
  const user = readUsers().find((item) => item.email.toLowerCase() === normalized);
  if (!user || user.password !== password) throw new Error("Invalid email or password.");
  if (!user.verified) throw new Error("Verify your email address before signing in.");
  const methods = user.mfaMethods || [];
  if (methods.length) return { mfa_required: true, email: user.email, mfa_methods: methods, next_step: "verify", mfa_session_token: "demo-mfa-session" };
  setDemoSession(user);
  return { user: publicUser(user), access_token: "demo-session" };
}

export async function demoRegister({ email, password }) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized || !password) throw new Error("Enter an email address and password.");
  const users = readUsers();
  if (users.some((user) => user.email.toLowerCase() === normalized)) throw new Error("An account with this email already exists.");
  users.push({ id: `demo-user-${Date.now()}`, email: normalized, full_name: normalized.split("@")[0], password, verified: false, mfaMethods: [] });
  writeUsers(users);
  return { success: true, demoCode: "123456" };
}

export async function verifyDemoRegistration(email, code) {
  if (code !== "123456") throw new Error("Use the demo verification code 123456.");
  const users = readUsers();
  const index = users.findIndex((user) => user.email.toLowerCase() === String(email).toLowerCase());
  if (index < 0) throw new Error("Demo account not found.");
  if (users[index].verified) throw Object.assign(new Error("This account is already verified."), { status: 400 });
  users[index] = { ...users[index], verified: true };
  writeUsers(users);
  const user = setDemoSession(users[index]);
  return { user, access_token: "demo-session" };
}

export async function resendDemoCode(email) {
  if (!readUsers().some((user) => user.email.toLowerCase() === String(email).toLowerCase())) return { success: true };
  return { success: true, demoCode: "123456" };
}

export async function requestDemoPasswordReset(email) {
  const user = readUsers().find((item) => item.email.toLowerCase() === String(email || "").trim().toLowerCase());
  if (!user) return { demoToken: "" };
  const demoToken = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try { localStorage.setItem(`schoolpadi-demo-reset-${demoToken}`, user.email); } catch { /* demo reset only */ }
  return { demoToken };
}

export async function resetDemoPassword({ resetToken, newPassword }) {
  let email;
  try { email = localStorage.getItem(`schoolpadi-demo-reset-${resetToken}`); } catch { /* invalid token */ }
  if (!email) throw new Error("This password reset link is invalid or has expired.");
  const users = readUsers();
  const index = users.findIndex((user) => user.email.toLowerCase() === email.toLowerCase());
  if (index < 0) throw new Error("Demo account not found.");
  users[index] = { ...users[index], password: newPassword };
  writeUsers(users);
  localStorage.removeItem(`schoolpadi-demo-reset-${resetToken}`);
  return { success: true };
}

export function updateDemoMfa(updates, email) {
  const users = readUsers();
  const index = users.findIndex((user) => user.email.toLowerCase() === String(email || "").toLowerCase());
  if (index < 0) return null;
  users[index] = { ...users[index], ...updates };
  writeUsers(users);
  const current = currentDemoUser();
  if (current?.email?.toLowerCase() === users[index].email.toLowerCase()) setDemoSession(users[index]);
  return publicUser(users[index]);
}
