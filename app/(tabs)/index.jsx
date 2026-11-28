import {
    View,
    Text,
    ScrollView,
    Pressable,
    FlatList,
    StyleSheet,
    Image,
    Modal,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Animated,
    Dimensions,
    RefreshControl,
} from "react-native";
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
    const [refreshing, setRefreshing] = useState(false);

    // Modals
    const [onboardingVisible, setOnboardingVisible] = useState(false);
    const [onboardingForms, setOnboardingForms] = useState([{ _id: null, name: "", phone: "", email: "" }]);
    const [creatingTrip, setCreatingTrip] = useState(false);
    const [savingContact, setSavingContact] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [pickerVisible, setPickerVisible] = useState(false);
    const [existingContactModalVisible, setExistingContactModalVisible] = useState(false);
    const [primaryContact, setPrimaryContact] = useState(null);
    const [contactSearch, setContactSearch] = useState("");
    const [selectedSuggested, setSelectedSuggested] = useState(null);

    const scrollX = useRef(new Animated.Value(0)).current;
    const shownWelcomeModalRef = useRef(false);

    const {
        contacts: phonebookContacts,
        getContacts,
        loading: phonebookLoading,
        permission,
        error: phonebookError,
    } = useContacts();

    const filteredPhonebook = (phonebookContacts || []).filter(
        (c) =>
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
                trustedPersons: [],
            });
            setSelectedSuggested(null);
            fetchDashboard();
            router.push("/(tabs)/trips");
        } catch (err) {
            Alert.alert("Error", err.message || "Could not create trip");
        } finally {
            setCreatingTrip(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            if (user) {
                fetchDashboard();
            }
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
            const hasShown = await AsyncStorage.getItem(storageKey);

            if (!contacts || contacts.length === 0) {
                if (!hasShown) {
                    setOnboardingVisible(true);
                }
            } else if (!hasShown && !shownWelcomeModalRef.current) {
                shownWelcomeModalRef.current = true;
                setPrimaryContact(contacts);
                setExistingContactModalVisible(true);
            }

            const trips = await getRequest("/trips");
            setUserTrips(trips || []);
            const active = trips?.find((t) => t.status === "active");
            if (active) setActiveTrip(active);

            const incidents = await getRequest("/incidents");
            setRecentIncidents(incidents?.slice(0, 5) || []);
        } catch (err) {
            console.log("Dashboard fetch error:", err);
        }
    };

    const onRefresh = async () => {
        setRefreshing(true);
        await Promise.allSettled([fetchDashboard(), getCurrentLocation()]);
        setRefreshing(false);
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
                        email: form.email || "",
                    });
                } else {
                    await postRequest("/contacts", {
                        name: form.name,
                        phone: form.phone,
                        email: form.email || "",
                    });
                }
            }
            setOnboardingVisible(false);
            fetchDashboard();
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
            from: "Delhi",
            to: "Manali",
            days: "4 Days, 3 Nights",
            budget: "₹12,500",
            rating: "4.8",
            reviews: "2,420",
            placeTag: "Solang Valley • Rohtang Pass",
            state: "Himachal Pradesh",
            desc: "Experience the snow-capped mountains of Solang Valley, Rohtang Pass, and cozy aesthetic cafes in Old Manali.",
            image: require("../../assets/images/suggestions/real_manali_1788085230921.jpg"),
        },
        {
            from: "Mumbai",
            to: "Goa",
            days: "5 Days, 4 Nights",
            budget: "₹18,000",
            rating: "4.9",
            reviews: "4,860",
            placeTag: "Baga Beach • Fort Aguada • Anjuna",
            state: "Goa",
            desc: "Relax on the sunny beaches of Baga, enjoy vibrant nightlife, and explore the historic churches of Old Goa.",
            image: require("../../assets/images/suggestions/real_goa_1788085370249.jpg"),
        },
        {
            from: "Bangalore",
            to: "Coorg",
            days: "3 Days, 2 Nights",
            budget: "₹8,000",
            rating: "4.7",
            reviews: "1,940",
            placeTag: "Abbey Falls • Raja's Seat • Coffee Estates",
            state: "Karnataka",
            desc: "Lush green coffee plantations, beautiful Abbey Falls, and a perfect weekend getaway in the 'Scotland of India'.",
            image: require("../../assets/images/suggestions/real_coorg_1788085385637.jpg"),
        },
        {
            from: "Jaipur",
            to: "Udaipur",
            days: "4 Days, 3 Nights",
            budget: "₹15,000",
            rating: "4.9",
            reviews: "3,210",
            placeTag: "Lake Pichola • City Palace • Jag Mandir",
            state: "Rajasthan",
            desc: "Explore the City of Lakes. Visit the majestic City Palace, take a boat ride on Lake Pichola, and admire the royal architecture.",
            image: require("../../assets/images/suggestions/real_udaipur_1788085400688.jpg"),
        },
        {
            from: "Chennai",
            to: "Pondicherry",
            days: "3 Days, 2 Nights",
            budget: "₹7,500",
            rating: "4.6",
            reviews: "1,580",
            placeTag: "Promenade Beach • French Quarter • Auroville",
            state: "Puducherry",
            desc: "Wander through the French Quarter, spend a peaceful evening at Promenade Beach, and cycle around Auroville.",
            image: require("../../assets/images/suggestions/real_pondicherry_1788085415212.jpg"),
        },
        {
            from: "Kochi",
            to: "Munnar",
            days: "4 Days, 3 Nights",
            budget: "₹10,500",
            rating: "4.8",
            reviews: "2,790",
            placeTag: "Tea Gardens • Eravikulam • Mattupetty Dam",
            state: "Kerala",
            desc: "Get lost in the misty tea gardens, visit Mattupetty Dam, and spot diverse wildlife at Eravikulam National Park.",
            image: require("../../assets/images/suggestions/real_munnar_1788085427472.jpg"),
        },
    ];

    const hamburgerMenuItems = [
        { label: "My Profile", icon: "person", route: "/(tabs)/profile", color: colors.primary },
        { label: "Emergency Contacts", icon: "people", route: "/(tabs)/contacts", color: colors.success },
        { label: "Document Vault", icon: "document-lock", route: "/documents", color: "#8B5CF6" },
        { label: "Settings", icon: "settings-outline", route: "/settings", color: "#6B7280" },
    ];

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scroll}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
            >
                {/* ─── Hero Header ────────────────────────────────────────── */}
                <View style={[styles.heroHeader, { backgroundColor: colors.bg }]}>
                    <View style={styles.heroBackground}>
                        <Image
                            source={{
                                uri: "https://images.unsplash.com/photo-1542224566-6e85f2e6772f?q=80&w=2000&auto=format&fit=crop",
                            }}
                            style={[
                                StyleSheet.absoluteFill,
                                {
                                    opacity: isDark ? 0.12 : 0.9,
                                    borderBottomLeftRadius: 32,
                                    borderBottomRightRadius: 32,
                                },
                            ]}
                            resizeMode="cover"
                        />
                        <View
                            style={[
                                StyleSheet.absoluteFill,
                                {
                                    backgroundColor: isDark
                                        ? "rgba(18, 18, 22, 0.88)"
                                        : "rgba(255, 255, 255, 0.82)",
                                    borderBottomLeftRadius: 32,
                                    borderBottomRightRadius: 32,
                                },
                            ]}
                        />
                        <SafeAreaView>
                            <View style={styles.headerTop}>
                                <View style={{ flexDirection: "row", alignItems: "center" }}>
                                    <Pressable
                                        onPress={() => setMenuVisible(true)}
                                        style={({ pressed }) => [
                                            styles.avatarBtn,
                                            {
                                                backgroundColor: colors.card,
                                                borderColor: colors.border,
                                                marginRight: 14,
                                                transform: [{ scale: pressed ? 0.94 : 1 }],
                                            },
                                        ]}
                                    >
                                        <Ionicons name="menu" size={24} color={colors.primary} />
                                    </Pressable>
                                    <View>
                                        <Text style={[styles.dateSub, { color: colors.textSecondary }]}>
                                            {new Date().toLocaleDateString("en-US", {
                                                weekday: "long",
                                                month: "short",
                                                day: "numeric",
                                            })}
                                        </Text>
                                        <View style={styles.welcomeRow}>
                                            <Text style={[styles.welcomeBase, { color: colors.text }]}>
                                                {getGreeting()},{" "}
                                            </Text>
                                            <Text style={[styles.welcomeName, { color: colors.primary }]}>
                                                {user?.name?.split(" ")[0] || "Explorer"}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                                <Pressable
                                    onPress={() => router.push("/(tabs)/profile")}
                                    style={({ pressed }) => [
                                        styles.profileAvatarBox,
                                        {
                                            borderColor: colors.primary + "40",
                                            transform: [{ scale: pressed ? 0.94 : 1 }],
                                        },
                                    ]}
                                >
                                    {avatarUri || user?.avatar ? (
                                        <Image
                                            source={{
                                                uri:
                                                    avatarUri ||
                                                    (user?.avatar?.startsWith("http")
                                                        ? user.avatar
                                                        : `${BASE_DOMAIN}${user.avatar}`),
                                            }}
                                            style={styles.avatarImg}
                                        />
                                    ) : (
                                        <View
                                            style={{
                                                width: "100%",
                                                height: "100%",
                                                backgroundColor: colors.primary + "20",
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.primary }}>
                                                {user?.name?.charAt(0)?.toUpperCase() || "T"}
                                            </Text>
                                        </View>
                                    )}
                                </Pressable>
                            </View>
                            <Pressable onPress={() => router.push("/(tabs)/trips")}>
                                <View
                                    style={[
                                        styles.searchPill,
                                        { backgroundColor: colors.card, borderColor: colors.border },
                                    ]}
                                >
                                    <Ionicons name="search" size={18} color={colors.textSecondary} />
                                    <Text style={[styles.searchPillText, { color: colors.textMuted }]}>
                                        Search your trips, places...
                                    </Text>
                                </View>
                            </Pressable>
                        </SafeAreaView>
                    </View>
                </View>

                {/* ─── Your Trips Carousel ─────────────────────────────────── */}
                <View style={{ marginTop: -15, marginBottom: 20 }}>
                    {userTrips.length > 0 && (
                        <>
                            <View style={styles.sectionHeaderPadding}>
                                <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                                    Your Trips
                                </Text>
                                <Pressable onPress={() => router.push("/(tabs)/trips")}>
                                    <Text style={[styles.seeAll, { color: colors.primary }]}>View All</Text>
                                </Pressable>
                            </View>

                            <Animated.FlatList
                                data={userTrips}
                                keyExtractor={(t) => t._id}
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                snapToInterval={Dimensions.get("window").width * 0.85 + 16}
                                decelerationRate="fast"
                                contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}
                                onScroll={Animated.event(
                                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                                    { useNativeDriver: true }
                                )}
                                renderItem={({ item, index }) => {
                                    const inputRange = [
                                        (index - 1) * (Dimensions.get("window").width * 0.85 + 16),
                                        index * (Dimensions.get("window").width * 0.85 + 16),
                                        (index + 1) * (Dimensions.get("window").width * 0.85 + 16),
                                    ];
                                    const scale = scrollX.interpolate({
                                        inputRange,
                                        outputRange: [0.93, 1, 0.93],
                                        extrapolate: "clamp",
                                    });
                                    const opacity = scrollX.interpolate({
                                        inputRange,
                                        outputRange: [0.75, 1, 0.75],
                                        extrapolate: "clamp",
                                    });

                                    const isActive = item.status === "active";

                                    return (
                                        <Animated.View
                                            style={{
                                                transform: [{ scale }],
                                                opacity,
                                                width: Dimensions.get("window").width * 0.85,
                                            }}
                                        >
                                            <Pressable
                                                onPress={() => router.push(`/trip/${item._id}`)}
                                                style={({ pressed }) => [
                                                    styles.tripCardContainer,
                                                    { transform: [{ scale: pressed ? 0.97 : 1 }] },
                                                ]}
                                            >
                                                <LinearGradient
                                                    colors={
                                                        isActive
                                                            ? ["#4F46E5", "#3730A3"]
                                                            : isDark
                                                            ? ["#202028", "#16161C"]
                                                            : ["#FFFFFF", "#F6F7FA"]
                                                    }
                                                    start={{ x: 0, y: 0 }}
                                                    end={{ x: 1, y: 1 }}
                                                    style={[
                                                        styles.tripCard,
                                                        !isActive && {
                                                            borderWidth: 1,
                                                            borderColor: colors.border,
                                                        },
                                                    ]}
                                                >
                                                    {/* Top Badges */}
                                                    <View style={styles.tripHeader}>
                                                        <View
                                                            style={[
                                                                styles.statusBadge,
                                                                {
                                                                    backgroundColor: isActive
                                                                        ? "rgba(255,255,255,0.22)"
                                                                        : colors.primary + "18",
                                                                },
                                                            ]}
                                                        >
                                                            <View
                                                                style={[
                                                                    styles.liveDot,
                                                                    {
                                                                        backgroundColor: isActive
                                                                            ? "#10B981"
                                                                            : colors.primary,
                                                                    },
                                                                ]}
                                                            />
                                                            <Text
                                                                style={[
                                                                    styles.statusBadgeText,
                                                                    { color: isActive ? "#FFF" : colors.primary },
                                                                ]}
                                                            >
                                                                {isActive ? "ACTIVE JOURNEY" : "PLANNED TRIP"}
                                                            </Text>
                                                        </View>
                                                        <Ionicons
                                                            name="chevron-forward"
                                                            size={18}
                                                            color={isActive ? "#FFF" : colors.textMuted}
                                                        />
                                                    </View>

                                                    {/* Title */}
                                                    <Text
                                                        style={[
                                                            styles.tripTitle,
                                                            { color: isActive ? "#FFF" : colors.text },
                                                        ]}
                                                        numberOfLines={1}
                                                    >
                                                        {item.title}
                                                    </Text>

                                                    {/* Destination with route line */}
                                                    <View style={styles.tripMetaRow}>
                                                        <View
                                                            style={[
                                                                styles.metaIconCircle,
                                                                {
                                                                    backgroundColor: isActive
                                                                        ? "rgba(255,255,255,0.2)"
                                                                        : colors.primary + "15",
                                                                },
                                                            ]}
                                                        >
                                                            <Ionicons
                                                                name="location"
                                                                size={14}
                                                                color={isActive ? "#FFF" : colors.primary}
                                                            />
                                                        </View>
                                                        <Text
                                                            style={[
                                                                styles.tripDest,
                                                                {
                                                                    color: isActive
                                                                        ? "rgba(255,255,255,0.95)"
                                                                        : colors.textSecondary,
                                                                },
                                                            ]}
                                                            numberOfLines={1}
                                                        >
                                                            {item.destination || "Destination"}
                                                        </Text>
                                                    </View>

                                                    {/* Dates */}
                                                    <View style={styles.tripMetaRow}>
                                                        <View
                                                            style={[
                                                                styles.metaIconCircle,
                                                                {
                                                                    backgroundColor: isActive
                                                                        ? "rgba(255,255,255,0.2)"
                                                                        : colors.primary + "15",
                                                                },
                                                            ]}
                                                        >
                                                            <Ionicons
                                                                name="calendar-outline"
                                                                size={14}
                                                                color={isActive ? "#FFF" : colors.primary}
                                                            />
                                                        </View>
                                                        <Text
                                                            style={[
                                                                styles.tripDateText,
                                                                {
                                                                    color: isActive
                                                                        ? "rgba(255,255,255,0.9)"
                                                                        : colors.textSecondary,
                                                                },
                                                            ]}
                                                        >
                                                            {formatDate(item.startDate)} — {formatDate(item.endDate) || "Ongoing"}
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

                {/* ─── Main Content Container ─────────────────────────────── */}
                <View style={{ paddingHorizontal: 20 }}>
                    {/* ─── Trending Trips ─────────────────────────────────── */}
                    <View style={styles.sectionTitleRow}>
                        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                            Trending Trips
                        </Text>
                        <Text style={[styles.trendingSubtitle, { color: colors.textSecondary }]}>
                            Recommended Routes
                        </Text>
                    </View>

                    <View style={{ marginBottom: 24 }}>
                        {suggestedRoutes.map((route, i) => (
                            <Pressable
                                key={i}
                                onPress={() => setSelectedSuggested(route)}
                                style={({ pressed }) => [
                                    styles.realTrendingCard,
                                    {
                                        backgroundColor: colors.card,
                                        borderColor: colors.border,
                                        transform: [{ scale: pressed ? 0.98 : 1 }],
                                    },
                                ]}
                            >
                                <View style={styles.trendingImgWrapper}>
                                    <Image source={route.image} style={styles.trendingImg} resizeMode="cover" />
                                    <LinearGradient
                                        colors={["transparent", "rgba(0,0,0,0.78)"]}
                                        style={styles.imgGradient}
                                    />
                                    {/* Top Left: Region tag badge */}
                                    <View style={styles.routeTagBadge}>
                                        <Ionicons name="sparkles" size={12} color="#FFF" />
                                        <Text style={styles.routeTagText}>{route.state || "Trending"}</Text>
                                    </View>

                                    {/* Top Right: Real Rating Badge */}
                                    <View style={styles.ratingBadge}>
                                        <Ionicons name="star" size={12} color="#FBBF24" />
                                        <Text style={styles.ratingScore}>{route.rating}</Text>
                                        <Text style={styles.reviewsCount}>({route.reviews})</Text>
                                    </View>

                                    {/* Bottom overlaid route & real place highlight */}
                                    <View style={styles.imgRouteBar}>
                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                <Text style={styles.imgRouteFrom}>{route.from}</Text>
                                                <Ionicons name="arrow-forward" size={15} color="#FFF" style={{ marginHorizontal: 6 }} />
                                                <Text style={styles.imgRouteTo}>{route.to}</Text>
                                            </View>
                                            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 3 }}>
                                                <Ionicons name="location" size={13} color="#60A5FA" style={{ marginRight: 4 }} />
                                                <Text style={styles.imgPlaceTag} numberOfLines={1}>
                                                    {route.placeTag}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                </View>

                                {/* Card Body */}
                                <View style={styles.trendingCardBody}>
                                    <View style={styles.trendingCardMeta}>
                                        <View style={styles.daysPill}>
                                            <Ionicons name="time-outline" size={14} color={colors.primary} />
                                            <Text style={[styles.daysText, { color: colors.textSecondary }]}>
                                                {route.days}
                                            </Text>
                                        </View>
                                        <View style={[styles.budgetBox, { backgroundColor: colors.success + "15" }]}>
                                            <Text style={[styles.budgetText, { color: colors.success }]}>
                                                {route.budget}
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />
                                    <View style={styles.cardActionRow}>
                                        <Text style={[styles.viewPlanPrompt, { color: colors.textMuted }]}>
                                            Tap to view itinerary & budget
                                        </Text>
                                        <View style={[styles.actionChevron, { backgroundColor: colors.primary + "15" }]}>
                                            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                                        </View>
                                    </View>
                                </View>
                            </Pressable>
                        ))}
                    </View>

                    {/* ─── Current Location Card ──────────────────────────── */}
                    <View style={styles.sectionTitleRow}>
                        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                            Live GPS Location
                        </Text>
                        <Pressable onPress={() => getCurrentLocation()} style={{ flexDirection: "row", alignItems: "center" }}>
                            {locLoading && (
                                <Ionicons name="sync" size={14} color={colors.primary} style={{ marginRight: 4 }} />
                            )}
                            <Text style={[styles.seeAll, { color: colors.primary }]}>
                                {locLoading ? "Locating..." : "Refresh"}
                            </Text>
                        </Pressable>
                    </View>

                    <Pressable
                        onPress={() => router.push("/(tabs)/map")}
                        style={({ pressed }) => [
                            styles.realLocationCard,
                            {
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                                transform: [{ scale: pressed ? 0.98 : 1 }],
                            },
                        ]}
                    >
                        <View style={styles.locationTopRow}>
                            <View style={[styles.locationIconBox, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name="navigate" size={20} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 2 }}>
                                    <View style={styles.liveGpsDot} />
                                    <Text style={[styles.gpsStatusLabel, { color: colors.textSecondary }]}>
                                        GPS RADAR ACTIVE
                                    </Text>
                                </View>
                                <Text style={[styles.locationAddressText, { color: colors.text }]} numberOfLines={2}>
                                    {address || (locLoading ? "Detecting exact position..." : "Tap to enable live coordinates")}
                                </Text>
                            </View>
                            <View style={[styles.openMapBtn, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name="map-outline" size={16} color={colors.primary} />
                            </View>
                        </View>

                        {location && (
                            <View style={[styles.locationBottomRow, { borderTopColor: colors.border }]}>
                                <View style={styles.coordChip}>
                                    <Ionicons name="location-outline" size={13} color={colors.textMuted} style={{ marginRight: 4 }} />
                                    <Text style={[styles.coordText, { color: colors.textMuted }]}>
                                        {location.latitude?.toFixed(4)}, {location.longitude?.toFixed(4)}
                                    </Text>
                                </View>
                                {location.accuracy && (
                                    <View style={[styles.accuracyBadge, { backgroundColor: colors.success + "15" }]}>
                                        <Text style={[styles.accuracyText, { color: colors.success }]}>
                                            ±{location.accuracy?.toFixed(0)}m accuracy
                                        </Text>
                                    </View>
                                )}
                            </View>
                        )}
                    </Pressable>

                    {/* ─── Recent Incidents ───────────────────────────────── */}
                    {recentIncidents.length > 0 && (
                        <>
                            <View style={[styles.sectionTitleRow, { marginTop: 10 }]}>
                                <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                                    Recent Incidents
                                </Text>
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

            {/* ─── Hamburger Menu Modal ─────────────────────────────────── */}
            <Modal visible={menuVisible} animationType="fade" transparent>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", flexDirection: "row" }}>
                    <View
                        style={{
                            width: "78%",
                            backgroundColor: colors.bg,
                            height: "100%",
                            padding: 24,
                            paddingTop: 60,
                            borderTopRightRadius: 24,
                            borderBottomRightRadius: 24,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center",
                                marginBottom: 30,
                            }}
                        >
                            <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 10 }}>
                                {avatarUri || user?.avatar ? (
                                    <Image
                                        source={{
                                            uri:
                                                avatarUri ||
                                                (user?.avatar?.startsWith("http")
                                                    ? user.avatar
                                                    : `${BASE_DOMAIN}${user.avatar}`),
                                        }}
                                        style={{ width: 48, height: 48, borderRadius: 24, marginRight: 12 }}
                                    />
                                ) : (
                                    <View
                                        style={{
                                            width: 48,
                                            height: 48,
                                            borderRadius: 24,
                                            backgroundColor: colors.primary + "20",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            marginRight: 12,
                                        }}
                                    >
                                        <Text style={{ fontSize: 20, fontWeight: "700", color: colors.primary }}>
                                            {user?.name?.charAt(0)?.toUpperCase() || "U"}
                                        </Text>
                                    </View>
                                )}
                                <View style={{ flex: 1 }}>
                                    <Text
                                        style={{ fontSize: 18, fontWeight: "800", color: colors.text }}
                                        numberOfLines={1}
                                    >
                                        {user?.name || "Explorer"}
                                    </Text>
                                    <Text
                                        style={{ fontSize: 12, fontWeight: "500", color: colors.textSecondary }}
                                        numberOfLines={1}
                                    >
                                        {user?.email || ""}
                                    </Text>
                                </View>
                            </View>
                            <Pressable onPress={() => setMenuVisible(false)}>
                                <Ionicons name="close" size={26} color={colors.textSecondary} />
                            </Pressable>
                        </View>

                        {hamburgerMenuItems.map((item, i) => (
                            <Pressable
                                key={i}
                                onPress={() => {
                                    setMenuVisible(false);
                                    router.push(item.route);
                                }}
                                style={({ pressed }) => [
                                    {
                                        flexDirection: "row",
                                        alignItems: "center",
                                        paddingVertical: 18,
                                        borderBottomWidth: 1,
                                        borderBottomColor: colors.border,
                                        backgroundColor: pressed ? colors.border + "30" : "transparent",
                                    },
                                ]}
                            >
                                <View
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: 12,
                                        backgroundColor: item.color + "15",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Ionicons name={item.icon} size={20} color={item.color} />
                                </View>
                                <Text
                                    style={{ fontSize: 16, fontWeight: "600", color: colors.text, marginLeft: 16 }}
                                >
                                    {item.label}
                                </Text>
                            </Pressable>
                        ))}

                        <View style={{ marginTop: "auto", marginBottom: 30, alignItems: "center" }}>
                            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "600" }}>
                                TripGuard App v1.0.0
                            </Text>
                        </View>
                    </View>
                    <Pressable style={{ flex: 1 }} onPress={() => setMenuVisible(false)} />
                </View>
            </Modal>

            {/* ─── Suggested Trip Details Modal ─────────────────────────── */}
            <Modal visible={!!selectedSuggested} animationType="slide" transparent>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" }}>
                    <View
                        style={{
                            backgroundColor: colors.bg,
                            borderTopLeftRadius: 30,
                            borderTopRightRadius: 30,
                            overflow: "hidden",
                            paddingBottom: 30,
                        }}
                    >
                        {selectedSuggested && (
                            <>
                                <Image source={selectedSuggested.image} style={{ width: "100%", height: 200 }} />
                                <Pressable
                                    style={{
                                        position: "absolute",
                                        top: 16,
                                        right: 16,
                                        width: 36,
                                        height: 36,
                                        borderRadius: 18,
                                        backgroundColor: "rgba(0,0,0,0.5)",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                    onPress={() => setSelectedSuggested(null)}
                                >
                                    <Ionicons name="close" size={20} color="#FFF" />
                                </Pressable>
                                <View style={{ padding: 24 }}>
                                    <View style={{ flexDirection: "column", marginBottom: 16 }}>
                                        <LocationSearchInput
                                            zIndex={10}
                                            icon="location-outline"
                                            label="From"
                                            value={selectedSuggested.from}
                                            onSelect={(v) =>
                                                setSelectedSuggested({ ...selectedSuggested, from: v })
                                            }
                                        />
                                        <LocationSearchInput
                                            zIndex={9}
                                            icon="flag-outline"
                                            label="To"
                                            value={selectedSuggested.to}
                                            onSelect={(v) =>
                                                setSelectedSuggested({ ...selectedSuggested, to: v })
                                            }
                                        />
                                    </View>

                                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 10, flexWrap: "wrap" }}>
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                backgroundColor: colors.primary + "15",
                                                paddingHorizontal: 12,
                                                paddingVertical: 6,
                                                borderRadius: 12,
                                            }}
                                        >
                                            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                                            <Text
                                                style={{
                                                    marginLeft: 6,
                                                    fontSize: 12,
                                                    fontWeight: "700",
                                                    color: colors.primary,
                                                }}
                                            >
                                                {selectedSuggested.days}
                                            </Text>
                                        </View>
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                backgroundColor: colors.success + "15",
                                                paddingHorizontal: 12,
                                                paddingVertical: 6,
                                                borderRadius: 12,
                                            }}
                                        >
                                            <Ionicons name="wallet-outline" size={16} color={colors.success} />
                                            <Text
                                                style={{
                                                    marginLeft: 6,
                                                    fontSize: 12,
                                                    fontWeight: "700",
                                                    color: colors.success,
                                                }}
                                            >
                                                {selectedSuggested.budget}
                                            </Text>
                                        </View>
                                        {selectedSuggested.rating && (
                                            <View
                                                style={{
                                                    flexDirection: "row",
                                                    alignItems: "center",
                                                    backgroundColor: "#FBBF2420",
                                                    paddingHorizontal: 12,
                                                    paddingVertical: 6,
                                                    borderRadius: 12,
                                                }}
                                            >
                                                <Ionicons name="star" size={14} color="#F59E0B" />
                                                <Text
                                                    style={{
                                                        marginLeft: 6,
                                                        fontSize: 12,
                                                        fontWeight: "800",
                                                        color: isDark ? "#FBBF24" : "#D97706",
                                                    }}
                                                >
                                                    {selectedSuggested.rating} ({selectedSuggested.reviews} reviews)
                                                </Text>
                                            </View>
                                        )}
                                    </View>

                                    {selectedSuggested.placeTag && (
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                marginBottom: 14,
                                                backgroundColor: colors.card,
                                                padding: 10,
                                                borderRadius: 12,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                            }}
                                        >
                                            <Ionicons name="location" size={16} color={colors.primary} style={{ marginRight: 6 }} />
                                            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, flex: 1 }}>
                                                {selectedSuggested.placeTag}
                                            </Text>
                                        </View>
                                    )}

                                    <Text
                                        style={{
                                            fontSize: 15,
                                            lineHeight: 22,
                                            color: colors.textSecondary,
                                            marginBottom: 24,
                                        }}
                                    >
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

            {/* ─── Onboarding Modal ─────────────────────────────────────── */}
            <Modal visible={onboardingVisible} animationType="fade" transparent>
                <KeyboardAvoidingView
                    style={styles.onboardingOverlay}
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                    <View style={[styles.onboardingCard, { backgroundColor: colors.bg }]}>
                        <Ionicons
                            name="shield-checkmark"
                            size={60}
                            color={colors.primary}
                            style={{ alignSelf: "center", marginBottom: 15 }}
                        />
                        <Text style={[styles.onboardingTitle, { color: colors.text }]}>Welcome to TripGuard!</Text>
                        <Text style={[styles.onboardingSub, { color: colors.textSecondary }]}>
                            For your safety, please add at least one trusted emergency contact before continuing. This information will be used to send an SOS.
                        </Text>

                        <Pressable
                            onPress={openContactPicker}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                backgroundColor: colors.card,
                                padding: 14,
                                borderRadius: 12,
                                marginBottom: 15,
                                justifyContent: "center",
                                borderColor: colors.primary,
                                borderWidth: 1,
                            }}
                        >
                            <Ionicons name="people-circle" size={24} color={colors.primary} />
                            <Text style={{ color: colors.primary, fontWeight: "700", marginLeft: 8 }}>
                                Sync Device Contacts
                            </Text>
                        </Pressable>

                        <Text
                            style={{
                                textAlign: "center",
                                color: colors.textSecondary,
                                marginBottom: 15,
                                fontSize: 13,
                                fontWeight: "700",
                            }}
                        >
                            OR ENTER MANUALLY
                        </Text>

                        <ScrollView
                            style={{ maxHeight: Dimensions.get("window").height * 0.45 }}
                            showsVerticalScrollIndicator={false}
                        >
                            {onboardingForms.map((form, index) => (
                                <View key={index} style={{ marginBottom: 20 }}>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            marginBottom: 10,
                                        }}
                                    >
                                        <Text style={{ color: colors.primary, fontWeight: "bold" }}>
                                            Contact #{index + 1}
                                        </Text>
                                        {index > 0 && (
                                            <Pressable
                                                onPress={() => {
                                                    const newForms = [...onboardingForms];
                                                    newForms.splice(index, 1);
                                                    setOnboardingForms(newForms);
                                                }}
                                            >
                                                <Ionicons name="trash-outline" size={20} color="#ef4444" />
                                            </Pressable>
                                        )}
                                    </View>
                                    <Input
                                        icon="person-outline"
                                        label="Contact Name *"
                                        value={form.name}
                                        onChangeText={(v) => {
                                            const newForms = [...onboardingForms];
                                            newForms[index].name = v;
                                            setOnboardingForms(newForms);
                                        }}
                                        placeholder="e.g. Guardian / Family"
                                    />
                                    <Input
                                        icon="call-outline"
                                        label="Phone Number *"
                                        value={form.phone}
                                        onChangeText={(v) => {
                                            const newForms = [...onboardingForms];
                                            newForms[index].phone = v;
                                            setOnboardingForms(newForms);
                                        }}
                                        placeholder="e.g. +91 9876543210"
                                        keyboardType="phone-pad"
                                    />
                                    <Input
                                        icon="mail-outline"
                                        label="Email Address (SOS Backup)"
                                        value={form.email}
                                        onChangeText={(v) => {
                                            const newForms = [...onboardingForms];
                                            newForms[index].email = v;
                                            setOnboardingForms(newForms);
                                        }}
                                        placeholder="e.g. family@example.com"
                                        keyboardType="email-address"
                                    />
                                </View>
                            ))}
                        </ScrollView>

                        <Pressable
                            onPress={() =>
                                setOnboardingForms([...onboardingForms, { name: "", phone: "", email: "" }])
                            }
                            style={{ padding: 10, marginTop: -10, marginBottom: 10 }}
                        >
                            <Text
                                style={{
                                    color: colors.primary,
                                    textAlign: "center",
                                    fontWeight: "800",
                                    fontSize: 14,
                                }}
                            >
                                + Add Another Contact
                            </Text>
                        </Pressable>

                        <PrimaryButton
                            title="Save & Secure App"
                            onPress={submitOnboarding}
                            loading={savingContact}
                            style={{ marginTop: 10 }}
                        />
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* ─── Contact Picker Modal ─────────────────────────────────── */}
            <Modal visible={pickerVisible} animationType="slide" transparent>
                <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: 60, paddingHorizontal: 20 }}>
                    <View
                        style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 10,
                        }}
                    >
                        <Text style={{ fontSize: 24, fontWeight: "bold", color: colors.text }}>
                            Sync Contacts
                        </Text>
                        <Pressable onPress={() => setPickerVisible(false)}>
                            <Ionicons name="close-circle" size={32} color={colors.textSecondary} />
                        </Pressable>
                    </View>

                    <Input
                        icon="search-outline"
                        placeholder="Search contacts..."
                        value={contactSearch}
                        onChangeText={setContactSearch}
                    />

                    {phonebookError ? (
                        <View style={{ alignItems: "center", marginTop: 50 }}>
                            <Ionicons name="alert-circle" size={48} color={colors.primary} />
                            <Text style={{ color: colors.text, fontSize: 16, marginTop: 15, textAlign: "center" }}>
                                Please allow Contacts access in your device settings to use this feature.
                            </Text>
                        </View>
                    ) : phonebookLoading && phonebookContacts.length === 0 ? (
                        <Loader />
                    ) : (
                        <FlatList
                            data={filteredPhonebook}
                            keyExtractor={(i) => i.id.toString()}
                            renderItem={({ item }) => (
                                <Pressable
                                    style={{
                                        padding: 18,
                                        borderBottomWidth: 1,
                                        borderColor: colors.border,
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                    }}
                                    onPress={() => {
                                        const newForms = [...onboardingForms];
                                        const emptyIndex = newForms.findIndex((f) => !f.name && !f.phone);
                                        if (emptyIndex !== -1) {
                                            newForms[emptyIndex] = {
                                                _id: null,
                                                name: item.name,
                                                phone: item.phone || "",
                                                email: item.email || "",
                                            };
                                        } else {
                                            newForms.push({
                                                _id: null,
                                                name: item.name,
                                                phone: item.phone || "",
                                                email: item.email || "",
                                            });
                                        }
                                        setOnboardingForms(newForms);
                                        setPickerVisible(false);
                                    }}
                                >
                                    <View>
                                        <Text
                                            style={{
                                                fontSize: 17,
                                                color: colors.text,
                                                fontWeight: "700",
                                                marginBottom: 4,
                                            }}
                                        >
                                            {item.name}
                                        </Text>
                                        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                                            {item.phone}
                                        </Text>
                                    </View>
                                    <Ionicons name="add-circle" size={24} color={colors.primary} />
                                </Pressable>
                            )}
                        />
                    )}
                </View>
            </Modal>

            {/* ─── Existing User Contact Review Modal ────────────────────── */}
            <Modal
                visible={existingContactModalVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setExistingContactModalVisible(false)}
            >
                <View style={styles.onboardingOverlay}>
                    <View style={[styles.onboardingCard, { backgroundColor: colors.bg }]}>
                        <Ionicons
                            name="shield-checkmark"
                            size={60}
                            color={colors.success}
                            style={{ alignSelf: "center", marginBottom: 15 }}
                        />
                        <Text style={[styles.onboardingTitle, { color: colors.text }]}>
                            Trusted Contact Review
                        </Text>
                        <Text style={[styles.onboardingSub, { color: colors.textSecondary }]}>
                            Is this still your primary trusted emergency contact?
                        </Text>

                        <View style={{ marginBottom: 25, maxHeight: 200 }}>
                            <ScrollView showsVerticalScrollIndicator={false}>
                                {(Array.isArray(primaryContact) ? primaryContact : [primaryContact]).map(
                                    (contact, idx) => (
                                        <View
                                            key={idx}
                                            style={{
                                                backgroundColor: colors.card,
                                                padding: 18,
                                                borderRadius: 16,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                                marginBottom: 10,
                                                shadowColor: "#000",
                                                shadowOpacity: 0.1,
                                                shadowRadius: 10,
                                                elevation: 5,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 20,
                                                    color: colors.text,
                                                    fontWeight: "900",
                                                    marginBottom: 4,
                                                }}
                                            >
                                                {contact?.name}
                                            </Text>
                                            <Text
                                                style={{
                                                    color: colors.textSecondary,
                                                    fontSize: 15,
                                                    fontWeight: "500",
                                                }}
                                            >
                                                {contact?.phone}
                                            </Text>
                                            {contact?.email ? (
                                                <Text
                                                    style={{
                                                        color: colors.primary,
                                                        fontSize: 13,
                                                        marginTop: 4,
                                                    }}
                                                >
                                                    {contact.email}
                                                </Text>
                                            ) : null}
                                        </View>
                                    )
                                )}
                            </ScrollView>
                        </View>

                        <PrimaryButton
                            title="Yes, Keep It (Save)"
                            onPress={async () => {
                                setExistingContactModalVisible(false);
                                const storageKey =
                                    "hasShownTrustedContact_" + (user?._id || user?.email || "unknown");
                                await AsyncStorage.setItem(storageKey, "true").catch(() => {});
                            }}
                            style={{ marginBottom: 12 }}
                        />
                        <Pressable
                            onPress={async () => {
                                setExistingContactModalVisible(false);
                                const storageKey =
                                    "hasShownTrustedContact_" + (user?._id || user?.email || "unknown");
                                await AsyncStorage.setItem(storageKey, "true").catch(() => {});
                                router.push("/(tabs)/contacts");
                            }}
                            style={{ padding: 10 }}
                        >
                            <Text
                                style={{
                                    color: colors.primary,
                                    textAlign: "center",
                                    fontWeight: "800",
                                    fontSize: 15,
                                }}
                            >
                                No, Edit Contact
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: {
        flex: 1,
    },
    scroll: {
        paddingBottom: 110,
    },
    // Hero Header
    heroHeader: {
        width: "100%",
        marginBottom: 24,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        elevation: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 14,
    },
    heroBackground: {
        paddingHorizontal: 22,
        paddingBottom: 28,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        overflow: "hidden",
    },
    headerTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 8,
        marginBottom: 18,
    },
    avatarBtn: {
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1.5,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
    },
    profileAvatarBox: {
        width: 46,
        height: 46,
        borderRadius: 23,
        overflow: "hidden",
        borderWidth: 2,
        elevation: 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
    },
    avatarImg: {
        width: "100%",
        height: "100%",
    },
    dateSub: {
        fontSize: 12,
        fontWeight: "600",
        textTransform: "uppercase",
        letterSpacing: 1.1,
        marginBottom: 3,
    },
    welcomeRow: {
        flexDirection: "row",
        alignItems: "baseline",
        flexWrap: "wrap",
    },
    welcomeBase: {
        fontSize: 24,
        fontWeight: "400",
        fontFamily: "GreatVibes_400Regular",
    },
    welcomeName: {
        fontSize: 26,
        fontFamily: "PlayfairDisplay_700Bold",
        fontWeight: "700",
    },
    searchPill: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 18,
        paddingVertical: 13,
        borderRadius: 20,
        borderWidth: 1,
        marginTop: 6,
        elevation: 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
    },
    searchPillText: {
        marginLeft: 10,
        fontSize: 14,
        fontWeight: "500",
    },
    // Section Header
    sectionHeaderPadding: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 20,
        marginBottom: 14,
    },
    sectionTitle: {
        fontSize: 22,
        fontFamily: "PlayfairDisplay_700Bold",
        marginBottom: 14,
    },
    sectionTitleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 14,
    },
    trendingSubtitle: {
        fontSize: 12,
        fontWeight: "600",
    },
    seeAll: {
        fontSize: 13,
        fontWeight: "700",
    },
    // Real Trip Cards
    tripCardContainer: {
        elevation: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.16,
        shadowRadius: 14,
        borderRadius: 22,
    },
    tripCard: {
        borderRadius: 22,
        padding: 22,
    },
    tripHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        gap: 6,
    },
    liveDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    statusBadgeText: {
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    tripTitle: {
        fontSize: 22,
        fontFamily: "PlayfairDisplay_700Bold",
        marginBottom: 10,
    },
    tripMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 6,
        gap: 8,
    },
    metaIconCircle: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
    },
    tripDest: {
        fontSize: 14,
        fontWeight: "600",
        flex: 1,
    },
    tripDateText: {
        fontSize: 13,
        fontWeight: "500",
    },
    // Real Trending Cards
    realTrendingCard: {
        width: "100%",
        marginBottom: 18,
        borderRadius: 22,
        borderWidth: 1,
        overflow: "hidden",
        elevation: 5,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
    },
    trendingImgWrapper: {
        width: "100%",
        height: 165,
        position: "relative",
    },
    trendingImg: {
        width: "100%",
        height: "100%",
    },
    imgGradient: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 80,
    },
    routeTagBadge: {
        position: "absolute",
        top: 12,
        left: 12,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.55)",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        gap: 4,
    },
    routeTagText: {
        color: "#FFF",
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.5,
    },
    ratingBadge: {
        position: "absolute",
        top: 12,
        right: 12,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.65)",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        gap: 3,
    },
    ratingScore: {
        color: "#FFF",
        fontSize: 12,
        fontWeight: "800",
    },
    reviewsCount: {
        color: "rgba(255,255,255,0.75)",
        fontSize: 10,
        fontWeight: "600",
    },
    imgRouteBar: {
        position: "absolute",
        bottom: 12,
        left: 14,
        right: 14,
        flexDirection: "row",
        alignItems: "center",
    },
    imgRouteFrom: {
        color: "#FFF",
        fontSize: 20,
        fontWeight: "900",
        textShadowColor: "rgba(0,0,0,0.5)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 4,
    },
    imgRouteTo: {
        color: "#FFF",
        fontSize: 20,
        fontWeight: "900",
        textShadowColor: "rgba(0,0,0,0.5)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 4,
    },
    imgPlaceTag: {
        color: "rgba(255,255,255,0.92)",
        fontSize: 12,
        fontWeight: "600",
        textShadowColor: "rgba(0,0,0,0.6)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },
    trendingCardBody: {
        padding: 16,
    },
    trendingCardMeta: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    daysPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    daysText: {
        fontSize: 13,
        fontWeight: "700",
    },
    budgetBox: {
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 10,
    },
    budgetText: {
        fontSize: 14,
        fontWeight: "900",
    },
    cardDivider: {
        height: 1,
        marginVertical: 12,
    },
    cardActionRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    viewPlanPrompt: {
        fontSize: 12,
        fontWeight: "500",
    },
    actionChevron: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    // Real Location Card
    realLocationCard: {
        borderRadius: 22,
        padding: 18,
        marginBottom: 24,
        borderWidth: 1,
        elevation: 5,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 10,
    },
    locationTopRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    locationIconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    liveGpsDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "#10B981",
        marginRight: 6,
    },
    gpsStatusLabel: {
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    locationAddressText: {
        fontSize: 15,
        fontWeight: "700",
        lineHeight: 20,
    },
    openMapBtn: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 10,
    },
    locationBottomRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
    },
    coordChip: {
        flexDirection: "row",
        alignItems: "center",
    },
    coordText: {
        fontSize: 12,
        fontWeight: "500",
    },
    accuracyBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    accuracyText: {
        fontSize: 11,
        fontWeight: "700",
    },
    // Onboarding Modal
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
