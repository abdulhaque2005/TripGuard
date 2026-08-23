import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../context/ThemeContext";

export default function StatusBadge({ status }) {
    const { colors } = useTheme();

    const statusColor =
        status === "active" || status === "Active"
            ? colors.statusActive
            : status === "completed" || status === "Completed"
                ? colors.statusCompleted
                : status === "resolved" || status === "Resolved"
                    ? colors.success
                    : colors.statusPending;

    return (
        <View style={[styles.badge, { backgroundColor: statusColor + "20" }]}>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={[styles.text, { color: statusColor }]}>
                {status?.charAt(0).toUpperCase() + status?.slice(1) || "Unknown"}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginRight: 5,
    },
    text: {
        fontSize: 11,
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
});
