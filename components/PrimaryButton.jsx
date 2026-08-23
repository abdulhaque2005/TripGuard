import { Pressable, Text, ActivityIndicator, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../context/ThemeContext";

export default function PrimaryButton({ title, onPress, loading, variant = "primary", style, danger, icon }) {
    const { colors, isDark } = useTheme();

    if (variant === "outline") {
        return (
            <Pressable
                onPress={onPress}
                disabled={loading}
                style={({ pressed }) => [
                    styles.buttonOutline,
                    {
                        borderColor: colors.border,
                        backgroundColor: isDark ? colors.card : "#FFF",
                        opacity: pressed || loading ? 0.7 : 1,
                        shadowColor: isDark ? "transparent" : "#000",
                        elevation: isDark ? 0 : 2,
                    },
                    style,
                ]}
            >
                {loading ? (
                    <ActivityIndicator color={colors.text} size="small" />
                ) : (
                    <View style={styles.contentRow}>
                        {icon && <View style={styles.icon}>{icon}</View>}
                        <Text style={[styles.textOutline, { color: colors.text }]}>{title}</Text>
                    </View>
                )}
            </Pressable>
        );
    }

    // Primary gold gradient button
    let gradColors = danger ? [colors.danger, "#CC0000"] : ["#E8C678", "#C59D5F"];

    return (
        <Pressable onPress={onPress} disabled={loading} style={({ pressed }) => [
            styles.buttonContainer,
            { opacity: pressed || loading ? 0.8 : 1 },
            style
        ]}>
            <LinearGradient
                colors={gradColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientBtn}
            >
                {loading ? (
                    <ActivityIndicator color="#FFF" size="small" />
                ) : (
                    <Text style={styles.textPrimary}>{title}</Text>
                )}
            </LinearGradient>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    buttonContainer: {
        width: "100%",
        borderRadius: 12,
        elevation: 4,
        shadowColor: "#C59D5F",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        overflow: "hidden",
    },
    gradientBtn: {
        height: 56,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 20,
    },
    buttonOutline: {
        height: 56,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    contentRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    icon: {
        marginRight: 10,
    },
    textPrimary: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "600",
        letterSpacing: 0.5,
    },
    textOutline: {
        fontSize: 15,
        fontWeight: "600",
    },
});
