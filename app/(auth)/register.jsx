import {
    View, Text, Pressable, Alert, StyleSheet, Image,
    KeyboardAvoidingView, Platform, Dimensions, ScrollView, TextInput
} from "react-native";
import { useState, useCallback, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useSignUp } from "@clerk/expo/legacy";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useAuth, useSSO } from "@clerk/expo";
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
    password: yup.string().min(8, "Password must be at least 8 characters").required("Password is required"),
});

export default function Register() {
    useWarmUpBrowser();
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { signUp, setActive, isLoaded: signUpLoaded } = useSignUp();
    const { isLoaded: authLoaded } = useAuth();
    const isLoaded = signUpLoaded ?? authLoaded ?? true;
    const { startSSOFlow } = useSSO();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    // OTP verification step
    const [pendingVerification, setPendingVerification] = useState(false);
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState("");
    const [resending, setResending] = useState(false);

    const handleRegister = async () => {
        setErrorMsg("");
        setFieldErrors({});

        // Client-side validation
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
            setErrorMsg("Authentication service is initializing. Please wait 2 seconds and tap Create Account again.");
            return;
        }

        setLoading(true);
        try {
            // Step 1: Create the account
            const signupAttempt = await signUp.create({
                emailAddress: email.trim(),
                password,
                firstName: name.trim().split(" ")[0],
                lastName: name.trim().split(" ").slice(1).join(" ") || undefined,
            });

            console.log("SignUp status:", signupAttempt.status);
            console.log("Missing fields:", signupAttempt.missingFields);
            console.log("Unverified fields:", signupAttempt.unverifiedFields);

            // Case A: Email verification is disabled in Clerk — instantly complete
            if (signupAttempt.status === "complete") {
                await setActive({ session: signupAttempt.createdSessionId });
                router.replace("/(tabs)");
                return;
            }

            // Case B: Email verification required (default Clerk behavior)
            if (
                signupAttempt.status === "missing_requirements" &&
                signupAttempt.unverifiedFields?.includes("email_address")
            ) {
                // Step 2: Send OTP to email
                await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
                // Step 3: Show OTP input screen
                setPendingVerification(true);
                setCode("");
                setCodeError("");
                return;
            }

            // Case C: Some other status — show it clearly
            setErrorMsg(
                `Registration status: "${signupAttempt.status}". ` +
                `Missing: ${signupAttempt.missingFields?.join(", ") || "none"}. ` +
                `Please check your Clerk Dashboard settings.`
            );

        } catch (err) {
            console.error("Register Error:", JSON.stringify(err, null, 2));

            const firstError = err.errors?.[0];
            const clerkCode = firstError?.code;

            if (clerkCode === "form_identifier_exists") {
                setErrorMsg("This email is already registered. Please log in instead.");
                setFieldErrors(prev => ({ ...prev, email: "Already registered" }));
                return;
            }
            if (clerkCode === "form_password_pwned") {
                setErrorMsg("This password is too common. Please choose a stronger, unique password.");
                setFieldErrors(prev => ({ ...prev, password: "Too common" }));
                return;
            }
            if (clerkCode === "form_password_length_too_short") {
                setErrorMsg("Password is too short. Please use at least 8 characters.");
                setFieldErrors(prev => ({ ...prev, password: "Min. 8 characters" }));
                return;
            }
            if (clerkCode === "form_param_format_invalid") {
                setErrorMsg("Please enter a valid email address.");
                setFieldErrors(prev => ({ ...prev, email: "Invalid format" }));
                return;
            }

            const cleanMsg = firstError?.longMessage || firstError?.message || err.message || "Could not complete registration. Please try again.";
            setErrorMsg(cleanMsg);

        } finally {
            setLoading(false);
        }
    };

    const handleVerifyCode = async () => {
        if (!code || code.trim().length < 4) {
            setCodeError("Please enter the verification code sent to your email.");
            return;
        }
        setCodeError("");
        setLoading(true);
        try {
            const result = await signUp.attemptEmailAddressVerification({ code: code.trim() });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                // RouteGuard in _layout.jsx handles navigation
            } else {
                setCodeError(`Verification incomplete (status: ${result.status}). Please try again.`);
            }
        } catch (err) {
            console.error("OTP Verify Error:", err);
            const detailedErrors = err.errors
                ?.map((e) => e.longMessage || e.message)
                ?.filter(Boolean)
                ?.join(". ");
            setCodeError(detailedErrors || err.message || "Invalid code. Please check and try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async () => {
        setResending(true);
        setCodeError("");
        try {
            await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
            Alert.alert("Code Sent", "A new verification code has been sent to your email.");
        } catch (err) {
            const detailedErrors = err.errors
                ?.map((e) => e.longMessage || e.message)
                ?.filter(Boolean)
                ?.join(". ");
            setCodeError(detailedErrors || "Failed to resend code. Please try again.");
        } finally {
            setResending(false);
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
            } else {
                console.log("SSO: No session created — may need additional steps.");
            }
        } catch (err) {
            console.error("OAuth error", err);
            Alert.alert("Google Sign Up Failed", err.message || "Make sure Google SSO is enabled in Clerk Dashboard.");
        }
    }, [startSSOFlow]);

    // ── OTP Verification Screen ───────────────────────────────────────────────
    if (pendingVerification) {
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
                            {/* Back button */}
                            <Pressable
                                onPress={() => { setPendingVerification(false); setCode(""); setCodeError(""); }}
                                style={styles.backBtn}
                            >
                                <Ionicons name="arrow-back" size={20} color={colors.primary} />
                                <Text style={[styles.backBtnText, { color: colors.primary }]}>Back</Text>
                            </Pressable>

                            <Text style={[styles.welcomeTitle, { color: colors.primary }]}>Verify Email</Text>
                            <Text style={[styles.welcomeSub, { color: colors.textSecondary }]}>
                                We sent a 6-digit code to{"\n"}
                                <Text style={{ color: colors.primary, fontWeight: "700" }}>{email}</Text>
                                {"\n"}Please enter it below.
                            </Text>

                            {/* OTP Code Input */}
                            <View style={[
                                styles.otpInputContainer,
                                {
                                    backgroundColor: colors.inputBg,
                                    borderColor: codeError ? "#EF4444" : colors.border,
                                    borderWidth: codeError ? 1.5 : 1,
                                }
                            ]}>
                                <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} style={{ marginLeft: 16 }} />
                                <View style={[styles.iconSeparator, { backgroundColor: colors.border, marginHorizontal: 14 }]} />
                                <TextInput
                                    style={[styles.otpInput, { color: colors.text }]}
                                    value={code}
                                    onChangeText={(v) => { setCode(v); setCodeError(""); }}
                                    placeholder="Enter 6-digit code"
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType="number-pad"
                                    maxLength={6}
                                    autoFocus
                                />
                            </View>

                            {codeError ? (
                                <View style={styles.errorBanner}>
                                    <Ionicons name="alert-circle" size={18} color="#EF4444" style={{ marginTop: 1 }} />
                                    <Text style={styles.errorBannerText}>{codeError}</Text>
                                </View>
                            ) : null}

                            <PrimaryButton
                                title="Verify & Create Account"
                                onPress={handleVerifyCode}
                                loading={loading}
                                style={{ marginTop: 20, paddingVertical: 16 }}
                            />

                            <Pressable onPress={handleResendCode} disabled={resending} style={styles.resendBtn}>
                                <Text style={[styles.resendText, { color: colors.textSecondary }]}>
                                    Didn't receive the code?{" "}
                                    <Text style={{ color: colors.primary, fontWeight: "700" }}>
                                        {resending ? "Sending..." : "Resend Code"}
                                    </Text>
                                </Text>
                            </Pressable>

                            {/* Dev mode tip */}
                            <View style={[styles.devTip, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
                                <Text style={[styles.devTipText, { color: colors.textMuted }]}>
                                    {"Check your spam folder. In development, also check: "}
                                    <Text style={{ fontWeight: "700" }}>Clerk Dashboard → Users → your email → "Send email"</Text>
                                    {" to find the code."}
                                </Text>
                            </View>

                        </View>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        );
    }

    // ── Registration Form ─────────────────────────────────────────────────────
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
                                onChangeText={(v) => {
                                    setName(v);
                                    if (errorMsg) setErrorMsg("");
                                    setFieldErrors(prev => ({ ...prev, name: "" }));
                                }}
                                placeholder="Full Name"
                                autoCapitalize="words"
                                error={fieldErrors.name}
                            />
                            <Input
                                icon="mail-outline"
                                value={email}
                                onChangeText={(v) => {
                                    setEmail(v);
                                    if (errorMsg) setErrorMsg("");
                                    setFieldErrors(prev => ({ ...prev, email: "" }));
                                }}
                                placeholder="Email address"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                error={fieldErrors.email}
                            />
                            <Input
                                icon="lock-closed-outline"
                                value={password}
                                onChangeText={(v) => {
                                    setPassword(v);
                                    if (errorMsg) setErrorMsg("");
                                    setFieldErrors(prev => ({ ...prev, password: "" }));
                                }}
                                placeholder="Password (min. 8 characters)"
                                secureTextEntry
                                error={fieldErrors.password}
                            />
                        </View>

                        {errorMsg ? (
                            <Pressable onPress={() => setErrorMsg("")} style={styles.errorBanner}>
                                <Ionicons name="alert-circle" size={20} color="#EF4444" />
                                <Text style={styles.errorBannerText}>
                                    {errorMsg}
                                </Text>
                                <Ionicons name="close" size={16} color="#EF4444" style={{ opacity: 0.7 }} />
                            </Pressable>
                        ) : null}

                        <PrimaryButton
                            title="Create Account"
                            onPress={handleRegister}
                            loading={loading}
                            disabled={loading}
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
                                    <Text style={[styles.footerLink, { color: colors.primary }]}>Log In</Text>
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
        marginTop: height * 0.08,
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
    errorBanner: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(239, 68, 68, 0.08)",
        borderColor: "rgba(239, 68, 68, 0.3)",
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginTop: 14,
        marginBottom: 4,
        gap: 10,
    },
    errorBannerText: {
        color: "#EF4444",
        fontSize: 13.5,
        fontWeight: "600",
        flex: 1,
        lineHeight: 18,
    },
    // OTP screen styles
    backBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 20,
        alignSelf: "flex-start",
    },
    backBtnText: {
        fontSize: 15,
        fontWeight: "600",
    },
    otpInputContainer: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 12,
        height: 56,
        marginTop: 16,
        overflow: "hidden",
    },
    iconSeparator: {
        width: 1,
        height: 24,
    },
    otpInput: {
        flex: 1,
        fontSize: 20,
        fontWeight: "700",
        letterSpacing: 6,
        paddingRight: 16,
    },
    resendBtn: {
        marginTop: 20,
        alignItems: "center",
        paddingVertical: 8,
    },
    resendText: {
        fontSize: 14,
        textAlign: "center",
    },
    devTip: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 8,
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginTop: 20,
    },
    devTipText: {
        fontSize: 12,
        lineHeight: 17,
        flex: 1,
    },
});
