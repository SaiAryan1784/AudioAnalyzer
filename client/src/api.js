/**
 * Centralised API client with JWT auth and automatic token refresh.
 * Updated for multi-framework support.
 */

let _envUrl = import.meta.env.VITE_API_URL;
if (_envUrl && !_envUrl.startsWith("http")) {
    _envUrl = `https://${_envUrl}`;
}
const API_URL = _envUrl || "http://localhost:8000";

let accessToken = null;

export const setAccessToken = (token) => {
    accessToken = token;
};

export const getAccessToken = () => accessToken;

/**
 * Core fetch wrapper — handles auth headers and token refresh.
 */
async function apiFetch(path, options = {}) {
    const url = `${API_URL}${path}`;
    const headers = { ...options.headers };

    if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
    }

    // Don't set Content-Type for FormData (browser sets multipart boundary)
    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    let res = await fetch(url, { ...options, headers, credentials: "include" });

    // Token expired — try silent refresh
    if (res.status === 401 && accessToken) {
        const refreshed = await refreshToken();
        if (refreshed) {
            headers["Authorization"] = `Bearer ${accessToken}`;
            res = await fetch(url, { ...options, headers, credentials: "include" });
        }
    }

    return res;
}

async function refreshToken() {
    const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 5000)
    );
    try {
        const res = await Promise.race([
            fetch(`${API_URL}/auth/refresh`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
            }),
            timeout,
        ]);
        if (!res.ok) throw new Error("Session expired");

        const data = await res.json();
        setAccessToken(data.access_token);
        return true;
    } catch {
        setAccessToken(null);
        return false;
    }
}

export const markSession = () => localStorage.setItem("aa_has_session", "1");
export const clearSession = () => localStorage.removeItem("aa_has_session");
export const hasSession = () => !!localStorage.getItem("aa_has_session");

export async function googleSignIn(idToken) {
    const res = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: idToken }),
        credentials: "include",
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Google setup failed");
    return data;
}

function _parseError(err, defaultMsg) {
    if (Array.isArray(err.detail)) {
        return err.detail[0]?.msg || defaultMsg;
    }
    return err.detail?.message || err.detail || defaultMsg;
}

// ── Auth endpoints ──────────────────────────────────────────────────────────────

export async function signup(email, name, password) {
    const res = await fetch(`${API_URL}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, password }),
        credentials: "include",
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Signup failed"));
    }
    return res.json();
}

export async function login(email, password) {
    const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Login failed"));
    }
    return res.json();
}

export async function logout() {
    await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
    });
    accessToken = null;
}

export async function getMe() {
    const res = await apiFetch("/auth/me");
    if (!res.ok) return null;
    return res.json();
}

// ── Framework endpoints ─────────────────────────────────────────────────────────

export async function getFrameworks() {
    const res = await fetch(`${API_URL}/frameworks`);
    if (!res.ok) throw new Error("Failed to fetch frameworks");
    return res.json();
}

// ── Analysis endpoints ──────────────────────────────────────────────────────────

export async function startAnalysis(file, frameworkId = "rosenshine") {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("framework_id", frameworkId);
    const res = await apiFetch("/analyze", { method: "POST", body: formData });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Analysis failed"));
    }
    return res.json();
}

export async function getJobStatus(jobId) {
    const res = await apiFetch(`/status/${jobId}`);
    if (!res.ok) throw new Error("Failed to fetch status");
    return res.json();
}

export async function getResults(jobId) {
    const res = await apiFetch(`/results/${jobId}`);
    if (res.status === 202) throw new Error("Analysis not yet complete");
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Failed to fetch results"));
    }
    return res.json();
}

export async function getHistory() {
    const res = await apiFetch("/history");
    if (!res.ok) throw new Error("Failed to fetch history");
    return res.json();
}

export async function getQuota() {
    const res = await apiFetch("/quota");
    if (!res.ok) throw new Error("Failed to fetch quota");
    return res.json();
}

// ── Password reset ──────────────────────────────────────────────────────────────

export async function forgotPassword(email) {
    const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Request failed"));
    }
    return res.json();
}

export async function resetPassword(token, newPassword) {
    const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: newPassword }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Reset failed"));
    }
    return res.json();
}

// ── Email verification ──────────────────────────────────────────────────────────

export async function verifyEmail(token) {
    const res = await fetch(`${API_URL}/auth/verify-email?token=${encodeURIComponent(token)}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Verification failed"));
    }
    return res.json();
}

export async function resendVerification() {
    const res = await apiFetch("/auth/resend-verification", { method: "POST" });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(_parseError(err, "Could not send the email"));
    }
    return res.json();
}

// ── Onboarding ──────────────────────────────────────────────────────────────────

export async function completeOnboarding() {
    const res = await apiFetch("/auth/complete-onboarding", { method: "POST" });
    if (!res.ok) throw new Error("Failed to complete onboarding");
    return res.json();
}

// ── Job management ──────────────────────────────────────────────────────────────

export async function deleteJob(jobId) {
    const res = await apiFetch(`/jobs/${jobId}`, { method: "DELETE" });
    // 404 means it is already gone, which is what the caller wanted.
    if (!res.ok && res.status !== 404) throw new Error("Failed to delete. Please try again.");
}

export { refreshToken as tryRefresh };
