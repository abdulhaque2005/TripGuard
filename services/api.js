import axios from "axios";
import * as SecureStore from "expo-secure-store";

const API_BASE_URL = "http://192.168.1.225:5000/api";

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    headers: {
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use(async (config) => {
    const token = await SecureStore.getItemAsync("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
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
