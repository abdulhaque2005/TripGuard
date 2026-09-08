import { View, Text, Pressable, StyleSheet, TextInput, Alert, Keyboard } from "react-native";
import { useState, useEffect, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTheme } from "../../context/ThemeContext";
import useLocation from "../../hooks/useLocation";
import LocationSearchInput from "../../components/LocationSearchInput";

export default function MapScreen() {
    const { colors, isDark } = useTheme();
    const { location, address, loading, isWatching, getCurrentLocation, startWatching, stopWatching } = useLocation();
    const [searchQuery, setSearchQuery] = useState("");
    const [originQuery, setOriginQuery] = useState("");
    const [destFull, setDestFull] = useState(null);
    const [originFull, setOriginFull] = useState(null);
    const [searchedCoords, setSearchedCoords] = useState(null);
    const [isSearching, setIsSearching] = useState(false);
    const [routeInfo, setRouteInfo] = useState(null);
    const webViewRef = useRef(null);

    useEffect(() => {
        getCurrentLocation();
        startWatching();
        return () => {
            if (typeof stopWatching === "function") {
                stopWatching();
            }
        };
    }, []);

    // When location updates, move user marker
    useEffect(() => {
        if (location && webViewRef.current) {
            webViewRef.current.injectJavaScript(`
                if(window.userMarker) {
                    window.userMarker.setLatLng([${location.latitude}, ${location.longitude}]);
                } else {
                    window.userMarker = L.marker([${location.latitude}, ${location.longitude}], {
                        icon: L.divIcon({
                            className: '',
                            html: '<div style="width:20px;height:20px;background:#EF4444;border-radius:50%;border:4px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.5);"></div>',
                            iconSize:[20,20], iconAnchor:[10,10]
                        })
                    }).addTo(map).bindTooltip("Me", {permanent: true, direction: "top", offset: [0,-12], className: "custom-tooltip"}).openTooltip();
                    map.setView([${location.latitude}, ${location.longitude}], 15);
                }
                true;
            `);
        }
    }, [location]);

    const handleSearch = async () => {
        if (!searchQuery.trim() || !destFull) {
            Alert.alert("Action Required", "Please select a location from the dropdown suggestions.");
            return;
        }

        Keyboard.dismiss();
        setIsSearching(true);
        setRouteInfo(null);

        try {
            let startLat = originFull ? originFull.lat : location?.latitude;
            let startLon = originFull ? originFull.lon : location?.longitude;

            const lat = destFull.lat;
            const lon = destFull.lon;
            const display_name = destFull.name;

            setSearchedCoords({ lat, lon, name: display_name });

            if (startLat && startLon) {
                webViewRef.current?.injectJavaScript(`
                    if(window.searchMarker) map.removeLayer(window.searchMarker);
                    if(window.routeLayer) map.removeLayer(window.routeLayer);
                    window.searchMarker = L.marker([${lat}, ${lon}], {
                        icon: L.divIcon({
                            className: '',
                            html: '<div style="width:18px;height:18px;background:#3B82F6;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>',
                            iconSize:[18,18], iconAnchor:[9,9]
                        })
                    }).addTo(map).bindPopup("🔍 ${display_name.replace(/"/g, '\\"').replace(/'/g, "\\'")}").openPopup();
                    window.drawRoute(${startLat}, ${startLon}, ${lat}, ${lon});
                    true;
                `);
            } else {
                webViewRef.current?.injectJavaScript(`
                    if(window.searchMarker) map.removeLayer(window.searchMarker);
                    if(window.routeLayer) map.removeLayer(window.routeLayer);
                    window.searchMarker = L.marker([${lat}, ${lon}], {
                        icon: L.divIcon({
                            className: '',
                            html: '<div style="width:18px;height:18px;background:#3B82F6;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>',
                            iconSize:[18,18], iconAnchor:[9,9]
                        })
                    }).addTo(map).bindPopup("🔍 ${display_name.replace(/"/g, '\\"').replace(/'/g, "\\'")}").openPopup();
                    map.flyTo([${lat}, ${lon}], 14, {animate:true, duration:1.5});
                    true;
                `);
            }
        } catch (err) {
            Alert.alert("Error", "Could not draw route. Check connection.");
        } finally {
            setIsSearching(false);
        }
    };

    const centerOnMe = () => {
        if (location && webViewRef.current) {
            webViewRef.current.injectJavaScript(`
                map.flyTo([${location.latitude}, ${location.longitude}], 16, {animate:true, duration:1});
                true;
            `);
        }
    };

    // Leaflet HTML with OpenStreetMap — no API key needed
    const initialLat = location?.latitude ?? 28.6139;   // default Delhi
    const initialLon = location?.longitude ?? 77.2090;

    const mapHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body, #map { width:100%; height:100%; }
    .leaflet-control-attribution { display:none; }
    .custom-tooltip { background-color: #EF4444; color: #FFF; border: none; font-weight: bold; padding: 2px 6px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.3); }
    .custom-tooltip::before { border-top-color: #EF4444 !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: true }).setView([${initialLat}, ${initialLon}], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    window.userMarker = L.marker([${initialLat}, ${initialLon}], {
        icon: L.divIcon({
            className: '',
            html: '<div style="width:20px;height:20px;background:#EF4444;border-radius:50%;border:4px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.5);"></div>',
            iconSize:[20,20], iconAnchor:[10,10]
        })
    }).addTo(map).bindTooltip("Me", {permanent: true, direction: "top", offset: [0,-12], className: "custom-tooltip"}).openTooltip();

    window.searchMarker = null;
    window.routeLayer = null;

    window.drawRoute = async function(lat1, lon1, lat2, lon2) {
      if(window.routeLayer) map.removeLayer(window.routeLayer);
      try {
        let res = await fetch('https://router.project-osrm.org/route/v1/driving/' + lon1 + ',' + lat1 + ';' + lon2 + ',' + lat2 + '?overview=full&geometries=geojson');
        let data = await res.json();
        if(data.routes && data.routes.length > 0) {
          window.routeLayer = L.geoJSON(data.routes[0].geometry, { style: { color: '#3B82F6', weight: 5, opacity: 0.8 } }).addTo(map);
          map.fitBounds(window.routeLayer.getBounds(), { padding: [40, 40] });
          window.ReactNativeWebView.postMessage(JSON.stringify({
             type: 'route_built',
             distance: data.routes[0].distance,
             duration: data.routes[0].duration
          }));
        }
      } catch(e) {}
    }
  </script>
</body>
</html>`;

    const hasLocation = location &&
        typeof location.latitude === "number" &&
        typeof location.longitude === "number";

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.bg }]}>
                <View>
                    <Text style={[styles.title, { color: colors.text }]}>Live Map</Text>
                    {address ? (
                        <Text style={[styles.addressText, { color: colors.textSecondary }]} numberOfLines={1}>
                            📍 {address}
                        </Text>
                    ) : null}
                </View>
                <View style={{ flexDirection: "row", gap: 12 }}>
                    <Pressable
                        onPress={() => isWatching ? stopWatching() : startWatching()}
                        style={[styles.locateBtn, { backgroundColor: isWatching ? colors.danger : colors.card, borderWidth: isWatching ? 0 : 1, borderColor: colors.border }]}
                    >
                        <Ionicons name={isWatching ? "stop-circle" : "play"} size={20} color={isWatching ? "#FFF" : colors.textMuted} />
                    </Pressable>
                </View>
            </View>

            {/* Search Bar Group */}
            <View style={{ paddingHorizontal: 16, marginBottom: 10, gap: 8, zIndex: 100 }}>
                <LocationSearchInput
                    label={undefined}
                    placeholder="From: My Location (or type origin)"
                    value={originQuery}
                    onSelect={setOriginQuery}
                    onSelectFull={setOriginFull}
                    icon="location-outline"
                    zIndex={10}
                />

                <LocationSearchInput
                    label={undefined}
                    placeholder="To: Search destination..."
                    value={searchQuery}
                    onSelect={setSearchQuery}
                    onSelectFull={setDestFull}
                    icon="flag-outline"
                    zIndex={9}
                />

                {searchQuery.length > 0 && (
                    <Pressable
                        onPress={handleSearch}
                        style={[styles.searchBtn, { backgroundColor: colors.primary, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 }]}
                    >
                        <Text style={{ color: "#FFF", fontSize: 13, fontWeight: "700" }}>
                            {isSearching ? "Calculating..." : "Find Route & Calculate Time"}
                        </Text>
                    </Pressable>
                )}
            </View>

            {/* Map */}
            <View style={styles.mapContainer}>
                <WebView
                    ref={webViewRef}
                    style={styles.map}
                    source={{ html: mapHTML }}
                    javaScriptEnabled
                    domStorageEnabled
                    originWhitelist={["*"]}
                    onError={() => Alert.alert("Map Error", "Could not load map. Check internet.")}
                    onMessage={(event) => {
                        try {
                            const data = JSON.parse(event.nativeEvent.data);
                            if (data.type === 'route_built') {
                                setRouteInfo({
                                    dist: (data.distance / 1000).toFixed(1),
                                    mins: Math.ceil(data.duration / 60)
                                });
                            }
                        } catch (e) { }
                    }}
                />

                {/* Loading overlay */}
                {loading && (
                    <View style={styles.loadingOverlay}>
                        <Ionicons name="location" size={30} color={colors.primary} />
                        <Text style={[styles.loadingText, { color: colors.text }]}>Getting location...</Text>
                    </View>
                )}



                {/* Route Info Card */}
                {routeInfo && (
                    <View style={[styles.routeInfoCard, { backgroundColor: colors.card, borderColor: "#3B82F6", borderWidth: 2 }]}>
                        <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 4 }}>Trip Distance</Text>
                        <Text style={{ fontSize: 14, color: colors.textSecondary }}>🚗 {routeInfo.dist} km • Est. {routeInfo.mins} mins driving</Text>
                        <Pressable onPress={() => { setRouteInfo(null); setSearchedCoords(null); setSearchQuery(""); setOriginQuery(""); webViewRef.current?.injectJavaScript('if(window.routeLayer) map.removeLayer(window.routeLayer); if(window.searchMarker) map.removeLayer(window.searchMarker); true;'); }} style={{ position: 'absolute', top: 12, right: 12 }}>
                            <Ionicons name="close" size={20} color={colors.textMuted} />
                        </Pressable>
                    </View>
                )}

                {/* Center on Me button */}
                {hasLocation && (
                    <Pressable onPress={centerOnMe} style={[styles.centerBtn, { backgroundColor: colors.primary }]}>
                        <Ionicons name="locate" size={22} color="#FFF" />
                    </Pressable>
                )}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 20,
        paddingVertical: 10,
    },
    title: { fontSize: 22, fontWeight: "800" },
    addressText: { fontSize: 12, marginTop: 2, maxWidth: 260 },
    locateBtn: {
        width: 40, height: 40, borderRadius: 20,
        alignItems: "center", justifyContent: "center",
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 16,
        marginBottom: 10,
        paddingHorizontal: 12,
        height: 46,
        borderRadius: 12,
        borderWidth: 1,
        gap: 8,
    },
    searchInput: { flex: 1, fontSize: 14 },
    searchBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    mapContainer: { flex: 1, position: "relative" },
    map: { flex: 1 },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(255,255,255,0.85)",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
    },
    loadingText: { fontSize: 15, fontWeight: "600" },
    centerBtn: {
        position: "absolute",
        top: 20,
        right: 16,
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        elevation: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
    },
    routeBtn: {
        position: "absolute",
        bottom: 30,
        left: 16,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        height: 48,
        borderRadius: 24,
        elevation: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
    },
    routeBtnText: { color: "#FFF", fontSize: 15, fontWeight: "700", marginLeft: 8 },
    routeInfoCard: {
        position: "absolute",
        top: 16,
        left: 16,
        right: 16,
        padding: 16,
        borderRadius: 16,
        elevation: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    }
});
