import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const createTokenCache = () => {
    return {
        getToken: async (key) => {
            try {
                const item = await SecureStore.getItemAsync(key);
                return item;
            } catch (error) {
                await SecureStore.deleteItemAsync(key);
                return null;
            }
        },
        saveToken: async (key, token) => {
            try {
                return SecureStore.setItemAsync(key, token);
            } catch (err) {
                return;
            }
        },
    };
};

export const tokenCache = Platform.OS !== "web" ? createTokenCache() : undefined;
