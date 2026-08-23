import { View, Text, ScrollView, Pressable, Image, Alert, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker } from "react-native-maps";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, putRequest, deleteRequest } from "../../services/api";
import StatusBadge from "../../components/StatusBadge";
import PrimaryButton from "../../components/PrimaryButton";
import Loader from "../../components/Loader";
import ErrorState from "../../components/ErrorState";
import ConfirmationModal from "../../components/ConfirmationModal";

export default function IncidentDetail() {
    const { id } = useLocalSearchParams();
    const { colors } = useTheme();
    const [incident, setIncident] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [deleteModal, setDeleteModal] = useState(false);

    useEffect(() => {
        fetchIncident();
    }, [id]);

    const fetchIncident = async () => {
        try {
            const data = await getRequest(`/incidents/${id}`);
            setIncident(data);
        } catch (err) {
            setError(err.message || "Could not load incident");
        } finally {
            setLoading(false);
        }
    };

    const handleResolve = async () => {
        try {
            await putRequest(`/incidents/${id}`, { status: "resolved" });
            fetchIncident();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const handleDelete = async () => {
        try {
            await deleteRequest(`/incidents/${id}`);
            setDeleteModal(false);
            router.back();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const formatDateTime = (dateStr) => {
        if (!dateStr) return "";
        const d = new Date(dateStr);
        return d.toLocaleDateString("en-US", {
            day: "numeric", month: "long", year: "numeric",
            hour: "2-digit", minute: "2-digit",
        });
    };

    if (loading) return <Loader />;
    if (error) return <ErrorState message={error} onRetry={fetchIncident} />;
    if (!incident) return <ErrorState message="Incident not found" />;

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.card }]}>
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Incident</Text>
                <Pressable onPress={() => setDeleteModal(true)} style={[styles.backBtn, { backgroundColor: colors.danger + "15" }]}>
                    <Ionicons name="trash" size={18} color={colors.danger} />
                </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                {incident.image ? (
                    <Image source={{ uri: incident.image }} style={styles.heroImage} />
                ) : null}

                <View style={[styles.mainCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.typeRow}>
                        <View style={[styles.typeBadge, { backgroundColor: colors.accent + "20" }]}>
                            <Text style={[styles.typeText, { color: colors.accent }]}>{incident.type}</Text>
                        </View>
                        <StatusBadge status={incident.status} />
                    </View>

                    <Text style={[styles.title, { color: colors.text }]}>{incident.title}</Text>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatDateTime(incident.createdAt)}
                    </Text>

                    {incident.description ? (
                        <>
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <Text style={[styles.desc, { color: colors.textSecondary }]}>{incident.description}</Text>
                        </>
                    ) : null}
                </View>

                {(incident.latitude && incident.longitude) ? (
                    <View style={[styles.locationCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={styles.locHeader}>
                            <Ionicons name="location" size={18} color={colors.primary} />
                            <Text style={[styles.locTitle, { color: colors.text }]}>Location</Text>
                        </View>
                        <Text style={[styles.locAddress, { color: colors.textSecondary }]}>
                            {incident.address || "Unknown location"}
                        </Text>
                        <Text style={[styles.locCoords, { color: colors.textMuted }]}>
                            {incident.latitude?.toFixed(5)}, {incident.longitude?.toFixed(5)}
                        </Text>

                        <View style={styles.miniMapContainer}>
                            <MapView
                                style={styles.miniMap}
                                initialRegion={{
                                    latitude: incident.latitude,
                                    longitude: incident.longitude,
                                    latitudeDelta: 0.01,
                                    longitudeDelta: 0.01,
                                }}
                                scrollEnabled={false}
                                zoomEnabled={false}
                            >
                                <Marker
                                    coordinate={{
                                        latitude: incident.latitude,
                                        longitude: incident.longitude,
                                    }}
                                    title={incident.title}
                                />
                            </MapView>
                        </View>
                    </View>
                ) : null}

                <View style={styles.actionRow}>
                    {incident.status !== "resolved" && (
                        <PrimaryButton title="Mark Resolved" onPress={handleResolve} style={{ flex: 1, marginRight: 8 }} />
                    )}
                    <PrimaryButton
                        title="Delete"
                        onPress={() => setDeleteModal(true)}
                        variant="danger"
                        style={{ flex: 1 }}
                    />
                </View>
            </ScrollView>

            <ConfirmationModal
                visible={deleteModal}
                title="Delete Incident"
                message="This will permanently delete this incident report."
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
    heroImage: {
        width: "100%", height: 220, borderRadius: 18, marginBottom: 16,
    },
    mainCard: {
        borderRadius: 18, padding: 20, borderWidth: 1, marginBottom: 16,
    },
    typeRow: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", marginBottom: 12,
    },
    typeBadge: {
        paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8,
    },
    typeText: {
        fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5,
    },
    title: { fontSize: 22, fontWeight: "800", marginBottom: 4 },
    dateText: { fontSize: 13 },
    divider: { height: 1, marginVertical: 14 },
    desc: { fontSize: 14, lineHeight: 22 },
    locationCard: {
        borderRadius: 18, padding: 20, borderWidth: 1, marginBottom: 16,
    },
    locHeader: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
    locTitle: { fontSize: 16, fontWeight: "600", marginLeft: 8 },
    locAddress: { fontSize: 14, marginBottom: 4 },
    locCoords: { fontSize: 12, marginBottom: 12 },
    miniMapContainer: { borderRadius: 12, overflow: "hidden" },
    miniMap: { width: "100%", height: 160 },
    actionRow: { flexDirection: "row" },
});
