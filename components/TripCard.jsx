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
                },
            ]}
        >
            <View style={styles.header}>
                <View style={[styles.iconBox, { backgroundColor: colors.primary + "20" }]}>
                    <Ionicons name="airplane" size={22} color={colors.primary} />
                </View>
                <View style={styles.headerText}>
                    <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                        {trip.title}
                    </Text>
                    <Text style={[styles.destination, { color: colors.textSecondary }]} numberOfLines={1}>
                        {trip.destination}
                    </Text>
                </View>
                <StatusBadge status={trip.status} />
            </View>
            <View style={[styles.dateRow, { borderTopColor: colors.border }]}>
                <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
                <Text style={[styles.dateText, { color: colors.textMuted }]}>
                    {formatDate(trip.startDate)} — {formatDate(trip.endDate)}
                </Text>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    headerText: {
        flex: 1,
        marginLeft: 12,
    },
    title: {
        fontSize: 16,
        fontWeight: "700",
    },
    destination: {
        fontSize: 13,
        marginTop: 2,
    },
    dateRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
    },
    dateText: {
        fontSize: 13,
        marginLeft: 6,
    },
});
