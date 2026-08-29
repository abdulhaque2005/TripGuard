import { View, Text, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, Alert, Pressable } from "react-native";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import Input from "../components/Input";
import PrimaryButton from "../components/PrimaryButton";

export default function Settings() {
    const { colors, isDark } = useTheme();
    const { user } = useAuth();
    const [form, setForm] = useState({
        name: user?.name || "",
        email: user?.email || "",
        trustedPhone: "", // Assuming trusted person number wasn't globally stored yet
        currentPassword: "",
        newPassword: ""
    });
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        setLoading(true);
        // Simulate an API call to save user profile changes
        setTimeout(() => {
            setLoading(false);
            Alert.alert("Success", "Settings updated successfully!");
            router.back();
        }, 1500);
    };

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, { backgroundColor: pressed ? colors.border : "transparent" }]}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                    <Text style={[styles.sectionTitle, { color: colors.primary }]}>Personal Information</Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Input
                            icon="person-outline"
                            label="Full Name"
                            value={form.name}
                            onChangeText={(v) => setForm({ ...form, name: v })}
                            placeholder="Your full name"
                        />
                        <Input
                            icon="mail-outline"
                            label="Email Address"
                            value={form.email}
                            onChangeText={(v) => setForm({ ...form, email: v })}
                            placeholder="Your email address"
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <Text style={[styles.sectionTitle, { color: colors.primary, marginTop: 10 }]}>Emergency & Safety</Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Input
                            icon="call-outline"
                            label="Default Trusted Person Number"
                            value={form.trustedPhone}
                            onChangeText={(v) => setForm({ ...form, trustedPhone: v })}
                            placeholder="+91 9876543210"
                            keyboardType="phone-pad"
                        />
                    </View>

                    <Text style={[styles.sectionTitle, { color: colors.primary, marginTop: 10 }]}>Security</Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Input
                            icon="lock-closed-outline"
                            label="Current Password"
                            value={form.currentPassword}
                            onChangeText={(v) => setForm({ ...form, currentPassword: v })}
                            placeholder="Enter current password"
                            secureTextEntry
                        />
                        <Input
                            icon="key-outline"
                            label="New Password"
                            value={form.newPassword}
                            onChangeText={(v) => setForm({ ...form, newPassword: v })}
                            placeholder="Enter new password"
                            secureTextEntry
                        />
                    </View>

                    <PrimaryButton
                        title="Save Changes"
                        onPress={handleSave}
                        loading={loading}
                        style={{ marginTop: 24, marginBottom: 40 }}
                    />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 20,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '800',
    },
    scroll: {
        paddingHorizontal: 20,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        marginBottom: 12,
        marginLeft: 4,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    card: {
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        marginBottom: 24,
    }
});
