import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";

export default function EmptyState({ icon = "folder-open-outline", title = "Nothing here", message = "No data found" }) {
    const { colors } = useTheme();

    return (
        <View style={styles.container}>
            <Ionicons name={icon} size={56} color={colors.textMuted} />
            <Text style={[styles.title, { color: colors.textSecondary }]}>{title}</Text>
            <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 60,
    },
    title: {
        fontSize: 18,
        fontWeight: "600",
        marginTop: 16,
    },
    message: {
        fontSize: 14,
        marginTop: 6,
        textAlign: "center",
    },
});
