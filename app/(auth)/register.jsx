import { View, Text, Pressable, Alert, StyleSheet, Image, KeyboardAvoidingView, Platform, Dimensions, ScrollView } from "react-native";
import { useState, useCallback, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useSignUp, useAuth } from "@clerk/expo";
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

const registerSchema = yup.object().shape({
    name: yup.string().trim().required("Name is required"),
    email: yup.string().trim().email("Please enter a valid email address").required("Email is required"),
    password: yup.string().min(6, "Password must be at least 6 characters").required("Password is required"),
});

export default function Register() {
    useWarmUpBrowser();
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { signUp, setActive, isLoaded } = useSignUp();
    const { isSignedIn } = useAuth();
    const { startSSOFlow } = useSSO();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const handleRegister = async () => {
        setErrorMsg("");
        setFieldErrors({});

        try {
            await registerSchema.validate({ name, email, password }, { abortEarly: false });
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

        if (!signUp) {
            setErrorMsg("Authentication service is connecting... Please wait a few seconds.");
            return;
        }

        setLoading(true);
        try {
            const signupAttempt = await signUp.create({
                emailAddress: email.trim(),
                password,
                firstName: name.trim().split(" ")[0],
                lastName: name.trim().split(" ").slice(1).join(" ") || undefined,
            });

            if (signupAttempt && signupAttempt.status === "complete") {
                await setActive({ session: signupAttempt.createdSessionId });
                // RouteGuard in _layout.jsx handles navigation
            } else {
                const missing =
                    signupAttempt?.missingFields?.join(", ") ||
                    signupAttempt?.unverifiedFields?.join(", ") ||
                    "";
                const status = signupAttempt?.status || "incomplete";
                console.log("Sign-up status:", status, "Missing/Unverified:", missing);
                setErrorMsg(
                    `Registration incomplete (Status: ${status}${missing ? `, Pending: ${missing}` : ""}). ` +
                    `In Clerk Dashboard, disable "Email verification" for 1-click instant registration.`
                );
            }
        } catch (err) {
            console.error("Register Error:", err);
            const detailedErrors = err.errors
                ?.map((e) => e.longMessage || e.message)
                ?.filter(Boolean)
                ?.join(". ");
            const errorMessage =
                detailedErrors ||
                err.message ||
                "Something went wrong during sign-up. Please try again.";
            setErrorMsg(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSignUp = useCallback(async () => {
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
            Alert.alert("Google Sign Up Failed", err.message || "Make sure Google SSO is enabled in Clerk Dashboard.");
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
                        <Text style={[styles.welcomeTitle, { color: colors.primary }]}>Create Account</Text>
                        <Text style={[styles.welcomeSub, { color: colors.textSecondary }]}>
                            Join us to continue your journey{"\n"}and <Text style={{ color: colors.primary, fontWeight: "700" }}>explore</Text> the world safely.
                        </Text>

                        <View style={styles.inputsWrapper}>
                            <Input
                                icon="person-outline"
                                value={name}
                                onChangeText={(v) => { setName(v); setFieldErrors({ ...fieldErrors, name: "" }); }}
                                placeholder="Full Name"
                                error={fieldErrors.name}
                            />
                            <Input
                                icon="mail-outline"
                                value={email}
                                onChangeText={(v) => { setEmail(v); setFieldErrors({ ...fieldErrors, email: "" }); }}
                                placeholder="Email address"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                error={fieldErrors.email}
                            />
                            <Input
                                icon="lock-closed-outline"
                                value={password}
                                onChangeText={(v) => { setPassword(v); setFieldErrors({ ...fieldErrors, password: "" }); }}
                                placeholder="Password (min. 6 characters)"
                                secureTextEntry
                                error={fieldErrors.password}
                            />
                        </View>

                        {errorMsg ? (
                            <Text style={{ color: "#EF4444", textAlign: "center", marginTop: 5, marginBottom: 5, fontWeight: "600", fontSize: 13 }}>
                                {errorMsg}
                            </Text>
                        ) : null}

                        <PrimaryButton
                            title="Create Account"
                            onPress={handleRegister}
                            loading={loading}
                            style={{ marginTop: errorMsg ? 5 : 12 }}
                        />

                        <View style={styles.dividerRow}>
                            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                            <Text style={[styles.dividerText, { color: colors.textMuted }]}>or continue with</Text>
                            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                        </View>

                        <PrimaryButton
                            title="Continue with Google"
                            variant="outline"
                            onPress={handleGoogleSignUp}
                            icon={<Ionicons name="logo-google" size={20} color={isDark ? "#FFF" : "#DB4437"} />}
                        />

                        <View style={styles.footer}>
                            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                                Already have an account?{" "}
                            </Text>
                            <Link href="/login" asChild>
                                <Pressable>
                                    <Text style={[styles.footerLink, { color: colors.primaryDark }]}>Log In</Text>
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
    },
    inputsWrapper: {
        marginBottom: 10,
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
    },
    footerText: {
        fontSize: 14,
    },
    footerLink: {
        fontSize: 14,
        fontWeight: "600",
    },
});
