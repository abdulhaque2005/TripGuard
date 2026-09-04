import { View, Text, ScrollView, Pressable, Alert, StyleSheet, Share, Modal } from "react-native";
import { useState, useEffect } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker } from "react-native-maps";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, putRequest, deleteRequest, postRequest } from "../../services/api";
import useLocation from "../../hooks/useLocation";
import StatusBadge from "../../components/StatusBadge";
import PrimaryButton from "../../components/PrimaryButton";
import IncidentCard from "../../components/IncidentCard";
import Loader from "../../components/Loader";
import ErrorState from "../../components/ErrorState";
import ConfirmationModal from "../../components/ConfirmationModal";
import Input from "../../components/Input";

export default function TripDetail() {
    const { id } = useLocalSearchParams();
    const { colors } = useTheme();
    const { location, address, getCurrentLocation } = useLocation();
    const [trip, setTrip] = useState(null);
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [deleteModal, setDeleteModal] = useState(false);
    const [inviteModalVisible, setInviteModalVisible] = useState(false);
    const [targetUniqueCode, setTargetUniqueCode] = useState("");
    const [inviting, setInviting] = useState(false);

    useEffect(() => {
        fetchTrip();
        getCurrentLocation();
    }, [id]);

    const fetchTrip = async () => {
        try {
            const tripData = await getRequest(`/trips/${id}`);
            setTrip(tripData);
            const allIncidents = await getRequest("/incidents");
            const tripIncidents = allIncidents.filter((i) => i.tripId === id);
            setIncidents(tripIncidents);
        } catch (err) {
            setError(err.message || "Could not load trip");
        } finally {
            setLoading(false);
        }
    };

    const handleStartTrip = async () => {
        try {
            await putRequest(`/trips/${id}`, { status: "active" });
            fetchTrip();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const handleDelete = async () => {
        try {
            await deleteRequest(`/trips/${id}`);
            setDeleteModal(false);
            router.back();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const handleSendInvite = async () => {
        if (!targetUniqueCode.trim()) return Alert.alert("Error", "Enter a Unique Code");
        setInviting(true);
        try {
            const res = await postRequest("/auth/invite", {
                targetUniqueCode: targetUniqueCode.trim(),
                tripId: id,
                tripTitle: trip?.title
            });
            Alert.alert("Success", res.message || "Invite sent!");
            setInviteModalVisible(false);
            setTargetUniqueCode("");
        } catch (err) {
            Alert.alert("Invite Error", err.message || "Could not invite user");
        } finally {
            setInviting(false);
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        return new Date(dateStr).toLocaleDateString("en-US", {
            day: "numeric", month: "long", year: "numeric",
        });
    };

    const generateTripPDF = async () => {
        try {
            const incidentsHtml = incidents.length > 0
                ? `<div class="card">
                    <div class="section-title">Trip Incidents (${incidents.length})</div>
                    ${incidents.map((inc, i) => `
                        <div style="margin-bottom: 16px; padding: 14px; background: #fafafa; border-radius: 8px; border-left: 4px solid ${inc.severity === 'high' ? '#DC2626' : inc.severity === 'medium' ? '#F59E0B' : '#10B981'};">
                            <div style="font-weight: 700; font-size: 16px; margin-bottom: 6px;">${i + 1}. ${inc.title || "Untitled Incident"}</div>
                            <div class="row"><b>Type:</b> <span class="val">${inc.type || "General"}</span></div>
                            <div class="row"><b>Severity:</b> <span class="val" style="color: ${inc.severity === 'high' ? '#DC2626' : inc.severity === 'medium' ? '#F59E0B' : '#10B981'}">${(inc.severity || "low").toUpperCase()}</span></div>
                            <div class="row"><b>Date:</b> <span class="val">${formatDate(inc.createdAt) || "N/A"}</span></div>
                            ${inc.description ? `<div style="margin-top: 8px; font-size: 14px; color: #555; line-height: 1.5;">${inc.description}</div>` : ""}
                            ${inc.location ? `<div class="row"><b>Location:</b> <span class="val">${inc.location}</span></div>` : ""}
                        </div>
                    `).join("")}
                </div>`
                : "";

            const htmlContent = `
                <html>
                    <head>
                        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
                        <style>
                            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 20px; color: #222; }
                            h1 { color: #DC2626; text-align: center; margin-bottom: 8px; font-size: 32px; }
                            .subtitle { text-align: center; color: #888; font-size: 13px; margin-bottom: 30px; }
                            .card { border: 1px solid #e0e0e0; padding: 25px; border-radius: 12px; margin-bottom: 25px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
                            .row { display: flex; justify-content: space-between; margin-bottom: 12px; font-size: 16px; border-bottom: 1px dotted #f0f0f0; padding-bottom: 8px; }
                            .row:last-child { border-bottom: none; }
                            .section-title { font-size: 20px; font-weight: bold; margin-bottom: 20px; color: #EF4444; text-transform: uppercase; letter-spacing: 1px; }
                            .val { font-weight: 600; color: #000; }
                        </style>
                    </head>
                    <body>
                        <h1>TripGuard Travel Itinerary</h1>
                        <p class="subtitle">Generated on ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
                        
                        <div class="card">
                            <div class="section-title">Trip Information</div>
                            <div class="row"><b>Title:</b> <span class="val">${trip.title}</span></div>
                            <div class="row"><b>Origin:</b> <span class="val">${trip.origin || "Unknown"}</span></div>
                            <div class="row"><b>Destination:</b> <span class="val">${trip.destination}</span></div>
                            <div class="row"><b>Status:</b> <span class="val" style="color: ${trip.status === 'active' ? '#2eaa65' : '#888'}">${trip.status.toUpperCase()}</span></div>
                            <div class="row"><b>Allocated Budget:</b> <span class="val">₹${trip.budget || 0}</span></div>
                            <div class="row"><b>Joined Friends:</b> <span class="val">${trip.members?.length || 0} Member(s)</span></div>
                            <div class="row"><b>Start Date:</b> <span class="val">${formatDate(trip.startDate) || "TBD"}</span></div>
                            <div class="row"><b>End Date:</b> <span class="val">${formatDate(trip.endDate) || "TBD"}</span></div>
                        </div>

                        ${trip.description ? `
                        <div class="card">
                            <div class="section-title">Description / Travel Notes</div>
                            <p style="font-size: 16px; line-height: 1.6; color: #444;">${trip.description}</p>
                        </div>` : ""}

                        <div class="card">
                            <div class="section-title">Linked Emergency Contacts</div>
                            ${trip.trustedPersons && trip.trustedPersons.length > 0 ?
                    trip.trustedPersons.map((p) => `<div class="row"><b>${p.name}:</b> <span class="val">${p.phone} ${p.email ? ` | ${p.email}` : ''}</span></div>`).join("")
                    : "<p style='color: #888;'>No emergency contacts explicitly linked to this trip.</p>"}
                        </div>

                        ${incidentsHtml}

                        <p style="text-align: center; font-size: 12px; color: #aaa; margin-top: 40px;">Document Generated Securely by TripGuard Application</p>
                    </body>
                </html>
            `;
            const { uri } = await Print.printToFileAsync({ html: htmlContent, base64: false });

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf', dialogTitle: 'Download Trip Plan' });
            } else {
                Alert.alert("Error", "Sharing is not available on this device");
            }
        } catch (err) {
            Alert.alert("PDF Error", "Could not generate or share PDF.");
        }
    };

    if (loading) return <Loader />;
    if (error) return <ErrorState message={error} onRetry={fetchTrip} />;
    if (!trip) return <ErrorState message="Trip not found" />;

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.card }]}>
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Trip Details</Text>

                <View style={{ flexDirection: "row", gap: 10 }}>
                    <Pressable onPress={generateTripPDF} style={[styles.backBtn, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                    </Pressable>
                    <Pressable onPress={() => setDeleteModal(true)} style={[styles.backBtn, { backgroundColor: colors.danger + "15" }]}>
                        <Ionicons name="trash" size={18} color={colors.danger} />
                    </Pressable>
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={[styles.titleCard, { backgroundColor: colors.card, borderColor: colors.border, elevation: 3, shadowColor: colors.text, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }]}>
                    <View style={styles.titleRow}>
                        <Text style={[styles.tripTitle, { color: colors.text }]} numberOfLines={2}>
                            {trip.title}
                        </Text>
                        <StatusBadge status={trip.status} />
                    </View>

                    <View style={styles.routeContainer}>
                        <View style={styles.routePoint}>
                            <View style={[styles.iconWrapper, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name="location-outline" size={18} color={colors.primary} />
                            </View>
                            <Text style={[styles.routeText, { color: colors.textSecondary }]}>
                                {trip.origin || "Origin"}
                            </Text>
                        </View>

                        <View style={styles.routeDivider}>
                            <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                            <Ionicons name="airplane" size={18} color={colors.primary} style={styles.planeIcon} />
                            <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                        </View>

                        <View style={styles.routePoint}>
                            <View style={[styles.iconWrapper, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name="location" size={18} color={colors.primary} />
                            </View>
                            <Text style={[styles.routeText, { color: colors.textSecondary }]}>
                                {trip.destination}
                            </Text>
                        </View>
                    </View>

                    {trip.budget > 0 && (
                        <View style={[styles.budgetBox, { backgroundColor: "#2eaa6515" }]}>
                            <Ionicons name="wallet-outline" size={18} color="#2eaa65" />
                            <Text style={[styles.budgetText, { color: "#2eaa65" }]}>Total Budget: ₹{trip.budget}</Text>
                        </View>
                    )}

                    {trip.inviteCode && (
                        <View style={{ flexDirection: "row", gap: 10 }}>
                            <Pressable
                                onPress={() => Share.share({ message: `Hey! Join my trip to ${trip.destination} on the TripGuard App! 🚀\n\nUse my exclusive Invite Code to join the plan: ${trip.inviteCode}` })}
                                style={[styles.budgetBox, { flex: 1, backgroundColor: colors.primary + "15", borderStyle: "dashed", borderWidth: 1, borderColor: colors.primary }]}
                            >
                                <Ionicons name="share-social-outline" size={20} color={colors.primary} />
                                <View style={{ marginLeft: 6 }}>
                                    <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "600", textTransform: "uppercase" }}>Share (WhatsApp)</Text>
                                    <Text style={[styles.budgetText, { color: colors.primary, fontSize: 18, letterSpacing: 2, marginTop: 2 }]}>{trip.inviteCode}</Text>
                                </View>
                            </Pressable>

                            <Pressable
                                onPress={() => setInviteModalVisible(true)}
                                style={[styles.budgetBox, { flex: 1, backgroundColor: colors.accent + "15", borderStyle: "dashed", borderWidth: 1, borderColor: colors.accent }]}
                            >
                                <Ionicons name="paper-plane-outline" size={20} color={colors.accent} />
                                <View style={{ marginLeft: 6 }}>
                                    <Text style={{ color: colors.accent, fontSize: 10, fontWeight: "600", textTransform: "uppercase" }}>Direct Invite</Text>
                                    <Text style={[styles.budgetText, { color: colors.accent, fontSize: 14, marginTop: 4 }]}>Use Friend Code</Text>
                                </View>
                            </Pressable>
                        </View>
                    )}

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <View style={styles.dateRow}>
                        <View style={styles.dateItem}>
                            <Text style={[styles.dateLabel, { color: colors.textMuted }]}>Start date</Text>
                            <Text style={[styles.dateVal, { color: colors.text }]}>{formatDate(trip.startDate) || "TBD"}</Text>
                        </View>
                        <View style={styles.dateItem}>
                            <Text style={[styles.dateLabel, { color: colors.textMuted }]}>End date</Text>
                            <Text style={[styles.dateVal, { color: colors.text }]}>{formatDate(trip.endDate) || "TBD"}</Text>
                        </View>
                    </View>
                    {trip.description ? (
                        <>
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <Text style={[styles.desc, { color: colors.textSecondary }]}>{trip.description}</Text>
                        </>
                    ) : null}

                    {trip.members && trip.members.length > 0 && (
                        <>
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <View style={{ flexDirection: "row", alignItems: "center" }}>
                                <Ionicons name="people-circle-outline" size={26} color={colors.primary} />
                                <Text style={[styles.desc, { color: colors.textSecondary, marginLeft: 8, marginTop: 0, fontWeight: "600" }]}>
                                    {trip.members.length} Friend(s) Joined
                                </Text>
                            </View>
                        </>
                    )}
                </View>

                {location && (
                    <View style={[styles.mapCard, { borderColor: colors.border }]}>
                        <MapView
                            style={styles.miniMap}
                            initialRegion={{
                                latitude: location.latitude,
                                longitude: location.longitude,
                                latitudeDelta: 0.02,
                                longitudeDelta: 0.02,
                            }}
                        >
                            <Marker
                                coordinate={{ latitude: location.latitude, longitude: location.longitude }}
                                title="Current Location"
                                description={address || "You are here"}
                            />
                        </MapView>
                        <View style={[styles.mapInfo, { backgroundColor: colors.card }]}>
                            <Ionicons name="navigate" size={14} color={colors.primary} />
                            <Text style={[styles.mapInfoText, { color: colors.textSecondary }]} numberOfLines={1}>
                                {address || "Getting address..."}
                            </Text>
                        </View>
                    </View>
                )}

                <View style={styles.actionRow}>
                    {trip.status !== "active" && (
                        <PrimaryButton title="Start Trip" onPress={handleStartTrip} style={{ flex: 1, marginRight: 8 }} />
                    )}
                    <PrimaryButton
                        title="View Map"
                        onPress={() => router.push("/(tabs)/map")}
                        variant="outline"
                        style={{ flex: 1, marginRight: 8 }}
                    />
                    <PrimaryButton
                        title="Report"
                        onPress={() => router.push("/(tabs)/incidents")}
                        variant="accent"
                        style={{ flex: 1 }}
                    />
                </View>

                {incidents.length > 0 && (
                    <>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>Trip Incidents</Text>
                        {incidents.map((inc) => (
                            <IncidentCard key={inc._id} incident={inc} />
                        ))}
                    </>
                )}
            </ScrollView>

            <Modal visible={inviteModalVisible} animationType="fade" transparent>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", paddingHorizontal: 20 }}>
                    <View style={{ backgroundColor: colors.bg, borderRadius: 24, padding: 24 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                            <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>Invite Friend</Text>
                            <Pressable onPress={() => setInviteModalVisible(false)}><Ionicons name="close" size={24} color={colors.textSecondary} /></Pressable>
                        </View>
                        <Text style={{ color: colors.textSecondary, marginBottom: 16 }}>
                            Enter your friend's Unique Invite Code. They can find it on their Profile page!
                        </Text>
                        <Input icon="barcode-outline" label="Friend's Unique Code" value={targetUniqueCode} onChangeText={setTargetUniqueCode} placeholder="e.g. XY9WZ" />
                        <PrimaryButton title="Send Invitation" onPress={handleSendInvite} loading={inviting} />
                    </View>
                </View>
            </Modal>

            <ConfirmationModal
                visible={deleteModal}
                title="Delete Trip"
                message="This will permanently delete this trip."
                onConfirm={handleDelete}
                onCancel={() => setDeleteModal(false)}
                confirmText="Delete"
                danger
            />
        </SafeAreaView>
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
    scroll: { padding: 20, paddingBottom: 40 },
    titleCard: {
        borderRadius: 18, padding: 20, borderWidth: 1, marginBottom: 16,
    },
    titleRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 },
    tripTitle: { fontSize: 22, fontWeight: "800", flex: 1, marginRight: 12 },
    routeContainer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
    routePoint: { flex: 1, alignItems: "center" },
    iconWrapper: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginBottom: 10 },
    routeText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
    routeDivider: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, width: 90 },
    dashLine: { flex: 1, height: 1.5, opacity: 0.6 },
    planeIcon: { marginHorizontal: 6 },
    budgetBox: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: 12, marginBottom: 16 },
    budgetText: { fontSize: 16, fontWeight: "700", marginLeft: 8 },
    divider: { height: 1, marginVertical: 18, opacity: 0.5 },
    dateRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 10 },
    dateItem: { alignItems: "center" },
    dateLabel: { fontSize: 13, fontWeight: "600", marginBottom: 4, textTransform: "uppercase" },
    dateVal: { fontSize: 15, fontWeight: "700" },
    desc: { fontSize: 15, lineHeight: 22, marginTop: 4 },
    mapCard: { borderRadius: 20, overflow: "hidden", borderWidth: 1, marginBottom: 20, elevation: 2, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
    miniMap: { width: "100%", height: 200 },
    mapInfo: { flexDirection: "row", alignItems: "center", padding: 16 },
    mapInfoText: { fontSize: 14, fontWeight: "500", marginLeft: 10, flex: 1 },
    actionRow: { flexDirection: "row", gap: 12, marginBottom: 30 },
    sectionTitle: { fontSize: 20, fontWeight: "800", marginBottom: 16, letterSpacing: -0.5 },
});
