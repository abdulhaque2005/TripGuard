import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, Keyboard } from "react-native";
import { useState, useRef, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useTheme } from "../context/ThemeContext";

const getLocationNameParts = (placeName, address = {}) => {
    const locality = address.city || address.town || address.village || address.municipality || "";
    const placeLabel = locality.trim() || placeName?.trim() || "";
    const sameAsLocality = (part) => part?.trim().toLowerCase() === locality.trim().toLowerCase();
    const district = address.state_district || address.district || address.city_district ||
        (sameAsLocality(address.county) ? "" : address.county) || "";
    const parts = [
        placeLabel,
        district,
        address.state,
        address.country,
    ].filter(Boolean).map((part) => part.trim());


    return parts.filter((part, index) =>
        parts.findIndex((candidate) => candidate.toLowerCase() === part.toLowerCase()) === index
    );
};

export default function LocationSearchInput({ label, value, onSelect, onSelectFull, placeholder, icon = "location-outline", zIndex = 1 }) {
    const { colors, isDark } = useTheme();
    const [query, setQuery] = useState(value || "");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const debounceRef = useRef(null);
    const inputRef = useRef(null);

    const handleUseCurrentLocation = async () => {
        setLoading(true);
        setShowResults(false);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== "granted") {
                setQuery("Permission Denied");
                onSelect("");
                setLoading(false);
                return;
            }

            const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            const lat = current.coords.latitude;
            const lon = current.coords.longitude;

            let realAddressName = "";
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`, {
                    headers: { "User-Agent": "TripGuard/1.0", "Accept-Language": "en" }
                });
                const data = await res.json();
                if (data && data.address) {
                    const addr = data.address;
                    const city = addr.city || addr.town || addr.village || addr.county || "";
                    const state = addr.state || "";

                    let parts = [city, state].filter(Boolean);
                    if (parts.length === 0 && data.display_name) {
                        parts = data.display_name.split(",").map(p => p.trim());
                    }
                    realAddressName = [...new Set(parts)].slice(0, 3).join(", ");
                }
            } catch (e) {
                console.log("Reverse geocode fetch failed:", e);
            }

            if (!realAddressName) {
                realAddressName = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
            }

            setQuery(realAddressName);
            Keyboard.dismiss();
            inputRef.current?.blur();
            if (onSelect) onSelect(realAddressName);
            if (onSelectFull) onSelectFull({ lat, lon, name: realAddressName });
        } catch (err) {
            console.log("Current location error:", err);
            setQuery("Current Location");
            onSelect("Current Location");
        } finally {
            setLoading(false);
        }
    };

    const searchLocation = useCallback(async (text) => {
        if (text.length < 3) {
            setResults([]);
            if (text.length === 0) setShowResults(true);
            else setShowResults(false);
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(text)}&limit=6&addressdetails=1`,
                {
                    headers: {
                        "Accept-Language": "en",
                        "User-Agent": "TripGuard/1.0",
                    },
                }
            );
            const data = await response.json();
            const formatted = data.map((item) => {
                const placeName = item.name || item.display_name.split(",")[0]?.trim();
                const nameParts = getLocationNameParts(placeName, item.address);
                return {
                    id: item.place_id.toString(),
                    name: nameParts.join(", "),
                    placeName: nameParts[0] || "",
                    detailName: nameParts.slice(1).join(", "),
                    lat: parseFloat(item.lat),
                    lon: parseFloat(item.lon),
                    type: item.type,
                };
            });

            if (formatted.length === 0) {
                try {
                    const pRes = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(text)}&limit=6`);
                    const pData = await pRes.json();
                    if (pData.features && pData.features.length > 0) {
                        const pFormatted = pData.features.map((f) => {
                            const placeName = f.properties.name || f.properties.city || "";
                            const nameParts = getLocationNameParts(placeName, f.properties);
                            return {
                                id: f.properties.osm_id?.toString() || Math.random().toString(),
                                name: nameParts.join(", "),
                                placeName: nameParts[0] || "",
                                detailName: nameParts.slice(1).join(", "),
                                lat: f.geometry.coordinates[1],
                                lon: f.geometry.coordinates[0],
                                type: f.properties.osm_value || "location",
                            };
                        });
                        setResults(pFormatted.filter(i => i.name));
                        setShowResults(true);
                        return;
                    }
                } catch (e) { }
            }

            setResults(formatted);
            setShowResults(true);
        } catch (err) {
            console.log("Location search error:", err);
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleChangeText = (text) => {
        setQuery(text);
        onSelect(text);

        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            searchLocation(text);
        }, 400);
    };

    const handleSelectResult = (item) => {
        const displayName = item.name.trim();

        setQuery(displayName);
        Keyboard.dismiss();
        inputRef.current?.blur();
        if (onSelect) onSelect(displayName);
        if (onSelectFull) onSelectFull({ lat: item.lat, lon: item.lon, name: displayName });
        setShowResults(false);
        setResults([]);
    };

    const getIcon = (type) => {
        switch (type) {
            case "city": case "town": case "village": return "business-outline";
            case "aerodrome": case "airport": return "airplane-outline";
            case "railway": case "station": return "train-outline";
            default: return "location-outline";
        }
    };

    return (
        <View style={[styles.container, { zIndex: zIndex }]}>
            {label && <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}

            <View style={[
                styles.inputContainer,
                {
                    backgroundColor: colors.inputBg,
                    borderColor: showResults ? colors.primary : colors.border,
                    borderWidth: 1.5,
                    shadowColor: isDark ? "transparent" : "#000",
                    elevation: isDark ? 0 : 3,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.05,
                    shadowRadius: 5,
                }
            ]}>
                <Pressable
                    onPress={handleUseCurrentLocation}
                    style={styles.iconWrapper}
                >
                    <Ionicons name={icon} size={20} color={showResults ? colors.primary : colors.primaryDark} />
                    <View style={[styles.iconSeparator, { backgroundColor: colors.border }]} />
                </Pressable>

                <TextInput
                    ref={inputRef}
                    style={[styles.input, { color: colors.text }]}
                    value={query}
                    onChangeText={handleChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={colors.textMuted}
                    onFocus={() => { if (query.length === 0 || query.length >= 3) setShowResults(true); }}
                    onBlur={() => setTimeout(() => setShowResults(false), 300)}
                />

                {loading && (
                    <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 12 }} />
                )}

                {query.length > 0 && !loading && (
                    <Pressable onPress={() => { setQuery(""); onSelect(""); setResults([]); setShowResults(true); }} style={{ paddingRight: 12 }}>
                        <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                    </Pressable>
                )}
            </View>

            {showResults && (
                <View style={[styles.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    {query.length === 0 ? (
                        <Pressable
                            onPress={handleUseCurrentLocation}
                            style={({ pressed }) => [
                                styles.resultItem,
                                { backgroundColor: pressed ? colors.primary + "10" : "transparent" }
                            ]}
                        >
                            <View style={[styles.resultIcon, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name="locate" size={18} color={colors.primary} />
                            </View>
                            <View style={styles.resultInfo}>
                                <Text style={[styles.resultName, { color: colors.primary }]} numberOfLines={1}>
                                    Use Current Location
                                </Text>
                                <Text style={[styles.resultSub, { color: colors.textMuted }]} numberOfLines={1}>
                                    GPS / Device Location
                                </Text>
                            </View>
                        </Pressable>
                    ) : (
                        <View>
                            {results.map((item) => (
                                <Pressable
                                    key={item.id}
                                    onPress={() => handleSelectResult(item)}
                                    style={({ pressed }) => [
                                        styles.resultItem,
                                        { backgroundColor: pressed ? colors.primary + "10" : "transparent" }
                                    ]}
                                >
                                    <View style={[styles.resultIcon, { backgroundColor: colors.primary + "15" }]}>
                                        <Ionicons name={getIcon(item.type)} size={18} color={colors.primary} />
                                    </View>
                                    <View style={styles.resultInfo}>
                                        <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>
                                            {item.placeName || item.name.split(",")[0]}
                                        </Text>
                                        <Text style={[styles.resultSub, { color: colors.textMuted }]} numberOfLines={1}>
                                            {item.detailName}
                                        </Text>
                                    </View>
                                </Pressable>
                            ))}
                        </View>
                    )}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: "700",
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 12,
        overflow: "hidden",
    },
    iconWrapper: {
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 16,
        height: "100%",
    },
    iconSeparator: {
        width: 1,
        height: 24,
        marginHorizontal: 16,
    },
    input: {
        flex: 1,
        paddingRight: 16,
        fontSize: 15,
        fontWeight: "500",
        height: 54,
    },
    dropdown: {
        position: "absolute",
        top: 80,
        left: 0,
        right: 0,
        borderRadius: 16,
        borderWidth: 1,
        maxHeight: 260,
        elevation: 10,
        shadowColor: "#000",
        shadowOpacity: 0.15,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        zIndex: 999,
    },
    resultItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    resultIcon: {
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    resultInfo: {
        flex: 1,
        marginLeft: 14,
    },
    resultName: {
        fontSize: 15,
        fontWeight: "600",
        marginBottom: 2,
    },
    resultSub: {
        fontSize: 12,
        fontWeight: "400",
    },
});
