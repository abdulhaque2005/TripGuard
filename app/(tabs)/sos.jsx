import { View, Text, Pressable, ScrollView, StyleSheet, Alert, Animated, Linking, Vibration, Share, Modal, TextInput } from "react-native";
import { useState, useEffect, useRef } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { getRequest, postRequest, uploadMedia, BASE_DOMAIN } from "../../services/api";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as Location from "expo-location";
import * as FileSystem from "expo-file-system";
import AsyncStorage from "@react-native-async-storage/async-storage";
import useLocation from "../../hooks/useLocation";
import PrimaryButton from "../../components/PrimaryButton";
import ConfirmationModal from "../../components/ConfirmationModal";
import { LinearGradient } from "expo-linear-gradient";

const EMERGENCY_NUMBERS = [
    { id: "police", name: "Police", number: "112", icon: "shield-checkmark", color: "#3B82F6" },
    { id: "ambulance", name: "Ambulance", number: "108", icon: "medkit", color: "#EF4444" },
    { id: "women", name: "Women Helpline", number: "1091", icon: "heart-circle", color: "#EC4899" },
    { id: "tourist", name: "Tourist Police", number: "1363", icon: "compass", color: "#F59E0B" },
];

export default function Emergency() {
    const { colors, isDark } = useTheme();
    const { user, getToken } = useAuth();
    const { location, address, getCurrentLocation } = useLocation();
    const [confirmed, setConfirmed] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [sosData, setSosData] = useState(null);
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const statusOpacity = useRef(new Animated.Value(0)).current;
    const statusSlide = useRef(new Animated.Value(20)).current;

    // Panic Siren State
    const [sirenActive, setSirenActive] = useState(false);
    const strobeAnim = useRef(new Animated.Value(0)).current;

    // Offline ICE Medical Card State
    const [iceModalVisible, setIceModalVisible] = useState(false);
    const [isEditingIce, setIsEditingIce] = useState(false);
    const [iceData, setIceData] = useState({
        bloodGroup: "O+",
        allergies: "None known",
        emergencyContactName: "Primary Guardian",
        emergencyPhone: "+91 9876543210",
        medicalNotes: "No chronic conditions"
    });
    const [iceDraft, setIceDraft] = useState({ ...iceData });

    // Status steps shown during SOS dispatch
    const STATUS_STEPS = [
        { key: "init",     icon: "shield-outline",       label: "Initializing Protocol" },
        { key: "media",    icon: "camera-outline",       label: "Capturing Evidence" },
        { key: "upload",   icon: "cloud-upload-outline",  label: "Uploading Secure Files" },
        { key: "gps",      icon: "navigate-outline",      label: "Locking GPS Location" },
        { key: "contacts", icon: "people-outline",        label: "Gathering Contacts" },
        { key: "dispatch", icon: "radio-outline",         label: "Dispatching Alerts" },
    ];
    const [activeStep, setActiveStep] = useState(0);

    const [camPermission, requestCamPermission] = useCameraPermissions();
    const [micPermission, requestMicPermission] = useMicrophonePermissions();
    const cameraRef = useRef(null);
    const [camMode, setCamMode] = useState("picture");
    const [camFacing, setCamFacing] = useState("back");
    const [cameraMuted, setCameraMuted] = useState(false);
    const cameraReadyRef = useRef(false);
    const cameraReadyWaitersRef = useRef([]);
    const cameraConfigRef = useRef({ facing: "back", mode: "picture" });

    const handleCameraReady = () => {
        cameraReadyRef.current = true;
        const waiters = cameraReadyWaitersRef.current;
        cameraReadyWaitersRef.current = [];
        waiters.forEach((resolve) => resolve());
    };

    const waitForCameraReady = () => {
        if (cameraReadyRef.current) return Promise.resolve();
        return new Promise((resolve, reject) => {
            let timeoutId;
            const onReady = () => {
                clearTimeout(timeoutId);
                resolve();
            };
            timeoutId = setTimeout(() => {
                cameraReadyWaitersRef.current = cameraReadyWaitersRef.current.filter((waiter) => waiter !== onReady);
                reject(new Error("Camera preview did not become ready."));
            }, 2500);
            cameraReadyWaitersRef.current.push(onReady);
        });
    };

    const prepareCamera = async (facing, mode) => {
        if (
            cameraConfigRef.current.facing === facing
            && cameraConfigRef.current.mode === mode
            && cameraReadyRef.current
        ) {
            return;
        }

        cameraReadyRef.current = false;
        const readyPromise = waitForCameraReady();
        cameraConfigRef.current = { facing, mode };
        setCamFacing(facing);
        setCamMode(mode);
        await readyPromise;
    };

    // Load offline ICE Card from AsyncStorage on mount
    useEffect(() => {
        const loadIce = async () => {
            try {
                const stored = await AsyncStorage.getItem("@tripguard_ice_card");
                if (stored) {
                    const parsed = JSON.parse(stored);
                    setIceData(parsed);
                    setIceDraft(parsed);
                } else if (user?.name) {
                    setIceData(prev => ({ ...prev, emergencyContactName: `${user.name}'s Guardian` }));
                    setIceDraft(prev => ({ ...prev, emergencyContactName: `${user.name}'s Guardian` }));
                }
            } catch (e) {
                console.log("Failed to load ICE card:", e);
            }
        };
        loadIce();
    }, [user]);

    // Handle Strobe Animation when Siren is Active
    useEffect(() => {
        let strobeLoop;
        if (sirenActive) {
            strobeLoop = Animated.loop(
                Animated.sequence([
                    Animated.timing(strobeAnim, { toValue: 1, duration: 180, useNativeDriver: false }),
                    Animated.timing(strobeAnim, { toValue: 0, duration: 180, useNativeDriver: false }),
                ])
            );
            strobeLoop.start();
        } else {
            strobeAnim.setValue(0);
        }
        return () => {
            if (strobeLoop) strobeLoop.stop();
        };
    }, [sirenActive]);

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.06, duration: 1000, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
            ])
        ).start();

        if (!camPermission?.granted) requestCamPermission();
        if (!micPermission?.granted) requestMicPermission();
    }, []);

    // Animate status panel in/out
    useEffect(() => {
        if (loading) {
            setActiveStep(0);
            Animated.parallel([
                Animated.timing(statusOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
                Animated.spring(statusSlide, { toValue: 0, useNativeDriver: true, speed: 14 }),
            ]).start();
        } else {
            Animated.timing(statusOpacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() =>
                statusSlide.setValue(20)
            );
        }
    }, [loading]);

    // Advance step indicator when statusText changes
    useEffect(() => {
        if (!statusText) return;
        const map = {
            "Initializing": 0, "Capturing": 1, "Uploading": 2,
            "Fetching": 3, "Gathering": 4, "Dispatching": 5,
        };
        const key = Object.keys(map).find(k => statusText.startsWith(k));
        if (key !== undefined) setActiveStep(map[key]);
    }, [statusText]);

    // ── Direct WhatsApp SOS Dispatch ─────────────────────────
    const handleWhatsAppSOS = async () => {
        let lat = location?.latitude;
        let lon = location?.longitude;
        let addr = address || "";

        if (!lat || !lon) {
            try {
                const fresh = await getCurrentLocation();
                if (fresh) {
                    lat = fresh.latitude;
                    lon = fresh.longitude;
                }
            } catch (e) { }
        }

        const mapUrl = lat && lon ? `https://maps.google.com/?q=${lat},${lon}` : "Location pending";
        const message =
            `🚨 *EMERGENCY SOS ALERT — TripGuard*\n\n` +
            `I need urgent assistance!\n` +
            `📍 *Live GPS Location*: ${mapUrl}\n` +
            `📌 *Address*: ${addr || "Acquiring address..."}\n` +
            `👤 *Sender*: ${user?.name || "TripGuard Traveler"}\n` +
            `⏰ *Time*: ${new Date().toLocaleTimeString()}\n\n` +
            `*Please call emergency services or reach out to me immediately!*`;

        const waUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
        try {
            const canOpen = await Linking.canOpenURL(waUrl);
            if (canOpen) {
                await Linking.openURL(waUrl);
            } else {
                await Share.share({ message });
            }
        } catch (e) {
            Share.share({ message });
        }
    };

    // ── Direct Native SMS SOS Dispatch (Zero Data Fallback) ──
    const handleDirectSMS = async () => {
        let lat = location?.latitude;
        let lon = location?.longitude;
        const mapUrl = lat && lon ? `https://maps.google.com/?q=${lat},${lon}` : "";
        const message = `EMERGENCY SOS: I need urgent help! My live GPS: ${mapUrl} (${address || ""}) - Sent via TripGuard`;
        const smsUrl = `sms:?body=${encodeURIComponent(message)}`;
        try {
            await Linking.openURL(smsUrl);
        } catch (e) {
            Alert.alert("SMS Error", "Could not open messaging app on this device.");
        }
    };

    // ── Panic Siren & Strobe Toggle ─────────────────────────
    const togglePanicSiren = () => {
        if (sirenActive) {
            Vibration.cancel();
            setSirenActive(false);
        } else {
            // Intense vibration pattern: wait 0ms, vibrate 300ms, pause 100ms, vibrate 300ms
            Vibration.vibrate([0, 300, 100, 300, 100, 500], true);
            setSirenActive(true);
        }
    };

    // ── Emergency Call Trigger ──────────────────────────────
    const handleEmergencyCall = (number, name) => {
        Alert.alert(
            `Call ${name}?`,
            `This will immediately place an emergency phone call to ${number}.`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: `Call ${number}`,
                    style: "destructive",
                    onPress: () => Linking.openURL(`tel:${number}`)
                }
            ]
        );
    };

    // ── Save Offline ICE Data ───────────────────────────────
    const handleSaveIce = async () => {
        try {
            await AsyncStorage.setItem("@tripguard_ice_card", JSON.stringify(iceDraft));
            setIceData({ ...iceDraft });
            setIsEditingIce(false);
            Alert.alert("Saved", "Offline Medical & ICE Safety Card updated!");
        } catch (e) {
            Alert.alert("Error", "Could not save offline data.");
        }
    };

    const captureEvidenceFiles = async (onFileCaptured) => {
        let retries = 0;
        while (!cameraRef.current && retries < 8) {
            await new Promise(r => setTimeout(r, 250));
            retries++;
        }

        if (!cameraRef.current) {
            console.log("Camera ref unavailable for media capture.");
            return [];
        }

        const mediaList = [];
        const saveEvidenceFile = (file) => {
            mediaList.push(file);
            onFileCaptured(file);
        };
        const capturePhoto = async (facing, name) => {
            try {
                await prepareCamera(facing, "picture");
                const photo = await cameraRef.current?.takePictureAsync({ quality: 0.3, skipProcessing: true });
                if (photo?.uri) saveEvidenceFile({ uri: photo.uri, type: "image/jpeg", name });
            } catch (err) {
                console.warn(`Could not capture ${name}:`, err.message);
            }
        };

        const captureVideo = async (facing, name) => {
            try {
                await prepareCamera(facing, "video");
                if (typeof cameraRef.current?.recordAsync !== "function") return;
                const video = await cameraRef.current.recordAsync({ maxDuration: 5, codec: "avc1" });
                if (video?.uri) saveEvidenceFile({ uri: video.uri, type: "video/mp4", name });
            } catch (err) {
                console.warn(`Could not capture ${name}:`, err.message);
            }
        };

        await capturePhoto("back", "sos_back.jpg");
        await capturePhoto("front", "sos_front.jpg");
        await captureVideo("back", "sos_video_back.mp4");
        await captureVideo("front", "sos_video_front.mp4");
        return mediaList;
    };

    // 2. Upload captured evidence to server
    const uploadEvidenceFiles = async (files) => {
        if (!files || files.length === 0) return { urls: [], total: 0, failed: 0, errors: [] };
        const errors = [];
        let tokenStr = "";
        try {
            if (getToken) {
                tokenStr = await getToken();
            }
        } catch (err) {
            console.warn("Could not retrieve auth token for evidence upload:", err.message);
            errors.push(`Could not get upload authorization: ${err.message}`);
        }

        const uploadPromises = files.map(file => {
            const formData = new FormData();
            const filename = file.name || (file.uri.split('/').pop() || "media.jpg");
            formData.append("media", {
                uri: file.uri,
                name: filename,
                type: file.type || "image/jpeg",
            });

            return fetch(`${BASE_DOMAIN}/api/incidents/upload`, {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    ...(tokenStr ? { Authorization: `Bearer ${tokenStr}` } : {})
                },
                body: formData
            }).then(async (res) => {
                const responseText = await res.text();
                let data = null;
                try {
                    data = responseText ? JSON.parse(responseText) : null;
                } catch (err) {
                    console.warn(`Evidence upload returned an invalid response for ${filename}.`);
                }
                if (!res.ok) {
                    const message = data?.message || `Upload failed with status ${res.status}.`;
                    console.warn(`Evidence upload failed for ${filename}:`, message);
                    errors.push(`${filename}: ${message}`);
                    return null;
                }
                if (!data) {
                    errors.push(`${filename}: The server returned an invalid upload response.`);
                    return null;
                }
                return data;
            }).catch(err => {
                console.log("File system upload error:", err.message || err);
                errors.push(`${filename}: ${err.message || "Network error during upload."}`);
                return null;
            });
        });

        const results = await Promise.allSettled(uploadPromises);
        const urls = results.map((res, index) => {
            if (res.status === "fulfilled" && res.value) {
                const url = res.value?.url || res.value?.mediaUrl || res.value?.media;
                if (!url) {
                    errors.push(`${files[index].name || "Evidence file"}: The server did not return a media URL.`);
                    return null;
                }
                return url.startsWith("http") ? url : `${BASE_DOMAIN}${url}`;
            }
            return null;
        }).filter(Boolean);
        return { urls, total: files.length, failed: files.length - urls.length, errors };
    };

    const isDispatching = useRef(false);

    // 3. Main SOS Trigger Function
    const triggerSOS = async () => {
        if (loading || isDispatching.current) return;
        isDispatching.current = true;

        setShowConfirm(false);
        setLoading(true);
        setStatusText("Initializing Emergency Protocol...");

        try {
            // Ask for camera and microphone independently so missing audio permission
            // does not prevent photo evidence from being captured.
            const cameraGranted = camPermission?.granted || (await requestCamPermission())?.granted;
            const microphoneGranted = cameraGranted
                && (micPermission?.granted || (await requestMicPermission())?.granted);
            setCameraMuted(!microphoneGranted);

            setStatusText("Preparing location, contacts and evidence...");
            const locationTask = async () => {
                let realLat = location?.latitude;
                let realLng = location?.longitude;
                let realAddressStr = address;

                try {
                    const { status } = await Location.requestForegroundPermissionsAsync();
                    if (status === "granted") {
                        let timeoutId;
                        try {
                            const currentPosition = await Promise.race([
                                Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
                                new Promise((_, reject) => {
                                    timeoutId = setTimeout(() => reject(new Error("GPS refresh timed out.")), 8000);
                                }),
                            ]);
                            realLat = currentPosition.coords.latitude;
                            realLng = currentPosition.coords.longitude;
                        } finally {
                            if (timeoutId) clearTimeout(timeoutId);
                        }
                    }
                } catch (err) {
                    console.warn("GPS location refresh failed:", err.message);
                }

                if (realLat == null || realLng == null) {
                    const { status } = await Location.requestForegroundPermissionsAsync();
                    if (status === "granted") {
                        const currentPos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                        realLat = currentPos.coords.latitude;
                        realLng = currentPos.coords.longitude;
                    }
                }

                if (realLat == null || realLng == null) {
                    throw new Error("Real GPS location could not be acquired. Turn on Location/GPS and try again.");
                }

                if (!realAddressStr) {
                    realAddressStr = `${realLat.toFixed(5)}, ${realLng.toFixed(5)}`;
                }

                return { realLat, realLng, realAddressStr };
            };

            const contactsTask = async () => {
                let activeTrip = null;
                let savedContacts = [];
                const [tripsResult, savedContactsResult] = await Promise.allSettled([
                    getRequest("/trips"),
                    getRequest("/contacts"),
                ]);

                if (tripsResult.status === "fulfilled") {
                    const trips = tripsResult.value;
                    if (Array.isArray(trips)) {
                        activeTrip = trips.find((trip) => trip.status === "active") || null;
                    }
                } else {
                    console.warn("Could not load active trip contacts:", tripsResult.reason?.message);
                }

                if (savedContactsResult.status === "fulfilled" && Array.isArray(savedContactsResult.value)) {
                    savedContacts = savedContactsResult.value;
                } else if (savedContactsResult.status === "rejected") {
                    console.warn("Could not load saved emergency contacts:", savedContactsResult.reason?.message);
                }

                const tripContacts = activeTrip?.trustedPersons || [];
                const normalizePhone = (phone) => (phone || "").replace(/\D/g, "");
                const contacts = tripContacts.length > 0
                    ? tripContacts.map((tripContact) => {
                        const tripPhone = normalizePhone(tripContact.phone);
                        const savedMatch = savedContacts.find((savedContact) => {
                            const savedPhone = normalizePhone(savedContact.phone);
                            return (tripPhone && tripPhone === savedPhone)
                                || (tripContact.email && savedContact.email
                                    && tripContact.email.toLowerCase() === savedContact.email.toLowerCase());
                        });
                        return {
                            ...savedMatch,
                            ...tripContact,
                            email: tripContact.email || savedMatch?.email || "",
                        };
                    })
                    : savedContacts;
                return { activeTrip, contacts };
            };

            const evidenceTask = async () => {
                if (!cameraGranted) {
                    return { urls: [], total: 0, failed: 0, errors: ["Camera permission was not granted; evidence was not captured."] };
                }
                try {
                    setStatusText("Capturing and uploading evidence...");
                    const uploadTasks = [];
                    const files = await captureEvidenceFiles((file) => {
                        setStatusText("Uploading evidence to Cloudinary...");
                        uploadTasks.push(uploadEvidenceFiles([file]));
                    });
                    const expected = 4;
                    if (files.length === 0) {
                        return { urls: [], total: expected, failed: expected, errors: ["No evidence files could be captured."] };
                    }
                    const uploadResults = await Promise.all(uploadTasks);
                    const uploadedUrls = uploadResults.flatMap((result) => result.urls);
                    const uploadFailures = uploadResults.reduce((total, result) => total + result.failed, 0);
                    const uploadErrors = uploadResults.flatMap((result) => result.errors);
                    const captureFailures = expected - files.length;
                    return {
                        urls: uploadedUrls,
                        total: expected,
                        failed: uploadFailures + captureFailures,
                        errors: captureFailures > 0
                            ? [...uploadErrors, `${captureFailures} evidence file(s) could not be captured.`]
                            : uploadErrors,
                    };
                } catch (err) {
                    console.error("SOS evidence capture/upload failed:", err);
                    return {
                        urls: [],
                        total: 4,
                        failed: 4,
                        errors: [err.message || "Evidence capture or upload failed."],
                    };
                }
            };

            const evidencePromise = evidenceTask();
            const [gpsResult, contactsResult] = await Promise.allSettled([
                locationTask(),
                contactsTask(),
            ]);
            if (gpsResult.status === "rejected") throw gpsResult.reason;
            const gps = gpsResult.value;
            const contactData = contactsResult.status === "fulfilled"
                ? contactsResult.value
                : { activeTrip: null, contacts: [] };
            if (contactsResult.status === "rejected") {
                console.warn("Emergency contact lookup failed:", contactsResult.reason);
            }
            const { realLat, realLng, realAddressStr } = gps;
            const { activeTrip, contacts } = contactData;

            // Dispatch the location alert before waiting for media uploads.
            const sosPayload = {
                tripId: activeTrip?._id || "",
                latitude: realLat,
                longitude: realLng,
                address: realAddressStr,
                incidentEvidence: [],
                deliveryPhase: "alert",
                contacts: contacts
            };

            let alertResponse = null;
            let alertError = null;
            setStatusText("Dispatching location alerts...");
            try {
                alertResponse = await postRequest("/sos", sosPayload);
            } catch (err) {
                alertError = err;
                console.error("SOS location alert failed:", err);
            }

            if (alertResponse?.success) {
                const names = contacts.map(c => c.name).filter(Boolean).join(", ");
                setSosData({
                    time: new Date().toLocaleTimeString(),
                    trip: activeTrip ? activeTrip.title : "Standalone Emergency Alert",
                    contactCount: contacts.length || 1,
                    contactNames: names || "Emergency Contacts / Admin",
                    address: realAddressStr,
                    evidenceCount: 0,
                    evidenceFailed: 0,
                    evidencePending: true,
                    deliveryMessage: [alertResponse.message, ...(alertResponse.warnings || [])].filter(Boolean).join(" ")
                });
                setConfirmed(true);
                setLoading(false);
            }

            setStatusText(alertResponse?.success
                ? "Location alert sent. Uploading evidence for its follow-up email..."
                : "Location alert not confirmed. Finishing evidence upload...");

            const evidenceResult = await Promise.allSettled([evidencePromise]);
            const evidence = evidenceResult[0].status === "fulfilled"
                ? evidenceResult[0].value
                : {
                    urls: [],
                    total: 4,
                    failed: 4,
                    errors: ["Evidence capture or upload failed."],
                };
            if (evidenceResult[0].status === "rejected") {
                console.error("SOS evidence task failed:", evidenceResult[0].reason);
            }

            const evidenceUrls = evidence.urls;
            let evidenceResponse = null;
            let evidenceError = null;
            if (evidenceUrls.length > 0) {
                setStatusText("Sending the evidence follow-up email...");
                try {
                    evidenceResponse = await postRequest("/sos", {
                        ...sosPayload,
                        deliveryPhase: "evidence",
                        incidentEvidence: evidenceUrls,
                    });
                } catch (err) {
                    evidenceError = err;
                    console.error("SOS evidence email failed:", err);
                }
            }

            const warnings = [
                ...(alertResponse?.failedCount > 0 ? [alertResponse.message] : []),
                ...(alertResponse?.warnings || []),
                ...(evidence.failed > 0 ? [`${evidenceUrls.length} of ${evidence.total} evidence files uploaded.`] : []),
                ...(evidence.errors || []),
                ...(evidenceResponse?.failedCount > 0 ? [evidenceResponse.message] : []),
                ...(evidenceResponse?.warnings || []),
                ...(evidenceError ? [evidenceError.message || "Evidence follow-up email failed."] : []),
                ...(evidenceError?.warnings || []),
            ];

            if (alertResponse?.success) {
                const deliveryMessage = [
                    alertResponse.message,
                    ...(alertResponse.warnings || []),
                    evidenceResponse?.message,
                    ...(evidenceResponse?.warnings || []),
                    ...(evidenceError ? [evidenceError.message || "Evidence follow-up email failed."] : []),
                ].filter(Boolean).join(" ");
                setSosData((current) => current ? {
                    ...current,
                    evidenceCount: evidenceUrls.length,
                    evidenceFailed: evidence.failed,
                    evidencePending: false,
                    deliveryMessage,
                } : current);
                if (warnings.length > 0) {
                    Alert.alert("SOS delivery warning", warnings.join("\n"));
                }
            } else {
                const alertFailure = alertError || alertResponse;
                const alertMessage = alertFailure?.message || "The location alert could not be confirmed.";
                Alert.alert(
                    "SOS not confirmed",
                    [alertMessage, ...(alertFailure?.warnings || []), ...warnings].filter(Boolean).join("\n")
                );
            }
        } catch (err) {
            console.error("SOS Error:", err);
            const errorMessage = [err.message, ...(err.warnings || [])].filter(Boolean).join("\n");
            Alert.alert("SOS not confirmed", errorMessage || "The SOS request could not be confirmed. Check your connection and try again.");
        } finally {
            setLoading(false);
            setStatusText("");
            isDispatching.current = false;
        }
    };

    const renderSuccessScreen = () => (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.resultScroll, { paddingBottom: 150 }]}>
            <View style={[styles.successCircle, { backgroundColor: colors.error, shadowColor: colors.error, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 15, elevation: 10 }]}>
                <Ionicons name="alert" size={50} color="#FFF" />
            </View>
            <Text style={[styles.sosActivated, { color: colors.error }]}>SOS DISPATCHED</Text>
            <Text style={[styles.sosSubtext, { color: colors.textSecondary }]}>
                {sosData.deliveryMessage}
            </Text>

            <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border, elevation: 4, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 10 }]}>
                <InfoRow icon="location" label="Real Address" value={sosData.address} color={colors} />
                <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                <InfoRow icon="time" label="Time" value={sosData.time} color={colors} />
                <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                <InfoRow icon="airplane" label="Trip" value={sosData.trip} color={colors} />
                <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                <InfoRow icon="people" label="Contacts Notified" value={`${sosData.contactCount} person(s)`} color={colors} />
                <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                <InfoRow icon="person" label="Names" value={sosData.contactNames} color={colors} />
                <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                <InfoRow icon="notifications" label="Delivery" value={`${sosData.deliveryMessage}${sosData.evidenceFailed > 0 ? ` ${sosData.evidenceCount} evidence file(s) uploaded; some failed.` : ""}`} color={colors} />
                <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                <InfoRow
                    icon="camera"
                    label="Media Uploaded"
                    value={sosData.evidencePending ? "Uploading; follow-up email will be sent" : `${sosData.evidenceCount} File(s)`}
                    color={colors}
                />
            </View>

            <View style={{ flexDirection: "row", gap: 10, marginTop: 30, width: "100%" }}>
                <PrimaryButton
                    title="Back to Home"
                    variant="outline"
                    onPress={() => {
                        setConfirmed(false);
                        setSosData(null);
                        router.replace("/(tabs)");
                    }}
                    disabled={sosData.evidencePending}
                    style={{ flex: 1 }}
                />
                <PrimaryButton
                    title="New SOS"
                    variant="danger"
                    onPress={() => {
                        setConfirmed(false);
                        setSosData(null);
                    }}
                    disabled={sosData.evidencePending}
                    style={{ flex: 1 }}
                />
            </View>
        </ScrollView>
    );

    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
                {confirmed && sosData ? (
                    renderSuccessScreen()
                ) : (
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.sosScrollContent}
                    >
                        {/* Top Header */}
                        <View style={styles.sosTopHeader}>
                            <View>
                                <Text style={[styles.headerTitle, { color: colors.text, fontSize: 24, fontWeight: "900" }]}>
                                    Immediate Help
                                </Text>
                                <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>
                                    High-Priority Emergency Response
                                </Text>
                            </View>
                            <View style={[
                                styles.statusPill,
                                {
                                    backgroundColor: loading ? "rgba(239, 68, 68, 0.12)" : "rgba(16, 185, 129, 0.12)",
                                    borderColor: loading ? "rgba(239, 68, 68, 0.3)" : "rgba(16, 185, 129, 0.3)"
                                }
                            ]}>
                                <View style={[styles.statusDot, { backgroundColor: loading ? "#EF4444" : "#10B981" }]} />
                                <Text style={[styles.statusPillText, { color: loading ? "#EF4444" : "#10B981" }]}>
                                    {loading ? "DISPATCHING" : "STANDBY"}
                                </Text>
                            </View>
                        </View>

                        {/* Hero Card with Concentric Ring SOS Button */}
                        <View style={[
                            styles.sosHeroCard,
                            {
                                backgroundColor: isDark ? "rgba(28, 28, 32, 0.85)" : "#FFFFFF",
                                borderColor: colors.border,
                                shadowColor: "#EF4444",
                                shadowOpacity: isDark ? 0.25 : 0.08,
                                shadowRadius: 20,
                                shadowOffset: { width: 0, height: 6 },
                                elevation: 4,
                            }
                        ]}>
                            <View style={styles.heroBadge}>
                                <Ionicons name="shield-checkmark" size={13} color="#EF4444" />
                                <Text style={styles.heroBadgeText}>ONE-TAP DISPATCH</Text>
                            </View>

                            <Text style={[styles.heroTitle, { color: colors.text }]}>Emergency Alert</Text>
                            <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
                                Tap or hold below to dispatch live GPS & situational evidence to authorities and trusted contacts.
                            </Text>

                            {/* Concentric Pulse Ring + SOS Button */}
                            <View style={styles.sosRingOuter}>
                                <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                                    <Pressable
                                        onLongPress={() => setShowConfirm(true)}
                                        onPress={() => setShowConfirm(true)}
                                        disabled={loading}
                                        style={({ pressed }) => [
                                            styles.sosPressable,
                                            { transform: [{ scale: pressed ? 0.94 : 1 }] }
                                        ]}
                                    >
                                        <LinearGradient
                                            colors={loading ? ["#DC2626", "#991B1B"] : ["#FF4B2B", "#FF416C"]}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                            style={styles.sosGradientCircle}
                                        >
                                            {loading ? (
                                                <View style={{ alignItems: "center" }}>
                                                    <Ionicons name="radio" size={42} color="#FFF" />
                                                    <Text style={[styles.sosButtonText, { fontSize: 16, letterSpacing: 2.5, marginTop: 8 }]}>
                                                        SENDING
                                                    </Text>
                                                </View>
                                            ) : (
                                                <>
                                                    <Ionicons name="power" size={40} color="#FFF" style={{ marginBottom: 2 }} />
                                                    <Text style={[styles.sosButtonText, { fontSize: 40, letterSpacing: 4 }]}>SOS</Text>
                                                    <Text style={styles.sosTapHint}>TAP OR HOLD</Text>
                                                </>
                                            )}
                                        </LinearGradient>
                                    </Pressable>
                                </Animated.View>
                            </View>
                        </View>

                        {/* Live Dispatching Stepper (visible while loading) */}
                        {loading ? (
                            <Animated.View
                                style={[
                                    styles.dispatchCard,
                                    {
                                        backgroundColor: isDark ? "rgba(28, 28, 32, 0.9)" : "#FFFFFF",
                                        borderColor: colors.border,
                                        opacity: statusOpacity,
                                        transform: [{ translateY: statusSlide }],
                                    }
                                ]}
                            >
                                <Text style={[styles.dispatchCardTitle, { color: colors.text }]}>Live Dispatch Progress</Text>
                                {STATUS_STEPS.map((step, idx) => {
                                    const isDone = idx < activeStep;
                                    const isCurrent = idx === activeStep;
                                    return (
                                        <View key={step.key} style={styles.stepRow}>
                                            <View style={[
                                                styles.stepIconWrap,
                                                {
                                                    backgroundColor: isDone
                                                        ? "rgba(16, 185, 129, 0.15)"
                                                        : isCurrent
                                                            ? "rgba(239, 68, 68, 0.15)"
                                                            : (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)")
                                                }
                                            ]}>
                                                <Ionicons
                                                    name={isDone ? "checkmark-circle" : step.icon}
                                                    size={18}
                                                    color={isDone ? "#10B981" : isCurrent ? "#EF4444" : colors.textMuted}
                                                />
                                            </View>
                                            <Text style={[
                                                styles.stepLabel,
                                                {
                                                    color: isDone || isCurrent ? colors.text : colors.textMuted,
                                                    fontWeight: isCurrent ? "700" : "500",
                                                }
                                            ]}>
                                                {step.label}
                                            </Text>
                                            <Text style={[
                                                styles.stepState,
                                                { color: isDone ? "#10B981" : isCurrent ? "#EF4444" : colors.textMuted }
                                            ]}>
                                                {isDone ? "Done" : isCurrent ? "Active..." : "Pending"}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </Animated.View>
                        ) : null}

                        {/* ── Direct Offline Actions (WhatsApp & Native SMS) ── */}
                        <Text style={[styles.sectionHeading, { color: colors.text }]}>Direct Channels</Text>
                        <View style={styles.directChannelsRow}>
                            <Pressable
                                onPress={handleWhatsAppSOS}
                                style={({ pressed }) => [
                                    styles.channelCard,
                                    {
                                        backgroundColor: isDark ? "rgba(37, 211, 102, 0.12)" : "#E8F8EE",
                                        borderColor: "#25D36640",
                                        transform: [{ scale: pressed ? 0.97 : 1 }],
                                    }
                                ]}
                            >
                                <View style={[styles.channelIconBox, { backgroundColor: "#25D366" }]}>
                                    <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.channelTitle, { color: "#25D366" }]}>WhatsApp SOS</Text>
                                    <Text style={[styles.channelSub, { color: colors.textSecondary }]}>
                                        1-Tap live GPS map link
                                    </Text>
                                </View>
                                <Ionicons name="arrow-forward" size={16} color="#25D366" />
                            </Pressable>

                            <Pressable
                                onPress={handleDirectSMS}
                                style={({ pressed }) => [
                                    styles.channelCard,
                                    {
                                        backgroundColor: isDark ? "rgba(59, 130, 246, 0.12)" : "#EEF5FF",
                                        borderColor: "#3B82F640",
                                        transform: [{ scale: pressed ? 0.97 : 1 }],
                                    }
                                ]}
                            >
                                <View style={[styles.channelIconBox, { backgroundColor: "#3B82F6" }]}>
                                    <Ionicons name="chatbubble-ellipses" size={20} color="#FFF" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.channelTitle, { color: "#3B82F6" }]}>Native SMS SOS</Text>
                                    <Text style={[styles.channelSub, { color: colors.textSecondary }]}>
                                        Works with zero internet
                                    </Text>
                                </View>
                                <Ionicons name="arrow-forward" size={16} color="#3B82F6" />
                            </Pressable>
                        </View>

                        {/* ── Safety Utilities (Siren & Offline Medical Card) ── */}
                        <Text style={[styles.sectionHeading, { color: colors.text, marginTop: 22 }]}>Safety Tools</Text>
                        <View style={styles.utilityRow}>
                            <Pressable
                                onPress={togglePanicSiren}
                                style={({ pressed }) => [
                                    styles.utilityCard,
                                    {
                                        backgroundColor: sirenActive ? "#DC2626" : (isDark ? "rgba(239, 68, 68, 0.1)" : "#FEF2F2"),
                                        borderColor: "#EF444450",
                                        transform: [{ scale: pressed ? 0.96 : 1 }],
                                    }
                                ]}
                            >
                                <Ionicons
                                    name={sirenActive ? "megaphone" : "megaphone-outline"}
                                    size={24}
                                    color={sirenActive ? "#FFF" : "#EF4444"}
                                />
                                <Text style={[styles.utilityTitle, { color: sirenActive ? "#FFF" : colors.text }]}>
                                    {sirenActive ? "Siren ACTIVE" : "Panic Siren"}
                                </Text>
                                <Text style={[styles.utilitySub, { color: sirenActive ? "rgba(255,255,255,0.8)" : colors.textMuted }]}>
                                    Loud strobe alarm
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => setIceModalVisible(true)}
                                style={({ pressed }) => [
                                    styles.utilityCard,
                                    {
                                        backgroundColor: isDark ? "rgba(16, 185, 129, 0.1)" : "#F0FDF4",
                                        borderColor: "#10B98150",
                                        transform: [{ scale: pressed ? 0.96 : 1 }],
                                    }
                                ]}
                            >
                                <Ionicons name="medical" size={24} color="#10B981" />
                                <Text style={[styles.utilityTitle, { color: colors.text }]}>Medical ID (ICE)</Text>
                                <Text style={[styles.utilitySub, { color: colors.textMuted }]}>
                                    Blood, allergies, notes
                                </Text>
                            </Pressable>
                        </View>

                        {/* ── Official Emergency Hotlines (Speed Dial) ── */}
                        <Text style={[styles.sectionHeading, { color: colors.text, marginTop: 22 }]}>
                            Emergency Hotlines
                        </Text>
                        <View style={styles.hotlinesGrid}>
                            {EMERGENCY_NUMBERS.map((item) => (
                                <Pressable
                                    key={item.id}
                                    onPress={() => handleEmergencyCall(item.number, item.name)}
                                    style={({ pressed }) => [
                                        styles.hotlinePill,
                                        {
                                            backgroundColor: colors.card,
                                            borderColor: colors.border,
                                            transform: [{ scale: pressed ? 0.96 : 1 }],
                                        }
                                    ]}
                                >
                                    <View style={[styles.hotlineIconBox, { backgroundColor: item.color + "18" }]}>
                                        <Ionicons name={item.icon} size={18} color={item.color} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.hotlineName, { color: colors.text }]}>{item.name}</Text>
                                        <Text style={[styles.hotlineNumber, { color: item.color }]}>{item.number}</Text>
                                    </View>
                                    <View style={[styles.callPill, { backgroundColor: item.color + "15" }]}>
                                        <Ionicons name="call" size={13} color={item.color} />
                                    </View>
                                </Pressable>
                            ))}
                        </View>

                        <Text style={[styles.safetyNote, { color: colors.textMuted, marginTop: 24 }]}>
                            TripGuard is certified for instant situational dispatch. Use emergency tools responsibly.
                        </Text>
                    </ScrollView>
                )}

                {/* ── Panic Siren Fullscreen Strobe Modal ── */}
                <Modal visible={sirenActive} transparent={false} animationType="fade">
                    <Animated.View style={[
                        styles.sirenModalContainer,
                        {
                            backgroundColor: strobeAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ["#000000", "#DC2626"]
                            })
                        }
                    ]}>
                        <SafeAreaView style={styles.sirenInner}>
                            <View style={styles.sirenIconWrap}>
                                <Ionicons name="warning" size={80} color="#FFF" />
                            </View>
                            <Text style={styles.sirenMainText}>🚨 PANIC SIREN ACTIVE 🚨</Text>
                            <Text style={styles.sirenSubText}>
                                Visual strobe alert and high-frequency pulse running to deter threats and attract immediate attention.
                            </Text>

                            <Pressable
                                onPress={togglePanicSiren}
                                style={({ pressed }) => [
                                    styles.stopSirenBtn,
                                    pressed && { opacity: 0.85 }
                                ]}
                            >
                                <Ionicons name="close-circle" size={24} color="#DC2626" />
                                <Text style={styles.stopSirenBtnText}>STOP PANIC SIREN</Text>
                            </Pressable>
                        </SafeAreaView>
                    </Animated.View>
                </Modal>

                {/* ── Offline Medical & ICE Card Modal ── */}
                <Modal visible={iceModalVisible} transparent animationType="slide">
                    <View style={styles.modalBackdrop}>
                        <View style={[styles.iceModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={styles.iceModalHeader}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                    <View style={styles.iceRedShield}>
                                        <Ionicons name="medical" size={18} color="#FFF" />
                                    </View>
                                    <View>
                                        <Text style={[styles.iceHeaderTitle, { color: colors.text }]}>Medical ID (ICE)</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>Offline Emergency Card</Text>
                                    </View>
                                </View>
                                <Pressable
                                    onPress={() => { setIceModalVisible(false); setIsEditingIce(false); }}
                                    style={styles.iceCloseBtn}
                                >
                                    <Ionicons name="close" size={20} color={colors.textSecondary} />
                                </Pressable>
                            </View>

                            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
                                {isEditingIce ? (
                                    <View style={{ gap: 12, paddingVertical: 10 }}>
                                        <Text style={[styles.iceInputLabel, { color: colors.textSecondary }]}>Blood Group</Text>
                                        <TextInput
                                            value={iceDraft.bloodGroup}
                                            onChangeText={(v) => setIceDraft({ ...iceDraft, bloodGroup: v })}
                                            placeholder="e.g. O+, B+, A-"
                                            placeholderTextColor={colors.textMuted}
                                            style={[styles.iceTextInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                        />

                                        <Text style={[styles.iceInputLabel, { color: colors.textSecondary }]}>Allergies / Conditions</Text>
                                        <TextInput
                                            value={iceDraft.allergies}
                                            onChangeText={(v) => setIceDraft({ ...iceDraft, allergies: v })}
                                            placeholder="e.g. Penicillin, Asthma, Diabetic"
                                            placeholderTextColor={colors.textMuted}
                                            style={[styles.iceTextInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                        />

                                        <Text style={[styles.iceInputLabel, { color: colors.textSecondary }]}>Emergency Contact Name</Text>
                                        <TextInput
                                            value={iceDraft.emergencyContactName}
                                            onChangeText={(v) => setIceDraft({ ...iceDraft, emergencyContactName: v })}
                                            placeholder="Guardian Name"
                                            placeholderTextColor={colors.textMuted}
                                            style={[styles.iceTextInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                        />

                                        <Text style={[styles.iceInputLabel, { color: colors.textSecondary }]}>Emergency Phone Number</Text>
                                        <TextInput
                                            value={iceDraft.emergencyPhone}
                                            onChangeText={(v) => setIceDraft({ ...iceDraft, emergencyPhone: v })}
                                            placeholder="+91 ..."
                                            keyboardType="phone-pad"
                                            placeholderTextColor={colors.textMuted}
                                            style={[styles.iceTextInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                        />

                                        <Text style={[styles.iceInputLabel, { color: colors.textSecondary }]}>Medical Notes</Text>
                                        <TextInput
                                            value={iceDraft.medicalNotes}
                                            onChangeText={(v) => setIceDraft({ ...iceDraft, medicalNotes: v })}
                                            placeholder="Policy # or special instructions"
                                            placeholderTextColor={colors.textMuted}
                                            style={[styles.iceTextInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                        />
                                    </View>
                                ) : (
                                    <View style={{ gap: 14, paddingVertical: 10 }}>
                                        {/* Blood Group Badge Card */}
                                        <View style={[styles.iceBloodCard, { backgroundColor: isDark ? "rgba(239, 68, 68, 0.12)" : "#FEF2F2" }]}>
                                            <View>
                                                <Text style={styles.iceBloodLabel}>BLOOD GROUP</Text>
                                                <Text style={styles.iceBloodValue}>{iceData.bloodGroup || "Not Set"}</Text>
                                            </View>
                                            <View style={styles.iceBloodIcon}>
                                                <Ionicons name="water" size={26} color="#EF4444" />
                                            </View>
                                        </View>

                                        {/* Medical Details */}
                                        <View style={[styles.iceDetailBox, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F9FAFB", borderColor: colors.border }]}>
                                            <Text style={[styles.iceFieldLabel, { color: colors.textMuted }]}>ALLERGIES & MEDICATIONS</Text>
                                            <Text style={[styles.iceFieldValue, { color: colors.text }]}>{iceData.allergies || "None"}</Text>
                                        </View>

                                        <View style={[styles.iceDetailBox, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F9FAFB", borderColor: colors.border }]}>
                                            <Text style={[styles.iceFieldLabel, { color: colors.textMuted }]}>EMERGENCY GUARDIAN</Text>
                                            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                                                <View>
                                                    <Text style={[styles.iceFieldValue, { color: colors.text }]}>{iceData.emergencyContactName || "Guardian"}</Text>
                                                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>{iceData.emergencyPhone || "No phone set"}</Text>
                                                </View>
                                                {iceData.emergencyPhone ? (
                                                    <Pressable
                                                        onPress={() => Linking.openURL(`tel:${iceData.emergencyPhone}`)}
                                                        style={styles.iceCallBtn}
                                                    >
                                                        <Ionicons name="call" size={14} color="#FFF" />
                                                        <Text style={styles.iceCallBtnText}>Call</Text>
                                                    </Pressable>
                                                ) : null}
                                            </View>
                                        </View>

                                        <View style={[styles.iceDetailBox, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F9FAFB", borderColor: colors.border }]}>
                                            <Text style={[styles.iceFieldLabel, { color: colors.textMuted }]}>NOTES & INSTRUCTIONS</Text>
                                            <Text style={[styles.iceFieldValue, { color: colors.text }]}>{iceData.medicalNotes || "None"}</Text>
                                        </View>
                                    </View>
                                )}
                            </ScrollView>

                            {/* Modal Actions */}
                            <View style={styles.iceModalActions}>
                                {isEditingIce ? (
                                    <>
                                        <PrimaryButton
                                            title="Cancel"
                                            variant="outline"
                                            onPress={() => { setIceDraft({ ...iceData }); setIsEditingIce(false); }}
                                            style={{ flex: 1 }}
                                        />
                                        <PrimaryButton
                                            title="Save Card"
                                            onPress={handleSaveIce}
                                            style={{ flex: 1 }}
                                        />
                                    </>
                                ) : (
                                    <PrimaryButton
                                        title="Edit Medical Details"
                                        variant="outline"
                                        onPress={() => { setIceDraft({ ...iceData }); setIsEditingIce(true); }}
                                        style={{ width: "100%" }}
                                    />
                                )}
                            </View>
                        </View>
                    </View>
                </Modal>

                <ConfirmationModal
                    visible={showConfirm}
                    title="Emergency SOS"
                    message="Are you sure you need emergency assistance? This will activate the SOS protocol."
                    onConfirm={triggerSOS}
                    onCancel={() => setShowConfirm(false)}
                    confirmText="Confirm SOS"
                    cancelText="Cancel"
                    danger
                />

                {/* Completely invisible CameraView offscreen for background media capture - guarded by permission */}
                {camPermission?.granted && (
                    <CameraView
                        key={`${camFacing}-${camMode}`}
                        ref={cameraRef}
                        style={{ position: 'absolute', width: 1, height: 1, top: -500, left: -500, opacity: 0.001, zIndex: -999 }}
                        mode={camMode}
                        facing={camFacing}
                        mute={cameraMuted}
                        videoQuality="480p"
                        videoBitrate={1500000}
                        onCameraReady={handleCameraReady}
                    />
                )}
            </SafeAreaView>
        </View>
    );
}

function InfoRow({ icon, label, value, color, valueColor }) {
    return (
        <View style={styles.infoRow}>
            <Ionicons name={icon} size={18} color={color.primary} />
            <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, { color: color.textMuted }]}>{label}</Text>
                <Text style={[styles.infoValue, { color: valueColor || color.text }]}>{value}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    headerTitle: { fontSize: 18, fontWeight: "700" },
    sosButtonText: { color: "#FFF", fontSize: 28, fontWeight: "900", marginTop: 4, letterSpacing: 2 },
    safetyNote: { fontSize: 12, textAlign: "center", lineHeight: 18, paddingHorizontal: 20 },
    resultScroll: { padding: 24, paddingBottom: 40, alignItems: "center" },
    successCircle: {
        width: 100, height: 100, borderRadius: 50,
        alignItems: "center", justifyContent: "center", marginBottom: 20, marginTop: 20,
    },
    sosActivated: { fontSize: 26, fontWeight: "900", letterSpacing: 2 },
    sosSubtext: { fontSize: 14, textAlign: "center", marginTop: 8, marginBottom: 24 },
    infoCard: {
        width: "100%", borderRadius: 18, padding: 20, borderWidth: 1,
    },
    infoRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
    infoContent: { marginLeft: 14, flex: 1 },
    infoLabel: { fontSize: 12, fontWeight: "600" },
    infoValue: { fontSize: 15, fontWeight: "600", marginTop: 2 },
    infoDivider: { height: 1 },
    sosScrollContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 110 },
    sosTopHeader: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", marginBottom: 18,
    },
    statusPill: {
        flexDirection: "row", alignItems: "center", gap: 6,
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 20, borderWidth: 1,
    },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusPillText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
    sosHeroCard: {
        borderRadius: 28, borderWidth: 1, paddingVertical: 26,
        paddingHorizontal: 20, alignItems: "center", marginBottom: 16,
    },
    heroBadge: {
        flexDirection: "row", alignItems: "center", gap: 6,
        backgroundColor: "rgba(239, 68, 68, 0.12)",
        paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, marginBottom: 14,
    },
    heroBadgeText: { color: "#EF4444", fontSize: 11, fontWeight: "800", letterSpacing: 1 },
    heroTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.4, marginBottom: 6 },
    heroSubtitle: {
        fontSize: 13, textAlign: "center", lineHeight: 19,
        paddingHorizontal: 8, marginBottom: 24, fontWeight: "500",
    },
    sosRingOuter: {
        width: 216, height: 216, borderRadius: 108,
        backgroundColor: "rgba(239, 68, 68, 0.10)",
        alignItems: "center", justifyContent: "center",
    },
    sosPressable: {
        width: 184, height: 184, borderRadius: 92,
        alignItems: "center", justifyContent: "center",
        shadowColor: "#EF4444", shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.45, shadowRadius: 20, elevation: 16,
    },
    sosGradientCircle: {
        width: "100%", height: "100%", borderRadius: 92,
        alignItems: "center", justifyContent: "center",
        borderWidth: 5, borderColor: "rgba(255, 255, 255, 0.28)",
    },
    sosTapHint: {
        color: "rgba(255, 255, 255, 0.8)", fontSize: 10,
        fontWeight: "700", letterSpacing: 1.5, marginTop: 4,
    },
    dispatchCard: {
        borderRadius: 20, borderWidth: 1, padding: 18, marginBottom: 16,
    },
    dispatchCardTitle: { fontSize: 15, fontWeight: "800", marginBottom: 14 },
    stepRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7 },
    stepIconWrap: {
        width: 32, height: 32, borderRadius: 10,
        alignItems: "center", justifyContent: "center", marginRight: 12,
    },
    stepLabel: { flex: 1, fontSize: 14 },
    stepState: { fontSize: 12, fontWeight: "700" },

    // Section Headings
    sectionHeading: { fontSize: 16, fontWeight: "800", marginBottom: 12 },

    // Direct Channels
    directChannelsRow: { gap: 10 },
    channelCard: {
        flexDirection: "row", alignItems: "center",
        padding: 14, borderRadius: 16, borderWidth: 1, gap: 12,
    },
    channelIconBox: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
    },
    channelTitle: { fontSize: 15, fontWeight: "800" },
    channelSub: { fontSize: 12, marginTop: 2 },

    // Safety Utilities
    utilityRow: { flexDirection: "row", gap: 10 },
    utilityCard: {
        flex: 1, borderRadius: 18, borderWidth: 1,
        padding: 16, alignItems: "flex-start",
    },
    utilityTitle: { fontSize: 14, fontWeight: "800", marginTop: 10 },
    utilitySub: { fontSize: 11, marginTop: 2 },

    // Hotlines Grid
    hotlinesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    hotlinePill: {
        width: "48%", flexDirection: "row", alignItems: "center",
        padding: 12, borderRadius: 14, borderWidth: 1, gap: 10,
    },
    hotlineIconBox: {
        width: 34, height: 34, borderRadius: 10,
        alignItems: "center", justifyContent: "center",
    },
    hotlineName: { fontSize: 12, fontWeight: "700" },
    hotlineNumber: { fontSize: 14, fontWeight: "900", marginTop: 2 },
    callPill: {
        width: 26, height: 26, borderRadius: 13,
        alignItems: "center", justifyContent: "center",
    },

    // Panic Siren Modal
    sirenModalContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
    sirenInner: { flex: 1, justifyContent: "center", alignItems: "center", padding: 30 },
    sirenIconWrap: {
        width: 130, height: 130, borderRadius: 65,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        alignItems: "center", justifyContent: "center", marginBottom: 30,
    },
    sirenMainText: {
        color: "#FFF", fontSize: 24, fontWeight: "900",
        textAlign: "center", letterSpacing: 2, marginBottom: 14,
    },
    sirenSubText: {
        color: "rgba(255, 255, 255, 0.85)", fontSize: 14,
        textAlign: "center", lineHeight: 22, marginBottom: 40,
    },
    stopSirenBtn: {
        flexDirection: "row", alignItems: "center", gap: 10,
        backgroundColor: "#FFF", paddingHorizontal: 28, paddingVertical: 16,
        borderRadius: 30, elevation: 12, shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12,
    },
    stopSirenBtnText: { color: "#DC2626", fontSize: 16, fontWeight: "900", letterSpacing: 1 },

    // ICE Card Modal
    modalBackdrop: {
        flex: 1, backgroundColor: "rgba(0,0,0,0.55)",
        justifyContent: "flex-end",
    },
    iceModalCard: {
        borderTopLeftRadius: 28, borderTopRightRadius: 28,
        borderWidth: 1, borderBottomWidth: 0,
        padding: 24, paddingBottom: 36,
    },
    iceModalHeader: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", marginBottom: 16,
    },
    iceRedShield: {
        width: 34, height: 34, borderRadius: 10,
        backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center",
    },
    iceHeaderTitle: { fontSize: 17, fontWeight: "800" },
    iceCloseBtn: {
        width: 32, height: 32, borderRadius: 16,
        alignItems: "center", justifyContent: "center",
    },
    iceBloodCard: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", padding: 16, borderRadius: 16,
    },
    iceBloodLabel: { color: "#EF4444", fontSize: 11, fontWeight: "800", letterSpacing: 1 },
    iceBloodValue: { color: "#EF4444", fontSize: 26, fontWeight: "900", marginTop: 2 },
    iceBloodIcon: {
        width: 44, height: 44, borderRadius: 22,
        backgroundColor: "rgba(239, 68, 68, 0.15)",
        alignItems: "center", justifyContent: "center",
    },
    iceDetailBox: {
        padding: 14, borderRadius: 14, borderWidth: 1,
    },
    iceFieldLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
    iceFieldValue: { fontSize: 14, fontWeight: "700", marginTop: 4 },
    iceCallBtn: {
        flexDirection: "row", alignItems: "center", gap: 6,
        backgroundColor: "#10B981", paddingHorizontal: 14, paddingVertical: 8,
        borderRadius: 8,
    },
    iceCallBtnText: { color: "#FFF", fontSize: 12, fontWeight: "800" },
    iceInputLabel: { fontSize: 12, fontWeight: "700" },
    iceTextInput: {
        borderWidth: 1, borderRadius: 12, paddingHorizontal: 14,
        paddingVertical: 10, fontSize: 14,
    },
    iceModalActions: { marginTop: 18, flexDirection: "row", gap: 10 },
});
