import { View, Text, Pressable, ScrollView, StyleSheet, Alert, Animated } from "react-native";
import { useState, useEffect, useRef } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { getRequest, postRequest, uploadMedia, BASE_DOMAIN } from "../../services/api";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import useLocation from "../../hooks/useLocation";
import PrimaryButton from "../../components/PrimaryButton";
import ConfirmationModal from "../../components/ConfirmationModal";

export default function Emergency() {
    const { colors } = useTheme();
    const { user } = useAuth();
    const { location, address, getCurrentLocation } = useLocation();
    const [confirmed, setConfirmed] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [sosData, setSosData] = useState(null);
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const [camPermission, requestCamPermission] = useCameraPermissions();
    const [micPermission, requestMicPermission] = useMicrophonePermissions();
    const cameraRef = useRef(null);
    const [camMode, setCamMode] = useState("video");
    const [camFacing, setCamFacing] = useState("back");

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.06, duration: 1000, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
            ])
        ).start();
    }, []);

    const triggerSOS = async () => {
        if (loading) return;
        setShowConfirm(false);
        setLoading(true);

        try {
            // Check Camera permissions before starting
            let hasPerms = (camPermission?.granted && micPermission?.granted);
            if (!hasPerms) {
                const c = await requestCamPermission();
                const m = await requestMicPermission();
                hasPerms = c.granted && m.granted;
            }

            let evidenceAttached = false;
            if (hasPerms && cameraRef.current) {
                try {
                    // Safe timeout wrapper for camera to prevent native unresponsiveness
                    const withTimeout = (promise, ms, name) =>
                        Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`${name} Timeout`)), ms))]);

                    // 1. BACK PHOTO
                    setCamFacing("back");
                    setCamMode("picture");
                    await new Promise(r => setTimeout(r, 600)); // wait for lens flip and layout
                    const backPhoto = await withTimeout(cameraRef.current.takePictureAsync({ quality: 0.3, skipProcessing: true }), 3000, "BackPhoto").catch(() => null);

                    // 2. BACK VIDEO
                    setCamMode("video");
                    await new Promise(r => setTimeout(r, 300));
                    const backVideoPromise = cameraRef.current.recordAsync();
                    setTimeout(() => { try { cameraRef.current?.stopRecording(); } catch (e) { } }, 3000); // 3 sec 
                    const backVideo = await withTimeout(backVideoPromise, 5000, "BackVideo").catch(() => null);

                    // 3. FRONT PHOTO
                    setCamFacing("front");
                    setCamMode("picture");
                    await new Promise(r => setTimeout(r, 600)); // wait for lens flip and layout
                    const frontPhoto = await withTimeout(cameraRef.current.takePictureAsync({ quality: 0.3, skipProcessing: true }), 3000, "FrontPhoto").catch(() => null);

                    // 4. FRONT VIDEO
                    setCamMode("video");
                    await new Promise(r => setTimeout(r, 300));
                    const frontVideoPromise = cameraRef.current.recordAsync();
                    setTimeout(() => { try { cameraRef.current?.stopRecording(); } catch (e) { } }, 3000); // 3 sec
                    const frontVideo = await withTimeout(frontVideoPromise, 5000, "FrontVideo").catch(() => null);

                    // 5. ULTRA FAST CONCURRENT DYNAMIC UPLOADS
                    const activeMediaList = [backPhoto, frontPhoto, backVideo, frontVideo].filter(Boolean);

                    const uploadPromises = activeMediaList.map((media, idx) => {
                        const ext = media.uri.split('.').pop() || 'jpg';
                        let mime = 'image/jpeg';
                        if (ext.toLowerCase() === 'png') mime = 'image/png';
                        if (ext.toLowerCase() === 'mp4') mime = 'video/mp4';
                        if (ext.toLowerCase() === 'mov') mime = 'video/quicktime';

                        const prefix = idx === 0 ? "back_photo" : idx === 1 ? "front_photo" : idx === 2 ? "back_vid" : "front_vid";
                        const form = new FormData();
                        form.append('media', { uri: media.uri, name: `sos_${prefix}.${ext}`, type: mime });
                        return uploadMedia('/incidents/upload', form).catch(() => null);
                    });

                    const uploadResults = await Promise.all(uploadPromises);

                    evidenceAttached = uploadResults.map(res => {
                        const url = res?.url || res?.mediaUrl || res?.media;
                        return url ? `${BASE_DOMAIN}${url}` : null;
                    }).filter(Boolean);

                } catch (e) {
                    console.log("Failed to capture or upload evidence automatically:", e.message);
                } finally {
                    setCamMode("video");
                }
            }

            let coords = null;
            try {
                coords = await Promise.race([
                    getCurrentLocation(),
                    new Promise(resolve => setTimeout(() => resolve(null), 5000))
                ]);
            } catch (e) {
                console.log("Location fetch error", e);
            }

            let activeTrip = null;
            let tripContacts = [];
            try {
                const trips = await getRequest("/trips");
                activeTrip = trips.find((t) => t.status === "active") || null;
                if (activeTrip?.trustedPersons?.length > 0) {
                    tripContacts = activeTrip.trustedPersons;
                }
            } catch (e) { console.log("trips fetch error", e?.message) }

            // If no trip contacts, fallback to saved emergency contacts
            let allContacts = tripContacts;
            if (allContacts.length === 0) {
                try {
                    const saved = await getRequest("/contacts");
                    if (saved) allContacts = saved;
                } catch (e) { console.log("contacts fetch error", e?.message) }
            }

            const sosPayload = {
                tripId: activeTrip?._id || "",
                latitude: coords?.latitude || location?.latitude,
                longitude: coords?.longitude || location?.longitude,
                address: address || "Unknown location",
                incidentEvidence: evidenceAttached
            };

            const response = await postRequest("/sos", sosPayload);

            if (response.success) {
                const contactNames = allContacts.map(c => c.name).join(", ");
                setSosData({
                    location: address || "Location acquired",
                    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                    trip: activeTrip?.title || "No active trip",
                    contactCount: allContacts.length,
                    contactNames: contactNames || "Trusted persons",
                    message: response.message || "SOS sent successfully",
                });
                setConfirmed(true);
            } else {
                Alert.alert("SOS Failed", response.message || "Failed to send emergency alerts");
            }
        } catch (err) {
            console.log("SOS error:", err);
            Alert.alert("SOS Error", err.message || "Could not send emergency alerts. Please check your network.");
        } finally {
            setLoading(false);
        }
    };

    if (confirmed && sosData) {
        return (
            <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
                <ScrollView contentContainerStyle={styles.resultScroll}>
                    <View style={[styles.successCircle, { backgroundColor: colors.error + "15" }]}>
                        <Ionicons name="shield-checkmark" size={56} color={colors.error} />
                    </View>

                    <Text style={[styles.sosActivated, { color: colors.error }]}>SOS ACTIVATED</Text>
                    <Text style={[styles.sosSubtext, { color: colors.textSecondary }]}>
                        Emergency alerts sent via SMS, Email & Voice Call
                    </Text>

                    <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <InfoRow icon="location" label="Location" value={sosData.location} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="time" label="Time" value={sosData.time} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="airplane" label="Trip" value={sosData.trip} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="people" label="Contacts Notified" value={`${sosData.contactCount} person(s)`} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="person" label="Names" value={sosData.contactNames} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="notifications" label="Channels" value="SMS + Email + Voice Call" color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="alert-circle" label="Status" value="ACTIVE" color={colors} valueColor={colors.error} />
                    </View>

                    <View style={[styles.disclaimerCard, { backgroundColor: colors.warning + "10", borderColor: colors.warning + "30" }]}>
                        <Ionicons name="information-circle" size={18} color={colors.warning} />
                        <Text style={[styles.disclaimerText, { color: colors.warning }]}>
                            This is a demo project. Real emergency services were not contacted.
                        </Text>
                    </View>

                    <PrimaryButton title="Back to Home" onPress={() => router.replace("/(tabs)")} style={{ marginTop: 16 }} />
                    <Pressable onPress={() => router.push("/(tabs)/contacts")} style={{ marginTop: 16, alignItems: "center" }}>
                        <Text style={{ color: colors.primary, fontWeight: "600" }}>View Emergency Contacts</Text>
                    </Pressable>
                </ScrollView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={[styles.header, { justifyContent: 'center' }]}>
                <Text style={[styles.headerTitle, { color: colors.text, fontSize: 24 }]}>Emergency SOS</Text>
            </View>

            <View style={styles.sosContainer}>
                <View style={[{ backgroundColor: colors.card, paddingVertical: 40, paddingHorizontal: 20, borderRadius: 28, alignItems: 'center', width: '100%', borderWidth: 1, borderColor: colors.border, elevation: 2 }]}>
                    <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 12 }}>Emergency Help</Text>
                    <Text style={{ fontSize: 15, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: 10, marginBottom: 40, lineHeight: 22 }}>
                        Press and hold SOS if you need immediate assistance.
                    </Text>

                    <Animated.View style={{ transform: [{ scale: pulseAnim }], marginBottom: 20 }}>
                        <Pressable
                            onLongPress={() => setShowConfirm(true)}
                            onPress={() => setShowConfirm(true)}
                            style={({ pressed }) => [
                                {
                                    width: 160, height: 160, borderRadius: 80, backgroundColor: "#E94833", alignItems: 'center', justifyContent: 'center',
                                    transform: [{ scale: pressed ? 0.92 : 1 }],
                                    shadowColor: "#E94833", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.5, shadowRadius: 18, elevation: 15
                                }
                            ]}
                        >
                            {loading ? (
                                <Text style={[styles.sosButtonText, { fontSize: 16 }]}>PROCESSING...</Text>
                            ) : (
                                <Text style={[styles.sosButtonText, { fontSize: 36, letterSpacing: 3 }]}>SOS</Text>
                            )}
                        </Pressable>
                    </Animated.View>
                </View>

                <Text style={[styles.safetyNote, { color: colors.textMuted }]}>
                    This will record your location, prepare emergency information, and create an incident report.
                </Text>
            </View>

            <ConfirmationModal
                visible={showConfirm}
                title="Emergency SOS"
                message="Are you sure you need emergency assistance? This will activate the SOS protocol."
                onConfirm={triggerSOS}
                onCancel={() => setShowConfirm(false)}
                confirmText="Confirm SOS"
                cancelText="Cancel"
                danger
            />
            {/* Hidden Background Camera for Evidence Gathering */}
            <CameraView
                ref={cameraRef}
                style={{ position: 'absolute', width: 1, height: 1, opacity: 0.01, zIndex: -10 }}
                mode={camMode}
                facing={camFacing}
            />
        </SafeAreaView>
    );
}

