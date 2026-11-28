import { View, Text, ScrollView, Pressable, Switch, Alert, StyleSheet, Image, Share, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { useAuth as useClerkAuth } from "@clerk/expo";
import { uploadMedia, getRequest, postRequest, BASE_DOMAIN } from "../../services/api";
import ConfirmationModal from "../../components/ConfirmationModal";
import { useState, useEffect, useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";

export default function Profile() {
    const { colors, isDark, toggleTheme } = useTheme();
    const { user } = useAuth();
    const { signOut } = useClerkAuth();
    const [logoutModal, setLogoutModal] = useState(false);
    const [avatarUri, setAvatarUri] = useState(null);
    const [profileData, setProfileData] = useState(null);
    const [accepting, setAccepting] = useState(false);
    const [expandedFaq, setExpandedFaq] = useState(null);
    const logoutScale = useRef(new Animated.Value(1)).current;

    const faqData = [
        { q: "How does the SOS Emergency Dispatch literally work?", a: "When you press the SOS button, we instantly dispatch high-velocity Twilio SMS, automated Voice Calls, and Priority Emails in parallel to your Trusted Contacts. It sends your exact 📍 Live GPS position without failure." },
        { q: "Are my documents secure in the Vault?", a: "Yes, 100%. All uploaded files like passports or secure tickets are processed strictly inside our AWS S3 encrypted endpoints and tied permanently to your Clerk authenticated session." },
        { q: "How does AI Budgeting calculate money?", a: "Our AI model dynamically evaluates your group size, calculates temporal cost variations for your specific travel dates, and applies LLM-based logic to predict accurate trip costs." },
        { q: "How do I securely invite my friends to a trip?", a: "Just share your Unique Invite Code (found at the top of your profile) or a specific Trip ID. Only logged-in, authenticated members can legally attach to your roster." },
    ];

    useFocusEffect(
        useCallback(() => {
            fetchProfile();
        }, [])
    );

    const fetchProfile = async () => {
        try {
            const data = await getRequest("/auth/profile");
            setProfileData(data);
        } catch (e) {
            console.log(e);
        }
    };

    const handleAcceptRequest = async (tripId) => {
        setAccepting(true);
        try {
            await postRequest("/auth/accept", { tripId });
            Alert.alert("Success", "You have joined the trip!");
            fetchProfile();
        } catch (e) {
            Alert.alert("Error", e.message || "Could not accept");
        } finally {
            setAccepting(false);
        }
    };

    useEffect(() => {
        const loadAvatar = async () => {
            if (!user) return;
            const key = `user_avatar_${user.email || user._id}`;
            const uri = await AsyncStorage.getItem(key);
            if (uri) setAvatarUri(uri);
        };
        loadAvatar();
    }, [user]);

    const uploadImageToServer = async (uri) => {
        try {
            const formData = new FormData();
            const filename = uri.split('/').pop() || "avatar.jpg";
            const match = /\.(\w+)$/.exec(filename);
            const type = match ? `image/${match[1]}` : `image/jpeg`;

            formData.append("avatar", {
                uri,
                name: filename,
                type: type,
            });
            const res = await uploadMedia("/auth/avatar", formData);
            const serverUrl = res.avatar.startsWith("http") ? res.avatar : `${BASE_DOMAIN}${res.avatar}`;
            setAvatarUri(serverUrl);
            const key = `user_avatar_${user?.email || user?._id}`;
            await AsyncStorage.setItem(key, serverUrl);
            Alert.alert("Success", "Profile photo synced with Database!");
        } catch (e) {
            console.error("Avatar upload error:", e);
            Alert.alert("Upload Failed", e.message || "Could not save photo to Database.");
        }
    };

    const handlePickImage = async () => {
        const options = [
            {
                text: "Camera",
                onPress: async () => {
                    const { status } = await ImagePicker.requestCameraPermissionsAsync();
                    if (status !== "granted") {
                        Alert.alert("Permission Denied", "Camera permission is required.");
                        return;
                    }
                    const result = await ImagePicker.launchCameraAsync({
                        allowsEditing: true,
                        aspect: [1, 1],
                        quality: 0.5,
                    });
                    if (!result.canceled) {
                        await uploadImageToServer(result.assets[0].uri);
                    }
                }
            },
            {
                text: "Gallery",
                onPress: async () => {
                    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                    if (status !== "granted") {
                        Alert.alert("Permission Denied", "Gallery permission is required.");
                        return;
                    }
                    const result = await ImagePicker.launchImageLibraryAsync({
                        allowsEditing: true,
                        aspect: [1, 1],
                        quality: 0.5,
                    });
                    if (!result.canceled) {
                        await uploadImageToServer(result.assets[0].uri);
                    }
                }
            },
            { text: "Cancel", style: "cancel" }
        ];

        if (avatarUri || (profileData && profileData.avatar)) {
            options.splice(2, 0, {
                text: "Remove Photo",
                style: "destructive",
                onPress: async () => {
                    setAvatarUri(null);
                    const key = `user_avatar_${user?.email || user?._id}`;
                    await AsyncStorage.removeItem(key);
                    Alert.alert("Removed", "Your profile photo has been removed locally.");
                }
            });
        }

        Alert.alert("Profile Photo", "Choose a method to set your profile picture", options);
    };

    const handleLogout = async () => {
        setLogoutModal(false);
        try {
            await signOut();
        } catch (e) {
            console.log("Logout error:", e);
        }
    };

    const handleShareCode = async () => {
        if (!profileData?.uniqueCode) return;
        try {
            await Share.share({
                message: `Hey! Join my trip on TripGuard.\nMy unique invite code is: ${profileData.uniqueCode}`,
            });
        } catch (error) {
            console.error("Error sharing code", error);
        }
    };

    const handleCopyCode = async () => {
        if (!profileData?.uniqueCode) return;
        await Clipboard.setStringAsync(profileData.uniqueCode);
        Alert.alert("Copied!", "Invite code copied to clipboard.");
    };

    const menuItems = [
        { icon: "airplane", label: "My Trips", route: "/trips", color: colors.primary },
        { icon: "alert-circle", label: "My Incidents", route: "/incidents", color: colors.accent },
        { icon: "people", label: "Emergency Contacts", route: "/contacts", color: colors.success },
        { icon: "document-text", label: "Document Vault", route: "/documents", color: "#7C4DFF" },
        { icon: "map", label: "Live Map", route: "/map", color: "#00BCD4" },
        { icon: "settings-outline", label: "Settings", route: "/settings", color: "#6B7280" },
    ];

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 }}>
                    <Pressable onPress={() => router.back()} style={{ padding: 6, marginRight: 8 }}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </Pressable>
                    <Text style={[styles.pageTitle, { color: colors.text, marginBottom: 0 }]}>Profile</Text>
                </View>

                <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Pressable onPress={handlePickImage} style={[styles.avatar, { backgroundColor: colors.primary + "20" }]}>
                        {avatarUri || user?.avatar ? (
                            <Image
                                source={{
                                    uri: avatarUri || (user?.avatar?.startsWith("http") ? user.avatar : `${BASE_DOMAIN}${user.avatar}`)
                                }}
                                style={styles.avatarImg}
                            />
                        ) : (
                            <Text style={[styles.avatarText, { color: colors.primary }]}>
                                {user?.name?.charAt(0)?.toUpperCase() || "T"}
                            </Text>
                        )}
                        <View style={[styles.editIconBadge, { backgroundColor: colors.primary }]}>
                            <Ionicons name="camera" size={14} color="#FFF" />
                        </View>
                    </Pressable>
                    <Text style={[styles.userName, { color: colors.text }]}>{user?.name || "Traveller"}</Text>
                    <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{user?.email || ""}</Text>
                    <View style={[styles.memberBadge, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
                        <Text style={[styles.memberText, { color: colors.primary }]}>TRIPGUARD MEMBER</Text>
                    </View>
                    {profileData?.uniqueCode && (
                        <View style={{ marginTop: 20, padding: 12, borderRadius: 12, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, width: "100%", alignItems: "center", borderStyle: "dashed" }}>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, textTransform: "uppercase", fontWeight: "600", marginBottom: 4 }}>My Unique Invite Code</Text>
                            <Text selectable style={{ fontSize: 22, fontWeight: "800", color: colors.primary, letterSpacing: 2, marginBottom: 12 }}>{profileData.uniqueCode}</Text>

                            <View style={{ flexDirection: "row", gap: 12 }}>
                                <Pressable
                                    onPress={handleCopyCode}
                                    style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.primary + "15", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}
                                >
                                    <Ionicons name="copy-outline" size={16} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary, marginLeft: 6 }}>Copy Code</Text>
                                </Pressable>
                                <Pressable
                                    onPress={handleShareCode}
                                    style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.success + "15", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}
                                >
                                    <Ionicons name="share-social-outline" size={16} color={colors.success} />
                                    <Text style={{ fontSize: 13, fontWeight: "700", color: colors.success, marginLeft: 6 }}>Share Code</Text>
                                </Pressable>
                            </View>
                        </View>
                    )}
                </View>

                {profileData && profileData.tripRequests && profileData.tripRequests.length > 0 && (
                    <View style={[styles.themeCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "30" }]}>
                        <Text style={{ fontSize: 16, fontWeight: "800", color: colors.primary, marginBottom: 10 }}>📬 Pending Trip Invites</Text>
                        {profileData.tripRequests.map((req, i) => (
                            <View key={i} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, padding: 12, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border }}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>{req.tripTitle}</Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>Invited by: {req.inviterName}</Text>
                                </View>
                                <Pressable
                                    onPress={() => handleAcceptRequest(req.tripId)}
                                    style={{ backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}
                                    disabled={accepting}
                                >
                                    <Text style={{ color: "#FFF", fontWeight: "700", fontSize: 13 }}>{accepting ? "..." : "Accept"}</Text>
                                </Pressable>
                            </View>
                        ))}
                    </View>
                )}

                <View style={[styles.themeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.themeRow}>
                        <Ionicons name={isDark ? "moon" : "sunny"} size={20} color={colors.primary} />
                        <Text style={[styles.themeLabel, { color: colors.text }]}>
                            {isDark ? "Dark Mode" : "Light Mode"}
                        </Text>
                        <Switch
                            value={isDark}
                            onValueChange={toggleTheme}
                            trackColor={{ false: colors.border, true: colors.primary + "60" }}
                            thumbColor={isDark ? colors.primary : "#CCC"}
                        />
                    </View>
                </View>

                <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    {menuItems.map((item, i) => (
                        <Pressable
                            key={i}
                            onPress={() => router.push(item.route)}
                            style={({ pressed }) => [
                                styles.menuItem,
                                i < menuItems.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 },
                                { opacity: pressed ? 0.7 : 1 },
                            ]}
                        >
                            <View style={[styles.menuIcon, { backgroundColor: item.color + "20" }]}>
                                <Ionicons name={item.icon} size={18} color={item.color} />
                            </View>
                            <Text style={[styles.menuLabel, { color: colors.text }]}>{item.label}</Text>
                            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                        </Pressable>
                    ))}
                </View>

                {/* About & FAQ Section */}
                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.infoHeader}>
                        <Ionicons name="information-circle" size={24} color={colors.primary} />
                        <Text style={[styles.infoTitle, { color: colors.text }]}>About TripGuard</Text>
                    </View>
                    <Text style={[styles.infoDesc, { color: colors.textSecondary }]}>
                        TripGuard is your premium personal travel companion, designed to keep your journeys seamlessly secure. Our infrastructure offers free global mapping, high-end routing, and instant SOS dispatch systems to your trusted contacts.
                    </Text>
                </View>

                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 24 }]}>
                    <View style={styles.infoHeader}>
                        <Ionicons name="chatbubbles" size={24} color={colors.accent} />
                        <Text style={[styles.infoTitle, { color: colors.text }]}>TripGuard FAQs</Text>
                    </View>

                    {faqData.map((faq, index) => (
                        <Pressable
                            key={index}
                            style={[
                                styles.faqBlock,
                                index === faqData.length - 1 && { borderBottomWidth: 0, paddingBottom: 0, marginBottom: 0 }
                            ]}
                            onPress={() => setExpandedFaq(expandedFaq === index ? null : index)}
                        >
                            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: expandedFaq === index ? 8 : 0 }}>
                                <Text style={[styles.faqQ, { color: colors.text, flex: 1, paddingRight: 10, marginBottom: 0 }]}>{faq.q}</Text>
                                <Ionicons
                                    name={expandedFaq === index ? "chevron-up" : "chevron-down"}
                                    size={18}
                                    color={colors.primary}
                                />
                            </View>
                            {expandedFaq === index && (
                                <Text style={[styles.faqA, { color: colors.textSecondary, marginTop: 6 }]}>
                                    {faq.a}
                                </Text>
                            )}
                        </Pressable>
                    ))}
                </View>

                {/* Logout Section */}
                <View style={[styles.logoutCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.logoutCardHeader}>
                        <View style={[styles.logoutIconBox, { backgroundColor: colors.danger + "15" }]}>
                            <Ionicons name="shield-outline" size={20} color={colors.danger} />
                        </View>
                        <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.logoutCardTitle, { color: colors.text }]}>Account Session</Text>
                            <Text style={[styles.logoutCardSub, { color: colors.textSecondary }]}>{user?.email || "Signed in"}</Text>
                        </View>
                    </View>

                    <View style={[styles.logoutDivider, { backgroundColor: colors.border }]} />

                    <Animated.View style={{ transform: [{ scale: logoutScale }] }}>
                        <Pressable
                            onPress={() => setLogoutModal(true)}
                            onPressIn={() =>
                                Animated.spring(logoutScale, { toValue: 0.96, useNativeDriver: true, speed: 30 }).start()
                            }
                            onPressOut={() =>
                                Animated.spring(logoutScale, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
                            }
                            style={[styles.logoutBtn, { backgroundColor: colors.danger + "12", borderColor: colors.danger + "35" }]}
                        >
                            <View style={[styles.logoutBtnIcon, { backgroundColor: colors.danger + "20" }]}>
                                <Ionicons name="log-out-outline" size={18} color={colors.danger} />
                            </View>
                            <Text style={[styles.logoutBtnText, { color: colors.danger }]}>Sign Out</Text>
                            <Ionicons name="chevron-forward" size={16} color={colors.danger + "80"} />
                        </Pressable>
                    </Animated.View>
                </View>

                {/* Footer */}
                <View style={styles.footerContainer}>
                    <View style={[styles.footerBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
                        <Text style={[styles.footerText, { color: colors.textMuted }]}>TripGuard v1.0.0  ·  by Abdul Haque</Text>
                    </View>
                </View>
            </ScrollView>

            <ConfirmationModal
                visible={logoutModal}
                title="Logout"
                message="Are you sure you want to logout?"
                onConfirm={handleLogout}
                onCancel={() => setLogoutModal(false)}
                confirmText="Logout"
                danger
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    scroll: { padding: 20, paddingBottom: 40 },
    pageTitle: { fontSize: 24, fontWeight: "800", marginBottom: 20 },
    profileCard: {
        borderRadius: 20, padding: 24, alignItems: "center",
        borderWidth: 1, marginBottom: 16,
    },
    avatar: {
        width: 80, height: 80, borderRadius: 40,
        alignItems: "center", justifyContent: "center", marginBottom: 14,
        position: "relative",
    },
    avatarImg: {
        width: 80, height: 80, borderRadius: 40,
    },
    editIconBadge: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#FFF",
    },
    avatarText: { fontSize: 32, fontWeight: "800" },
    userName: { fontSize: 22, fontWeight: "700" },
    userEmail: { fontSize: 14, marginTop: 4 },
    memberBadge: {
        flexDirection: "row", alignItems: "center",
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 16, marginTop: 14,
    },
    memberText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.5, marginLeft: 6 },
    themeCard: {
        borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 16,
    },
    themeRow: {
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    },
    themeLabel: { flex: 1, fontSize: 15, fontWeight: "600", marginLeft: 12 },
    menuCard: {
        borderRadius: 16, borderWidth: 1, overflow: "hidden", marginBottom: 20,
    },
    menuItem: {
        flexDirection: "row", alignItems: "center", padding: 16,
    },
    menuIcon: {
        width: 36, height: 36, borderRadius: 10,
        alignItems: "center", justifyContent: "center",
    },
    menuLabel: { flex: 1, fontSize: 15, fontWeight: "500", marginLeft: 12 },
    logoutCard: {
        borderRadius: 18, borderWidth: 1, padding: 18, marginBottom: 20,
    },
    logoutCardHeader: {
        flexDirection: "row", alignItems: "center", marginBottom: 16,
    },
    logoutIconBox: {
        width: 42, height: 42, borderRadius: 13,
        alignItems: "center", justifyContent: "center",
    },
    logoutCardTitle: { fontSize: 15, fontWeight: "700" },
    logoutCardSub: { fontSize: 12, marginTop: 2 },
    logoutDivider: { height: 1, marginBottom: 14 },
    logoutBtn: {
        flexDirection: "row", alignItems: "center",
        padding: 14, borderRadius: 13, borderWidth: 1,
    },
    logoutBtnIcon: {
        width: 34, height: 34, borderRadius: 10,
        alignItems: "center", justifyContent: "center", marginRight: 12,
    },
    logoutBtnText: { flex: 1, fontSize: 15, fontWeight: "700" },
    footerContainer: { alignItems: "center", paddingBottom: 10 },
    footerBadge: {
        flexDirection: "row", alignItems: "center", gap: 6,
        paddingHorizontal: 14, paddingVertical: 8,
        borderRadius: 20, borderWidth: 1,
    },
    footerText: { fontSize: 12, fontWeight: "500" },
    infoCard: {
        borderRadius: 16, borderWidth: 1, padding: 20, marginBottom: 16,
    },
    infoHeader: {
        flexDirection: "row", alignItems: "center", marginBottom: 12,
    },
    infoTitle: {
        fontSize: 18, fontWeight: "800", marginLeft: 8,
    },
    infoDesc: {
        fontSize: 14, lineHeight: 22, fontWeight: "500",
    },
    faqBlock: {
        borderBottomWidth: 1, borderBottomColor: "rgba(150,150,150,0.1)",
        paddingBottom: 16, marginBottom: 16,
    },
    faqQ: {
        fontSize: 15, fontWeight: "700", marginBottom: 6,
    },
    faqA: {
        fontSize: 14, lineHeight: 22, fontWeight: "400",
    },
});
