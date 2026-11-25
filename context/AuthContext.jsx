import { createContext, useContext, useEffect } from "react";
import { useUser, useAuth as useClerkAuth } from "@clerk/expo";
import { setClerkTokenGetter } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const { user: clerkUser, isLoaded: userLoaded } = useUser();
    const { isSignedIn, signOut, isLoaded: authLoaded, getToken } = useClerkAuth();

    const loading = !userLoaded || !authLoaded;

    // Wire Clerk's getToken into the API service so axios auto-attaches Bearer tokens
    useEffect(() => {
        if (isSignedIn && getToken) {
            setClerkTokenGetter(getToken);
        } else {
            setClerkTokenGetter(null);
        }
    }, [isSignedIn, getToken]);

    // Build a normalised user object from Clerk data
    const displayName =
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

    // Logout: clear per-user AsyncStorage keys then sign out of Clerk
    const logout = async () => {
        try {
            if (clerkUser?.id) {
                const AsyncStorage =
                    require("@react-native-async-storage/async-storage").default;
                await AsyncStorage.removeItem(
                    "hasShownTrustedContact_" + clerkUser.id
                );
            }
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
