import { createContext, useContext, useEffect } from "react";
import { useUser, useAuth as useClerkAuth } from "@clerk/expo";
import { setClerkTokenGetter } from "../services/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const { user: clerkUser, isLoaded: userLoaded } = useUser();
    const { isSignedIn, signOut, isLoaded: authLoaded, getToken } = useClerkAuth();

    const loading = !userLoaded || !authLoaded;

    useEffect(() => {
        if (isSignedIn && getToken) {
            setClerkTokenGetter(getToken);
        } else {
            setClerkTokenGetter(null);
        }
    }, [isSignedIn, getToken]);

    const displayName = clerkUser?.fullName || clerkUser?.firstName || clerkUser?.primaryEmailAddress?.emailAddress?.split("@")[0] || "Explorer";
    const userEmail = clerkUser?.primaryEmailAddress?.emailAddress || "";
    const seed = userEmail || clerkUser?.id || displayName;
    const userAvatar = clerkUser?.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random&color=fff&bold=true&length=2`;

    const user = isSignedIn && clerkUser
        ? {
            _id: clerkUser.id,
            name: displayName,
            email: clerkUser.primaryEmailAddress?.emailAddress || "",
            avatar: userAvatar,
        }
        : null;

    const token = isSignedIn ? "clerk-managed" : null;

    const logout = async () => {
        try {
            if (clerkUser?.id) {
                const AsyncStorage = require("@react-native-async-storage/async-storage").default;
                await AsyncStorage.removeItem("hasShownTrustedContact_" + clerkUser.id);
            }
            await signOut();
        } catch (err) {
            console.log("Logout error:", err);
        }
    };

    const login = async () => {
    };

    return (
        <AuthContext.Provider value={{ user, token, loading, login, logout, getToken, isSignedIn }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
