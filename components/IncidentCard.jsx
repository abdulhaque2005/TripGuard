import { View, Text, Pressable, Image, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { router } from "expo-router";
import StatusBadge from "./StatusBadge";

const INCIDENT_ICONS = {
    Accident: "car",
    "Lost Item": "search",
    Theft: "alert-circle",
    Medical: "medkit",
    "Travel Problem": "warning",
    Other: "help-circle",
};

export default function IncidentCard({ incident }) {
    const { colors } = useTheme();

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        const d = new Date(dateStr);
        return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
    };

    const iconName = INCIDENT_ICONS[incident.type] || "help-circle";

    return (
        <Pressable
            onPress={() => router.push(`/incident/${incident._id}`)}
            style={({ pressed }) => [
                styles.card,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                },
            ]}
        >
            <View style={styles.row}>
                {incident.image ? (
                    <Image source={{ uri: incident.image }} style={styles.thumb} />
                ) : (
                    <View style={[styles.iconBox, { backgroundColor: colors.accent + "20" }]}>
                        <Ionicons name={iconName} size={22} color={colors.accent} />
                    </View>
                )}
                <View style={styles.info}>
                    <Text style={[styles.type, { color: colors.accent }]}>{incident.type}</Text>
                    <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                        {incident.title}
                    </Text>
                    <View style={styles.metaRow}>
                        <Ionicons name="location-outline" size={12} color={colors.textMuted} />
                        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                            {incident.address || "Unknown location"}
                        </Text>
                    </View>
                    <View style={styles.metaRow}>
                        <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                        <Text style={[styles.meta, { color: colors.textMuted }]}>
                            {formatDate(incident.createdAt)}
                        </Text>
                    </View>
                </View>
                <StatusBadge status={incident.status} />
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 16,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
    },
    thumb: {
        width: 52,
        height: 52,
        borderRadius: 12,
    },
    iconBox: {
        width: 52,
        height: 52,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    info: {
        flex: 1,
        marginLeft: 12,
    },
    type: {
        fontSize: 11,
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    title: {
        fontSize: 15,
        fontWeight: "600",
        marginTop: 2,
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 3,
    },
    meta: {
        fontSize: 12,
        marginLeft: 4,
    },
});
