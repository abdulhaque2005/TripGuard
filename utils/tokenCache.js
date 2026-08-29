import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const createTokenCache = () => {
    return {
        getToken: async (key) => {
            try {
                const item = await SecureStore.getItemAsync(key);
                if (item) {
                    console.log(`${key} was used 🔐 \n`);
                } else {
                    console.log("No values stored under key: " + key);
                }
                return item;
            } catch (error) {
                console.error("SecureStore get item error: ", error);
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

// SecureStore is not supported on the web
export const tokenCache = Platform.OS !== "web" ? createTokenCache() : undefined;
