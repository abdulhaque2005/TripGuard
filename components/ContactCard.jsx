import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";

export default function ContactCard({ contact, onCall, onEdit, onDelete }) {
    const { colors } = useTheme();

    return (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.avatar, { backgroundColor: colors.primary + "20" }]}>
                <Text style={[styles.avatarText, { color: colors.primary }]}>
                    {contact.name?.charAt(0)?.toUpperCase() || "?"}
                </Text>
            </View>
            <View style={styles.info}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {contact.name}
                </Text>
                <Text style={[styles.phone, { color: colors.textSecondary }]}>
                    {contact.phone}
                </Text>
            </View>
            <View style={styles.actions}>
                {onCall && (
                    <Pressable onPress={onCall} style={[styles.actionBtn, { backgroundColor: colors.success + "20" }]}>
                        <Ionicons name="call" size={18} color={colors.success} />
                    </Pressable>
                )}
                {onEdit && (
                    <Pressable onPress={onEdit} style={[styles.actionBtn, { backgroundColor: colors.primary + "20" }]}>
                        <Ionicons name="pencil" size={18} color={colors.primary} />
                    </Pressable>
                )}
                {onDelete && (
                    <Pressable onPress={onDelete} style={[styles.actionBtn, { backgroundColor: colors.danger + "20" }]}>
                        <Ionicons name="trash" size={18} color={colors.danger} />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 18,
        fontWeight: "700",
    },
    info: {
        flex: 1,
        marginLeft: 12,
    },
    name: {
        fontSize: 15,
        fontWeight: "600",
    },
    phone: {
        fontSize: 13,
        marginTop: 2,
    },
    actions: {
        flexDirection: "row",
        gap: 8,
    },
    actionBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
});
