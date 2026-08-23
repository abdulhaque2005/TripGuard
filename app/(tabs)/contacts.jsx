import { View, Text, FlatList, Pressable, Alert, Linking, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { getRequest, postRequest, deleteRequest } from "../../services/api";
import useContacts from "../../hooks/useContacts";
import SearchBar from "../../components/SearchBar";
import Loader from "../../components/Loader";
import EmptyState from "../../components/EmptyState";
import PrimaryButton from "../../components/PrimaryButton";

export default function ContactsScreen() {
    const { colors } = useTheme();
    const { contacts: deviceContacts, getContacts, permission } = useContacts();
    const [emergencyContacts, setEmergencyContacts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [processingId, setProcessingId] = useState(null);

    useEffect(() => {
        fetchEmergencyContacts();
        if (permission?.granted) {
            getContacts();
        }
    }, [permission]);

    const fetchEmergencyContacts = async () => {
        try {
            setLoading(true);
            const data = await getRequest("/contacts");
            setEmergencyContacts(data);
        } catch (err) {
            console.log("Contacts error:", err);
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

        // Check if already an emergency contact
        const existing = emergencyContacts.find(c => c.name === deviceContact.name || c.phone.includes(deviceContact.phone.replace(/[^0-9+]/g, '')));

        try {
            if (existing) {
                // Remove from emergency
                await deleteRequest(`/contacts/${existing._id}`);
                setEmergencyContacts(prev => prev.filter(c => c._id !== existing._id));
            } else {
                // Add to emergency
                const newContact = await postRequest("/contacts", {
                    name: deviceContact.name,
                    phone: deviceContact.phone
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

    const filteredContacts = deviceContacts.filter((c) =>
        c.name?.toLowerCase().includes(search.toLowerCase())
    );

    // Grouping logic: if search is empty, just show all. We can highlight emergency ones.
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
                <Text style={[styles.pageTitle, { color: colors.text }]}>Phonebook</Text>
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
                                    </View>

                                    {isEmergency && (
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
});
