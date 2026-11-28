import { createContext, useContext, useEffect, useState } from "react";
import { useUser, useAuth as useClerkAuth } from "@clerk/expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setClerkTokenGetter, putRequest } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const { user: clerkUser, isLoaded: userLoaded } = useUser();
    const { isSignedIn, signOut, isLoaded: authLoaded, getToken } = useClerkAuth();
    const [customName, setCustomName] = useState(null);

    const loading = !userLoaded || !authLoaded;

    // Load custom name if stored locally for current user
    useEffect(() => {
        const loadCustomName = async () => {
            if (clerkUser?.id) {
                try {
                    const saved = await AsyncStorage.getItem(`user_custom_name_${clerkUser.id}`);
                    if (saved) setCustomName(saved);
                } catch (e) {}
            }
        };
        loadCustomName();
    }, [clerkUser?.id]);

    // Wire Clerk's getToken into the API service so axios auto-attaches Bearer tokens
    useEffect(() => {
        if (isSignedIn && getToken) {
            setClerkTokenGetter(getToken);
        } else {
            setClerkTokenGetter(null);
        }
    }, [isSignedIn, getToken]);

    // Build a normalised user object from Clerk data or custom updated name
    const displayName =
        customName ||
        clerkUser?.fullName ||
        clerkUser?.firstName ||
        clerkUser?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
        "Explorer";

    const userEmail = clerkUser?.primaryEmailAddress?.emailAddress || "";

    const userAvatar =
        clerkUser?.imageUrl ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random&color=fff&bold=true&length=2`;

    const user =
        isSignedIn && clerkUser
            ? {
                  _id: clerkUser.id,
                  name: displayName,
                  email: userEmail,
                  avatar: userAvatar,
              }
            : null;

    // Convenience token flag — real token is fetched via getToken()
    const token = isSignedIn ? "clerk-managed" : null;

    // Update user profile function (updates Clerk, backend, AsyncStorage, and local state)
    const updateUser = async (newData) => {
        if (!newData) return;
        const newName = newData.name?.trim();
        if (newName) {
            // 1. Immediately update state so all screens re-render instantaneously
            setCustomName(newName);

            // 2. Persist locally in AsyncStorage
            if (clerkUser?.id) {
                try {
                    await AsyncStorage.setItem(`user_custom_name_${clerkUser.id}`, newName);
                } catch (e) {}
            }

            // 3. Try to update Clerk user object if allowed
            if (clerkUser && typeof clerkUser.update === "function") {
                try {
                    const parts = newName.split(" ");
                    const firstName = parts[0] || "";
                    const lastName = parts.slice(1).join(" ") || "";
                    await clerkUser.update({ firstName, lastName });
                } catch (err) {
                    console.log("Clerk user update notice (non-fatal):", err?.message || err);
                }
            }

            // 4. Update MongoDB backend user
            try {
                await putRequest("/auth/profile", { name: newName });
            } catch (err) {
                console.log("Backend profile update notice (non-fatal):", err?.message || err);
            }
        }
    };

    // Logout: clear per-user AsyncStorage keys then sign out of Clerk
    const logout = async () => {
        try {
            if (clerkUser?.id) {
                await AsyncStorage.removeItem(
                    "hasShownTrustedContact_" + clerkUser.id
                );
            }
            setCustomName(null);
            await signOut();
        } catch (err) {
            console.log("Logout error:", err);
        }
    };

    // login() is handled by Clerk directly in login.jsx/register.jsx via useSignIn / useSignUp.
    // This stub is kept so destructuring `login` from useAuth() never crashes.
    const login = async () => {};

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                login,
                logout,
                updateUser,
                updateUserProfile: updateUser,
                getToken,
                isSignedIn,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

/**
 * useAuth — consume the AuthContext.
 * Throws a clear error if used outside <AuthProvider> so bugs are
 * caught immediately during development instead of silently returning undefined.
 */
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (ctx === null) {
        throw new Error(
            "useAuth() must be used inside <AuthProvider>. " +
            "Make sure AuthProvider wraps your app in app/_layout.jsx."
        );
    }
    return ctx;
}
