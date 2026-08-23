import { View, Text, FlatList, Pressable, Modal, ScrollView, Alert, StyleSheet } from "react-native";
import { useState, useEffect, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, postRequest, putRequest, deleteRequest } from "../../services/api";
import TripCard from "../../components/TripCard";
import SearchBar from "../../components/SearchBar";
import Input from "../../components/Input";
import PrimaryButton from "../../components/PrimaryButton";
import Loader from "../../components/Loader";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import ConfirmationModal from "../../components/ConfirmationModal";

export default function Trips() {
    const { colors } = useTheme();
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");
    const [modalVisible, setModalVisible] = useState(false);
    const [deleteId, setDeleteId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const [form, setForm] = useState({
        title: "", destination: "", startDate: "", endDate: "", description: "", status: "active", trustedPersons: []
    });
    const [editId, setEditId] = useState(null);
    const [contacts, setContacts] = useState([]);

    const fetchData = async () => {
        try {
            setError(null);
            const [tripsData, contactsData] = await Promise.all([
                getRequest("/trips"),
                getRequest("/contacts")
            ]);
            setTrips(tripsData);
            setContacts(contactsData);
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

    const handleSave = async () => {
        if (!form.title || !form.destination) {
            Alert.alert("Error", "Title and destination are required");
            return;
        }
        setSaving(true);
        try {
            if (editId) {
                await putRequest(`/trips/${editId}`, form);
            } else {
                await postRequest("/trips", form);
            }
            setModalVisible(false);
            setForm({ title: "", destination: "", startDate: "", endDate: "", description: "", status: "active", trustedPersons: [] });
            setEditId(null);
            fetchData();
        } catch (err) {
            Alert.alert("Error", err.message || "Could not save trip");
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (trip) => {
        setForm({
            title: trip.title,
            destination: trip.destination,
            startDate: trip.startDate?.split("T")[0] || "",
            endDate: trip.endDate?.split("T")[0] || "",
            description: trip.description || "",
            status: trip.status,
            trustedPersons: trip.trustedPersons || [],
        });
        setEditId(trip._id);
        setModalVisible(true);
    };

    const handleDelete = async () => {
        try {
            await deleteRequest(`/trips/${deleteId}`);
            setDeleteId(null);
            fetchData();
        } catch (err) {
            Alert.alert("Error", err.message || "Could not delete");
        }
    };

    const filtered = trips
        .filter((t) => filter === "all" || t.status === filter)
        .filter((t) => t.title.toLowerCase().includes(search.toLowerCase()) || t.destination.toLowerCase().includes(search.toLowerCase()));

    const filters = ["all", "active", "completed"];

    if (loading) return <Loader />;
    if (error) return <ErrorState message={error} onRetry={fetchData} />;

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.topRow}>
                <Text style={[styles.pageTitle, { color: colors.text }]}>My Trips</Text>
                <Pressable
                    onPress={() => {
                        setForm({ title: "", destination: "", startDate: "", endDate: "", description: "", status: "active", trustedPersons: [] });
                        setEditId(null);
                        setModalVisible(true);
                    }}
                    style={[styles.addBtn, { backgroundColor: colors.primary }]}
                >
                    <Ionicons name="add" size={22} color="#FFF" />
                </Pressable>
            </View>

            <View style={styles.content}>
                <SearchBar value={search} onChangeText={setSearch} placeholder="Search trips..." />

                <View style={styles.filterRow}>
                    {filters.map((f) => (
                        <Pressable
                            key={f}
                            onPress={() => setFilter(f)}
                            style={[
                                styles.filterBtn,
                                {
                                    backgroundColor: filter === f ? colors.primary : colors.card,
                                    borderColor: filter === f ? colors.primary : colors.border,
                                },
                            ]}
                        >
                            <Text style={[styles.filterText, { color: filter === f ? "#FFF" : colors.textSecondary }]}>
                                {f.charAt(0).toUpperCase() + f.slice(1)}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item._id}
                    renderItem={({ item }) => (
                        <Pressable onLongPress={() => setDeleteId(item._id)} onPress={() => handleEdit(item)}>
                            <TripCard trip={item} />
                        </Pressable>
                    )}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={filtered.length === 0 && styles.emptyList}
                    ListEmptyComponent={<EmptyState icon="airplane-outline" title="No Trips" message="Create your first trip" />}
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                />
            </View>

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
                    <View style={[styles.modalContent, { backgroundColor: colors.bg }]}>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>
                                    {editId ? "Edit Trip" : "New Trip"}
                                </Text>
                                <Pressable onPress={() => setModalVisible(false)}>
                                    <Ionicons name="close" size={24} color={colors.textSecondary} />
                                </Pressable>
                            </View>

                            <Input label="Title" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Delhi Explorer" />
                            <Input label="Destination" value={form.destination} onChangeText={(v) => setForm({ ...form, destination: v })} placeholder="New Delhi" />
                            <Input label="Start Date (YYYY-MM-DD)" value={form.startDate} onChangeText={(v) => setForm({ ...form, startDate: v })} placeholder="2026-08-22" />
                            <Input label="End Date (YYYY-MM-DD)" value={form.endDate} onChangeText={(v) => setForm({ ...form, endDate: v })} placeholder="2026-08-27" />
                            <Input label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Trip details..." multiline />

                            <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 16 }]}>Trusted Persons for SOS</Text>
                            {contacts.length === 0 ? (
                                <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 16 }}>No emergency contacts found. Add them in Contacts tab first.</Text>
                            ) : (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.contactList}>
                                    {contacts.map((c) => {
                                        const isSelected = form.trustedPersons.some((tc) => tc.phone === c.phone);
                                        return (
                                            <Pressable
                                                key={c._id}
                                                onPress={() => {
                                                    let newList = [...form.trustedPersons];
                                                    if (isSelected) {
                                                        newList = newList.filter((tc) => tc.phone !== c.phone);
                                                    } else {
                                                        newList.push({ name: c.name, phone: c.phone });
                                                    }
                                                    setForm({ ...form, trustedPersons: newList });
                                                }}
                                                style={[
                                                    styles.contactChip,
                                                    {
                                                        backgroundColor: isSelected ? colors.danger + "20" : colors.card,
                                                        borderColor: isSelected ? colors.danger : colors.border,
                                                    }
                                                ]}
                                            >
                                                <Text style={{
                                                    color: isSelected ? colors.danger : colors.text,
                                                    fontWeight: isSelected ? "700" : "500",
                                                    fontSize: 12
                                                }}>
                                                    {c.name}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>
                            )}

                            <View style={styles.statusRow}>
                                {["active", "completed"].map((s) => (
                                    <Pressable
                                        key={s}
                                        onPress={() => setForm({ ...form, status: s })}
                                        style={[
                                            styles.statusBtn,
                                            {
                                                backgroundColor: form.status === s ? colors.primary : colors.card,
                                                borderColor: form.status === s ? colors.primary : colors.border,
                                            },
                                        ]}
                                    >
                                        <Text style={{ color: form.status === s ? "#FFF" : colors.textSecondary, fontWeight: "600" }}>
                                            {s.charAt(0).toUpperCase() + s.slice(1)}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>

                            <PrimaryButton title={editId ? "Update Trip" : "Create Trip"} onPress={handleSave} loading={saving} style={{ marginTop: 12 }} />
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <ConfirmationModal
                visible={!!deleteId}
                title="Delete Trip"
                message="Are you sure you want to delete this trip?"
                onConfirm={handleDelete}
                onCancel={() => setDeleteId(null)}
                confirmText="Delete"
                danger
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 14,
    },
    pageTitle: { fontSize: 24, fontWeight: "800" },
    addBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
    },
    content: { flex: 1, paddingHorizontal: 20 },
    filterRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
    filterBtn: {
        paddingHorizontal: 16, paddingVertical: 8,
        borderRadius: 20, borderWidth: 1,
    },
    filterText: { fontSize: 13, fontWeight: "600" },
    emptyList: { flexGrow: 1 },
    modalOverlay: { flex: 1, justifyContent: "flex-end" },
    modalContent: {
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        padding: 24, maxHeight: "85%",
    },
    modalHeader: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", marginBottom: 20,
    },
    modalTitle: { fontSize: 20, fontWeight: "700" },
    statusRow: { flexDirection: "row", gap: 10, marginTop: 8 },
    statusBtn: {
        flex: 1, paddingVertical: 12, borderRadius: 12,
        alignItems: "center", borderWidth: 1,
    },
    contactList: { marginBottom: 16, maxHeight: 40 },
    contactChip: {
        paddingHorizontal: 12, paddingVertical: 8,
        borderRadius: 20, borderWidth: 1, marginRight: 8,
        justifyContent: "center", alignItems: "center"
    },
});
