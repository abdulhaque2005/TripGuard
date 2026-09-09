import { View, Text, ScrollView, Pressable, FlatList, StyleSheet, ImageBackground, Image, Modal, Alert, KeyboardAvoidingView, Platform, Animated, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState, useEffect, useCallback, useRef } from "react";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { getRequest, postRequest, BASE_DOMAIN } from "../../services/api";
import Input from "../../components/Input";
import LocationSearchInput from "../../components/LocationSearchInput";
import PrimaryButton from "../../components/PrimaryButton";
import useLocation from "../../hooks/useLocation";
import IncidentCard from "../../components/IncidentCard";
import StatusBadge from "../../components/StatusBadge";
import useContacts from "../../hooks/useContacts";
import Loader from "../../components/Loader";

export default function Home() {
    const { colors, isDark } = useTheme();
    const { user } = useAuth();
    const { location, address, getCurrentLocation, loading: locLoading } = useLocation();
    const [activeTrip, setActiveTrip] = useState(null);
    const [userTrips, setUserTrips] = useState([]);
    const [recentIncidents, setRecentIncidents] = useState([]);
    const [avatarUri, setAvatarUri] = useState(null);
    const [onboardingVisible, setOnboardingVisible] = useState(false);
    const [onboardingForms, setOnboardingForms] = useState([{ _id: null, name: "", phone: "", email: "" }]);
    const [creatingTrip, setCreatingTrip] = useState(false);
    const [savingContact, setSavingContact] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [pickerVisible, setPickerVisible] = useState(false);
    const [existingContactModalVisible, setExistingContactModalVisible] = useState(false);
    const [primaryContact, setPrimaryContact] = useState(null);
    const [contactSearch, setContactSearch] = useState("");
    const scrollX = useRef(new Animated.Value(0)).current;
    const shownWelcomeModalRef = useRef(false);

    const { contacts: phonebookContacts, getContacts, loading: phonebookLoading, permission, error: phonebookError } = useContacts();

    const filteredPhonebook = (phonebookContacts || []).filter(c =>
        c.name.toLowerCase().includes(contactSearch.toLowerCase()) ||
        (c.phone && c.phone.includes(contactSearch))
    );

    const openContactPicker = async () => {
        if (!permission.granted) {
            await getContacts();
        }
        setPickerVisible(true);
    };

    const handleCreateSuggestedTrip = async () => {
        if (!selectedSuggested) return;
        setCreatingTrip(true);
        try {
            await postRequest("/trips", {
                title: `Trip to ${selectedSuggested.to}`,
                origin: selectedSuggested.from,
                destination: selectedSuggested.to,
                budget: selectedSuggested.budget ? selectedSuggested.budget.replace(/[^0-9]/g, "") : "",
                description: selectedSuggested.desc,
                status: "active",
                trustedPersons: []
            });
            setSelectedSuggested(null);
            router.push("/(tabs)/trips");
        } catch (err) {
            Alert.alert("Error", err.message || "Could not create trip");
        } finally {
            setCreatingTrip(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            const fetchDbProfile = async () => {
                try {
                    const profileData = await getRequest("/auth/profile");
                    if (profileData && profileData.avatar) {
                        const fullUri = profileData.avatar.startsWith("http") ? profileData.avatar : `${BASE_DOMAIN}${profileData.avatar}`;
                        setAvatarUri(fullUri);
                    } else if (user) {
                        const key = `user_avatar_${user.email || user._id}`;
                        AsyncStorage.getItem(key).then(savedUri => {
                            if (savedUri) setAvatarUri(savedUri);
                        });
                    }
                } catch (e) {
                    // fallback to clerk/local
                    if (user) {
                        const key = `user_avatar_${user.email || user._id}`;
                        AsyncStorage.getItem(key).then(savedUri => {
                            if (savedUri) setAvatarUri(savedUri);
                        });
                    }
                }
            };
            fetchDbProfile();
        }, [user])
    );

    useEffect(() => {
        if (!user) return;
        getCurrentLocation();
        fetchDashboard();
    }, [user]);

    const fetchDashboard = async () => {
        try {
            const contacts = await getRequest("/contacts");
            const storageKey = "hasShownTrustedContact_" + (user?._id || user?.email || "unknown");

            if (!contacts || contacts.length === 0) {
                // Force onboarding if they literally have zero contacts
                setOnboardingVisible(true);
            } else if (!shownWelcomeModalRef.current) {
                // Show every time they log in or launch the app fresh
                setPrimaryContact(contacts);
                setExistingContactModalVisible(true);
                shownWelcomeModalRef.current = true;
            }

            const trips = await getRequest("/trips");
            setUserTrips(trips);
            const active = trips.find((t) => t.status === "active");
            if (active) setActiveTrip(active);

            const incidents = await getRequest("/incidents");
            setRecentIncidents(incidents.slice(0, 5));
        } catch (err) {
            console.log("Dashboard fetch error:", err);
        }
    };

    const submitOnboarding = async () => {
        for (let i = 0; i < onboardingForms.length; i++) {
            if (!onboardingForms[i].name.trim() || !onboardingForms[i].phone.trim()) {
                Alert.alert("Validation Error", `Name and Phone are mandatory for Contact #${i + 1}.`);
                return;
            }
        }

        try {
            setSavingContact(true);
            for (const form of onboardingForms) {
                if (form._id) {
                    await require("../../services/api").putRequest(`/contacts/${form._id}`, {
                        name: form.name,
                        phone: form.phone,
                        email: form.email || ""
                    });
                } else {
                    await postRequest("/contacts", {
                        name: form.name,
                        phone: form.phone,
                        email: form.email || ""
                    });
                }
            }
            setOnboardingVisible(false);
            Alert.alert("Setup Complete", "Your emergency contacts have been configured.");
        } catch (err) {
            Alert.alert("Error", err.message || "Failed to save the emergency contacts.");
        } finally {
            setSavingContact(false);
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 17) return "Good afternoon";
        return "Good evening";
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        return new Date(dateStr).toLocaleDateString("en-US", { day: "numeric", month: "short" });
    };

    const suggestedRoutes = [
        {
            from: "Delhi", to: "Manali",
            days: "4 Days, 3 Nights", budget: "₹12,500",
            desc: "Experience the snow-capped mountains of Solang Valley, Rohtang Pass, and cozy aesthetic cafes in Old Manali.",
            image: require("../../assets/images/suggestions/real_manali_1788085230921.jpg")
        },
        {
            from: "Mumbai", to: "Goa",
            days: "5 Days, 4 Nights", budget: "₹18,000",
            desc: "Relax on the sunny beaches of Baga, enjoy vibrant nightlife, and explore the historic churches of Old Goa.",
            image: require("../../assets/images/suggestions/real_goa_1788085370249.jpg")
        },
        {
            from: "Bangalore", to: "Coorg",
            days: "3 Days, 2 Nights", budget: "₹8,000",
            desc: "Lush green coffee plantations, beautiful Abbey Falls, and a perfect weekend getaway in the 'Scotland of India'.",
            image: require("../../assets/images/suggestions/real_coorg_1788085385637.jpg")
        },
        {
            from: "Jaipur", to: "Udaipur",
            days: "4 Days, 3 Nights", budget: "₹15,000",
            desc: "Explore the City of Lakes. Visit the majestic City Palace, take a boat ride on Lake Pichola, and admire the royal architecture.",
            image: require("../../assets/images/suggestions/real_udaipur_1788085400688.jpg")
        },
        {
            from: "Chennai", to: "Pondicherry",
            days: "3 Days, 2 Nights", budget: "₹7,500",
            desc: "Wander through the French Quarter, spend a peaceful evening at Promenade Beach, and cycle around Auroville.",
            image: require("../../assets/images/suggestions/real_pondicherry_1788085415212.jpg")
        },
        {
            from: "Kochi", to: "Munnar",
            days: "4 Days, 3 Nights", budget: "₹10,500",
            desc: "Get lost in the misty tea gardens, visit Mattupetty Dam, and spot diverse wildlife at Eravikulam National Park.",
            image: require("../../assets/images/suggestions/real_munnar_1788085427472.jpg")
        }
    ];

    const hamburgerMenuItems = [
        { label: "My Profile", icon: "person", route: "/(tabs)/profile", color: colors.primary },
        { label: "Emergency Contacts", icon: "people", route: "/(tabs)/contacts", color: colors.success },
        { label: "Document Vault", icon: "document-lock", route: "/documents", color: "#8B5CF6" },
        { label: "Settings", icon: "settings-outline", route: "/settings", color: "#6B7280" },
    ];

    const [selectedSuggested, setSelectedSuggested] = useState(null);

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={[styles.heroHeader, { backgroundColor: colors.bg }]}>
                    <ImageBackground
                        source={{ uri: "https://images.unsplash.com/photo-1542224566-6e85f2e6772f?q=80&w=2000&auto=format&fit=crop" }}
                        style={styles.heroBackground}
                        imageStyle={{ opacity: isDark ? 0.08 : 1, borderBottomLeftRadius: 35, borderBottomRightRadius: 35 }}
                    >
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "transparent" : "rgba(255,255,255,0.75)", borderBottomLeftRadius: 35, borderBottomRightRadius: 35 }]} />
                        <SafeAreaView>
                            <View style={styles.headerTop}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Pressable
                                        onPress={() => setMenuVisible(true)}
                                        style={[styles.avatarBtn, { backgroundColor: colors.card, borderColor: colors.border, marginRight: 14 }]}
                                    >
                                        <Ionicons name="menu" size={26} color={colors.primary} />
                                    </Pressable>
                                    <View>
                                        <Text style={[styles.dateSub, { color: colors.textSecondary }]}>
                                            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                                        </Text>
                                        <View style={styles.welcomeRow}>
                                            <Text style={[styles.welcomeBase, { color: colors.text }]}>{getGreeting()}, </Text>
                                            <Text style={[styles.welcomeName, { color: colors.primary }]}>{user?.name?.split(' ')[0] || "Explorer"}</Text>
                                        </View>
                                    </View>
                                </View>
                                <Pressable onPress={() => router.push("/(tabs)/profile")}>
                                    {avatarUri || user?.avatar ? (
                                        <Image source={{ uri: avatarUri || (user?.avatar?.startsWith("http") ? user.avatar : `${BASE_DOMAIN}${user.avatar}`) }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                                    ) : (
                                        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary + "20", alignItems: 'center', justifyContent: 'center' }}>
                                            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.primary }}>{user?.name?.charAt(0)?.toUpperCase() || "T"}</Text>
                                        </View>
                                    )}
                                </Pressable>
                            </View>
                            <Pressable onPress={() => router.push("/(tabs)/trips")}>
                                <View style={[styles.searchPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <Ionicons name="search" size={20} color={colors.textSecondary} />
                                    <Text style={[styles.searchPillText, { color: colors.textMuted }]}>Search your trips...</Text>
                                </View>
                            </Pressable>
                        </SafeAreaView>
                    </ImageBackground>
                </View>

                <View style={{ marginTop: -15, marginBottom: 20 }}>
                    {userTrips.length > 0 && (
                        <>
                            <Text style={[styles.sectionTitle, { color: colors.text, paddingHorizontal: 20, marginBottom: 15 }]}>Your Trips</Text>
                            <Animated.FlatList
                                data={userTrips}
                                keyExtractor={(t) => t._id}
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                snapToInterval={Dimensions.get("window").width * 0.85 + 20}
                                decelerationRate="fast"
                                contentContainerStyle={{ paddingHorizontal: 20, gap: 15 }}
                                onScroll={Animated.event(
                                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                                    { useNativeDriver: true }
                                )}
                                renderItem={({ item, index }) => {
                                    const inputRange = [
                                        (index - 1) * (Dimensions.get("window").width * 0.85 + 20),
                                        index * (Dimensions.get("window").width * 0.85 + 20),
                                        (index + 1) * (Dimensions.get("window").width * 0.85 + 20),
                                    ];
                                    const scale = scrollX.interpolate({
                                        inputRange,
                                        outputRange: [0.92, 1, 0.92],
                                        extrapolate: "clamp",
                                    });
                                    const opacity = scrollX.interpolate({
                                        inputRange,
                                        outputRange: [0.7, 1, 0.7],
                                        extrapolate: "clamp",
                                    });

                                    return (
                                        <Animated.View style={{ transform: [{ scale }], opacity, width: Dimensions.get("window").width * 0.85 }}>
                                            <Pressable
                                                onPress={() => router.push(`/trip/${item._id}`)}
                                                style={({ pressed }) => [
                                                    { transform: [{ scale: pressed ? 0.96 : 1 }] }
                                                ]}
                                            >
                                                <LinearGradient
                                                    colors={item.status === 'active' ? [colors.primary, "#4F46E5"] : [colors.card, colors.bg]}
                                                    start={{ x: 0, y: 0 }}
                                                    end={{ x: 1, y: 1 }}
                                                    style={[styles.tripCard, item.status !== 'active' && { borderWidth: 1, borderColor: colors.border }]}
                                                >
                                                    <View style={styles.tripHeader}>
                                                        <View style={{ backgroundColor: item.status === 'active' ? "rgba(255,255,255,0.2)" : colors.border, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                                                            <Text style={{ color: item.status === 'active' ? "#FFF" : colors.text, fontSize: 10, fontWeight: "800", letterSpacing: 1 }}>{item.status === 'active' ? 'ACTIVE TRIP' : 'PLANNED'}</Text>
                                                        </View>
                                                    </View>
                                                    <Text style={[styles.tripTitle, { color: item.status === 'active' ? "#FFF" : colors.text, fontSize: 24 }]} numberOfLines={1}>{item.title}</Text>
                                                    <View style={styles.tripMeta}>
                                                        <Ionicons name="location" size={16} color={item.status === 'active' ? "#FFF" : colors.textSecondary} style={{ opacity: 0.8 }} />
                                                        <Text style={[styles.tripDest, { color: item.status === 'active' ? "#FFF" : colors.textSecondary, fontSize: 16, opacity: 0.9 }]} numberOfLines={1}>
                                                            {item.destination}
                                                        </Text>
                                                    </View>
                                                    <View style={styles.tripMeta}>
                                                        <Ionicons name="calendar-outline" size={16} color={item.status === 'active' ? "#FFF" : colors.textSecondary} style={{ opacity: 0.8 }} />
                                                        <Text style={[styles.tripDateText, { color: item.status === 'active' ? "#FFF" : colors.textSecondary, opacity: 0.9 }]}>
                                                            {formatDate(item.startDate)} — {formatDate(item.endDate)}
                                                        </Text>
                                                    </View>
                                                </LinearGradient>
                                            </Pressable>
                                        </Animated.View>
                                    );
                                }}
                            />
                        </>
                    )}
                </View>

                <View style={{ paddingHorizontal: 20 }}>



                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Trending Trips</Text>
                    <View style={{ marginBottom: 24 }}>
                        {suggestedRoutes.map((route, i) => (
                            <Pressable
                                key={i}
                                onPress={() => setSelectedSuggested(route)}
                                style={({ pressed }) => [
                                    {
                                        width: "100%",
                                        marginBottom: 16,
                                        backgroundColor: colors.card,
                                        borderRadius: 20,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        overflow: 'hidden',
                                        transform: [{ scale: pressed ? 0.97 : 1 }],
                                    }
                                ]}
                            >
                                <Image source={route.image} style={{ width: "100%", height: 160, borderTopLeftRadius: 19, borderTopRightRadius: 19 }} />
                                <View style={{ padding: 18 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                                        <Text style={[{ color: colors.text, fontSize: 20, fontWeight: "900" }]}>{route.from}</Text>
                                        <Ionicons name="arrow-forward" size={18} color={colors.textSecondary} style={{ marginHorizontal: 10 }} />
                                        <Text style={[{ color: colors.text, fontSize: 20, fontWeight: "900" }]}>{route.to}</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <Ionicons name="time-outline" size={16} color={colors.primary} />
                                            <Text style={{ color: colors.textSecondary, fontSize: 14, marginLeft: 6, fontWeight: '700' }}>{route.days}</Text>
                                        </View>
                                        <Text style={{ color: colors.success, fontSize: 16, fontWeight: '900' }}>{route.budget}</Text>
                                    </View>
                                </View>
                            </Pressable>
                        ))}
                    </View>

                    <Pressable
                        onPress={() => router.push("/(tabs)/map")}
                        style={[styles.locationCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                        <View style={styles.locationHeader}>
                            <View style={{ backgroundColor: colors.primary + "15", padding: 8, borderRadius: 10 }}>
                                <Ionicons name="navigate" size={18} color={colors.primary} />
                            </View>
                            <Text style={[styles.locationTitle, { color: colors.text, fontSize: 16, fontFamily: "PlayfairDisplay_700Bold" }]}>Current Location</Text>
                        </View>
                        {location ? (
                            <View style={{ marginTop: 4 }}>
                                <Text style={[styles.locationAddress, { color: colors.textSecondary, marginBottom: 8 }]} numberOfLines={2}>
                                    {address || "Getting accurate address details..."}
                                </Text>
                                <View style={[styles.coordRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }]}>
                                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                                        <Ionicons name="location-outline" size={14} color={colors.textMuted} style={{ marginRight: 4 }} />
                                        <Text style={[styles.coord, { color: colors.textMuted }]}>
                                            {location.latitude?.toFixed(4)}, {location.longitude?.toFixed(4)}
                                        </Text>
                                    </View>
                                    {location.accuracy && (
                                        <Text style={[styles.coord, { color: colors.textSecondary, fontWeight: '600' }]}>
                                            ±{location.accuracy?.toFixed(0)}m
                                        </Text>
                                    )}
                                </View>
                            </View>
                        ) : (
                            <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center" }}>
                                {locLoading && <Ionicons name="sync" size={14} color={colors.primary} style={{ marginRight: 6 }} />}
                                <Text style={[styles.locationAddress, { color: locLoading ? colors.primary : colors.textMuted }]}>
                                    {locLoading ? "Detecting exact location..." : "Tap to enable location"}
                                </Text>
                            </View>
                        )}
                    </Pressable>

                    {recentIncidents.length > 0 && (
                        <>
                            <View style={styles.sectionTitleRow}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Incidents</Text>
                                <Pressable onPress={() => router.push("/(tabs)/incidents")}>
                                    <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
                                </Pressable>
                            </View>
                            {recentIncidents.map((incident) => (
                                <IncidentCard key={incident._id} incident={incident} />
                            ))}
                        </>
                    )}
                </View>
            </ScrollView>

            {/* Hamburger Menu Modal */}
            <Modal visible={menuVisible} animationType="fade" transparent>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", flexDirection: "row" }}>
                    {/* Drawer on the LEFT */}
                    <View style={{ width: "75%", backgroundColor: colors.bg, height: "100%", padding: 24, paddingTop: 60, borderTopRightRadius: 24, borderBottomRightRadius: 24 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 }}>
                                {avatarUri || user?.avatar ? (
                                    <Image source={{ uri: avatarUri || (user?.avatar?.startsWith("http") ? user.avatar : `${BASE_DOMAIN}${user.avatar}`) }} style={{ width: 48, height: 48, borderRadius: 24, marginRight: 12 }} />
                                ) : (
                                    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary + "20", alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                                        <Text style={{ fontSize: 20, fontWeight: '700', color: colors.primary }}>{user?.name?.charAt(0)?.toUpperCase() || "U"}</Text>
                                    </View>
                                )}
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }} numberOfLines={1}>{user?.name || "Explorer"}</Text>
                                    <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }} numberOfLines={1}>{user?.email || ""}</Text>
                                </View>
                            </View>
                            <Pressable onPress={() => setMenuVisible(false)}>
                                <Ionicons name="close" size={28} color={colors.textSecondary} />
                            </Pressable>
                        </View>

                        {hamburgerMenuItems.map((item, i) => (
                            <Pressable
                                key={i}
                                onPress={() => { setMenuVisible(false); router.push(item.route); }}
                                style={({ pressed }) => [{
                                    flexDirection: 'row', alignItems: 'center', paddingVertical: 18,
                                    borderBottomWidth: 1, borderBottomColor: colors.border,
                                    backgroundColor: pressed ? colors.border + "30" : "transparent"
                                }]}
                            >
                                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: item.color + "15", alignItems: 'center', justifyContent: 'center' }}>
                                    <Ionicons name={item.icon} size={20} color={item.color} />
                                </View>
                                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text, marginLeft: 16 }}>{item.label}</Text>
                            </Pressable>
                        ))}

                        <View style={{ marginTop: 'auto', marginBottom: 40, alignItems: 'center' }}>
                            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600' }}>TripGuard App v1.0.0</Text>
                        </View>
                    </View>

                    {/* Overlay on the RIGHT to dismiss */}
                    <Pressable style={{ flex: 1 }} onPress={() => setMenuVisible(false)} />
                </View>
            </Modal>

            {/* Suggested Trip Details Modal */}
            <Modal visible={!!selectedSuggested} animationType="slide" transparent>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" }}>
                    <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden', paddingBottom: 30 }}>
                        {selectedSuggested && (
                            <>
                                <Image source={selectedSuggested.image} style={{ width: '100%', height: 200 }} />
                                <Pressable
                                    style={{ position: 'absolute', top: 16, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.5)", alignItems: 'center', justifyContent: 'center' }}
                                    onPress={() => setSelectedSuggested(null)}
                                >
                                    <Ionicons name="close" size={20} color="#FFF" />
                                </Pressable>
                                <View style={{ padding: 24 }}>
                                    <View style={{ flexDirection: 'column', marginBottom: 16 }}>
                                        <LocationSearchInput zIndex={10} icon="location-outline" label="From" value={selectedSuggested.from} onSelect={(v) => setSelectedSuggested({ ...selectedSuggested, from: v })} />
                                        <LocationSearchInput zIndex={9} icon="flag-outline" label="To" value={selectedSuggested.to} onSelect={(v) => setSelectedSuggested({ ...selectedSuggested, to: v })} />
                                    </View>

                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16, gap: 16 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary + "15", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginRight: 12 }}>
                                            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                                            <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: colors.primary }}>{selectedSuggested.days}</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.success + "15", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
                                            <Ionicons name="wallet-outline" size={16} color={colors.success} />
                                            <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: colors.success }}>{selectedSuggested.budget}</Text>
                                        </View>
                                    </View>

                                    <Text style={{ fontSize: 15, lineHeight: 22, color: colors.textSecondary, marginBottom: 24 }}>
                                        {selectedSuggested.desc}
                                    </Text>

                                    <PrimaryButton
                                        title="Create & Plan This Trip"
                                        loading={creatingTrip}
                                        onPress={handleCreateSuggestedTrip}
                                    />
                                </View>
                            </>
                        )}
                    </View>
                </View>
            </Modal>

            <Modal visible={onboardingVisible} animationType="fade" transparent>
                <KeyboardAvoidingView
                    style={styles.onboardingOverlay}
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                    <View style={[styles.onboardingCard, { backgroundColor: colors.bg }]}>
                        <Ionicons name="shield-checkmark" size={60} color={colors.primary} style={{ alignSelf: "center", marginBottom: 15 }} />
                        <Text style={[styles.onboardingTitle, { color: colors.text }]}>Welcome to TripGuard!</Text>
                        <Text style={[styles.onboardingSub, { color: colors.textSecondary }]}>
                            For your safety, please add at least one trusted emergency contact before continuing. This information will be used to send an SOS.
                        </Text>

                        <Pressable onPress={openContactPicker} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 14, borderRadius: 12, marginBottom: 15, justifyContent: 'center', borderColor: colors.primary, borderWidth: 1 }}>
                            <Ionicons name="people-circle" size={24} color={colors.primary} />
                            <Text style={{ color: colors.primary, fontWeight: '700', marginLeft: 8 }}>Sync Device Contacts</Text>
                        </Pressable>

                        <Text style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: 15, fontSize: 13, fontWeight: '700' }}>OR ENTER MANUALLY</Text>

                        <ScrollView style={{ maxHeight: Dimensions.get("window").height * 0.45 }} showsVerticalScrollIndicator={false}>
                            {onboardingForms.map((form, index) => (
                                <View key={index} style={{ marginBottom: 20 }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                        <Text style={{ color: colors.primary, fontWeight: 'bold' }}>Contact #{index + 1}</Text>
                                        {index > 0 && (
                                            <Pressable onPress={() => {
                                                const newForms = [...onboardingForms];
                                                newForms.splice(index, 1);
                                                setOnboardingForms(newForms);
                                            }}>
                                                <Ionicons name="trash-outline" size={20} color="#ef4444" />
                                            </Pressable>
                                        )}
                                    </View>
                                    <Input icon="person-outline" label="Contact Name *" value={form.name} onChangeText={(v) => {
                                        const newForms = [...onboardingForms];
                                        newForms[index].name = v;
                                        setOnboardingForms(newForms);
                                    }} placeholder="e.g. Guardian / Family" />
                                    <Input icon="call-outline" label="Phone Number *" value={form.phone} onChangeText={(v) => {
                                        const newForms = [...onboardingForms];
                                        newForms[index].phone = v;
                                        setOnboardingForms(newForms);
                                    }} placeholder="e.g. +91 9876543210" keyboardType="phone-pad" />
                                    <Input icon="mail-outline" label="Email Address (SOS Backup)" value={form.email} onChangeText={(v) => {
                                        const newForms = [...onboardingForms];
                                        newForms[index].email = v;
                                        setOnboardingForms(newForms);
                                    }} placeholder="e.g. family@example.com" keyboardType="email-address" />
                                </View>
                            ))}
                        </ScrollView>

                        <Pressable onPress={() => setOnboardingForms([...onboardingForms, { name: "", phone: "", email: "" }])} style={{ padding: 10, marginTop: -10, marginBottom: 10 }}>
                            <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '800', fontSize: 14 }}>+ Add Another Contact</Text>
                        </Pressable>

                        <PrimaryButton title="Save & Secure App" onPress={submitOnboarding} loading={savingContact} style={{ marginTop: 10 }} />
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal visible={pickerVisible} animationType="slide" transparent>
                <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: 60, paddingHorizontal: 20 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <Text style={{ fontSize: 24, fontWeight: 'bold', color: colors.text }}>Sync Contacts</Text>
                        <Pressable onPress={() => setPickerVisible(false)}>
                            <Ionicons name="close-circle" size={32} color={colors.textSecondary} />
                        </Pressable>
                    </View>

                    <Input icon="search-outline" placeholder="Search contacts..." value={contactSearch} onChangeText={setContactSearch} />

                    {phonebookError ? (
                        <View style={{ alignItems: 'center', marginTop: 50 }}>
                            <Ionicons name="alert-circle" size={48} color={colors.primary} />
                            <Text style={{ color: colors.text, fontSize: 16, marginTop: 15, textAlign: 'center' }}>Please allow Contacts access in your device settings to use this feature.</Text>
                        </View>
                    ) : phonebookLoading && phonebookContacts.length === 0 ? <Loader /> : (
                        <FlatList
                            data={filteredPhonebook}
                            keyExtractor={(i) => i.id.toString()}
                            renderItem={({ item }) => (
                                <Pressable
                                    style={{ padding: 18, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                                    onPress={() => {
                                        const newForms = [...onboardingForms];
                                        const emptyIndex = newForms.findIndex(f => !f.name && !f.phone);
                                        if (emptyIndex !== -1) {
                                            newForms[emptyIndex] = { _id: null, name: item.name, phone: item.phone || "", email: item.email || "" };
                                        } else {
                                            newForms.push({ _id: null, name: item.name, phone: item.phone || "", email: item.email || "" });
                                        }
                                        setOnboardingForms(newForms);
                                        setPickerVisible(false);
                                    }}
                                >
                                    <View>
                                        <Text style={{ fontSize: 17, color: colors.text, fontWeight: '700', marginBottom: 4 }}>{item.name}</Text>
                                        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{item.phone}</Text>
                                    </View>
                                    <Ionicons name="add-circle" size={24} color={colors.primary} />
                                </Pressable>
                            )}
                        />
                    )}
                </View>
            </Modal>

            {/* Existing User Modal */}
            <Modal visible={existingContactModalVisible} animationType="fade" transparent>
                <View style={styles.onboardingOverlay}>
                    <View style={[styles.onboardingCard, { backgroundColor: colors.bg }]}>
                        <Ionicons name="shield-checkmark" size={60} color={colors.success} style={{ alignSelf: "center", marginBottom: 15 }} />
                        <Text style={[styles.onboardingTitle, { color: colors.text }]}>Trusted Contact Review</Text>
                        <Text style={[styles.onboardingSub, { color: colors.textSecondary }]}>
                            Is this still your primary trusted emergency contact?
                        </Text>

                        <View style={{ marginBottom: 25, maxHeight: 200 }}>
                            <ScrollView showsVerticalScrollIndicator={false}>
                                {(Array.isArray(primaryContact) ? primaryContact : [primaryContact]).map((contact, idx) => (
                                    <View key={idx} style={{ backgroundColor: colors.card, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 10, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                                        <Text style={{ fontSize: 20, color: colors.text, fontWeight: '900', marginBottom: 4 }}>{contact?.name}</Text>
                                        <Text style={{ color: colors.textSecondary, fontSize: 15, fontWeight: '500' }}>{contact?.phone}</Text>
                                        {contact?.email ? <Text style={{ color: colors.primary, fontSize: 13, marginTop: 4 }}>{contact.email}</Text> : null}
                                    </View>
                                ))}
                            </ScrollView>
                        </View>

                        <PrimaryButton title="Yes, Keep It (Save)" onPress={() => setExistingContactModalVisible(false)} style={{ marginBottom: 12 }} />
                        <Pressable onPress={() => {
                            setExistingContactModalVisible(false);
                            router.push("/(tabs)/contacts");
                        }} style={{ padding: 10 }}>
                            <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '800', fontSize: 15 }}>No, Edit Contact</Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    safe: {
        flex: 1,
    },
    scroll: {
        paddingBottom: 110, // Give space for the floating nav bar
    },
    heroHeader: {
        width: "100%",
        marginBottom: 24,
        borderBottomLeftRadius: 35,
        borderBottomRightRadius: 35,
        elevation: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 15,
    },
    heroBackground: {
        paddingHorizontal: 24,
        paddingBottom: 30,
        borderBottomLeftRadius: 35,
        borderBottomRightRadius: 35,
        overflow: "hidden",
    },
    headerTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 10,
        marginBottom: 20,
    },
    avatarBtn: {
        width: 50,
        height: 50,
        borderRadius: 25,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        borderWidth: 2,
    },
    avatarImg: {
        width: "100%",
        height: "100%",
    },
    avatarText: {
        fontSize: 22,
        fontWeight: "700",
    },
    dateSub: {
        fontSize: 13,
        fontWeight: "600",
        textTransform: "uppercase",
        letterSpacing: 1.2,
        marginBottom: 6,
    },
    welcomeRow: {
        flexDirection: "row",
        alignItems: "baseline",
        flexWrap: "wrap",
    },
    welcomeBase: {
        fontSize: 26,
        fontWeight: "400",
        fontFamily: "GreatVibes_400Regular",
    },
    welcomeName: {
        fontSize: 30,
        fontFamily: "PlayfairDisplay_700Bold",
        fontWeight: "700",
    },
    searchPill: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderRadius: 30,
        borderWidth: 1,
        marginTop: 10,
    },
    searchPillText: {
        marginLeft: 10,
        fontSize: 15,
        fontWeight: "500",
    },
    tripCard: {
        borderRadius: 24,
        padding: 24,
        elevation: 12,
        shadowColor: "#4F46E5",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
    },
    tripHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10,
    },
    tripLabel: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 1,
    },
    tripTitle: {
        fontSize: 22,
        fontFamily: "PlayfairDisplay_700Bold",
        marginBottom: 6,
    },
    tripMeta: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 4,
    },
    tripDest: {
        fontSize: 14,
        marginLeft: 6,
    },
    tripDateText: {
        fontSize: 13,
        marginLeft: 6,
    },
    sectionTitle: {
        fontSize: 24,
        fontFamily: "PlayfairDisplay_700Bold",
        marginBottom: 16,
    },
    sectionTitleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 14,
    },
    seeAll: {
        fontSize: 14,
        fontWeight: "600",
    },
    actionsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 24,
    },
    actionCard: {
        borderRadius: 20,
        borderWidth: 1,
    },
    actionIconSm: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    actionLabel: {
        fontSize: 15,
        fontWeight: "700",
    },
    locationCard: {
        borderRadius: 20,
        padding: 18,
        marginBottom: 24,
        borderWidth: 1,
        elevation: 4,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
    },
    locationHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
    },
    locationTitle: {
        fontSize: 15,
        fontWeight: "600",
        marginLeft: 8,
    },
    locationAddress: {
        fontSize: 14,
        lineHeight: 20,
    },
    coordRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 6,
    },
    coord: {
        fontSize: 12,
    },
    onboardingOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.8)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    onboardingCard: {
        width: "100%",
        borderRadius: 24,
        padding: 24,
        elevation: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
    },
    onboardingTitle: {
        fontSize: 24,
        fontWeight: "900",
        textAlign: "center",
        marginBottom: 10,
    },
    onboardingSub: {
        fontSize: 14,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: 25,
    },
});
