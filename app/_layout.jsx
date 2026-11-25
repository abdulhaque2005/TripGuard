import { ClerkProvider, useAuth as useClerkAuth } from "@clerk/expo";
import { tokenCache } from "../utils/tokenCache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { AuthProvider } from "../context/AuthContext";
import { useFonts } from "expo-font";
import { GreatVibes_400Regular } from "@expo-google-fonts/great-vibes";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef } from "react";
import { useRouter, useSegments } from "expo-router";
import { View, ActivityIndicator } from "react-native";
import { wakeUpBackend } from "../services/api";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!publishableKey) {
    throw new Error(
        "Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in .env.local\nRun: clerk env pull"
    );
}

SplashScreen.preventAutoHideAsync().catch(() => { });

function RouteGuard() {
    const { isSignedIn, isLoaded } = useClerkAuth();
    const { isDark, colors } = useTheme();
    const segments = useSegments();
    const router = useRouter();
    const hasRedirected = useRef(false);

    useEffect(() => {
        if (!isLoaded) return;

        const inAuthGroup = segments[0] === "(auth)";

        if (!isSignedIn && !inAuthGroup) {
            if (!hasRedirected.current) {
                hasRedirected.current = true;
                router.replace("/login");
            }
        } else if (isSignedIn && inAuthGroup) {
            hasRedirected.current = false;
            router.replace("/(tabs)");
        } else {
            // Reset flag when in correct group
            hasRedirected.current = false;
        }
    }, [isSignedIn, isLoaded, segments]);

    // Show loading spinner while Clerk initializes — prevents bypass of login
    if (!isLoaded) {
        return (
            <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <>
            <StatusBar style={isDark ? "light" : "dark"} />
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.bg },
                    animation: "slide_from_right",
                }}
            >
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="trip/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="incident/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="camera" options={{ headerShown: false, animation: "slide_from_bottom" }} />
                <Stack.Screen name="documents" options={{ headerShown: false }} />
            </Stack>
        </>
    );
}

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        GreatVibes_400Regular,
        PlayfairDisplay_700Bold,
    });

    useEffect(() => {
        if (fontsLoaded || fontError) {
            SplashScreen.hideAsync();
        }
    }, [fontsLoaded, fontError]);

    // Wake up Render backend on app start (free tier sleeps)
    useEffect(() => {
        wakeUpBackend();
    }, []);

    if (!fontsLoaded && !fontError) {
        return null;
    }

    return (
        <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
            <ThemeProvider>
                <AuthProvider>
                    <RouteGuard />
                </AuthProvider>
            </ThemeProvider>
        </ClerkProvider>
    );
}