import { createContext, useContext, useEffect } from "react";
import { useUser, useAuth as useClerkAuth } from "@clerk/expo";
import { setClerkTokenGetter } from "../services/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const { user: clerkUser, isLoaded: userLoaded } = useUser();
    const { isSignedIn, signOut, isLoaded: authLoaded, getToken } = useClerkAuth();

    const loading = !userLoaded || !authLoaded;

    // Wire Clerk's getToken to the API service for authenticated requests
    useEffect(() => {
        if (isSignedIn && getToken) {
            setClerkTokenGetter(getToken);
        } else {
            setClerkTokenGetter(null);
        }
    }, [isSignedIn, getToken]);

    // Build a user object compatible with the rest of the app
    const user = isSignedIn && clerkUser
        ? {
            _id: clerkUser.id,
            name: clerkUser.fullName || clerkUser.firstName || "Traveller",
            email: clerkUser.primaryEmailAddress?.emailAddress || "",
            avatar: clerkUser.imageUrl || "",
        }
        : null;

    // Token getter for API calls (returns Clerk session JWT)
    const token = isSignedIn ? "clerk-managed" : null;

    const logout = async () => {
        try {
            await signOut();
        } catch (err) {
            console.log("Logout error:", err);
        }
    };

    // login is no longer needed (Clerk handles it via useSignIn), but kept for backward compat
    const login = async () => {
        // No-op: Clerk handles sign-in via useSignIn hook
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
