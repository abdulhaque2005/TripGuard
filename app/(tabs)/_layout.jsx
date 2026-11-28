import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useAuth as useClerkAuth } from "@clerk/expo";
import { useEffect, useState, useRef } from "react";
import { router } from "expo-router";
import { Platform, View, StyleSheet, Text, Pressable, Alert, Linking, Animated } from "react-native";
import Loader from "../../components/Loader";
import * as Location from "expo-location";
import * as Contacts from "expo-contacts/legacy";

// ── Pulsing SOS Button ────────────────────────────────────────────────────────
function SOSIcon() {
    const { isDark } = useTheme();
    const pulse = useRef(new Animated.Value(1)).current;
    const opacity = useRef(new Animated.Value(0.6)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.parallel([
                    Animated.timing(pulse, { toValue: 1.22, duration: 700, useNativeDriver: true }),
                    Animated.timing(opacity, { toValue: 0, duration: 700, useNativeDriver: true }),
                ]),
                Animated.parallel([
                    Animated.timing(pulse, { toValue: 1, duration: 0, useNativeDriver: true }),
                    Animated.timing(opacity, { toValue: 0.6, duration: 0, useNativeDriver: true }),
                ]),
            ])
        ).start();
    }, []);

    return (
        <View style={styles.sosWrapper}>
            {/* Pulsing ring */}
            <Animated.View
                style={[
                    styles.sosRing,
                    { transform: [{ scale: pulse }], opacity }
                ]}
            />
            {/* Main button */}
            <View style={[styles.sosBtn, { borderColor: isDark ? "#181816" : "#FFF" }]}>
                <Ionicons name="warning" size={22} color="#FFF" />
            </View>
            <Text style={styles.sosLabel}>SOS</Text>
        </View>
    );
}

// ── Main Layout ───────────────────────────────────────────────────────────────
export default function TabLayout() {
    const { colors, isDark } = useTheme();
    const { isSignedIn, isLoaded } = useClerkAuth();
    const [permissionsGranted, setPermissionsGranted] = useState(false);
    const [permLoading, setPermLoading] = useState(true);

    useEffect(() => {
        if (isLoaded && !isSignedIn) router.replace("/login");
    }, [isSignedIn, isLoaded]);

    useEffect(() => {
        (async () => {
            const loc = await Location.getForegroundPermissionsAsync();
            const cont = await Contacts.getPermissionsAsync();
            if (loc.status === "granted" && cont.status === "granted") setPermissionsGranted(true);
            setPermLoading(false);
        })();
    }, []);

    const requestAllPermissions = async () => {
        setPermLoading(true);
        const loc = await Location.requestForegroundPermissionsAsync();
        const cont = await Contacts.requestPermissionsAsync();
        if (loc.status === "granted" && cont.status === "granted") {
            setPermissionsGranted(true);
        } else {
            Alert.alert("Action Required", "You must allow Location and Contacts to continue.", [
                { text: "Cancel", style: "cancel" },
                { text: "Open Settings", onPress: () => Linking.openSettings() },
            ]);
        }
        setPermLoading(false);
    };

    if (!isLoaded || (isLoaded && isSignedIn && permLoading)) return <Loader />;

    if (isLoaded && isSignedIn && !permissionsGranted) {
        return (
            <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center", padding: 24 }}>
                <Ionicons name="shield-checkmark" size={80} color={colors.primary} style={{ marginBottom: 20 }} />
                <Text style={{ fontSize: 24, fontWeight: "800", color: colors.text, marginBottom: 12, textAlign: "center" }}>
                    Permissions Required
                </Text>
                <Text style={{ fontSize: 15, color: colors.textSecondary, textAlign: "center", marginBottom: 30, lineHeight: 24 }}>
                    TripGuard requires Location and Contacts permissions for your safety.
                </Text>
                <Pressable
                    onPress={requestAllPermissions}
                    style={{ backgroundColor: colors.primary, paddingVertical: 16, borderRadius: 16, width: "100%", alignItems: "center" }}
                >
                    <Text style={{ color: "#FFF", fontSize: 17, fontWeight: "700" }}>Grant Permissions</Text>
                </Pressable>
            </View>
        );
    }

    const ACTIVE_COLOR = colors.primary;
    const INACTIVE_COLOR = isDark ? "#888888" : "#777777";

    // Themed tab bar — NOT white, matches app theme
    const TAB_BG = isDark ? "rgba(18, 18, 22, 0.97)" : "rgba(248, 248, 250, 0.97)";
    const BORDER = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: ACTIVE_COLOR,
                tabBarInactiveTintColor: INACTIVE_COLOR,
                tabBarShowLabel: true,
                tabBarLabelStyle: {
                    fontSize: 10,
                    fontWeight: "600",
                    paddingBottom: 5,
                },
                tabBarItemStyle: {
                    paddingTop: 5,
                },
                tabBarStyle: {
                    position: "absolute",
                    bottom: Platform.OS === "ios" ? 25 : 15,
                    left: 20,
                    right: 20,
                    height: 65,
                    backgroundColor: TAB_BG,
                    borderRadius: 20,
                    borderTopWidth: 0,
                    elevation: 10,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 5 },
                    shadowOpacity: isDark ? 0.4 : 0.1,
                    shadowRadius: 15,
                    paddingBottom: 0, // Reset bottom padding because it's floating
                },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: "Home",
                    tabBarIcon: ({ focused, color, size }) => (
                        <Ionicons name={focused ? "home" : "home-outline"} size={size} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="trips"
                options={{
                    title: "Trips",
                    tabBarIcon: ({ focused, color, size }) => (
                        <Ionicons name={focused ? "airplane" : "airplane-outline"} size={size} color={color} />
                    ),
                }}
            />

            {/* SOS — Pulsing center button */}
            <Tabs.Screen
                name="sos"
                options={{
                    title: "",
                    tabBarLabel: () => null,
                    tabBarIcon: () => <SOSIcon />,
                }}
            />

            <Tabs.Screen
                name="incidents"
                options={{
                    title: "Incidents",
                    tabBarIcon: ({ focused, color, size }) => (
                        <Ionicons name={focused ? "alert-circle" : "alert-circle-outline"} size={size} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="map"
                options={{
                    title: "Map",
                    tabBarIcon: ({ focused, color, size }) => (
                        <Ionicons name={focused ? "map" : "map-outline"} size={size} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="contacts"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: "none" },
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: "none" },
                }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    sosWrapper: {
        alignItems: "center",
        justifyContent: "center",
        marginTop: -30, // Popping out of the floating tab bar
    },
    sosRing: {
        position: "absolute",
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: "#EF4444",
        top: 0,
    },
    sosBtn: {
        width: 52,
        height: 52,
        borderRadius: 26,           // Perfect circle
        backgroundColor: "#EF4444",
        alignItems: "center",
        justifyContent: "center",
        elevation: 10,
        shadowColor: "#EF4444",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.7,
        shadowRadius: 10,
        borderWidth: 2.5,
        borderColor: "#FFF",
    },
    sosLabel: {
        color: "#EF4444",
        fontSize: 9,
        fontWeight: "900",
        marginTop: 3,
        letterSpacing: 1.5,
    },
});
