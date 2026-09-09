import axios from "axios";

export const BASE_DOMAIN = "https://tripguard-backend-ss6y.onrender.com";
// export const BASE_DOMAIN = "http://192.168.1.107:5000";
export const API_BASE_URL = `${BASE_DOMAIN}/api`;

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 60000, // 60 seconds — Render cold start can take up to 50s
    headers: {
        "Content-Type": "application/json",
    },
});

let _getToken = null;

export const setClerkTokenGetter = (getTokenFn) => {
    _getToken = getTokenFn;
};

// ─── Wake up the backend (ping on app start) ─────────────────────────────────
export const wakeUpBackend = async () => {
    try {
        await axios.get(`${BASE_DOMAIN}/`, { timeout: 60000 });
        console.log("Backend is awake ✅");
    } catch (err) {
        console.log("Backend wake-up ping failed (may still be starting):", err?.message);
    }
};

// ─── Token Injection ──────────────────────────────────────────────────────────
api.interceptors.request.use(async (config) => {
    if (_getToken) {
        try {
            const token = await _getToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        } catch (err) {
            console.error("Token injection failed:", err);
        }
    }
    return config;
});

// ─── Response Error Handler ───────────────────────────────────────────────────
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response) {
            return Promise.reject(error.response.data);
        }
        if (error.code === "ECONNABORTED") {
            return Promise.reject({ message: "Server is starting up, please try again in a few seconds." });
        }
        if (error.request) {
            return Promise.reject({ message: "Network error. Check your internet connection. Detail: " + (error.message || error.code || "unknown_error") });
        }
        return Promise.reject({ message: "Something went wrong. Please try again. Detail: " + (error.message || "unknown_error") });
    }
);

// ─── API Helpers ──────────────────────────────────────────────────────────────
export const getRequest = async (url) => (await api.get(url)).data;
export const postRequest = async (url, data) => (await api.post(url, data)).data;
export const putRequest = async (url, data) => (await api.put(url, data)).data;
export const deleteRequest = async (url) => (await api.delete(url)).data;

export const uploadMedia = async (url, formData) => {
    let token = "";
    if (_getToken) {
        try { token = await _getToken(); } catch (e) { }
    }

    const res = await fetch(url.startsWith("http") ? url : `${API_BASE_URL}${url}`, {
        method: "POST",
        headers: {
            "Accept": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {})
        },
        body: formData,
    });

    if (!res.ok) {
        throw new Error(`Upload failed with status ${res.status}`);
    }

    return await res.json();
};

export default api;
