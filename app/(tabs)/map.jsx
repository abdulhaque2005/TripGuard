import { View, Text, Pressable, StyleSheet, TextInput, Alert, Keyboard } from "react-native";
import { useState, useEffect, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import { useTheme } from "../../context/ThemeContext";
import useLocation from "../../hooks/useLocation";

export default function MapScreen() {
    const { colors, isDark } = useTheme();
    const { location, address, loading, getCurrentLocation, startWatching, stopWatching } = useLocation();
    const [watching, setWatching] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchedMarker, setSearchedMarker] = useState(null);
    const [isSearching, setIsSearching] = useState(false);
    const mapRef = useRef(null);

    useEffect(() => {
        getCurrentLocation();
        return () => stopWatching();
    }, []);

    const centerOnMe = () => {
        if (location && mapRef.current) {
            mapRef.current.animateToRegion({
                latitude: location.latitude,
                longitude: location.longitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
            });
        }
    };

    const toggleWatch = () => {
        if (watching) {
            stopWatching();
        } else {
            startWatching();
        }
        setWatching(!watching);
    };

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        Keyboard.dismiss();
        setIsSearching(true);
        try {
            const results = await Location.geocodeAsync(searchQuery);
            if (results && results.length > 0) {
                const { latitude, longitude } = results[0];
                setSearchedMarker({
                    latitude,
                    longitude,
                    title: searchQuery
                });
                if (mapRef.current) {
                    mapRef.current.animateToRegion({
                        latitude,
                        longitude,
                        latitudeDelta: 0.02,
                        longitudeDelta: 0.02,
                    });
                }
            } else {
                Alert.alert("Not Found", "Could not find this location.");
            }
        } catch (error) {
            Alert.alert("Error", "Search failed. Check your internet connection.");
        } finally {
            setIsSearching(false);
        }
    };

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            <View style={styles.header}>
                <Text style={[styles.title, { color: colors.text }]}>Live Map</Text>
                <View style={styles.headerBtns}>
                    <Pressable onPress={toggleWatch} style={[styles.iconBtn, { backgroundColor: watching ? colors.success + "20" : colors.card }]}>
                        <Ionicons name={watching ? "pause" : "play"} size={18} color={watching ? colors.success : colors.textSecondary} />
                    </Pressable>
                    <Pressable onPress={() => getCurrentLocation()} style={[styles.iconBtn, { backgroundColor: colors.card }]}>
                        <Ionicons name="refresh" size={18} color={colors.textSecondary} />
                    </Pressable>
                </View>
            </View>

            <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Ionicons name="search" size={20} color={colors.textMuted} style={styles.searchIcon} />
                <TextInput
                    style={[styles.searchInput, { color: colors.text }]}
                    placeholder="Search destination..."
                    placeholderTextColor={colors.textMuted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    onSubmitEditing={handleSearch}
                    returnKeyType="search"
                />
                {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery("")} style={styles.clearBtn}>
                        <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                    </Pressable>
                )}
            </View>

            <View style={styles.mapContainer}>
                {(location || searchedMarker) ? (
                    <MapView
                        ref={mapRef}
                        style={styles.map}
                        initialRegion={{
                            latitude: location?.latitude || 0,
                            longitude: location?.longitude || 0,
                            latitudeDelta: 0.01,
                            longitudeDelta: 0.01,
                        }}
                        userInterfaceStyle={isDark ? "dark" : "light"}
                    >
                        {location && (
                            <Marker
                                coordinate={{ latitude: location.latitude, longitude: location.longitude }}
                                title="You are here"
                                description={address || "Current location"}
                                pinColor="blue"
                            />
                        )}
                        {searchedMarker && (
                            <Marker
                                coordinate={{ latitude: searchedMarker.latitude, longitude: searchedMarker.longitude }}
                                title={searchedMarker.title}
                                description="Searched Location"
                                pinColor="red"
                            />
                        )}
                    </MapView>
                ) : (
                    <View style={[styles.mapPlaceholder, { backgroundColor: colors.card }]}>
                        <Ionicons name="map-outline" size={48} color={colors.textMuted} />
                        <Text style={[styles.placeholderText, { color: colors.textMuted }]}>
                            {loading ? "Getting location..." : "Location not available"}
                        </Text>
                    </View>
                )}

                <Pressable onPress={centerOnMe} style={[styles.centerBtn, { backgroundColor: colors.primary }]}>
                    <Ionicons name="locate" size={22} color="#FFF" />
                </Pressable>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    header: {
        flexDirection: "row", justifyContent: "space-between",
        alignItems: "center", paddingHorizontal: 20, paddingVertical: 12,
    },
    title: { fontSize: 24, fontWeight: "800" },
    headerBtns: { flexDirection: "row", gap: 8 },
    iconBtn: {
        width: 38, height: 38, borderRadius: 10,
        alignItems: "center", justifyContent: "center",
    },
    searchContainer: {
        flexDirection: "row", alignItems: "center",
        marginHorizontal: 16, marginBottom: 12,
        paddingHorizontal: 12, height: 48,
        borderRadius: 8, borderWidth: 1,
    },
    searchIcon: { marginRight: 8 },
    searchInput: { flex: 1, fontSize: 16 },
    clearBtn: { padding: 4 },
    mapContainer: { flex: 1, position: "relative" },
    map: { flex: 1 },
    mapPlaceholder: {
        flex: 1, alignItems: "center", justifyContent: "center",
    },
    placeholderText: { fontSize: 14, marginTop: 12 },
    centerBtn: {
        position: "absolute", bottom: 100, right: 16,
        width: 48, height: 48, borderRadius: 24,
        alignItems: "center", justifyContent: "center",
        elevation: 5, shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3, shadowRadius: 4,
    },
});
