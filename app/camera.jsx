import { View, Text, Pressable, Image, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { router } from "expo-router";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { useVideoPlayer, VideoView } from "expo-video";
import { Ionicons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { useTheme } from "../context/ThemeContext";
import useCamera from "../hooks/useCamera";
import PrimaryButton from "../components/PrimaryButton";

export default function CameraScreen() {
    const { colors } = useTheme();
    const [camPermission, requestCamPermission] = useCameraPermissions();
    const [micPermission, requestMicPermission] = useMicrophonePermissions();
    const {
        cameraRef, facing, flash, zoom, photo, mode, recording, video,
        setZoom, toggleFacing, toggleFlash, toggleMode,
        takePhoto, startRecording, stopRecording, retake
    } = useCamera();

    const player = useVideoPlayer(video, player => {
        player.loop = true;
        player.play();
    });

    const requestAllPermissions = async () => {
        await requestCamPermission();
        await requestMicPermission();
    };

    if (!camPermission || !micPermission) {
        return (
            <View style={[styles.center, { backgroundColor: colors.bg }]}>
                <Ionicons name="camera-outline" size={48} color={colors.textMuted} />
                <Text style={[styles.permText, { color: colors.textSecondary }]}>Loading camera...</Text>
            </View>
        );
    }

    if (!camPermission.granted || !micPermission.granted) {
        return (
            <View style={[styles.center, { backgroundColor: colors.bg }]}>
                <Ionicons name="camera-outline" size={56} color={colors.textMuted} />
                <Text style={[styles.permTitle, { color: colors.text }]}>Permissions Required</Text>
                <Text style={[styles.permText, { color: colors.textSecondary }]}>
                    TripGuard needs camera and microphone access to record incident evidence.
                </Text>
                <PrimaryButton title="Grant Permissions" onPress={requestAllPermissions} style={{ marginTop: 20, width: 200 }} />
                <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
                    <Text style={{ color: colors.primary, fontWeight: "600" }}>Go Back</Text>
                </Pressable>
            </View>
        );
    }

    if (photo || video) {
        return (
            <View style={[styles.container, { backgroundColor: colors.bg }]}>
                <View style={styles.previewHeader}>
                    <Text style={[styles.previewTitle, { color: colors.text }]}>Evidence Preview</Text>
                </View>

                {photo ? (
                    <Image source={{ uri: photo }} style={styles.preview} />
                ) : (
                    <VideoView
                        player={player}
                        style={styles.preview}
                        allowsFullscreen
                        allowsPictureInPicture
                    />
                )}

                <View style={styles.previewActions}>
                    <PrimaryButton title="Retake" onPress={retake} variant="outline" style={{ flex: 1, marginRight: 8 }} />
                    <PrimaryButton
                        title="Use Media"
                        onPress={() => router.replace({
                            pathname: "/(tabs)/incidents",
                            params: { mediaUri: video || photo, mediaType: video ? "video" : "photo", autoOpenModal: "true" }
                        })}
                        style={{ flex: 1 }}
                    />
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: "#000" }]}>
            <View style={styles.cameraHeader}>
                <Pressable onPress={() => router.back()} style={styles.camBtn}>
                    <Ionicons name="close" size={24} color="#FFF" />
                </Pressable>

                <View style={styles.modeToggle}>
                    <Pressable
                        style={[styles.modeBtn, mode === "picture" && styles.modeBtnActive]}
                        onPress={() => mode !== "picture" && toggleMode()}
                    >
                        <Text style={[styles.modeText, mode === "picture" && styles.modeTextActive]}>PHOTO</Text>
                    </Pressable>
                    <Pressable
                        style={[styles.modeBtn, mode === "video" && styles.modeBtnActive]}
                        onPress={() => mode !== "video" && toggleMode()}
                    >
                        <Text style={[styles.modeText, mode === "video" && styles.modeTextActive]}>VIDEO</Text>
                    </Pressable>
                </View>

                <Pressable onPress={toggleFlash} style={styles.camBtn}>
                    <Ionicons name={flash === "on" ? "flash" : "flash-off"} size={22} color={flash === "on" ? "#FFD700" : "#FFF"} />
                </Pressable>
            </View>

            <CameraView
                ref={cameraRef}
                style={styles.camera}
                facing={facing}
                flash={flash}
                zoom={zoom}
                mode={mode}
                autofocus="on"
            />

            {recording && (
                <View style={styles.recordingIndicator}>
                    <View style={styles.recordingDot} />
                    <Text style={styles.recordingText}>REC</Text>
                </View>
            )}

            <View style={styles.zoomRow}>
                <Ionicons name="remove" size={18} color="#FFF" />
                <Slider
                    style={styles.slider}
                    minimumValue={0}
                    maximumValue={1}
                    value={zoom}
                    onValueChange={setZoom}
                    minimumTrackTintColor={colors.primary}
                    maximumTrackTintColor="#555"
                    thumbTintColor={colors.primary}
                />
                <Ionicons name="add" size={18} color="#FFF" />
            </View>

            <View style={styles.bottomBar}>
                <Pressable onPress={toggleFacing} style={styles.sideBtn}>
                    <Ionicons name="camera-reverse" size={26} color="#FFF" />
                </Pressable>

                <Pressable
                    onPress={mode === "picture" ? takePhoto : (recording ? stopRecording : startRecording)}
                    style={[styles.captureBtn, recording && { borderColor: "#FF3B3B" }]}
                >
                    <View style={[
                        styles.captureInner,
                        mode === "video" && { backgroundColor: "#FF3B3B" },
                        recording && { borderRadius: 8, width: 28, height: 28 }
                    ]} />
                </Pressable>

                <View style={styles.sideBtn} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    center: {
        flex: 1, justifyContent: "center", alignItems: "center", padding: 30,
    },
    permTitle: { fontSize: 20, fontWeight: "700", marginTop: 20 },
    permText: { fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 20 },
    cameraHeader: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", paddingHorizontal: 16, paddingTop: 50, paddingBottom: 12,
        backgroundColor: "rgba(0,0,0,0.5)", position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
    },
    camBtn: {
        width: 40, height: 40, borderRadius: 20,
        alignItems: "center", justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.2)",
    },
    modeToggle: {
        flexDirection: "row",
        backgroundColor: "rgba(0,0,0,0.6)",
        borderRadius: 20,
        padding: 4,
    },
    modeBtn: {
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 16,
    },
    modeBtnActive: {
        backgroundColor: "rgba(255,255,255,0.2)",
    },
    modeText: {
        color: "rgba(255,255,255,0.6)",
        fontSize: 12,
        fontWeight: "700",
    },
    modeTextActive: {
        color: "#FFF",
    },
    camera: { flex: 1 },
    recordingIndicator: {
        position: "absolute",
        top: 110,
        alignSelf: "center",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.6)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    recordingDot: {
        width: 8, height: 8, borderRadius: 4,
        backgroundColor: "#FF3B3B", marginRight: 6,
    },
    recordingText: {
        color: "#FFF", fontSize: 12, fontWeight: "700",
    },
    zoomRow: {
        flexDirection: "row", alignItems: "center",
        paddingHorizontal: 20, paddingVertical: 8,
        backgroundColor: "rgba(0,0,0,0.7)",
    },
    slider: { flex: 1, marginHorizontal: 8 },
    bottomBar: {
        flexDirection: "row", justifyContent: "space-around",
        alignItems: "center", paddingVertical: 24,
        backgroundColor: "rgba(0,0,0,0.7)",
    },
    sideBtn: {
        width: 50, height: 50, borderRadius: 25,
        alignItems: "center", justifyContent: "center",
    },
    captureBtn: {
        width: 72, height: 72, borderRadius: 36,
        borderWidth: 4, borderColor: "#FFF",
        alignItems: "center", justifyContent: "center",
    },
    captureInner: {
        width: 58, height: 58, borderRadius: 29,
        backgroundColor: "#FFF",
    },
    previewHeader: {
        paddingTop: 50, paddingBottom: 16, paddingHorizontal: 20,
    },
    previewTitle: { fontSize: 20, fontWeight: "700" },
    preview: {
        flex: 1, marginHorizontal: 20, borderRadius: 16, overflow: "hidden",
    },
    previewActions: {
        flexDirection: "row", padding: 20,
    },
});
