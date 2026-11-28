import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const createTokenCache = () => {
    return {
        getToken: async (key) => {
            try {
                const item = await SecureStore.getItemAsync(key);
                return item;
            } catch (error) {
                console.warn("[TokenCache] Error reading key:", key, error?.message);
                try {
                    await SecureStore.deleteItemAsync(key);
                } catch {
                    // Ignore delete error
                }
                return null;
            }
        },
        saveToken: async (key, token) => {
            try {
                return await SecureStore.setItemAsync(key, token);
            } catch (err) {
                console.warn("[TokenCache] Error saving key:", key, err?.message);
            }
        },
        clearToken: async (key) => {
            try {
                await SecureStore.deleteItemAsync(key);
            } catch {
                // Ignore clear error
            }
        },
    };
};

export const tokenCache = Platform.OS !== "web" ? createTokenCache() : undefined;
