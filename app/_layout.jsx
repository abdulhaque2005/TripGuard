import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { AuthProvider } from "../context/AuthContext";
import { useFonts } from "expo-font";
import { GreatVibes_400Regular } from "@expo-google-fonts/great-vibes";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

// Keep root layout rendering until fonts are loaded
SplashScreen.preventAutoHideAsync().catch(() => { });

function RootLayoutInner() {
    const { isDark, colors } = useTheme();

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
                <Stack.Screen name="emergency" options={{ headerShown: false, animation: "slide_from_bottom" }} />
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

    if (!fontsLoaded && !fontError) {
        return null;
    }

    return (
        <ThemeProvider>
            <AuthProvider>
                <RootLayoutInner />
            </AuthProvider>
        </ThemeProvider>
    );
}
