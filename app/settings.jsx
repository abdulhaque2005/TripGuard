import { View, Text, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, Alert, Pressable } from "react-native";
import { useState, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import Input from "../components/Input";
import PrimaryButton from "../components/PrimaryButton";

export default function Settings() {
    const { colors, isDark } = useTheme();
    const { user, updateUser } = useAuth();
    const [form, setForm] = useState({
        name: user?.name || "",
        email: user?.email || "",
        trustedPhone: "",
        currentPassword: "",
        newPassword: ""
    });
    const [loading, setLoading] = useState(false);
    const [contacts, setContacts] = useState([]);
    const [isAddingContact, setIsAddingContact] = useState(false);
    const [newContact, setNewContact] = useState({ name: "", phone: "", email: "" });
    const [savingContact, setSavingContact] = useState(false);

    useEffect(() => {
        if (user?.name && !form.name) {
            setForm((prev) => ({ ...prev, name: user.name, email: user.email || prev.email }));
        }
    }, [user?.name, user?.email]);

    useEffect(() => {
        const fetchContacts = async () => {
            try {
                const data = await require("../services/api").getRequest("/contacts");
                setContacts(data || []);
            } catch (e) {
                console.log("Settings fetch contacts error:", e);
            }
        };
        fetchContacts();
    }, []);

    const handleAddContact = async () => {
        if (!newContact.name.trim() || !newContact.phone.trim()) {
            Alert.alert("Validation Error", "Name and Phone are required.");
            return;
        }
        setSavingContact(true);
        try {
            const added = await require("../services/api").postRequest("/contacts", newContact);
            setContacts([...contacts, added]);
            setIsAddingContact(false);
            setNewContact({ name: "", phone: "", email: "" });
        } catch (e) {
            Alert.alert("Error", e.message || "Could not add contact.");
        } finally {
            setSavingContact(false);
        }
    };

    const handleSave = async () => {
        const trimmedName = form.name.trim();
        if (!trimmedName) {
            Alert.alert("Validation Error", "Full Name cannot be empty.");
            return;
        }

        setLoading(true);
        try {
            if (updateUser) {
                await updateUser({ name: trimmedName });
            }
            Alert.alert("Success", "Settings updated successfully!", [
                {
                    text: "OK",
                    onPress: () => router.back(),
                },
            ]);
        } catch (err) {
            Alert.alert("Error", err?.message || "Could not save settings. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, { backgroundColor: pressed ? colors.border : "transparent" }]}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                    <Text style={[styles.sectionTitle, { color: colors.primary }]}>Personal Information</Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Input
                            icon="person-outline"
                            label="Full Name"
                            value={form.name}
                            onChangeText={(v) => setForm({ ...form, name: v })}
                            placeholder="Your full name"
                        />
                        <Input
                            icon="mail-outline"
                            label="Email Address"
                            value={form.email}
                            onChangeText={(v) => setForm({ ...form, email: v })}
                            placeholder="Your email address"
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <Text style={[styles.sectionTitle, { color: colors.primary, marginTop: 10 }]}>Emergency & Safety</Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                        {contacts.length > 0 ? contacts.map((c, i) => (
                            <View key={c._id || i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: i === contacts.length - 1 ? 0 : 1, borderBottomColor: colors.border, paddingVertical: 12 }}>
                                <View>
                                    <Text style={{ fontSize: 16, color: colors.text, fontWeight: '700', marginBottom: 2 }}>{c.name}</Text>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{c.phone}</Text>
                                    {c.email ? <Text style={{ fontSize: 12, color: colors.primary, marginTop: 2 }}>{c.email}</Text> : null}
                                </View>
                            </View>
                        )) : (
                            <Text style={{ color: colors.textSecondary, marginBottom: 12, fontStyle: 'italic' }}>No trusted contacts setup.</Text>
                        )}

                        {isAddingContact ? (
                            <View style={{ marginTop: 15, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 15 }}>
                                <Text style={{ color: colors.primary, fontWeight: '700', marginBottom: 10 }}>Add New Contact</Text>
                                <Input icon="person-outline" label="Name *" value={newContact.name} onChangeText={(v) => setNewContact({ ...newContact, name: v })} placeholder="e.g. Guardian" />
                                <Input icon="call-outline" label="Phone *" value={newContact.phone} onChangeText={(v) => setNewContact({ ...newContact, phone: v })} placeholder="e.g. +91 9876543210" keyboardType="phone-pad" />
                                <Input icon="mail-outline" label="Email (Optional)" value={newContact.email} onChangeText={(v) => setNewContact({ ...newContact, email: v })} placeholder="e.g. sos@example.com" keyboardType="email-address" autoCapitalize="none" />

                                <View style={{ flexDirection: 'row', gap: 10, marginTop: 5 }}>
                                    <View style={{ flex: 1 }}>
                                        <PrimaryButton title="Cancel" variant="outline" onPress={() => setIsAddingContact(false)} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <PrimaryButton title="Save" loading={savingContact} onPress={handleAddContact} />
                                    </View>
                                </View>
                            </View>
                        ) : (
                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                                <View style={{ flex: 1 }}>
                                    <PrimaryButton
                                        title="+ Add Contact"
                                        onPress={() => setIsAddingContact(true)}
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <PrimaryButton
                                        title="Manage All"
                                        variant="outline"
                                        onPress={() => router.push("/(tabs)/contacts")}
                                    />
                                </View>
                            </View>
                        )}
                    </View>

                    <Text style={[styles.sectionTitle, { color: colors.primary, marginTop: 10 }]}>Security</Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Input
                            icon="lock-closed-outline"
                            label="Current Password"
                            value={form.currentPassword}
                            onChangeText={(v) => setForm({ ...form, currentPassword: v })}
                            placeholder="Enter current password"
                            secureTextEntry
                        />
                        <Input
                            icon="key-outline"
                            label="New Password"
                            value={form.newPassword}
                            onChangeText={(v) => setForm({ ...form, newPassword: v })}
                            placeholder="Enter new password"
                            secureTextEntry
                        />
                    </View>

                    <PrimaryButton
                        title="Save Changes"
                        onPress={handleSave}
                        loading={loading}
                        style={{ marginTop: 24, marginBottom: 40 }}
                    />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 20,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '800',
    },
    scroll: {
        paddingHorizontal: 20,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        marginBottom: 12,
        marginLeft: 4,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    card: {
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        marginBottom: 24,
    }
});
