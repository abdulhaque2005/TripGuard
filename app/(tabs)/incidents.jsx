import { View, Text, FlatList, Pressable, Modal, ScrollView, Alert, StyleSheet, Image } from "react-native";
import { useState, useEffect, useCallback } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, postRequest, uploadMedia } from "../../services/api";
import useLocation from "../../hooks/useLocation";
import IncidentCard from "../../components/IncidentCard";
import SearchBar from "../../components/SearchBar";
import Input from "../../components/Input";
import PrimaryButton from "../../components/PrimaryButton";
import Loader from "../../components/Loader";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import AsyncStorage from "@react-native-async-storage/async-storage";

const INCIDENT_TYPES = ["Accident", "Lost Item", "Theft", "Medical", "Travel Problem", "Other"];

export default function Incidents() {
    const { colors } = useTheme();
    const { location, address, getCurrentLocation } = useLocation();
    const [incidents, setIncidents] = useState([]);
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [modalVisible, setModalVisible] = useState(false);
    const [saving, setSaving] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedType, setSelectedType] = useState("");
    const { mediaUri, mediaType, autoOpenModal } = useLocalSearchParams();
    const [currentMediaUri, setCurrentMediaUri] = useState(null);
    const [currentMediaType, setCurrentMediaType] = useState("photo");

    const [form, setForm] = useState({
        type: "Accident", title: "", description: "", tripId: "",
    });

    useEffect(() => {
        const restoreDraft = async () => {
            if (autoOpenModal) {
                try {
                    const draft = await AsyncStorage.getItem('incident_draft');
                    if (draft) {
                        setForm(JSON.parse(draft));
                        await AsyncStorage.removeItem('incident_draft');
                    }
                } catch (e) {
                    console.error("Failed to restore incident draft", e);
                }
                setModalVisible(true);
            }
        };
        restoreDraft();

        if (mediaUri) {
            setCurrentMediaUri(mediaUri);
            setCurrentMediaType(mediaType);
        }
    }, [mediaUri, autoOpenModal]);

    const fetchData = async () => {
        try {
            setError(null);
            const [incData, tripData] = await Promise.all([
                getRequest("/incidents"),
                getRequest("/trips"),
            ]);
            setIncidents(incData);
            setTrips(tripData);
        } catch (err) {
            setError(err.message || "Could not load data");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchData();
    }, []);

    const openCreateModal = async () => {
        await getCurrentLocation();
        setForm({ type: "Accident", title: "", description: "", tripId: trips[0]?._id || "" });
        setCurrentMediaUri(null);
        setCurrentMediaType("photo");
        setModalVisible(true);
    };

    const handleCreate = async () => {
        if (!form.title) {
            Alert.alert("Error", "Title is required");
            return;
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                latitude: location?.latitude,
                longitude: location?.longitude,
                address: address,
            };
            const incident = await postRequest("/incidents", payload);

            if (currentMediaUri) {
                const formData = new FormData();
                const filename = currentMediaUri.split('/').pop() || "upload.jpg";
                const match = /\.(\w+)$/.exec(filename);
                const type = match ? `${currentMediaType}/${match[1]}` : `${currentMediaType}/jpeg`;

                formData.append('media', { uri: currentMediaUri, name: filename, type });
                formData.append('mediaType', currentMediaType);

                try {
                    await uploadMedia(`/incidents/${incident._id}/media`, formData);
                } catch (e) {
                    console.error("Media upload error:", e);
                    Alert.alert("Notice", "Incident created but media upload failed.");
                }
            }

            setModalVisible(false);
            setCurrentMediaUri(null);
            router.setParams({ mediaUri: undefined, mediaType: undefined, autoOpenModal: undefined });
            fetchData();
        } catch (err) {
            Alert.alert("Error", err.message || "Could not create incident");
        } finally {
            setSaving(false);
        }
    };

    const goToCamera = async () => {
        try {
            await AsyncStorage.setItem('incident_draft', JSON.stringify(form));
        } catch (e) {
            console.error("Failed to save draft", e);
        }
        setModalVisible(false);
        router.push("/camera");
    };

    const filtered = incidents
        .filter((i) => selectedType === "" || i.type === selectedType)
        .filter((i) => i.title?.toLowerCase().includes(search.toLowerCase()) || i.address?.toLowerCase().includes(search.toLowerCase()));

    if (loading) return <Loader />;
    if (error) return <ErrorState message={error} onRetry={fetchData} />;

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.topRow}>
                <Text style={[styles.pageTitle, { color: colors.text }]}>Incidents</Text>
                <Pressable onPress={openCreateModal} style={[styles.addBtn, { backgroundColor: colors.accent }]}>
                    <Ionicons name="add" size={22} color="#FFF" />
                </Pressable>
            </View>

            <View style={styles.content}>
                <SearchBar value={search} onChangeText={setSearch} placeholder="Search incidents..." />

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeFilter}>
                    <Pressable
                        onPress={() => setSelectedType("")}
                        style={[styles.typeBtn, { backgroundColor: selectedType === "" ? colors.accent : colors.card, borderColor: selectedType === "" ? colors.accent : colors.border }]}
                    >
                        <Text style={{ color: selectedType === "" ? "#FFF" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>All</Text>
                    </Pressable>
                    {INCIDENT_TYPES.map((t) => (
                        <Pressable
                            key={t}
                            onPress={() => setSelectedType(t)}
                            style={[styles.typeBtn, { backgroundColor: selectedType === t ? colors.accent : colors.card, borderColor: selectedType === t ? colors.accent : colors.border }]}
                        >
                            <Text style={{ color: selectedType === t ? "#FFF" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>{t}</Text>
                        </Pressable>
                    ))}
                </ScrollView>

                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item._id}
                    renderItem={({ item }) => <IncidentCard incident={item} />}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={filtered.length === 0 && styles.emptyList}
                    ListEmptyComponent={<EmptyState icon="alert-circle-outline" title="No Incidents" message="No incidents reported yet" />}
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                />
            </View>

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
                    <View style={[styles.modalContent, { backgroundColor: colors.bg }]}>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>Report Incident</Text>
                                <Pressable onPress={() => setModalVisible(false)}>
                                    <Ionicons name="close" size={24} color={colors.textSecondary} />
                                </Pressable>
                            </View>

                            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Incident Type</Text>
                            <View style={styles.typeGrid}>
                                {INCIDENT_TYPES.map((t) => (
                                    <Pressable
                                        key={t}
                                        onPress={() => setForm({ ...form, type: t })}
                                        style={[styles.typeOption, {
                                            backgroundColor: form.type === t ? colors.accent + "20" : colors.card,
                                            borderColor: form.type === t ? colors.accent : colors.border,
                                        }]}
                                    >
                                        <Text style={{ color: form.type === t ? colors.accent : colors.textSecondary, fontSize: 13, fontWeight: "600" }}>{t}</Text>
                                    </Pressable>
                                ))}
                            </View>

                            <Input label="Title" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="What happened?" />
                            <Input label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Describe the incident..." multiline />

                            {location && (
                                <View style={[styles.locationInfo, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <Ionicons name="location" size={16} color={colors.primary} />
                                    <Text style={[styles.locationText, { color: colors.textSecondary }]} numberOfLines={1}>
                                        {address || `${location.latitude?.toFixed(4)}, ${location.longitude?.toFixed(4)}`}
                                    </Text>
                                </View>
                            )}

                            {currentMediaUri ? (
                                <View style={styles.mediaPreviewContainer}>
                                    {currentMediaType === "photo" ? (
                                        <Image source={{ uri: currentMediaUri }} style={styles.mediaThumb} />
                                    ) : (
                                        <View style={styles.videoPlaceholder}>
                                            <Ionicons name="videocam" size={32} color="#FFF" />
                                            <Text style={styles.videoText}>Video Associated</Text>
                                        </View>
                                    )}
                                    <Pressable onPress={goToCamera} style={styles.retakeBtn}>
                                        <Ionicons name="refresh" size={16} color="#FFF" />
                                    </Pressable>
                                </View>
                            ) : (
                                <Pressable onPress={goToCamera} style={[styles.photoBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <Ionicons name="camera" size={22} color={colors.primary} />
                                    <Text style={[styles.photoBtnText, { color: colors.primary }]}>Capture Evidence (Photo/Video)</Text>
                                </Pressable>
                            )}

                            <PrimaryButton title="Submit Report" onPress={handleCreate} loading={saving} variant="accent" style={{ marginTop: 12 }} />
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    topRow: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14,
    },
    pageTitle: { fontSize: 24, fontWeight: "800" },
    addBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
    },
    content: { flex: 1, paddingHorizontal: 20 },
    typeFilter: { marginBottom: 14, maxHeight: 36 },
    typeBtn: {
        paddingHorizontal: 14, paddingVertical: 7,
        borderRadius: 18, borderWidth: 1, marginRight: 8,
    },
    emptyList: { flexGrow: 1 },
    modalOverlay: { flex: 1, justifyContent: "flex-end" },
    modalContent: {
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        padding: 24, maxHeight: "90%",
    },
    modalHeader: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", marginBottom: 20,
    },
    modalTitle: { fontSize: 20, fontWeight: "700" },
    fieldLabel: { fontSize: 14, fontWeight: "600", marginBottom: 8 },
    typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
    typeOption: {
        paddingHorizontal: 14, paddingVertical: 10,
        borderRadius: 10, borderWidth: 1,
    },
    locationInfo: {
        flexDirection: "row", alignItems: "center",
        padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 12,
    },
    locationText: { fontSize: 13, marginLeft: 8, flex: 1 },
    photoBtn: {
        flexDirection: "row", alignItems: "center", justifyContent: "center",
        padding: 14, borderRadius: 12, borderWidth: 1, borderStyle: "dashed",
    },
    photoBtnText: { fontSize: 15, fontWeight: "600", marginLeft: 8 },
    mediaPreviewContainer: {
        width: "100%", height: 160, borderRadius: 12, overflow: "hidden", position: "relative", marginBottom: 16
    },
    mediaThumb: { width: "100%", height: "100%", resizeMode: "cover" },
    videoPlaceholder: { width: "100%", height: "100%", backgroundColor: "#333", alignItems: "center", justifyContent: "center" },
    videoText: { color: "#FFF", marginTop: 8, fontWeight: "600" },
    retakeBtn: {
        position: "absolute", top: 12, right: 12, width: 32, height: 32, borderRadius: 16,
        backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center"
    }
});
