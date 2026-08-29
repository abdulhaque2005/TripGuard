import { View, Text, Pressable, Alert, StyleSheet, ImageBackground, KeyboardAvoidingView, Platform, Dimensions } from "react-native";
import { useState, useCallback, useEffect } from "react";
import { router, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useSignIn, useAuth } from "@clerk/expo";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useSSO } from "@clerk/expo";
import Input from "../../components/Input";
import PrimaryButton from "../../components/PrimaryButton";

// Warm up the android browser to improve UX (Clerk recommended)
export const useWarmUpBrowser = () => {
    useEffect(() => {
        void WebBrowser.warmUpAsync();
        return () => {
            void WebBrowser.coolDownAsync();
        };
    }, []);
};

// Handle redirects correctly (Clerk recommended)
WebBrowser.maybeCompleteAuthSession();

const { width, height } = Dimensions.get("window");

export default function Login() {
    useWarmUpBrowser();
    const { colors, isDark } = useTheme();
    const { signIn, setActive, isLoaded } = useSignIn();
    const { isSignedIn } = useAuth();
    const { startSSOFlow } = useSSO();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);

    // If already signed in, redirect
    useEffect(() => {
        if (isSignedIn) {
            router.replace("/(tabs)");
        }
    }, [isSignedIn]);

    const handleLogin = async () => {
        if (!isLoaded) return;

        if (!email || !password) {
            Alert.alert("Error", "Please fill all fields");
            return;
        }

        setLoading(true);
        try {
            const result = await signIn.create({
                identifier: email,
                password,
            });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                router.replace("/(tabs)");
            } else {
                // Handle additional steps if needed (e.g., 2FA)
                console.log("Sign-in requires additional steps:", result.status);
                Alert.alert("Info", "Additional verification required. Please check your email.");
            }
        } catch (err) {
            const errorMessage = err.errors?.[0]?.longMessage || err.errors?.[0]?.message || "Invalid credentials";
            Alert.alert("Login Failed", errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSignIn = useCallback(async () => {
        try {
            const redirectUrl = Linking.createURL("/(tabs)", { scheme: "tripguard" });
            const { createdSessionId, setActive: setSSOActive, signIn, signUp } = await startSSOFlow({
                strategy: "oauth_google",
                redirectUrl,
            });

            if (createdSessionId) {
                // Set the session active to log the user in
                await setSSOActive({ session: createdSessionId });
                router.replace("/(tabs)");
            } else {
                // If they don't have an account, the flow usually redirects to sign-up automatically,
                // but if manual handling is needed you can guide them.
                console.log("No session created, might need to finish sign in/up");
            }
        } catch (err) {
            console.error("OAuth error", err);
            Alert.alert("Google Sign In Failed", "Make sure you have enabled Google SSO in Clerk Dashboard.");
        }
    }, [startSSOFlow]);

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: colors.bg }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ImageBackground
                source={{ uri: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2000&auto=format&fit=crop" }}
                style={styles.backgroundImage}
            >
                <LinearGradient
                    colors={isDark ? ["rgba(0,0,0,0.1)", "rgba(10,10,10,0.9)", "#000"] : ["rgba(255,255,255,0.1)", "rgba(255,255,255,0.95)", colors.bg]}
                    style={StyleSheet.absoluteFill}
                />

                <View style={styles.scroll}>
                    <View style={styles.heroSection}>
                        <Text style={[styles.brandText]}>TripGuard</Text>
                        <Text style={[styles.brandSub, { color: isDark ? "#CCC" : "#444" }]}>T R A V E L</Text>
                    </View>

                    <View style={styles.formSection}>
                        <Text style={[styles.welcomeTitle, { color: colors.primary }]}>Welcome Back!</Text>
                        <Text style={[styles.welcomeSub, { color: colors.textSecondary }]}>
                            Login to continue your journey{"\n"}and <Text style={{ color: colors.primary, fontWeight: '700' }}>explore</Text> the world safely.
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
                                <Text style={[styles.forgotText, { color: colors.primary }]}>Forgot Password?</Text>
                            </Pressable>
                        </View>

                        <PrimaryButton title="Login" onPress={handleLogin} loading={loading} style={{ marginTop: 24, paddingVertical: 16 }} />

                        <View style={styles.dividerRow}>
                            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                            <Text style={[styles.dividerText, { color: colors.textMuted }]}>or continue with</Text>
                            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                        </View>

                        <PrimaryButton
                            title="Continue with Google"
                            variant="outline"
                            onPress={handleGoogleSignIn}
                            icon={<Ionicons name="logo-google" size={20} color={isDark ? "#FFF" : "#DB4437"} />}
                            style={{ paddingVertical: 14 }}
                        />

                        <View style={styles.footer}>
                            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                                Don't have an account?{" "}
                            </Text>
                            <Link href="/register" asChild>
                                <Pressable>
                                    <Text style={[styles.footerLink, { color: colors.primary }]}>Create Account</Text>
                                </Pressable>
                            </Link>
                        </View>
                    </View>
                </View>
            </ImageBackground>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    backgroundImage: {
        flex: 1,
        width: "100%",
        height: "100%",
    },
    scroll: {
        flex: 1,
        justifyContent: "flex-end",
    },
    heroSection: {
        alignItems: "center",
        marginBottom: 30,
        marginTop: height * 0.1,
    },
    brandText: {
        fontSize: 64,
        fontFamily: "GreatVibes_400Regular",
        color: "#EF4444",
        textShadowColor: "rgba(0,0,0,0.2)",
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 8,
    },
    brandSub: {
        fontSize: 16,
        letterSpacing: 12,
        fontWeight: "700",
        marginTop: -5,
    },
    formSection: {
        paddingHorizontal: 28,
        paddingBottom: 40,
    },
    welcomeTitle: {
        fontSize: 34,
        fontFamily: "PlayfairDisplay_700Bold",
        textAlign: "center",
        marginBottom: 6,
    },
    welcomeSub: {
        fontSize: 14,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: 16,
        paddingHorizontal: 5,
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
        marginVertical: 16,
    },
    dividerLine: {
        flex: 1,
        height: 1,
    },
    dividerText: {
        marginHorizontal: 16,
        fontSize: 12,
        fontWeight: "500",
    },
    footer: {
        flexDirection: "row",
        justifyContent: "center",
        marginTop: 16,
        marginBottom: 10,
    },
    footerText: {
        fontSize: 14,
    },
    footerLink: {
        fontSize: 14,
        fontWeight: "600",
    },
});
