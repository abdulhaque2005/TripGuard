import { View, Text, Pressable, ScrollView, StyleSheet, Alert } from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { getRequest, postRequest } from "../services/api";
import useLocation from "../hooks/useLocation";
import PrimaryButton from "../components/PrimaryButton";
import ConfirmationModal from "../components/ConfirmationModal";

export default function Emergency() {
    const { colors } = useTheme();
    const { user } = useAuth();
    const { location, address, getCurrentLocation } = useLocation();
    const [confirmed, setConfirmed] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [sosData, setSosData] = useState(null);

    const triggerSOS = async () => {
        if (loading) return; // Prevent duplicate requests
        setShowConfirm(false);
        setLoading(true);

        try {
            const coords = await getCurrentLocation();

            let activeTrip = null;
            try {
                const trips = await getRequest("/trips");
                activeTrip = trips.find((t) => t.status === "active") || null;
            } catch (e) { }

            const sosPayload = {
                tripId: activeTrip?._id || "",
                latitude: coords?.latitude || location?.latitude,
                longitude: coords?.longitude || location?.longitude,
                address: address || "Unknown location",
            };

            const response = await postRequest("/sos", sosPayload);

            if (response.success) {
                setSosData({
                    location: address || "Location acquired",
                    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                    trip: activeTrip?.title || "No active trip",
                    contacts: "Trusted persons notified",
                });
                setConfirmed(true);
            } else {
                Alert.alert("SOS Failed", response.message || "Failed to send emergency SMS");
            }
        } catch (err) {
            console.log("SOS error:", err);
            Alert.alert("SOS Error", err.message || "Could not send emergency SMS. Please check your network.");
        } finally {
            setLoading(false);
        }
    };

    if (confirmed && sosData) {
        return (
            <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
                <ScrollView contentContainerStyle={styles.resultScroll}>
                    <View style={[styles.successCircle, { backgroundColor: colors.danger + "15" }]}>
                        <Ionicons name="shield-checkmark" size={56} color={colors.danger} />
                    </View>

                    <Text style={[styles.sosActivated, { color: colors.danger }]}>SOS ACTIVATED</Text>
                    <Text style={[styles.sosSubtext, { color: colors.textSecondary }]}>
                        Your emergency information has been prepared
                    </Text>

                    <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <InfoRow icon="location" label="Location" value={sosData.location} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="time" label="Time" value={sosData.time} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="airplane" label="Trip" value={sosData.trip} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="people" label="Emergency Contacts" value={`${sosData.contacts} contacts`} color={colors} />
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                        <InfoRow icon="alert-circle" label="Status" value="ACTIVE" color={colors} valueColor={colors.danger} />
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
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.card }]}>
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Emergency SOS</Text>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.sosContainer}>
                <Text style={[styles.sosInstruction, { color: colors.textSecondary }]}>
                    Press the button below if you need emergency assistance
                </Text>

                <Pressable
                    onPress={() => setShowConfirm(true)}
                    style={({ pressed }) => [
                        styles.sosButton,
                        {
                            backgroundColor: pressed ? "#CC0000" : colors.danger,
                            transform: [{ scale: pressed ? 0.95 : 1 }],
                        },
                    ]}
                >
                    {loading ? (
                        <Text style={styles.sosButtonText}>PROCESSING...</Text>
                    ) : (
                        <>
                            <Ionicons name="warning" size={40} color="#FFF" />
                            <Text style={styles.sosButtonText}>SOS</Text>
                            <Text style={styles.sosButtonSub}>Tap to activate</Text>
                        </>
                    )}
                </Pressable>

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
