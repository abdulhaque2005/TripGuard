import { View, Text, FlatList, Pressable, Image, Alert, StyleSheet } from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../context/ThemeContext";
import PrimaryButton from "../components/PrimaryButton";
import EmptyState from "../components/EmptyState";
import ConfirmationModal from "../components/ConfirmationModal";

const DOC_TYPES = [
    { label: "Passport", icon: "document-text" },
    { label: "ID Card", icon: "card" },
    { label: "Travel Insurance", icon: "shield" },
    { label: "Ticket", icon: "ticket" },
    { label: "Hotel Booking", icon: "bed" },
    { label: "Other", icon: "folder" },
];

export default function Documents() {
    const { colors } = useTheme();
    const [documents, setDocuments] = useState([]);
    const [deleteIndex, setDeleteIndex] = useState(null);

    const pickImage = async (docType) => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.8,
        });

        if (!result.canceled) {
            setDocuments((prev) => [
                ...prev,
                {
                    id: Date.now().toString(),
                    type: docType,
                    uri: result.assets[0].uri,
                    date: new Date().toLocaleDateString(),
                },
            ]);
        }
    };

    const scanDocument = async (docType) => {
        const result = await ImagePicker.launchCameraAsync({
            quality: 0.8,
        });

        if (!result.canceled) {
            setDocuments((prev) => [
                ...prev,
                {
                    id: Date.now().toString(),
                    type: docType,
                    uri: result.assets[0].uri,
                    date: new Date().toLocaleDateString(),
                },
            ]);
        }
    };

    const handleAdd = (docType) => {
        Alert.alert("Add Document", `Choose how to add ${docType}`, [
            { text: "Camera (Scan)", onPress: () => scanDocument(docType) },
            { text: "Gallery", onPress: () => pickImage(docType) },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const handleDelete = () => {
        setDocuments((prev) => prev.filter((_, i) => i !== deleteIndex));
        setDeleteIndex(null);
    };

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.card }]}>
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Document Vault</Text>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.content}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Add Document</Text>
                <View style={styles.typeGrid}>
                    {DOC_TYPES.map((doc, i) => (
                        <Pressable
                            key={i}
                            onPress={() => handleAdd(doc.label)}
                            style={({ pressed }) => [
                                styles.typeCard,
                                { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                            ]}
                        >
                            <View style={[styles.typeIcon, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name={doc.icon} size={20} color={colors.primary} />
                            </View>
                            <Text style={[styles.typeLabel, { color: colors.textSecondary }]}>{doc.label}</Text>
                        </Pressable>
                    ))}
                </View>

                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 20 }]}>
                    Saved Documents ({documents.length})
                </Text>

                <FlatList
                    data={documents}
                    keyExtractor={(item) => item.id}
                    numColumns={2}
                    columnWrapperStyle={{ gap: 12 }}
                    contentContainerStyle={documents.length === 0 && styles.emptyList}
                    renderItem={({ item, index }) => (
                        <Pressable
                            onLongPress={() => setDeleteIndex(index)}
                            style={[styles.docCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                        >
                            <Image source={{ uri: item.uri }} style={styles.docImage} />
                            <View style={styles.docInfo}>
                                <Text style={[styles.docType, { color: colors.text }]} numberOfLines={1}>{item.type}</Text>
                                <Text style={[styles.docDate, { color: colors.textMuted }]}>{item.date}</Text>
                            </View>
                        </Pressable>
                    )}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <EmptyState icon="document-outline" title="No Documents" message="Scan or upload your travel documents" />
                    }
                />
            </View>

            <ConfirmationModal
                visible={deleteIndex !== null}
                title="Delete Document"
                message="Remove this document from your vault?"
                onConfirm={handleDelete}
                onCancel={() => setDeleteIndex(null)}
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
    content: { flex: 1, paddingHorizontal: 20 },
    sectionTitle: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
    typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    typeCard: {
        width: "31%", alignItems: "center",
        padding: 14, borderRadius: 14, borderWidth: 1,
    },
    typeIcon: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center", marginBottom: 6,
    },
    typeLabel: { fontSize: 11, fontWeight: "600", textAlign: "center" },
    emptyList: { flexGrow: 1 },
    docCard: {
        flex: 1, borderRadius: 14, borderWidth: 1, overflow: "hidden", marginBottom: 12,
    },
    docImage: { width: "100%", height: 120 },
    docInfo: { padding: 10 },
    docType: { fontSize: 13, fontWeight: "600" },
    docDate: { fontSize: 11, marginTop: 2 },
});
