import { View, Text, Pressable, Alert, StyleSheet, Image, KeyboardAvoidingView, Platform, Dimensions, ScrollView } from "react-native";
import { useState, useCallback, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useSignIn } from "@clerk/expo";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useSSO } from "@clerk/expo";
import * as yup from "yup";
import Input from "../../components/Input";
import PrimaryButton from "../../components/PrimaryButton";

export const useWarmUpBrowser = () => {
    useEffect(() => {
        void WebBrowser.warmUpAsync();
        return () => {
            void WebBrowser.coolDownAsync();
        };
    }, []);
};

WebBrowser.maybeCompleteAuthSession();

const { width, height } = Dimensions.get("window");

const loginSchema = yup.object().shape({
    email: yup.string().trim().required("Email is required").email("Please enter a valid email address"),
    password: yup.string().trim().required("Password is required"),
});

export default function Login() {
    useWarmUpBrowser();
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { signIn, setActive, isLoaded } = useSignIn();
    const { startSSOFlow } = useSSO();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const handleLogin = async () => {
        setErrorMsg("");
        setFieldErrors({});

        // Client-side validation first
        try {
            await loginSchema.validate({ email, password }, { abortEarly: false });
        } catch (err) {
            if (err.inner && err.inner.length > 0) {
                const newErrors = {};
                err.inner.forEach(e => { newErrors[e.path] = e.message; });
                setFieldErrors(newErrors);
            } else {
                setErrorMsg(err.message);
            }
            return;
        }

        if (!isLoaded || !signIn) {
            setErrorMsg("Authentication service is loading... Please wait a moment and try again.");
            return;
        }

        setLoading(true);
        try {
            const result = await signIn.create({
                identifier: email.trim(),
                password,
            });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                router.replace("/(tabs)");
                return;
            } else {
                const factors = result.supportedFirstFactors?.map((f) => f.strategy).join(", ") || "verification";
                console.log("Login incomplete status:", result.status, "Factors:", factors);
                const msg = `Login incomplete (Status: ${result.status}). Pending factor: ${factors}.`;
                setErrorMsg(msg);
                Alert.alert("Login Incomplete", msg);
            }
        } catch (err) {
            console.error("Login Error:", err);
            const clerkCode = err.errors?.[0]?.code;
            if (clerkCode === "form_identifier_not_found") {
                const msg = "No account found with this email address. Please tap 'Create Account' below to register first.";
                setErrorMsg(msg);
                Alert.alert("Account Not Found", msg);
                return;
            }
            if (clerkCode === "form_password_incorrect") {
                const msg = "Incorrect password. Please re-check your password and try again.";
                setErrorMsg(msg);
                Alert.alert("Incorrect Password", msg);
                return;
            }

            const detailedErrors = err.errors
                ?.map((e) => e.longMessage || e.message)
                ?.filter(Boolean)
                ?.join(". ");
            const errorMessage =
                detailedErrors ||
                err.message ||
                "Invalid email or password. Please check your credentials and try again.";
            setErrorMsg(errorMessage);
            Alert.alert("Login Failed", errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSignIn = useCallback(async () => {
        try {
            const redirectUrl = Linking.createURL("/");
            const { createdSessionId, setActive: setSSOActive } = await startSSOFlow({
                strategy: "oauth_google",
                redirectUrl,
            });

            if (createdSessionId) {
                await setSSOActive({ session: createdSessionId });
                // RouteGuard handles navigation after isSignedIn changes
            } else {
                console.log("SSO: No session created — may need additional steps.");
            }
        } catch (err) {
            console.error("OAuth error", err);
            Alert.alert("Google Sign In Failed", err.message || "Make sure Google SSO is enabled in Clerk Dashboard.");
        }
    }, [startSSOFlow]);

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: colors.bg }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <View style={styles.backgroundImage}>
                <Image
                    source={{ uri: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2000&auto=format&fit=crop" }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                />
                <LinearGradient
                    colors={isDark ? ["rgba(0,0,0,0.1)", "rgba(10,10,10,0.9)", "#000"] : ["rgba(255,255,255,0.1)", "rgba(255,255,255,0.95)", colors.bg]}
                    style={StyleSheet.absoluteFill}
                />

                <ScrollView
                    contentContainerStyle={[styles.scroll, { paddingTop: insets.top }]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={{ flex: 1 }} />
                    <View style={styles.heroSection}>
                        <Text style={styles.brandText}>TripGuard</Text>
                        <Text style={[styles.brandSub, { color: isDark ? "#CCC" : "#444" }]}>T R A V E L</Text>
                    </View>

                    <View style={styles.formSection}>
                        <Text style={[styles.welcomeTitle, { color: colors.primary }]}>Welcome Back!</Text>
                        <Text style={[styles.welcomeSub, { color: colors.textSecondary }]}>
                            Login to continue your journey{"\n"}and <Text style={{ color: colors.primary, fontWeight: "700" }}>explore</Text> the world safely.
                        </Text>

                        <View style={styles.inputsWrapper}>
                            <Input
                                icon="mail-outline"
                                value={email}
                                onChangeText={(v) => { setEmail(v); setFieldErrors(prev => ({ ...prev, email: "" })); }}
                                placeholder="Email address"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                error={fieldErrors.email}
                            />
                            <Input
                                icon="lock-closed-outline"
                                value={password}
                                onChangeText={(v) => { setPassword(v); setFieldErrors(prev => ({ ...prev, password: "" })); }}
                                placeholder="Password"
                                secureTextEntry
                                error={fieldErrors.password}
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

                        {errorMsg ? (
                            <View style={styles.errorBanner}>
                                <Ionicons name="alert-circle" size={20} color="#EF4444" style={{ marginTop: 1 }} />
                                <Text style={styles.errorBannerText}>
                                    {errorMsg}
                                </Text>
                            </View>
                        ) : null}

                        <PrimaryButton
                            title="Login"
                            onPress={handleLogin}
                            loading={loading}
                            style={{ marginTop: errorMsg ? 10 : 24, paddingVertical: 16 }}
                        />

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
                </ScrollView>
            </View>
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
        flexGrow: 1,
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
    errorBanner: {
        flexDirection: "row",
        alignItems: "flex-start",
        backgroundColor: "rgba(239, 68, 68, 0.12)",
        borderColor: "rgba(239, 68, 68, 0.35)",
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginTop: 10,
        marginBottom: 6,
        gap: 10,
    },
    errorBannerText: {
        color: "#EF4444",
        fontSize: 13,
        fontWeight: "600",
        flex: 1,
        lineHeight: 18,
    },
});
