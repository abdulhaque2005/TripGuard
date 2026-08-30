import axios from "axios";
import Constants from "expo-constants";

// Auto-detect IP to prevent Wi-Fi dynamic IP Network Errors
let hostIp = "192.168.1.107";
const debuggerHost = Constants.expoConfig?.hostUri || Constants.manifest?.debuggerHost || Constants.manifest2?.extra?.expoGo?.debuggerHost;
if (debuggerHost) {
    hostIp = debuggerHost.split(":")[0];
}

export const BASE_DOMAIN = `http://${hostIp}:5000`;
export const API_BASE_URL = `${BASE_DOMAIN}/api`;

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        "Content-Type": "application/json",
    },
});

let _getToken = null;

export const setClerkTokenGetter = (getTokenFn) => {
    _getToken = getTokenFn;
};

api.interceptors.request.use(async (config) => {
    if (_getToken) {
        try {
            const token = await _getToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        } catch (err) {
            console.log("Token fetch error:", err);
        }
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response) {
            return Promise.reject(error.response.data);
        }
        if (error.request) {
            return Promise.reject({ message: "Network error. Check your connection." });
        }
        return Promise.reject({ message: "Something went wrong." });
    }
);

export const getRequest = async (url) => {
    const response = await api.get(url);
    return response.data;
};

export const postRequest = async (url, data) => {
    const response = await api.post(url, data);
    return response.data;
};

export const putRequest = async (url, data) => {
    const response = await api.put(url, data);
    return response.data;
};

export const deleteRequest = async (url) => {
    const response = await api.delete(url);
    return response.data;
};

export const uploadMedia = async (url, formData) => {
    // Overcome React Native Axios FormData 'Network Error' bug by using native fetch
    let token = "";
    if (_getToken) {
        try { token = await _getToken(); } catch (e) { }
    }

    const headers = {
        Accept: "application/json"
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const fetchUrl = url.startsWith("http") ? url : `${API_BASE_URL}${url}`;
    const res = await fetch(fetchUrl, {
        method: "POST",
        headers,
        body: formData,
    });

    if (!res.ok) {
        throw new Error(`Upload failed with status ${res.status}`);
    }
    return await res.json();
};

export default api;
