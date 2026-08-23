import { View, Text, ScrollView, Pressable, FlatList, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { getRequest } from "../../services/api";
import useLocation from "../../hooks/useLocation";
import IncidentCard from "../../components/IncidentCard";
import StatusBadge from "../../components/StatusBadge";

export default function Home() {
    const { colors } = useTheme();
    const { user } = useAuth();
    const { location, address, getCurrentLocation, loading: locLoading } = useLocation();
    const [activeTrip, setActiveTrip] = useState(null);
    const [recentIncidents, setRecentIncidents] = useState([]);

    useEffect(() => {
        getCurrentLocation();
        fetchDashboard();
    }, []);

    const fetchDashboard = async () => {
        try {
            const trips = await getRequest("/trips");
            const active = trips.find((t) => t.status === "active");
            if (active) setActiveTrip(active);

            const incidents = await getRequest("/incidents");
            setRecentIncidents(incidents.slice(0, 5));
        } catch (err) {
            console.log("Dashboard fetch error:", err);
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 17) return "Good afternoon";
        return "Good evening";
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        return new Date(dateStr).toLocaleDateString("en-US", { day: "numeric", month: "short" });
    };

    const quickActions = [
        { icon: "airplane", label: "Trip", color: colors.primary, route: "/(tabs)/trips" },
        { icon: "map", label: "Map", color: "#7C4DFF", route: "/(tabs)/map" },
        { icon: "people", label: "Contacts", color: colors.success, route: "/(tabs)/contacts" },
        { icon: "warning", label: "SOS", color: colors.danger, route: "/emergency" },
    ];

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={styles.header}>
                    <View>
                        <Text style={[styles.greeting, { color: colors.textSecondary }]}>
                            {getGreeting()} 👋
                        </Text>
                        <Text style={[styles.userName, { color: colors.text }]}>
                            {user?.name || "Traveller"}
                        </Text>
                    </View>
                    <Pressable
                        onPress={() => router.push("/(tabs)/profile")}
                        style={[styles.avatarBtn, { backgroundColor: colors.primary + "20" }]}
                    >
                        <Text style={[styles.avatarText, { color: colors.primary }]}>
                            {user?.name?.charAt(0)?.toUpperCase() || "T"}
                        </Text>
                    </Pressable>
                </View>

                {activeTrip && (
                    <Pressable
                        onPress={() => router.push(`/trip/${activeTrip._id}`)}
                        style={[styles.tripCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                        <View style={styles.tripHeader}>
                            <Text style={[styles.tripLabel, { color: colors.primary }]}>CURRENT TRIP</Text>
                            <StatusBadge status={activeTrip.status} />
                        </View>
                        <Text style={[styles.tripTitle, { color: colors.text }]}>{activeTrip.title}</Text>
                        <View style={styles.tripMeta}>
                            <Ionicons name="location" size={14} color={colors.textSecondary} />
                            <Text style={[styles.tripDest, { color: colors.textSecondary }]}>
                                {activeTrip.destination}
                            </Text>
                        </View>
                        <View style={styles.tripMeta}>
                            <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
                            <Text style={[styles.tripDateText, { color: colors.textMuted }]}>
                                {formatDate(activeTrip.startDate)} — {formatDate(activeTrip.endDate)}
                            </Text>
                        </View>
                    </Pressable>
                )}

                <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
                <View style={styles.actionsGrid}>
                    {quickActions.map((action, i) => (
                        <Pressable
                            key={i}
                            onPress={() => router.push(action.route)}
                            style={({ pressed }) => [
                                styles.actionCard,
                                {
                                    backgroundColor: colors.card,
                                    borderColor: action.label === "SOS" ? colors.danger + "40" : colors.border,
                                    transform: [{ scale: pressed ? 0.95 : 1 }],
                                },
                            ]}
                        >
                            <View style={[styles.actionIcon, { backgroundColor: action.color + "20" }]}>
                                <Ionicons name={action.icon} size={24} color={action.color} />
                            </View>
                            <Text style={[styles.actionLabel, { color: colors.text }]}>{action.label}</Text>
                        </Pressable>
                    ))}
                </View>

                <Pressable
                    onPress={() => router.push("/(tabs)/map")}
                    style={[styles.locationCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                    <View style={styles.locationHeader}>
                        <Ionicons name="navigate" size={18} color={colors.primary} />
                        <Text style={[styles.locationTitle, { color: colors.text }]}>Current Location</Text>
                    </View>
                    {location ? (
                        <>
                            <Text style={[styles.locationAddress, { color: colors.textSecondary }]}>
                                {address || "Getting address..."}
                            </Text>
                            <View style={styles.coordRow}>
                                <Text style={[styles.coord, { color: colors.textMuted }]}>
                                    {location.latitude?.toFixed(4)}, {location.longitude?.toFixed(4)}
                                </Text>
                                {location.accuracy && (
                                    <Text style={[styles.coord, { color: colors.textMuted }]}>
                                        ±{location.accuracy?.toFixed(0)}m
                                    </Text>
                                )}
                            </View>
                        </>
                    ) : (
                        <Text style={[styles.locationAddress, { color: colors.textMuted }]}>
                            {locLoading ? "Getting location..." : "Tap to get location"}
                        </Text>
                    )}
                </Pressable>

                {recentIncidents.length > 0 && (
                    <>
                        <View style={styles.sectionTitleRow}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Incidents</Text>
                            <Pressable onPress={() => router.push("/(tabs)/incidents")}>
                                <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
                            </Pressable>
                        </View>
                        {recentIncidents.map((incident) => (
                            <IncidentCard key={incident._id} incident={incident} />
                        ))}
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: {
        flex: 1,
    },
    scroll: {
        padding: 20,
        paddingBottom: 30,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 24,
    },
    greeting: {
        fontSize: 14,
    },
    userName: {
        fontSize: 24,
        fontWeight: "800",
        marginTop: 2,
    },
    avatarBtn: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 20,
        fontWeight: "700",
    },
    tripCard: {
        borderRadius: 18,
        padding: 18,
        marginBottom: 24,
        borderWidth: 1,
    },
    tripHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10,
    },
    tripLabel: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 1,
    },
    tripTitle: {
        fontSize: 20,
        fontWeight: "700",
        marginBottom: 6,
    },
    tripMeta: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 4,
    },
    tripDest: {
        fontSize: 14,
        marginLeft: 6,
    },
    tripDateText: {
        fontSize: 13,
        marginLeft: 6,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: "700",
        marginBottom: 14,
    },
    sectionTitleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 14,
    },
    seeAll: {
        fontSize: 14,
        fontWeight: "600",
    },
    actionsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 24,
    },
    actionCard: {
        width: "47%",
        borderRadius: 16,
        padding: 18,
        alignItems: "center",
        borderWidth: 1,
    },
    actionIcon: {
        width: 50,
        height: 50,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
    },
    actionLabel: {
        fontSize: 14,
        fontWeight: "600",
    },
    locationCard: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        borderWidth: 1,
    },
    locationHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
    },
    locationTitle: {
        fontSize: 15,
        fontWeight: "600",
        marginLeft: 8,
    },
    locationAddress: {
        fontSize: 14,
        lineHeight: 20,
    },
    coordRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 6,
    },
    coord: {
        fontSize: 12,
    },
});
