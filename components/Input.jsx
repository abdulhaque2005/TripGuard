import { View, Text, TextInput, StyleSheet, Pressable } from "react-native";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";

export default function Input({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, icon }) {
    const { colors, isDark } = useTheme();
    const [isFocused, setIsFocused] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);

    return (
        <View style={styles.container}>
            {label && <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}

            <View style={[
                styles.inputContainer,
                {
                    backgroundColor: colors.inputBg,
                    borderColor: isFocused ? colors.primary : colors.border,
                    borderWidth: 1.5,
                    shadowColor: isDark ? "transparent" : "#000",
                    elevation: isDark ? 0 : 3,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.05,
                    shadowRadius: 5,
                }
            ]}>
                {icon && (
                    <View style={styles.iconWrapper}>
                        <Ionicons name={icon} size={20} color={isFocused ? colors.primary : colors.primaryDark} />
                        <View style={[styles.iconSeparator, { backgroundColor: colors.border }]} />
                    </View>
                )}

                <TextInput
                    style={[
                        styles.input,
                        {
                            color: colors.text,
                            height: multiline ? 100 : 54,
                            paddingLeft: icon ? 0 : 16,
                        },
                    ]}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={secureTextEntry && !isPasswordVisible}
                    keyboardType={keyboardType}
                    multiline={multiline}
                    textAlignVertical={multiline ? "top" : "center"}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                />

                {secureTextEntry && (
                    <Pressable onPress={() => setIsPasswordVisible(!isPasswordVisible)} style={styles.rightIcon}>
                        <Ionicons
                            name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
                            size={20}
                            color={colors.textMuted}
                        />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: "700",
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 12,
        overflow: "hidden",
    },
    iconWrapper: {
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 16,
        height: "100%",
    },
    iconSeparator: {
        width: 1,
        height: 24,
        marginHorizontal: 16,
    },
    input: {
        flex: 1,
        paddingRight: 16,
        fontSize: 15,
        fontWeight: "500",
    },
    rightIcon: {
        paddingRight: 16,
    }
});
