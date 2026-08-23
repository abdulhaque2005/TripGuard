import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import PrimaryButton from "./PrimaryButton";

export default function ErrorState({ message = "Something went wrong", onRetry }) {
    const { colors } = useTheme();

    return (
        <View style={styles.container}>
            <Ionicons name="cloud-offline-outline" size={56} color={colors.danger} />
            <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
            {onRetry && <PrimaryButton title="Try Again" onPress={onRetry} style={{ marginTop: 16 }} />}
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
    message: {
        fontSize: 16,
        marginTop: 16,
        textAlign: "center",
    },
});
