import { View, Text, ScrollView, Pressable, Alert, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker } from "react-native-maps";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, putRequest, deleteRequest } from "../../services/api";
import useLocation from "../../hooks/useLocation";
import StatusBadge from "../../components/StatusBadge";
import PrimaryButton from "../../components/PrimaryButton";
import IncidentCard from "../../components/IncidentCard";
import Loader from "../../components/Loader";
import ErrorState from "../../components/ErrorState";
import ConfirmationModal from "../../components/ConfirmationModal";

export default function TripDetail() {
    const { id } = useLocalSearchParams();
    const { colors } = useTheme();
    const { location, address, getCurrentLocation } = useLocation();
    const [trip, setTrip] = useState(null);
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [deleteModal, setDeleteModal] = useState(false);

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

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        return new Date(dateStr).toLocaleDateString("en-US", {
            day: "numeric", month: "long", year: "numeric",
        });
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
                <Pressable onPress={() => setDeleteModal(true)} style={[styles.backBtn, { backgroundColor: colors.danger + "15" }]}>
                    <Ionicons name="trash" size={18} color={colors.danger} />
                </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={[styles.titleCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.titleRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.tripTitle, { color: colors.text }]}>{trip.title}</Text>
                            <View style={styles.destRow}>
                                <Ionicons name="location" size={14} color={colors.textSecondary} />
                                <Text style={[styles.destText, { color: colors.textSecondary }]}>{trip.destination}</Text>
                            </View>
                        </View>
                        <StatusBadge status={trip.status} />
                    </View>
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <View style={styles.dateRow}>
                        <View style={styles.dateItem}>
                            <Text style={[styles.dateLabel, { color: colors.textMuted }]}>Start</Text>
                            <Text style={[styles.dateVal, { color: colors.text }]}>{formatDate(trip.startDate)}</Text>
                        </View>
                        <View style={styles.dateItem}>
                            <Text style={[styles.dateLabel, { color: colors.textMuted }]}>End</Text>
                            <Text style={[styles.dateVal, { color: colors.text }]}>{formatDate(trip.endDate)}</Text>
                        </View>
                    </View>
                    {trip.description ? (
                        <>
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <Text style={[styles.desc, { color: colors.textSecondary }]}>{trip.description}</Text>
                        </>
                    ) : null}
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
    titleRow: { flexDirection: "row", alignItems: "flex-start" },
    tripTitle: { fontSize: 22, fontWeight: "800", marginBottom: 4 },
    destRow: { flexDirection: "row", alignItems: "center" },
    destText: { fontSize: 14, marginLeft: 4 },
    divider: { height: 1, marginVertical: 14 },
    dateRow: { flexDirection: "row", justifyContent: "space-between" },
    dateItem: {},
    dateLabel: { fontSize: 12, fontWeight: "600", marginBottom: 2 },
    dateVal: { fontSize: 14, fontWeight: "600" },
    desc: { fontSize: 14, lineHeight: 20 },
    mapCard: {
        borderRadius: 16, overflow: "hidden", borderWidth: 1, marginBottom: 16,
    },
    miniMap: { width: "100%", height: 180 },
    mapInfo: {
        flexDirection: "row", alignItems: "center", padding: 12,
    },
    mapInfoText: { fontSize: 13, marginLeft: 8, flex: 1 },
    actionRow: { flexDirection: "row", marginBottom: 24 },
    sectionTitle: { fontSize: 18, fontWeight: "700", marginBottom: 14 },
});
