import { View, Text, Pressable, Alert, StyleSheet, Image, KeyboardAvoidingView, Platform, Dimensions, ScrollView } from "react-native";
import { useState, useCallback, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useSignIn, useAuth } from "@clerk/expo";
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
    const { isSignedIn } = useAuth();
    const { startSSOFlow } = useSSO();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    // OTP State for login verification
    const [pendingVerification, setPendingVerification] = useState(false);
    const [code, setCode] = useState("");

    useEffect(() => {
        if (isSignedIn) {
            router.replace("/(tabs)");
        }
    }, [isSignedIn]);

    const handleLogin = async () => {
        setErrorMsg("");
        setFieldErrors({});

        try {
            await loginSchema.validate({ email, password }, { abortEarly: false });
        } catch (err) {
            if (err.inner && err.inner.length > 0) {
                const newErrors = {};
                err.inner.forEach(e => {
                    newErrors[e.path] = e.message;
                });
                setFieldErrors(newErrors);
            } else {
                setErrorMsg(err.message);
            }
            return;
        }

        if (!signIn) {
            setErrorMsg("Authentication service is connecting... Please wait a few seconds.");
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
            } else if (result.status === "needs_first_factor" || result.status === "needs_email_verification") {
                // If login requires email-code verification (MFA or unverified)
                const firstFactor = result.supportedFirstFactors?.find(f => f.strategy === "email_code");
                if (firstFactor) {
                    await signIn.prepareFirstFactor({
                        strategy: "email_code",
                        emailAddressId: firstFactor.emailAddressId
                    });
                    setPendingVerification(true);
                } else {
                    setErrorMsg("Account Unverified: Please go to 'Create Account' and register again to receive your OTP.");
                }
            } else {
                console.log("Sign-in requires additional steps:", result.status);
                setErrorMsg(`Account Unverified (${result.status}): Please go to 'Create Account' to complete verification.`);
            }
        } catch (err) {
            console.error("Login Error:", err);
            const errorMessage = err.errors?.[0]?.longMessage || err.errors?.[0]?.message || err.message || "Invalid credentials";
            setErrorMsg(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOTP = async () => {
        if (!signIn) return;

        setLoading(true);
        try {
            const result = await signIn.attemptFirstFactor({
                strategy: "email_code",
                code,
            });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                router.replace("/(tabs)");
            } else {
                Alert.alert("Verification Incomplete", "Please try again.");
            }
        } catch (err) {
            const errorMessage = err.errors?.[0]?.longMessage || err.errors?.[0]?.message || "Invalid verification code";
            Alert.alert("Verification Failed", errorMessage);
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
                await setSSOActive({ session: createdSessionId });
                router.replace("/(tabs)");
            } else {
                console.log("No session created, might need to finish sign in/up");
            }
        } catch (err) {
            console.error("OAuth error", err);
            Alert.alert("Google Sign In Failed", "Make sure you have enabled Google SSO in Clerk Dashboard.");
        }
    }, [startSSOFlow]);

    if (pendingVerification) {
        return (
            <KeyboardAvoidingView
                style={{ flex: 1, backgroundColor: colors.bg }}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
                <View style={[styles.verifyContainer, { backgroundColor: colors.bg }]}>
                    <View style={[styles.verifyIcon, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="mail-open-outline" size={48} color={colors.primary} />
                    </View>
                    <Text style={[styles.verifyTitle, { color: colors.text }]}>Login Verification</Text>
                    <Text style={[styles.verifySubtitle, { color: colors.textSecondary }]}>
                        We've sent a secure login OTP code to{"\n"}
                        <Text style={{ color: colors.primary, fontWeight: "600" }}>{email}</Text>
                    </Text>

                    <View style={[styles.codeInputWrapper, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                        <TextInput
                            value={code}
                            onChangeText={setCode}
                            placeholder="Enter 6-digit code"
                            placeholderTextColor={colors.textMuted}
                            keyboardType="number-pad"
                            maxLength={6}
                            style={[styles.codeInput, { color: colors.text }]}
                        />
                    </View>

                    <PrimaryButton title="Verify & Login" onPress={handleVerifyOTP} loading={loading} style={{ marginTop: 16 }} />

                    <Pressable onPress={() => setPendingVerification(false)} style={styles.backLink}>
                        <Ionicons name="arrow-back" size={16} color={colors.textSecondary} />
                        <Text style={[styles.backLinkText, { color: colors.textSecondary }]}>Back to login</Text>
                    </Pressable>
                </View>
            </KeyboardAvoidingView>
        );
    }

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

                <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    <View style={{ flex: 1 }} />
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
                                onChangeText={(v) => { setEmail(v); setFieldErrors({ ...fieldErrors, email: "" }); }}
                                placeholder="Email address"
                                keyboardType="email-address"
                                error={fieldErrors.email}
                            />

                            <Input
                                icon="lock-closed-outline"
                                value={password}
                                onChangeText={(v) => { setPassword(v); setFieldErrors({ ...fieldErrors, password: "" }); }}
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
                            <Text style={{ color: "#EF4444", textAlign: "center", marginTop: 15, fontWeight: "600", fontSize: 13 }}>
                                {errorMsg}
                            </Text>
                        ) : null}

                        <PrimaryButton title="Login" onPress={handleLogin} loading={loading} style={{ marginTop: errorMsg ? 10 : 24, paddingVertical: 16 }} />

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
    verifyContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 30,
    },
    verifyIcon: {
        width: 90,
        height: 90,
        borderRadius: 45,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    verifyTitle: {
        fontSize: 26,
        fontWeight: "800",
        marginBottom: 8,
    },
    verifySubtitle: {
        fontSize: 14,
        textAlign: "center",
        lineHeight: 22,
        marginBottom: 24,
    },
    codeInputWrapper: {
        width: "100%",
        borderRadius: 14,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    codeInput: {
        fontSize: 22,
        fontWeight: "700",
        textAlign: "center",
        letterSpacing: 8,
    },
    backLink: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 24,
    },
    backLinkText: {
        fontSize: 14,
        marginLeft: 6,
    },
});
