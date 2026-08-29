import axios from "axios";

export const BASE_DOMAIN = "http://192.168.1.67:5000";
const API_BASE_URL = `${BASE_DOMAIN}/api`;

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        "Content-Type": "application/json",
    },
});

// Store a reference to getToken function from Clerk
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
    const response = await api.post(url, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

export default api;
