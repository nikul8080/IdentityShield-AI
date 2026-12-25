// Generated from app/api/[...path]/route.ts by scripts/compile-local.mjs
import { env } from "./env.mjs";
export const dynamic = "force-dynamic";
const ADMIN_EMAIL = "admin123@gmail.com";
const LEGACY_ADMIN_EMAIL = "admin@identityshield.demo";
const SITE_ORIGIN = "https://identityshield-ai-hackathon.jai-hind-1-6125.chatgpt.site";
const SESSION_COOKIE = "identityshield_session";
const SESSION_TTL = 8 * 60 * 60 * 1000;
const ITERATIONS = 100000;
const encoder = new TextEncoder();
const contextHeaders = { "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff" };
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { ...contextHeaders, ...extra } });
const text = (v, max = 100) => typeof v === "string" ? v.trim().slice(0, max) : "";
const hex = (bytes) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
function unhex(s) { if (!/^(?:[a-f0-9]{2})+$/i.test(s))
    throw Error("Invalid hash format"); return Uint8Array.from(s.match(/../g), v => parseInt(v, 16)); }
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(s) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(s)))); }
async function passwordHash(password, salt) { const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]); return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unhex(salt), iterations: ITERATIONS, hash: "SHA-256" }, key, 256))); }
function constantEqual(a, b) { if (a.length !== b.length)
    return false; let x = 0; for (let i = 0; i < a.length; i++)
    x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
function safeProfile(a) { const { password_hash, password_salt, ...p } = a; return p; }
function emailOf(v) { return typeof v === "string" ? v.trim().toLowerCase() : ""; }
function validEmail(email) { return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function validPassword(p) { return typeof p === "string" && p.length >= 10 && p.length <= 128; }
function sameOrigin(req) { const origin = req.headers.get("origin"), sec = req.headers.get("sec-fetch-site"); return !!origin && (origin === new URL(req.url).origin || origin === SITE_ORIGIN) && (!sec || sec === "same-origin"); }
async function body(req) { if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw Error("JSON required"); const raw = await req.text(); if (raw.length > 8192)
    throw Error("Too large"); const val = JSON.parse(raw); if (!val || typeof val !== "object" || Array.isArray(val))
    throw Error("Invalid object"); return val; }
function cookieToken(req) { let candidate = req.headers.get("cookie")?.split(";").map(s => s.trim()).find(s => s.startsWith(SESSION_COOKIE + "="))?.slice(SESSION_COOKIE.length + 1) || ""; return /^[a-f0-9]{64}$/.test(candidate) ? candidate : null; }
function sessionCookie(req, token, maxAge) {
    // HTTPS in production; local preview uses HTTP only.
    const secure = new URL(req.url).protocol === "https:" || req.headers.get("origin") === SITE_ORIGIN || req.headers.get("x-forwarded-proto") === "https";
    return SESSION_COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + maxAge + (secure ? "; Secure" : "");
}
async function byEmail(email) { return env.DB.prepare("SELECT * FROM accounts WHERE email=?").bind(email).first(); }
async function byId(id) { return env.DB.prepare("SELECT * FROM accounts WHERE user_id=?").bind(id).first(); }
async function sessionAccount(req) { const token = cookieToken(req); if (!token)
    return null; return env.DB.prepare("SELECT a.* FROM app_sessions s JOIN accounts a ON a.user_id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND (a.role<>'admin' OR a.email=?)").bind(await sha256(token), Date.now(), ADMIN_EMAIL).first(); }
async function createSession(req, a) {
    const token = randomHex(32), now = Date.now(), old = cookieToken(req);
    const stmts = [env.DB.prepare("DELETE FROM app_sessions WHERE expires_at<=?").bind(now), env.DB.prepare("INSERT INTO app_sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)").bind(await sha256(token), a.user_id, now, now + SESSION_TTL)];
    if (old)
        stmts.push(env.DB.prepare("DELETE FROM app_sessions WHERE token_hash=?").bind(await sha256(old)));
    await env.DB.batch(stmts);
    return json({ profile: safeProfile(a) }, 200, { "Set-Cookie": sessionCookie(req, token, Math.floor(SESSION_TTL / 1000)) });
}
async function rateLimit(bucket, limit, windowMs) {
    const now = Date.now(), key = await sha256(bucket), cutoff = now - windowMs;
    const row = await env.DB.prepare("INSERT INTO auth_rate_limits(bucket,count,window_start) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN window_start<=? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<=? THEN excluded.window_start ELSE window_start END RETURNING count").bind(key, now, cutoff, cutoff).first();
    return (row?.count || 0) <= limit;
}
const clientIp = (req) => req.headers.get("cf-connecting-ip") || "local";
const throttled = () => json({ error: "Too many recent attempts. Please try again in a few minutes." }, 429, { "Retry-After": "600" });
async function register(req) {
    const data = await body(req), name = text(data.name, 100), email = emailOf(data.email), pw = data.password;
    if (name.length < 2 || !validEmail(email) || !validPassword(pw))
        return json({ error: "Enter your name, valid email and a password of 10–128 characters." }, 400);
    if (!(await rateLimit("register:" + clientIp(req), 20, 3600000)))
        return throttled();
    if (email === ADMIN_EMAIL || email === LEGACY_ADMIN_EMAIL || await byEmail(email))
        return json({ error: "An account with this email is reserved or already registered. Please sign in." }, 409);
    const salt = randomHex(16), hash = await passwordHash(pw, salt), now = new Date().toISOString();
    try {
        await env.DB.prepare("INSERT INTO accounts(user_id,name,email,password_salt,password_hash,role,status,created_at,updated_at) VALUES(?,?,?,?,?,'reviewer','pending',?,?)").bind(crypto.randomUUID(), name, email, salt, hash, now, now).run();
    }
    catch (err) {
        if (await byEmail(email))
            return json({ error: "An account with this email already exists." }, 409);
        throw err;
    }
    const a = await byEmail(email);
    if (!a)
        throw Error("Account creation failed");
    return createSession(req, a);
}
async function login(req) {
    const data = await body(req), email = emailOf(data.email), pw = data.password;
    if (!validEmail(email) || typeof pw !== "string" || pw.length < 1 || pw.length > 128)
        return json({ error: "Invalid email or password." }, 401);
    const ip = clientIp(req), ipOK = await rateLimit("login-ip:" + ip, 45, 600000), emailOK = await rateLimit("login-account:" + email, 10, 600000);
    if (!ipOK || !emailOK)
        return throttled();
    let a = await byEmail(email);
    if (!a && email === ADMIN_EMAIL) {
        const boot = String(env.DEMO_ADMIN_BOOTSTRAP || "").split(":");
        if (boot.length === 2 && /^[a-f0-9]{32}$/.test(boot[0]) && /^[a-f0-9]{64}$/.test(boot[1]) && constantEqual(await passwordHash(pw, boot[0]), boot[1])) {
            const now = new Date().toISOString();
            const legacy = await byEmail(LEGACY_ADMIN_EMAIL);
            if (legacy?.role === "admin") {
                // Preserve the account ID and audit history, rotate credentials, and revoke old sessions.
                await env.DB.batch([
                    env.DB.prepare("UPDATE accounts SET email=?,password_salt=?,password_hash=?,updated_at=? WHERE user_id=? AND role='admin' AND email=?").bind(ADMIN_EMAIL, boot[0], boot[1], now, legacy.user_id, LEGACY_ADMIN_EMAIL),
                    env.DB.prepare("DELETE FROM app_sessions WHERE user_id=?").bind(legacy.user_id)
                ]);
            }
            else {
                await env.DB.prepare("INSERT OR IGNORE INTO accounts(user_id,name,email,password_salt,password_hash,role,status,created_at,updated_at) VALUES(?,?,?,?,?,'admin','active',?,?)").bind(crypto.randomUUID(), "Demo Administrator", ADMIN_EMAIL, boot[0], boot[1], now, now).run();
            }
            a = await byEmail(email);
        }
    }
    const salt = a?.password_salt || "081bf6614eb8c5c774f1ad8737d3fe25";
    const actual = await passwordHash(pw, salt);
    if (!a || (a.role === "admin" && a.email.toLowerCase() !== ADMIN_EMAIL) || !constantEqual(actual, a.password_hash))
        return json({ error: "Invalid email or password." }, 401);
    return createSession(req, a);
}
async function handle(req) {
    const endpoint = new URL(req.url).pathname.replace(/\/$/, ""), method = req.method;
    if (method !== "GET" && !sameOrigin(req))
        return json({ error: "Request origin not allowed." }, 403);
    if (method === "POST" && endpoint === "/api/register")
        return register(req);
    if (method === "POST" && endpoint === "/api/login")
        return login(req);
    if (method === "POST" && endpoint === "/api/logout") {
        const token = cookieToken(req);
        if (token)
            await env.DB.prepare("DELETE FROM app_sessions WHERE token_hash=?").bind(await sha256(token)).run();
        return json({ signedOut: true }, 200, { "Set-Cookie": sessionCookie(req, "", 0) });
    }
    const me = await sessionAccount(req);
    if (!me)
        return json({ error: "Sign in to continue." }, 401);
    if (method === "GET" && endpoint === "/api/auth")
        return json({ profile: safeProfile(me) });
    if (me.status !== "active")
        return json({ error: "Account approval is required." }, 403);
    if (method === "PATCH" && endpoint === "/api/profile") {
        const data = await body(req), name = text(data.name, 100);
        if (name.length < 2)
            return json({ error: "Enter a name of at least two characters." }, 400);
        await env.DB.prepare("UPDATE accounts SET name=?,updated_at=? WHERE user_id=?").bind(name, new Date().toISOString(), me.user_id).run();
        return json({ profile: safeProfile((await byId(me.user_id))) });
    }
    if (method === "POST" && endpoint === "/api/password") {
        const data = await body(req), old = data.current_password, next = data.new_password;
        if (typeof old !== "string" || old.length > 128 || !validPassword(next))
            return json({ error: "New password must have 10–128 characters." }, 400);
        if (!(await rateLimit("password:" + me.user_id, 8, 600000)))
            return throttled();
        if (!constantEqual(await passwordHash(old, me.password_salt), me.password_hash))
            return json({ error: "Current password is incorrect." }, 400);
        const salt = randomHex(16), hash = await passwordHash(next, salt);
        await env.DB.batch([env.DB.prepare("UPDATE accounts SET password_salt=?,password_hash=?,updated_at=? WHERE user_id=?").bind(salt, hash, new Date().toISOString(), me.user_id), env.DB.prepare("DELETE FROM app_sessions WHERE user_id=?").bind(me.user_id)]);
        return createSession(req, (await byId(me.user_id)));
    }
    if (endpoint === "/api/admin") {
        if (me.role !== "admin")
            return json({ error: "Administrator access required." }, 403);
        if (method === "GET") {
            const [accounts, events] = await Promise.all([env.DB.prepare("SELECT user_id,name,email,role,status,created_at,updated_at FROM accounts ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END,created_at DESC LIMIT 500").all(), env.DB.prepare("SELECT a.action,a.created_at,p.name AS target_name,u.name AS actor_name FROM account_events a LEFT JOIN accounts p ON p.user_id=a.target LEFT JOIN accounts u ON u.user_id=a.actor ORDER BY a.id DESC LIMIT 100").all()]);
            return json({ users: accounts.results, events: events.results });
        }
        if (method === "PATCH") {
            const data = await body(req), target = text(data.user_id, 300), status = text(data.status, 20);
            if (!target || target === me.user_id || !["active", "suspended", "pending"].includes(status))
                return json({ error: "Invalid reviewer status change." }, 400);
            const other = await byId(target);
            if (!other || other.role !== "reviewer")
                return json({ error: "Only reviewer accounts may be managed." }, 404);
            if (other.status === status)
                return json({ profile: safeProfile(other) });
            const now = new Date().toISOString(), stmts = [env.DB.prepare("UPDATE accounts SET status=?,updated_at=? WHERE user_id=? AND role='reviewer'").bind(status, now, target), env.DB.prepare("INSERT INTO account_events(actor,target,action,created_at) VALUES(?,?,?,?)").bind(me.user_id, target, other.status + " → " + status, now)];
            if (status !== "active")
                stmts.push(env.DB.prepare("DELETE FROM app_sessions WHERE user_id=?").bind(target));
            await env.DB.batch(stmts);
            return json({ profile: safeProfile((await byId(target))) });
        }
    }
    return json({ error: "Endpoint not found." }, 404);
}
async function route(req) { try {
    return await handle(req);
}
catch (err) {
    if (err instanceof SyntaxError || ["JSON required", "Too large", "Invalid object"].includes(err?.message))
        return json({ error: "Invalid request." }, 400);
    console.error("IdentityShield API:", err instanceof Error ? err.message : "unknown error");
    return json({ error: "The account service is temporarily unavailable. Please retry." }, 500);
} }
export const GET = route;
export const POST = route;
export const PATCH = route;
