import axios from "axios";
import Constants from "expo-constants";

// Dynamically determine host IP from Expo's Metro bundler connection
const getHostIp = () => {
    const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost || "";
    if (hostUri) {
        return hostUri.split(":")[0];
    }
    return "192.168.1.93";
};

const DEV_IP = getHostIp();
const DEFAULT_API_URL = __DEV__
    ? `http://${DEV_IP}:5001`
    : "https://tripguard-backend-ss6y.onrender.com";
export const BASE_DOMAIN = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL;
export const API_BASE_URL = `${BASE_DOMAIN}/api`;

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 60000, // 60 seconds — Render cold start can take up to 50s
    headers: {
        "Content-Type": "application/json",
    },
});

let _manualToken = null;
let _getToken = null;

export const setManualAuthToken = (token) => {
    _manualToken = token;
};

export const setClerkTokenGetter = (getTokenFn) => {
    _getToken = getTokenFn;
};

export const wakeUpBackend = async () => {
    try {
        await axios.get(`${BASE_DOMAIN}/`, { timeout: 5000 });
        console.log("Backend is awake ✅");
    } catch (err) {
        // Backend might be offline or starting up — this is expected if local server is not started yet
        console.log("Local backend not running or still starting:", err?.message || "unreachable");
    }
};

// ─── Token Injection ──────────────────────────────────────────────────────────
api.interceptors.request.use(async (config) => {
    if (_manualToken) {
        config.headers.Authorization = `Bearer ${_manualToken}`;
    } else if (_getToken) {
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
        if (error.response && error.response.data) {
            return Promise.reject(error.response.data);
        }
        if (error.code === "ECONNABORTED") {
            return Promise.reject({ message: "Server is starting up, please try again in a few seconds." });
        }
        if (error.request) {
            return Promise.reject({ message: "Network error. Check your internet connection or server status." });
        }
        return Promise.reject({ message: error.message || "Something went wrong. Please try again." });
    }
);

// ─── API Helpers ──────────────────────────────────────────────────────────────
export const getRequest = async (url) => (await api.get(url)).data;
export const postRequest = async (url, data) => (await api.post(url, data)).data;
export const putRequest = async (url, data) => (await api.put(url, data)).data;
export const deleteRequest = async (url) => (await api.delete(url)).data;

export const uploadMedia = (url, formData) => {
    return new Promise(async (resolve, reject) => {
        try {
            let token = _manualToken || "";
            if (!token && _getToken) {
                try {
                    token = await _getToken();
                } catch (e) {}
            }

            const targetUrl = url.startsWith("http") ? url : `${API_BASE_URL}${url}`;
            const xhr = new XMLHttpRequest();
            xhr.open("POST", targetUrl);
            xhr.setRequestHeader("Accept", "application/json");
            if (token) {
                xhr.setRequestHeader("Authorization", `Bearer ${token}`);
            }

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const parsed = JSON.parse(xhr.responseText);
                        resolve(parsed);
                    } catch (e) {
                        resolve(xhr.responseText);
                    }
                } else {
                    let errMsg = `Upload failed with status ${xhr.status}`;
                    try {
                        const parsed = JSON.parse(xhr.responseText);
                        if (parsed && parsed.message) errMsg = parsed.message;
                    } catch (_) {}
                    reject(new Error(errMsg));
                }
            };

            xhr.onerror = () => {
                reject(new Error("Network error during file upload. Check server connection."));
            };

            xhr.ontimeout = () => {
                reject(new Error("Upload timed out. Please try again."));
            };

            xhr.timeout = 60000;
            xhr.send(formData);
        } catch (err) {
            reject(err);
        }
    });
};

export default api;
