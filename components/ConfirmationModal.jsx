import { View, Text, Pressable, Modal, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";

export default function ConfirmationModal({ visible, title, message, onConfirm, onCancel, confirmText = "Confirm", cancelText = "Cancel", danger = false }) {
    const { colors } = useTheme();

    return (
        <Modal visible={visible} transparent animationType="fade">
            <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
                <View style={[styles.modal, { backgroundColor: colors.card }]}>
                    <View style={[styles.iconCircle, { backgroundColor: danger ? colors.danger + "20" : colors.primary + "20" }]}>
                        <Ionicons
                            name={danger ? "warning" : "help-circle"}
                            size={32}
                            color={danger ? colors.danger : colors.primary}
                        />
                    </View>
                    <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
                    <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
                    <View style={styles.buttons}>
                        <Pressable
                            onPress={onCancel}
                            style={[styles.btn, { backgroundColor: colors.cardLight, borderColor: colors.border, borderWidth: 1 }]}
                        >
                            <Text style={[styles.btnText, { color: colors.textSecondary }]}>{cancelText}</Text>
                        </Pressable>
                        <Pressable
                            onPress={onConfirm}
                            style={[styles.btn, { backgroundColor: danger ? colors.danger : colors.primary }]}
                        >
                            <Text style={[styles.btnText, { color: "#FFFFFF" }]}>{confirmText}</Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 30,
    },
    modal: {
        width: "100%",
        borderRadius: 20,
        padding: 24,
        alignItems: "center",
    },
    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    title: {
        fontSize: 20,
        fontWeight: "700",
        textAlign: "center",
    },
    message: {
        fontSize: 14,
        textAlign: "center",
        marginTop: 8,
        lineHeight: 20,
    },
    buttons: {
        flexDirection: "row",
        marginTop: 24,
        gap: 12,
    },
    btn: {
        flex: 1,
        paddingVertical: 13,
        borderRadius: 12,
        alignItems: "center",
    },
    btnText: {
        fontSize: 15,
        fontWeight: "700",
    },
});