function InfoRow({ icon, label, value, color, valueColor }) {
    return (
        <View style={styles.infoRow}>
            <Ionicons name={icon} size={18} color={color.primary} />
            <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, { color: color.textMuted }]}>{label}</Text>
                <Text style={[styles.infoValue, { color: valueColor || color.text }]}>{value}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    header: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", paddingHorizontal: 20, paddingVertical: 12,
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 18, fontWeight: "700" },
    sosContainer: {
        flex: 1, justifyContent: "center", alignItems: "center", padding: 30,
    },
    sosInstruction: { fontSize: 16, textAlign: "center", marginBottom: 40, lineHeight: 22 },
    sosButton: {
        width: 180, height: 180, borderRadius: 90,
        alignItems: "center", justifyContent: "center",
        elevation: 8, shadowColor: "#FF0000", shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4, shadowRadius: 12,
    },
    sosButtonText: { color: "#FFF", fontSize: 28, fontWeight: "900", marginTop: 4, letterSpacing: 2 },
    sosButtonSub: { color: "rgba(255,255,255,0.7)", fontSize: 12, marginTop: 4 },
    safetyNote: { fontSize: 13, textAlign: "center", marginTop: 40, lineHeight: 18, paddingHorizontal: 20 },
    resultScroll: { padding: 24, paddingBottom: 40, alignItems: "center" },
    successCircle: {
        width: 100, height: 100, borderRadius: 50,
        alignItems: "center", justifyContent: "center", marginBottom: 20, marginTop: 20,
    },
    sosActivated: { fontSize: 26, fontWeight: "900", letterSpacing: 2 },
    sosSubtext: { fontSize: 14, textAlign: "center", marginTop: 8, marginBottom: 24 },
    infoCard: {
        width: "100%", borderRadius: 18, padding: 20, borderWidth: 1,
    },
    infoRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
    infoContent: { marginLeft: 14, flex: 1 },
    infoLabel: { fontSize: 12, fontWeight: "600" },
    infoValue: { fontSize: 15, fontWeight: "600", marginTop: 2 },
    infoDivider: { height: 1 },
    disclaimerCard: {
        flexDirection: "row", alignItems: "center",
        padding: 14, borderRadius: 12, borderWidth: 1, marginTop: 20, width: "100%",
    },
    disclaimerText: { fontSize: 12, marginLeft: 10, flex: 1, lineHeight: 16 },
});
