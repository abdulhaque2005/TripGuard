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
            setLoading(true);
            let userContacts = [];
            try {
                const userProfile = await getRequest("/auth/profile");
                userContacts = userProfile?.emergencyContacts || [];
            } catch (e) { }

            const combinedContacts = [...(trip.trustedPersons || []), ...userContacts];
            const uniqueContacts = Array.from(new Map(combinedContacts.map(c => [c.phone, c])).values());

            const incidentsHtml = incidents.length > 0
                ? `<div class="card" style="column-span: all; border-color: #fecdd3; background: #fffbfa;">
                    <div class="section-title" style="color: #e11d48; border-bottom-color: #ffe4e6;">Reported Incidents (${incidents.length})</div>
                    ${incidents.map((inc, i) => `
                        <div class="incident-card">
                            <div class="incident-title">${i + 1}. ${inc.title || "Untitled Incident"}</div>
                            <div class="row"><b style="color: #be123c">Type:</b> <span class="val" style="color: #4c0519">${inc.type || "General"}</span></div>
                            <div class="row"><b style="color: #be123c">Date:</b> <span class="val" style="color: #4c0519">${formatDate(inc.createdAt) || "N/A"}</span></div>
                            ${inc.address ? `<div class="row"><b style="color: #be123c">Location:</b> <span class="val" style="color: #4c0519">${inc.address}</span></div>` : ""}
                            ${inc.description ? `<div style="margin-top: 12px; font-size: 14px; color: #881337; line-height: 1.6; background: #ffffff; padding: 12px; border-radius: 6px; border: 1px dashed #fecdd3;">${inc.description}</div>` : ""}
                        </div>
                    `).join("")}
                </div>`
                : "";

            const htmlContent = `
                <html>
                    <head>
                        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
                        <style>
                            @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;500;700&display=swap');
                            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; background-color: #f8fafc; }
                            .header { text-align: center; padding-bottom: 25px; border-bottom: 3px solid #0f172a; margin-bottom: 35px; }
                            h1 { font-family: 'Playfair Display', serif; color: #0f172a; font-size: 42px; margin: 0 0 10px 0; letter-spacing: -1px; }
                            .subtitle { color: #64748b; font-size: 14px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700; margin: 0;}
                            .grid-container { display: flex; flex-wrap: wrap; gap: 30px; margin-bottom: 30px; }
                            .grid-container > .card { flex: 1; min-width: 300px; margin-bottom: 0px; }
                            .card { background: #ffffff; padding: 28px; border-radius: 16px; margin-bottom: 30px; box-shadow: 0 10px 30px -5px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
                            .card-highlight { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #ffffff; border: none; }
                            .card-highlight .section-title { color: #38bdf8; border-bottom-color: rgba(255,255,255,0.2); }
                            .card-highlight .row { border-bottom-color: rgba(255,255,255,0.1); }
                            .card-highlight .val { color: #ffffff; }
                            .row { display: flex; justify-content: space-between; margin-bottom: 14px; font-size: 15px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px; }
                            .row:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
                            .section-title { font-size: 18px; font-weight: 800; margin-bottom: 22px; color: #0f172a; text-transform: uppercase; letter-spacing: 1.5px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
                            .val { font-weight: 700; color: #334155; text-align: right; max-width: 65%; }
                            .badge { padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
                            .badge.active { background: #10b981; color: #ffffff; }
                            .badge.completed { background: #64748b; color: #ffffff; }
                            .badge.planned { background: #3b82f6; color: #ffffff; }
                            .incident-card { background: #fff1f2; border-left: 4px solid #e11d48; margin-bottom: 15px; padding: 18px; border-radius: 8px; }
                            .incident-card:last-child { margin-bottom: 0; }
                            .incident-title { font-weight: 800; color: #9f1239; font-size: 16px; margin-bottom: 10px; }
                            .footer { text-align: center; margin-top: 50px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 25px; font-weight: 500; line-height: 1.8;}
                            .brand { display: inline-block; background: #0f172a; color: #fff; padding: 5px 14px; border-radius: 20px; font-weight: 800; letter-spacing: 1px; font-size: 13px; margin: 10px 0;}
                        </style>
                    </head>
                    <body>
                        <div class="header">
                            <h1>TripGuard Itinerary</h1>
                            <p class="subtitle">Secure Travel Document • ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
                        </div>
                        
                        <div class="grid-container">
                            <div class="card card-highlight">
                                <div class="section-title">Trip Overview</div>
                                <div class="row"><b style="color: #94a3b8">Title:</b> <span class="val">${trip.title}</span></div>
                                <div class="row"><b style="color: #94a3b8">Origin:</b> <span class="val">${trip.origin || "Not specified"}</span></div>
                                <div class="row"><b style="color: #94a3b8">Destination:</b> <span class="val">${trip.destination}</span></div>
                                <div class="row"><b style="color: #94a3b8">Status:</b> <span class="val"><span class="badge ${trip.status}">${trip.status}</span></span></div>
                                <div class="row"><b style="color: #94a3b8">Dates:</b> <span class="val">${formatDate(trip.startDate) || "TBD"} - ${formatDate(trip.endDate) || "TBD"}</span></div>
                            </div>

                            <div class="card">
                                <div class="section-title">Logistics & Party</div>
                                <div class="row"><b style="color: #64748b">Allocated Budget:</b> <span class="val" style="color: #059669; font-size: 18px;">₹${trip.budget || 0}</span></div>
                                <div class="row"><b style="color: #64748b">Members Joined:</b> <span class="val">${trip.members?.length || 0} Traveller(s)</span></div>
                                <div class="row"><b style="color: #64748b">Secure Trip ID:</b> <span class="val" style="font-family: monospace; font-size: 12px; color: #94a3b8;">${trip._id}</span></div>
                            </div>
                        </div>

                        ${trip.description ? `
                        <div class="card">
                            <div class="section-title">Travel Notes & Description</div>
                            <p style="font-size: 15px; line-height: 1.7; color: #475569; margin: 0;">${trip.description}</p>
                        </div>` : ""}

                        <div class="card" style="border-left: 4px solid #3b82f6;">
                            <div class="section-title">Linked Emergency Contacts</div>
                            ${uniqueContacts.length > 0 ?
                    uniqueContacts.map((p) => `<div class="row"><b><span style="color: #3b82f6; margin-right:6px;">✦</span> ${p.name}:</b> <span class="val" style="font-family: monospace;">${p.phone} ${p.email ? `<br><span style="color: #94a3b8; font-size: 12px; font-family: 'Inter', sans-serif;">${p.email}</span>` : ''}</span></div>`).join("")
                    : "<p style='color: #94a3b8; font-style: italic; margin: 0;'>No emergency contacts configured for this user or trip.</p>"}
                        </div>

                        ${incidentsHtml}

                        <div class="footer">
                            Generated by <br/><span class="brand">TRIPGUARD</span><br/>
                            <span>Protecting your journeys globally. Validated secure document.</span>
                        </div>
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
        } finally {
            setLoading(false);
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
