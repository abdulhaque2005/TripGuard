import { View, Text, FlatList, Pressable, Modal, ScrollView, Alert, StyleSheet } from "react-native";
import { useState, useEffect, useCallback } from "react";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, postRequest, putRequest, deleteRequest } from "../../services/api";
import TripCard from "../../components/TripCard";
import SearchBar from "../../components/SearchBar";
import Input from "../../components/Input";
import LocationSearchInput from "../../components/LocationSearchInput";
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
    const [generatingBudget, setGeneratingBudget] = useState(false);
    const [joinModalVisible, setJoinModalVisible] = useState(false);
    const [inviteCode, setInviteCode] = useState("");
    const [joining, setJoining] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(null);

    const [form, setForm] = useState({
        title: "", origin: "", destination: "", budget: "", startDate: "", endDate: "", description: "", status: "active", trustedPersons: []
    });
    const [editId, setEditId] = useState(null);
    const [contacts, setContacts] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [accepting, setAccepting] = useState(false);

    // Invite Friend Modal state
    const [inviteFriendModal, setInviteFriendModal] = useState(false);
    const [inviteTargetCode, setInviteTargetCode] = useState("");
    const [inviteTripSelected, setInviteTripSelected] = useState(null);
    const [sendingInvite, setSendingInvite] = useState(false);

    const fetchData = async () => {
        try {
            setError(null);
            const [tripsData, contactsData, profileData] = await Promise.all([
                getRequest("/trips"),
                getRequest("/contacts"),
                getRequest("/auth/profile")
            ]);
            setTrips(tripsData);
            setContacts(contactsData);
            if (profileData && profileData.tripRequests) setPendingRequests(profileData.tripRequests);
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

    const onDateChange = (event, selectedDate) => {
        if (event.type === "dismissed" || !selectedDate) {
            setShowDatePicker(null);
            return;
        }
        const dateStr = selectedDate.toISOString().split("T")[0];
        if (showDatePicker === "start") {
            setForm({ ...form, startDate: dateStr });
        } else if (showDatePicker === "end") {
            setForm({ ...form, endDate: dateStr });
        }
        setShowDatePicker(null);
    };

    const validateDate = (dateStr) => {
        if (!dateStr) return true;
        const regex = /^\d{4}-\d{2}-\d{2}$/;
        return regex.test(dateStr);
    };

    const handleSave = async () => {
        if (!form.title.trim() || !form.destination.trim() || !form.origin.trim()) {
            Alert.alert("Validation Error", "Title, Origin, and Destination are required to create a trip.");
            return;
        }

        if (form.startDate && !validateDate(form.startDate)) {
            Alert.alert("Invalid Date", "Start Date must be in YYYY-MM-DD format.");
            return;
        }

        if (form.endDate && !validateDate(form.endDate)) {
            Alert.alert("Invalid Date", "End Date must be in YYYY-MM-DD format.");
            return;
        }

        if (form.startDate && form.endDate && new Date(form.startDate) > new Date(form.endDate)) {
            Alert.alert("Invalid Duration", "Start Date cannot be after End Date.");
            return;
        }

        if (form.origin && form.destination && form.origin.trim().toLowerCase() === form.destination.trim().toLowerCase()) {
            Alert.alert("Invalid Route", "Origin and Destination cannot be the same place!");
            return;
        }

        if (form.budget && isNaN(Number(form.budget))) {
            Alert.alert("Invalid Budget", "Budget must be a valid numeric value.");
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
            setForm({ title: "", origin: "", destination: "", budget: "", startDate: "", endDate: "", description: "", status: "active", trustedPersons: [] });
            setEditId(null);
            fetchData();
        } catch (err) {
            Alert.alert("Error", err.message || "Could not save trip");
        } finally {
            setSaving(false);
        }
    };

    const handleAIBudget = async () => {
        if (!form.destination.trim() || !form.origin.trim()) {
            Alert.alert("Missing Info", "Please enter both Origin and Destination for a proper route calculation.");
            return;
        }
        if (!form.startDate || !form.endDate) {
            Alert.alert("Dates Required", "Please select both Start Date and End Date so we can exactly calculate day-wise costs (Food, Stays, Activities).");
            return;
        }

        if (form.origin.trim().toLowerCase() === form.destination.trim().toLowerCase()) {
            Alert.alert("Invalid Route", "Origin and Destination cannot be the same place!");
            return;
        }

        const start = new Date(form.startDate);
        const end = new Date(form.endDate);
        let diffDays = Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24)) + 1;
        if (diffDays < 1) diffDays = 1;

        setGeneratingBudget(true);
        try {
            const data = await postRequest("/trips/ai-budget", {
                origin: form.origin,
                destination: form.destination,
                details: form.description,
                days: diffDays
            });
            if (data && data.estimatedBudget) {
                setForm(prev => ({
                    ...prev,
                    budget: data.estimatedBudget.toString(),
                    description: prev.description
                        ? `${prev.description}\n\n🤖 AI Approximate Estimate (${diffDays} Day Trip):\n${data.breakdown}`
                        : `🤖 AI Approximate Estimate (${diffDays} Day Trip):\n${data.breakdown}`
                }));
            }
        } catch (err) {
            Alert.alert("AI Error", err.message || "Failed to generate budget.");
        } finally {
            setGeneratingBudget(false);
        }
    };

    const handleJoinTrip = async () => {
        if (!inviteCode.trim()) return Alert.alert("Error", "Please enter an invite code");
        setJoining(true);
        try {
            const res = await postRequest("/trips/join", { inviteCode: inviteCode.trim() });
            setJoinModalVisible(false);
            setInviteCode("");
            fetchData();
            Alert.alert("Success!", "You have joined the trip successfully.");
        } catch (err) {
            Alert.alert("Join Error", err.message || "Invalid invite code");
        } finally {
            setJoining(false);
        }
    };

    const handleEdit = (trip) => {
        setForm({
            title: trip.title,
            origin: trip.origin || "",
            destination: trip.destination,
            budget: trip.budget ? trip.budget.toString() : "",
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

    const handleAcceptRequest = async (tripId) => {
        setAccepting(true);
        try {
            await postRequest("/auth/accept", { tripId });
            Alert.alert("Success", "You have joined the trip!");
            fetchData();
        } catch (e) {
            Alert.alert("Error", e.message || "Could not accept");
        } finally {
            setAccepting(false);
        }
    };

    const handleSendInvite = async () => {
        if (!inviteTargetCode.trim()) return Alert.alert("Error", "Enter friend's UNIQUE CODE");
        if (!inviteTripSelected) return;
        setSendingInvite(true);
        try {
            await postRequest("/auth/invite", {
                targetUniqueCode: inviteTargetCode,
                tripId: inviteTripSelected._id,
                tripTitle: inviteTripSelected.title
            });
            Alert.alert("Sent!", "Invitation sent to your friend!");
            setInviteFriendModal(false);
            setInviteTargetCode("");
            setInviteTripSelected(null);
        } catch (e) {
            Alert.alert("Error", e.message || "Could not send invite");
        } finally {
            setSendingInvite(false);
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
                <View>
                    <Text style={[styles.pageTitle, { color: colors.text }]}>My Trips</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 14, marginTop: 4 }}>Explore, plan and manage your trips</Text>
                </View>
                <Pressable onPress={() => setJoinModalVisible(true)} style={({ pressed }) => [{ backgroundColor: colors.primary + "15", padding: 10, borderRadius: 12 }, pressed && { opacity: 0.7 }]}>
                    <Ionicons name="people-outline" size={24} color={colors.primary} />
                </Pressable>
            </View>

            <View style={styles.content}>

                {pendingRequests.length > 0 && (
                    <View style={[styles.themeCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "30", padding: 12, borderRadius: 12, marginBottom: 12, borderWidth: 1 }]}>
                        <Text style={{ fontSize: 13, fontWeight: "800", color: colors.primary, marginBottom: 8 }}>📬 Pending Trip Invites</Text>
                        {pendingRequests.map((req, i) => (
                            <View key={i} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, padding: 12, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: colors.border }}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{req.tripTitle}</Text>
                                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>From: {req.inviterName}</Text>
                                </View>
                                <Pressable
                                    onPress={() => handleAcceptRequest(req.tripId)}
                                    style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}
                                    disabled={accepting}
                                >
                                    <Text style={{ color: "#FFF", fontWeight: "700", fontSize: 12 }}>{accepting ? "..." : "Accept"}</Text>
                                </Pressable>
                            </View>
                        ))}
                    </View>
                )}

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
                            <TripCard trip={item} onInvite={(t) => { setInviteTripSelected(t); setInviteFriendModal(true); }} />
                        </Pressable>
                    )}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        filtered.length === 0 && styles.emptyList,
                        { paddingBottom: 120 }
                    ]}
                    ListEmptyComponent={<EmptyState icon="airplane-outline" title="No Trips" message="Create your first trip" />}
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                />
            </View>

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
                    <View style={[styles.modalContent, { backgroundColor: colors.bg }]}>
                        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>
                                    {editId ? "Edit Trip" : "New Trip"}
                                </Text>
                                <Pressable onPress={() => setModalVisible(false)}>
                                    <Ionicons name="close" size={24} color={colors.textSecondary} />
                                </Pressable>
                            </View>

                            <Input icon="text-outline" label="Trip Title *" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="e.g. Exploring Delhi" />
                            <LocationSearchInput zIndex={10} label="Origin (Starting from) *" value={form.origin} onSelect={(v) => setForm({ ...form, origin: v })} placeholder="Search city, station, airport..." icon="location-outline" />
                            <LocationSearchInput zIndex={9} label="Destination (Going to) *" value={form.destination} onSelect={(v) => setForm({ ...form, destination: v })} placeholder="Search city, station, airport..." icon="flag-outline" />
                            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
                                <View style={{ flex: 1 }}>
                                    <Input icon="wallet-outline" label="Budget (₹)" value={form.budget} onChangeText={(v) => setForm({ ...form, budget: v })} placeholder="e.g. 5000" keyboardType="numeric" />
                                </View>
                                <Pressable
                                    onPress={handleAIBudget}
                                    style={({ pressed }) => [{
                                        height: 54, marginBottom: 20, paddingHorizontal: 16,
                                        backgroundColor: colors.primary, borderRadius: 12,
                                        justifyContent: "center", alignItems: "center",
                                        flexDirection: "row", gap: 6,
                                        opacity: generatingBudget ? 0.7 : pressed ? 0.8 : 1
                                    }]}
                                    disabled={generatingBudget}
                                >
                                    <Ionicons name="sparkles" size={18} color="#FFF" />
                                    <Text style={{ color: "#FFF", fontWeight: "700" }}>{generatingBudget ? "Wait..." : "AI Estimate"}</Text>
                                </Pressable>
                            </View>
                            <Pressable onPress={() => setShowDatePicker("start")}>
                                <View pointerEvents="none">
                                    <Input icon="calendar-outline" label="Start Date" value={form.startDate} placeholder="Select Start Date" />
                                </View>
                            </Pressable>
                            <Pressable onPress={() => setShowDatePicker("end")}>
                                <View pointerEvents="none">
                                    <Input icon="calendar-outline" label="End Date" value={form.endDate} placeholder="Select End Date" />
                                </View>
                            </Pressable>
                            <Input icon="document-text-outline" label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Trip notes..." multiline />

                            <Text style={[styles.fieldLabel, { color: colors.text, marginTop: 16 }]}>Trusted Persons for SOS</Text>
                            <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 10 }}>
                                {contacts.length === 0 ? "No emergency contacts found. Add them in Contacts tab first." : "Tap to select/deselect contacts"}
                            </Text>
                            {contacts.length > 0 && (
                                <View style={styles.contactGrid}>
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
                                                        newList.push({ name: c.name, phone: c.phone, email: c.email || "" });
                                                    }
                                                    setForm({ ...form, trustedPersons: newList });
                                                }}
                                                style={[
                                                    styles.contactChip,
                                                    {
                                                        backgroundColor: isSelected ? colors.primary + "15" : colors.card,
                                                        borderColor: isSelected ? colors.primary : colors.border,
                                                    }
                                                ]}
                                            >
                                                <View style={[styles.contactChipIcon, { backgroundColor: isSelected ? colors.primary + "20" : colors.border + "40" }]}>
                                                    <Ionicons name={isSelected ? "checkmark-circle" : "person-outline"} size={18} color={isSelected ? colors.primary : colors.textMuted} />
                                                </View>
                                                <View style={{ flex: 1, marginLeft: 10 }}>
                                                    <Text style={{
                                                        color: isSelected ? colors.primary : colors.text,
                                                        fontWeight: "600",
                                                        fontSize: 13
                                                    }} numberOfLines={1}>
                                                        {c.name}
                                                    </Text>
                                                    <Text style={{ color: colors.textMuted, fontSize: 11 }} numberOfLines={1}>
                                                        {c.phone}
                                                    </Text>
                                                </View>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            )}
                            {form.trustedPersons.length > 0 && (
                                <View style={[styles.selectedBadge, { backgroundColor: colors.primary + "10" }]}>
                                    <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
                                    <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 12, marginLeft: 6 }}>
                                        {form.trustedPersons.length} contact{form.trustedPersons.length > 1 ? "s" : ""} selected for SOS
                                    </Text>
                                </View>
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

            {showDatePicker && (
                <DateTimePicker
                    value={
                        (showDatePicker === "start" && form.startDate) ? new Date(form.startDate) :
                            (showDatePicker === "end" && form.endDate) ? new Date(form.endDate) :
                                new Date()
                    }
                    mode="date"
                    display="default"
                    minimumDate={
                        showDatePicker === "end" && form.startDate
                            ? new Date(form.startDate)
                            : new Date()
                    }
                    onChange={onDateChange}
                />
            )}

            <ConfirmationModal
                visible={!!deleteId}
                title="Delete Trip"
                message="Are you sure you want to delete this trip?"
                onConfirm={handleDelete}
                onCancel={() => setDeleteId(null)}
                confirmText="Delete"
                danger
            />

            <Pressable
                onPress={() => {
                    setForm({ title: "", origin: "", destination: "", budget: "", startDate: "", endDate: "", description: "", status: "active", trustedPersons: [] });
                    setEditId(null);
                    setModalVisible(true);
                }}
                style={({ pressed }) => [
                    styles.fab,
                    pressed && { transform: [{ scale: 0.95 }] }
                ]}
            >
                <LinearGradient
                    colors={["#FF6B6B", "#EF4444"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.fabGradient}
                >
                    <Ionicons name="add" size={30} color="#FFF" />
                </LinearGradient>
            </Pressable>

            <Modal visible={joinModalVisible} animationType="fade" transparent>
                <View style={[styles.modalOverlay, { backgroundColor: colors.overlay, justifyContent: "center", paddingHorizontal: 20 }]}>
                    <View style={[styles.modalContent, { backgroundColor: colors.bg, borderRadius: 24, padding: 24, maxHeight: "auto" }]}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Join a Trip</Text>
                            <Pressable onPress={() => setJoinModalVisible(false)}>
                                <Ionicons name="close" size={24} color={colors.textSecondary} />
                            </Pressable>
                        </View>
                        <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 20, lineHeight: 22 }}>
                            Ask your friend for the Trip Invite Code found on their trip card and enter it below to hop aboard!
                        </Text>
                        <Input icon="key-outline" label="Invite Code" value={inviteCode} onChangeText={setInviteCode} placeholder="e.g. A1B2C3" />
                        <PrimaryButton title="Join Trip" onPress={handleJoinTrip} loading={joining} />
                    </View>
                </View>
            </Modal>

            <Modal visible={inviteFriendModal} animationType="fade" transparent>
                <View style={[styles.modalOverlay, { backgroundColor: colors.overlay, justifyContent: "center", paddingHorizontal: 20 }]}>
                    <View style={[styles.modalContent, { backgroundColor: colors.bg, borderRadius: 24, padding: 24, maxHeight: "auto" }]}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Invite Friend</Text>
                            <Pressable onPress={() => { setInviteFriendModal(false); setInviteTripSelected(null); setInviteTargetCode(""); }}>
                                <Ionicons name="close" size={24} color={colors.textSecondary} />
                            </Pressable>
                        </View>
                        <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 20, lineHeight: 20 }}>
                            Want to invite someone specifically? Ask them for their 6-digit <Text style={{ fontWeight: '800' }}>Profile Unique Code</Text> (found on their Profile page) and enter it below to send them an invitation request!
                        </Text>
                        <Input icon="person-outline" label="Friend's Profile Code" value={inviteTargetCode} onChangeText={setInviteTargetCode} placeholder="e.g. A1B2C3" />
                        <PrimaryButton title="Send Invitation" onPress={handleSendInvite} loading={sendingInvite} />
                    </View>
                </View>
            </Modal>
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
    pageTitle: { fontSize: 32, fontWeight: "800", letterSpacing: -0.5 },
    fab: {
        position: "absolute",
        bottom: 100,
        right: 24,
        elevation: 10,
        shadowColor: "#EF4444",
        shadowOpacity: 0.4,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 }
    },
    fabGradient: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: "center",
        justifyContent: "center",
    },
    content: { flex: 1, paddingHorizontal: 20, paddingTop: 10 },
    filterRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
    filterBtn: {
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 20, borderWidth: 1,
    },
    filterText: { fontSize: 13, fontWeight: "700" },
    emptyList: { flexGrow: 1 },
    modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    modalContent: {
        borderTopLeftRadius: 30, borderTopRightRadius: 30,
        padding: 24, maxHeight: "90%",
        elevation: 5, shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: -5 }
    },
    modalHeader: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", marginBottom: 20,
    },
    modalTitle: { fontSize: 22, fontWeight: "800" },
    statusRow: { flexDirection: "row", gap: 12, marginTop: 12 },
    statusBtn: {
        flex: 1, paddingVertical: 14, borderRadius: 16,
        alignItems: "center", borderWidth: 1,
    },
    contactGrid: { marginBottom: 16 },
    contactChip: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14, paddingVertical: 12,
        borderRadius: 14, borderWidth: 1.5, marginBottom: 8,
    },
    contactChipIcon: {
        width: 32, height: 32, borderRadius: 16,
        alignItems: "center", justifyContent: "center",
    },
    selectedBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        marginBottom: 16,
    },
    fieldLabel: { fontSize: 14, fontWeight: "700", marginBottom: 4 },
});
