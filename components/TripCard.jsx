import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { router } from "expo-router";
import StatusBadge from "./StatusBadge";

export default function TripCard({ trip }) {
    const { colors } = useTheme();

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        const d = new Date(dateStr);
        return d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
    };

    return (
        <Pressable
            onPress={() => router.push(`/trip/${trip._id}`)}
            style={({ pressed }) => [
                styles.card,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                    shadowColor: colors.text,
                    shadowOpacity: 0.05,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 2,
                },
            ]}
        >
            <View style={styles.header}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                    {trip.title}
                </Text>
                <StatusBadge status={trip.status} />
            </View>

            <View style={styles.routeContainer}>
                <View style={styles.routePoint}>
                    <View style={[styles.iconWrapper, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="location-outline" size={16} color={colors.primary} />
                    </View>
                    <Text style={[styles.routeText, { color: colors.textSecondary }]} numberOfLines={1}>
                        {trip.origin || "Not specified"}
                    </Text>
                </View>

                <View style={styles.routeDivider}>
                    <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                    <Ionicons name="airplane" size={16} color={colors.primary} style={styles.planeIcon} />
                    <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                </View>

                <View style={styles.routePoint}>
                    <View style={[styles.iconWrapper, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="location" size={16} color={colors.primary} />
                    </View>
                    <Text style={[styles.routeText, { color: colors.textSecondary }]} numberOfLines={1}>
                        {trip.destination}
                    </Text>
                </View>
            </View>

            <View style={[styles.footer, { borderTopColor: colors.border }]}>
                <View style={styles.footerItem}>
                    <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
                    <Text style={[styles.footerText, { color: colors.textMuted }]}>
                        {formatDate(trip.startDate) || "TBD"} — {formatDate(trip.endDate) || "TBD"}
                    </Text>
                </View>

                {trip.budget > 0 && (
                    <View style={styles.footerItem}>
                        <Ionicons name="wallet-outline" size={14} color="#2eaa65" />
                        <Text style={[styles.footerText, { color: "#2eaa65", fontWeight: "600" }]}>
                            ₹{trip.budget}
                        </Text>
                    </View>
                )}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 20,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
    },
    title: {
        fontSize: 18,
        fontWeight: "700",
        flex: 1,
        marginRight: 12,
    },
    routeContainer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 16,
    },
    routePoint: {
        flex: 1,
        alignItems: "center",
    },
    iconWrapper: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 8,
    },
    routeText: {
        fontSize: 14,
        fontWeight: "600",
        textAlign: "center",
    },
    routeDivider: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        width: 80,
    },
    dashLine: {
        flex: 1,
        height: 1,
    },
    planeIcon: {
        marginHorizontal: 4,
    },
    footer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 12,
        borderTopWidth: 1,
    },
    footerItem: {
        flexDirection: "row",
        alignItems: "center",
    },
    footerText: {
        fontSize: 13,
        marginLeft: 6,
    },
});
