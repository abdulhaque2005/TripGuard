import { View, Text, Pressable, ScrollView, Alert, StyleSheet, Image, KeyboardAvoidingView, Platform, Dimensions } from "react-native";
import { useState } from "react";
import { router, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { postRequest } from "../../services/api";
import Input from "../../components/Input";
import PrimaryButton from "../../components/PrimaryButton";

const { width, height } = Dimensions.get("window");

export default function Login() {
    const { colors, isDark } = useTheme();
    const { login } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleLogin = async () => {
        if (!email || !password) {
            Alert.alert("Error", "Please fill all fields");
            return;
        }

        setLoading(true);
        try {
            const data = await postRequest("/auth/login", { email, password });
            await login(data.user, data.token);
            router.replace("/(tabs)");
        } catch (err) {
            Alert.alert("Login Failed", err.message || "Invalid credentials");
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: colors.bg }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                {/* Hero Header Section */}
                <View style={styles.heroSection}>
                    <Image
                        source={{ uri: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2021&auto=format&fit=crop" }}
                        style={styles.heroImage}
                    />
                    <View style={styles.heroOverlay}>
                        <Text style={[styles.brandText]}>TripGuard</Text>
                        <Text style={styles.brandSub}>T R A V E L</Text>
                    </View>
                </View>

                {/* Main Form Section */}
                <View style={[styles.formSection, { backgroundColor: colors.bg }]}>
                    <Text style={[styles.welcomeTitle, { color: colors.accent }]}>Welcome Back!</Text>
                    <Text style={[styles.welcomeSub, { color: colors.textSecondary }]}>
                        Login to continue your journey{"\n"}and <Text style={{ color: colors.primary, fontWeight: '700' }}>explore</Text> the world with us.
                    </Text>

                    <View style={styles.inputsWrapper}>
                        <Input
                            icon="mail-outline"
                            value={email}
                            onChangeText={setEmail}
                            placeholder="Email address"
                            keyboardType="email-address"
                        />

                        <Input
                            icon="lock-closed-outline"
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Password"
                            secureTextEntry
                        />
                    </View>

                    <View style={styles.optionsRow}>
                        <Pressable style={styles.rememberBtn} onPress={() => setRemember(!remember)}>
                            <Ionicons
                                name={remember ? "checkbox" : "square-outline"}
                                size={20}
                                color={remember ? colors.primary : colors.textMuted}
                            />
                            <Text style={[styles.rememberText, { color: colors.textSecondary }]}>Remember me</Text>
                        </Pressable>
                        <Pressable>
                            <Text style={[styles.forgotText, { color: colors.primaryDark }]}>Forgot Password?</Text>
                        </Pressable>
                    </View>

                    <PrimaryButton title="Login" onPress={handleLogin} loading={loading} style={{ marginTop: 24 }} />

                    <View style={styles.dividerRow}>
                        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                        <Text style={[styles.dividerText, { color: colors.textMuted }]}>or continue with</Text>
                        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                    </View>

                    <PrimaryButton
                        title="Continue with Google"
                        variant="outline"
                        onPress={() => Alert.alert("Coming Soon", "Google OAuth will be integrated soon.")}
                        icon={<Ionicons name="logo-google" size={20} color={isDark ? "#FFF" : "#DB4437"} />}
                    />

                    <View style={styles.footer}>
                        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                            Don't have an account?{" "}
                        </Text>
                        <Link href="/register" asChild>
                            <Pressable>
                                <Text style={[styles.footerLink, { color: colors.primaryDark }]}>Create Account</Text>
                            </Pressable>
                        </Link>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flexGrow: 1,
    },
    heroSection: {
        width: "100%",
        height: height * 0.35,
        position: "relative",
    },
    heroImage: {
        width: "100%",
        height: "100%",
        resizeMode: "cover",
    },
    heroOverlay: {
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: "rgba(19,38,68,0.4)",
        justifyContent: "center",
        alignItems: "center",
    },
    brandText: {
        fontSize: 64,
        fontFamily: "GreatVibes_400Regular",
        color: "#D4AF37", // Brighter Gold
        textShadowColor: "rgba(0,0,0,0.5)",
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 10,
    },
    brandSub: {
        fontSize: 14,
        color: "#FFF",
        letterSpacing: 10,
        fontWeight: "600",
    },
    formSection: {
        flex: 1,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        marginTop: -30,
        padding: 30,
    },
    welcomeTitle: {
        fontSize: 42,
        fontFamily: "GreatVibes_400Regular",
        textAlign: "center",
        marginBottom: 8,
    },
    welcomeSub: {
        fontSize: 15,
        textAlign: "center",
        lineHeight: 22,
        marginBottom: 30,
        paddingHorizontal: 10,
    },
    inputsWrapper: {
        marginBottom: 10,
    },
    optionsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    rememberBtn: {
        flexDirection: "row",
        alignItems: "center",
    },
    rememberText: {
        marginLeft: 8,
        fontSize: 13,
        fontWeight: "500",
    },
    forgotText: {
        fontSize: 13,
        fontWeight: "600",
    },
    dividerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginVertical: 24,
    },
    dividerLine: {
        flex: 1,
        height: 1,
    },
    dividerText: {
        marginHorizontal: 16,
        fontSize: 13,
        fontWeight: "500",
    },
    footer: {
        flexDirection: "row",
        justifyContent: "center",
        marginTop: 30,
        marginBottom: 20,
    },
    footerText: {
        fontSize: 14,
    },
    footerLink: {
        fontSize: 14,
        fontWeight: "600",
    },
});
