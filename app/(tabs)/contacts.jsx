import { View, Text, FlatList, Pressable, Alert, Linking, StyleSheet, Modal, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { useState, useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, postRequest, putRequest, deleteRequest } from "../../services/api";
import useContacts from "../../hooks/useContacts";
import * as yup from "yup";
import SearchBar from "../../components/SearchBar";
import Input from "../../components/Input";
import Loader from "../../components/Loader";
import EmptyState from "../../components/EmptyState";
import PrimaryButton from "../../components/PrimaryButton";

const contactSchema = yup.object().shape({
    name: yup.string().trim().required("Name is required"),
    phone: yup.string().trim()
        .test('len', 'Please enter a valid phone number (min 6 digits)', val => val && val.replace(/[^0-9+]/g, '').length >= 6)
        .required("Phone is required"),
    email: yup.string().trim().email("Please enter a valid email address").optional()
        .test('is-empty-or-valid', "Please enter a valid email address", value => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
});

export default function ContactsScreen() {
    const { colors } = useTheme();
    const { contacts: deviceContacts, getContacts, permission } = useContacts();
    const [emergencyContacts, setEmergencyContacts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [processingId, setProcessingId] = useState(null);
    const [customModal, setCustomModal] = useState(false);
    const [customContact, setCustomContact] = useState({ name: "", phone: "", email: "" });
    const [editId, setEditId] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchEmergencyContacts();
    }, []);

    const handleAddCustom = async () => {
        try {
            await contactSchema.validate(customContact);
        } catch (err) {
            Alert.alert("Validation Error", err.message);
            return;
        }

        try {
            setSaving(true);

            if (editId) {
                const updatedContact = await putRequest(`/contacts/${editId}`, {
                    name: customContact.name,
                    phone: customContact.phone,
                    email: customContact.email || ""
                });
                setEmergencyContacts(prev => prev.map(c => c._id === editId ? updatedContact : c));
                Alert.alert("Success", "Emergency contact updated. Welcome email dispatched if changed.");
            } else {
                const newContact = await postRequest("/contacts", {
                    name: customContact.name,
                    phone: customContact.phone,
                    email: customContact.email || ""
                });
                setEmergencyContacts(prev => [...prev, newContact]);
                Alert.alert("Success", "Custom emergency contact saved.");
            }

            setCustomModal(false);
            setEditId(null);
            setCustomContact({ name: "", phone: "", email: "" });
        } catch (err) {
            Alert.alert("Error", err.message || "Could not save contact.");
        } finally {
            setSaving(false);
        }
    };

    const fetchEmergencyContacts = async () => {
        try {
            setLoading(true);
            const data = await getRequest("/contacts");
            setEmergencyContacts(data);
        } catch (err) {
        } finally {
            setLoading(false);
        }
    };

    const handleToggleEmergency = async (deviceContact) => {
        if (!deviceContact.phone) {
            Alert.alert("Error", "This contact doesn't have a valid phone number.");
            return;
        }

        setProcessingId(deviceContact.id);

        const existing = emergencyContacts.find(c => c.name === deviceContact.name || c.phone.includes(deviceContact.phone.replace(/[^0-9+]/g, '')));

        try {
            if (existing) {
                await deleteRequest(`/contacts/${existing._id}`);
                setEmergencyContacts(prev => prev.filter(c => c._id !== existing._id));
            } else {
                const newContact = await postRequest("/contacts", {
                    name: deviceContact.name,
                    phone: deviceContact.phone,
                    email: deviceContact.email || ""
                });
                setEmergencyContacts(prev => [...prev, newContact]);
            }
        } catch (err) {
            Alert.alert("Error", err.message || "Could not update contact.");
        } finally {
            setProcessingId(null);
        }
    };

    const handleCall = (phone) => {
        Linking.openURL(`tel:${phone}`);
    };

    const getCombinedContacts = () => {
        let list = [...deviceContacts];
        emergencyContacts.forEach((ec) => {
            const exists = list.find(c => c.phone?.replace(/[^0-9]/g, '') === ec.phone?.replace(/[^0-9]/g, ''));
            if (!exists) {
                list.unshift({
                    id: ec._id,
                    name: ec.name,
                    phone: ec.phone,
                    email: ec.email,
                    isCustom: true
                });
            }
        });
        return list.filter((c) => c.name?.toLowerCase().includes(search.toLowerCase()));
    };

    const filteredContacts = getCombinedContacts();
    if (!permission?.granted) {
        return (
            <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" }]}>
                <Ionicons name="people-circle" size={80} color={colors.primary} />
                <Text style={[styles.pageTitle, { color: colors.text, marginTop: 20 }]}>Contacts Access</Text>
                <Text style={[styles.permDesc, { color: colors.textSecondary }]}>
                    Please grant contacts permission so you can easily select your emergency contacts.
                </Text>
                <PrimaryButton title="Grant Permission" onPress={getContacts} style={{ width: 220, marginTop: 30 }} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.topRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Pressable onPress={() => router.back()} style={{ padding: 6, marginRight: 6 }}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </Pressable>
                    <Text style={[styles.pageTitle, { color: colors.text }]}>Phonebook</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: colors.danger + "20" }]}>
                    <Text style={[styles.badgeText, { color: colors.danger }]}>
                        {emergencyContacts.length} Emergency Guard
                    </Text>
                </View>
            </View>

            <View style={styles.content}>
                <SearchBar value={search} onChangeText={setSearch} placeholder="Search phonebook..." />

                {loading && deviceContacts.length === 0 ? (
                    <Loader />
                ) : (
                    <FlatList
                        data={filteredContacts}
                        keyExtractor={(item) => item.id}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={filteredContacts.length === 0 && styles.emptyList}
                        ListEmptyComponent={
                            <EmptyState icon="book-outline" title="No Contacts Found" message="Could not find any contacts on this device" />
                        }
                        renderItem={({ item }) => {
                            const isEmergency = emergencyContacts.find(c => c.name === item.name || c.phone?.replace(/[^0-9]/g, '') === item.phone?.replace(/[^0-9]/g, ''));

                            return (
                                <View style={[
                                    styles.contactCard,
                                    {
                                        backgroundColor: isEmergency ? colors.cardLight : colors.card,
                                        borderColor: isEmergency ? colors.danger : colors.border,
                                        borderWidth: isEmergency ? 2 : 1,
                                    }
                                ]}>
                                    <View style={[styles.avatar, { backgroundColor: isEmergency ? colors.danger + "20" : colors.primary + "15" }]}>
                                        <Text style={[styles.avatarText, { color: isEmergency ? colors.danger : colors.primary }]}>
                                            {item.name?.charAt(0)?.toUpperCase()}
                                        </Text>
                                    </View>

                                    <View style={styles.info}>
                                        <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
                                        <Text style={[styles.phone, { color: colors.textSecondary }]}>{item.phone}</Text>
                                        {item.email || (isEmergency && emergencyContacts.find(c => c.phone === item.phone)?.email) ? (
                                            <Text style={{ fontSize: 11, color: colors.primary, marginTop: 2 }}>{item.email || emergencyContacts.find(c => c.phone === item.phone)?.email}</Text>
                                        ) : null}
                                    </View>

                                    {isEmergency ? (
                                        <Pressable
                                            onPress={() => {
                                                const ec = emergencyContacts.find(c => c.phone === item.phone || c._id === item.id);
                                                if (ec) {
                                                    setEditId(ec._id);
                                                    setCustomContact({ name: ec.name, phone: ec.phone, email: ec.email || "" });
                                                    setCustomModal(true);
                                                }
                                            }}
                                            style={styles.callBtn}
                                        >
                                            <Ionicons name="pencil" size={18} color={colors.primary} />
                                        </Pressable>
                                    ) : (
                                        <Pressable onPress={() => handleCall(item.phone)} style={styles.callBtn}>
                                            <Ionicons name="call" size={20} color={colors.success} />
                                        </Pressable>
                                    )}

                                    <Pressable
                                        onPress={() => handleToggleEmergency(item)}
                                        style={styles.starBtn}
                                        disabled={processingId === item.id}
                                    >
                                        {processingId === item.id ? (
                                            <Loader size="small" />
                                        ) : (
                                            <Ionicons
                                                name={isEmergency ? "heart" : "heart-outline"}
                                                size={26}
                                                color={isEmergency ? colors.danger : colors.textMuted}
                                            />
                                        )}
                                    </Pressable>
                                </View>
                            );
                        }}
                    />
                )}
            </View>
            <Pressable
                onPress={() => {
                    setEditId(null);
                    setCustomContact({ name: "", phone: "", email: "" });
                    setCustomModal(true);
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
                    <Ionicons name="person-add" size={28} color="#FFF" />
                </LinearGradient>
            </Pressable>

            <Modal visible={customModal} animationType="slide" transparent>
                <KeyboardAvoidingView
                    style={[styles.modalOverlay, { backgroundColor: colors.overlay || "rgba(0,0,0,0.5)" }]}
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                    <View style={[styles.modalContent, { backgroundColor: colors.bg }]}>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>{editId ? "Edit Trusted Contact" : "Add Custom Contact"}</Text>
                                <Pressable onPress={() => { setCustomModal(false); setEditId(null); setCustomContact({ name: "", phone: "", email: "" }); }}>
                                    <Ionicons name="close" size={24} color={colors.textSecondary} />
                                </Pressable>
                            </View>

                            <Input icon="person-outline" label="Name *" value={customContact.name} onChangeText={(v) => setCustomContact({ ...customContact, name: v })} placeholder="e.g. John Doe" />
                            <Input icon="call-outline" label="Phone Number *" value={customContact.phone} onChangeText={(v) => setCustomContact({ ...customContact, phone: v })} placeholder="e.g. +91 9876543210" keyboardType="phone-pad" />
                            <Input icon="mail-outline" label="Email Address (For SOS Backup)" value={customContact.email} onChangeText={(v) => setCustomContact({ ...customContact, email: v })} placeholder="e.g. john@example.com" keyboardType="email-address" />

                            <PrimaryButton title="Save Contact" onPress={handleAddCustom} loading={saving} style={{ marginTop: 12 }} />
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    topRow: {
        paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14,
    },
    pageTitle: { fontSize: 28, fontWeight: "900", letterSpacing: 1 },
    badge: {
        alignSelf: "flex-start",
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 20, marginTop: 8,
    },
    badgeText: { fontSize: 13, fontWeight: "800", letterSpacing: 0.5 },
    permDesc: { textAlign: "center", paddingHorizontal: 40, marginTop: 12, fontSize: 15, lineHeight: 22 },
    content: { flex: 1, paddingHorizontal: 20 },
    emptyList: { flexGrow: 1, justifyContent: 'center' },
    contactCard: {
        flexDirection: "row", alignItems: "center",
        padding: 16, borderRadius: 20, marginBottom: 12,
        elevation: 3, shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1, shadowRadius: 5,
    },
    avatar: {
        width: 48, height: 48, borderRadius: 24,
        alignItems: "center", justifyContent: "center",
    },
    avatarText: { fontSize: 20, fontWeight: "800" },
    info: { flex: 1, marginLeft: 14 },
    name: { fontSize: 16, fontWeight: "700", marginBottom: 4 },
    phone: { fontSize: 13, fontWeight: "500" },
    callBtn: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: "rgba(0, 230, 118, 0.15)",
        alignItems: "center", justifyContent: "center",
        marginRight: 10,
    },
    starBtn: { padding: 4 },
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
    modalOverlay: { flex: 1, justifyContent: "flex-end" },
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
});
