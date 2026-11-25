import { Platform, View, Text, FlatList, Pressable, Image, Alert, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import * as IntentLauncher from "expo-intent-launcher";
import * as FileSystem from "expo-file-system/legacy";
import { useTheme } from "../context/ThemeContext";
import api, { BASE_DOMAIN, uploadMedia, getRequest, deleteRequest } from "../services/api";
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

    useEffect(() => {
        fetchDocuments();
    }, []);

    const fetchDocuments = async () => {
        try {
            const user = await getRequest("/auth/profile");
            if (user && user.documents) {
                const formattedDocs = user.documents.map(doc => ({
                    id: doc._id,
                    type: doc.type,
                    uri: doc.uri.startsWith("http") ? doc.uri : `${BASE_DOMAIN}${doc.uri}`,
                    name: doc.name,
                    mimeType: doc.mimeType,
                    date: doc.date
                }));
                setDocuments(formattedDocs);
            }
        } catch (error) {
            console.error("Error fetching documents:", error);
        }
    };

    const handleUpload = async (asset, docType, updateIndex) => {
        const formData = new FormData();
        formData.append("type", docType);
        formData.append("document", {
            uri: asset.uri,
            name: asset.name || "document.pdf",
            type: asset.mimeType || "application/pdf"
        });

        try {
            if (updateIndex !== null) {
                const oldDocId = documents[updateIndex]?.id;
                if (oldDocId) {
                    try { await deleteRequest(`/auth/document/${oldDocId}`); } catch (e) { }
                }
            }
            await uploadMedia("/auth/document", formData);
            fetchDocuments();
        } catch (err) {
            console.error("Upload failed", err);
            Alert.alert("Error", "Could not upload document.");
        }
    };

    const pickDocument = async (docType, updateIndex = null) => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: "*/*",
                copyToCacheDirectory: true,
            });

            if (!result.canceled) {
                await handleUpload(result.assets[0], docType, updateIndex);
            }
        } catch (error) {
            console.error("Error picking document:", error);
        }
    };

    const scanDocument = async (docType, updateIndex = null) => {
        const result = await ImagePicker.launchCameraAsync({
            quality: 0.8,
        });

        if (!result.canceled) {
            await handleUpload({ ...result.assets[0], name: "scanned_image.jpg", mimeType: "image/jpeg" }, docType, updateIndex);
        }
    };

    const handleViewDocument = async (uri, mimeType) => {
        try {
            let localUri = uri;
            if (uri.startsWith("http")) {
                const filename = uri.split("/").pop().split("?")[0] || "document.pdf";
                const cacheTarget = `${FileSystem.cacheDirectory}${filename}`;
                const downloaded = await FileSystem.downloadAsync(uri, cacheTarget);
                localUri = downloaded.uri;
            }

            if (Platform.OS === 'android') {
                const contentUri = await FileSystem.getContentUriAsync(localUri);
                await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
                    data: contentUri,
                    flags: 1,
                    type: mimeType || "*/*",
                });
            } else {
                const isAvailable = await Sharing.isAvailableAsync();
                if (isAvailable) {
                    await Sharing.shareAsync(localUri);
                } else {
                    Alert.alert("Error", "View functionality is not supported on this device.");
                }
            }
        } catch (error) {
            console.error("Error viewing document:", error);
            Alert.alert("Error", "Could not open document directly. Ensure a PDF/image viewer is installed.");
        }
    };

    const handleDocumentAction = (index, docType, uri, mimeType) => {
        Alert.alert("Manage Document", `What do you want to do with ${docType}?`, [
            { text: "View", onPress: () => handleViewDocument(uri, mimeType) },
            { text: "Update", onPress: () => handleUpdateOptions(index, docType) },
            { text: "Delete", onPress: () => setDeleteIndex(index), style: "destructive" },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const handleUpdateOptions = (index, docType) => {
        Alert.alert("Update Document", `Choose how to update ${docType}`, [
            { text: "Camera (Scan)", onPress: () => scanDocument(docType, index) },
            { text: "Upload File", onPress: () => pickDocument(docType, index) },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const handleAdd = (docType) => {
        Alert.alert("Add Document", `Choose how to add ${docType}`, [
            { text: "Camera (Scan)", onPress: () => scanDocument(docType) },
            { text: "Upload File", onPress: () => pickDocument(docType) },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const handleDelete = async () => {
        const idToDelete = documents[deleteIndex]?.id;
        if (idToDelete) {
            try {
                await deleteRequest(`/auth/document/${idToDelete}`);
                fetchDocuments();
            } catch (e) {
                Alert.alert("Error", "Failed to delete from server.");
            }
        } else {
            setDocuments((prev) => prev.filter((_, i) => i !== deleteIndex));
        }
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
                    contentContainerStyle={documents.length === 0 && styles.emptyList}
                    renderItem={({ item, index }) => (
                        <Pressable
                            onPress={() => handleViewDocument(item.uri, item.mimeType)}
                            onLongPress={() => handleDocumentAction(index, item.type, item.uri, item.mimeType)}
                            style={[styles.docCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                        >
                            {item.mimeType?.startsWith('image/') || item.uri.match(/\.(jpeg|jpg|gif|png|webp)$/i) || item.name?.match(/\.(jpeg|jpg|gif|png|webp)$/i) || !item.name?.match(/\.(pdf|doc|docx|txt|zip)$/i) && item.uri.startsWith('file://') && !item.name ? (
                                <Image source={{ uri: item.uri }} style={styles.docImage} />
                            ) : (
                                <View style={[styles.docImage, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primary + "15" }]}>
                                    <Ionicons name={item.name?.toLowerCase().endsWith('.pdf') ? "document" : "folder"} size={40} color={colors.primary} />
                                    <Text style={{ fontSize: 10, color: colors.primary, marginTop: 4, paddingHorizontal: 8, textAlign: 'center' }} numberOfLines={1}>
                                        {item.name ? (item.name.length > 15 ? item.name.substring(0, 15) + '...' : item.name) : "Document"}
                                    </Text>
                                </View>
                            )}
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
