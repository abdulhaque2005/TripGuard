import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useAuth as useClerkAuth } from "@clerk/expo";
import { useEffect } from "react";
import { router } from "expo-router";
import { Platform, View, StyleSheet } from "react-native";
import { BlurView } from "expo-blur";
import Loader from "../../components/Loader";

export default function TabLayout() {
    const { colors, isDark } = useTheme();
    const { isSignedIn, isLoaded } = useClerkAuth();

    useEffect(() => {
        if (isLoaded && !isSignedIn) {
            router.replace("/login");
        }
    }, [isSignedIn, isLoaded]);

    if (!isLoaded) return <Loader />;

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: false,
                tabBarStyle: [
                    styles.tabBar,
                    { backgroundColor: isDark ? "rgba(30, 30, 30, 0.75)" : "rgba(255, 255, 255, 0.8)" }
                ],
                tabBarBackground: () => (
                    <View style={[StyleSheet.absoluteFill, { borderRadius: 30, overflow: 'hidden' }]}>
                        <BlurView
                            tint={isDark ? "dark" : "light"}
                            intensity={85}
                            style={StyleSheet.absoluteFill}
                        />
                    </View>
                ),
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: "Home",
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="home" focused={focused} colors={colors} />
                    ),
                }}
            />
            <Tabs.Screen
                name="trips"
                options={{
                    title: "Trips",
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="compass" focused={focused} colors={colors} />
                    ),
                }}
            />

            <Tabs.Screen
                name="sos"
                options={{
                    title: "SOS",
                    tabBarIcon: ({ focused }) => (
                        <View style={{
                            width: 50, height: 50, borderRadius: 25,
                            backgroundColor: colors.error,
                            alignItems: "center", justifyContent: "center",
                            marginTop: Platform.OS === 'ios' ? -20 : -30,
                            elevation: 5,
                            shadowColor: colors.error, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 8
                        }}>
                            <Ionicons name="warning" size={24} color="#FFF" />
                        </View>
                    ),
                }}
            />

            <Tabs.Screen
                name="incidents"
                options={{
                    title: "Incidents",
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="alert-circle" focused={focused} colors={colors} />
                    ),
                }}
            />
            <Tabs.Screen
                name="map"
                options={{
                    title: "Map",
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="map" focused={focused} colors={colors} />
                    ),
                }}
            />

            {/* Hidden Tabs (Accessible via Hamburger Menu) */}
            <Tabs.Screen name="contacts" options={{ href: null }} />
            <Tabs.Screen name="profile" options={{ href: null }} />
        </Tabs>
    );
}

// Custom Tab Icon Component with animated Active Indicator
function TabIcon({ name, focused, colors }) {
    return (
        <View style={styles.iconContainer}>
            <Ionicons
                name={focused ? name : `${name}-outline`}
                size={24}
                color={focused ? colors.primary : colors.textMuted}
            />
            {focused && <View style={[styles.activeDot, { backgroundColor: colors.primary }]} />}
        </View>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        position: "absolute",
        bottom: Platform.OS === "ios" ? 25 : 15,
        left: 20,
        right: 20,
        height: 65,
        borderRadius: 30,
        borderWidth: 0,
        borderColor: "transparent",
        overflow: "visible",
        elevation: 0,
        shadowOpacity: 0,
    },
    iconContainer: {
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        paddingTop: Platform.OS === "ios" ? 15 : 0,
    },
    activeDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
        marginTop: 6,
        position: "absolute",
        bottom: Platform.OS === "ios" ? -5 : 10,
    },
});
