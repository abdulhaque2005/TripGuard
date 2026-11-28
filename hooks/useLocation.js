import { useState, useEffect, useRef } from "react";
import * as Location from "expo-location";

const formatAddress = (placeName, locality, district, state, country) => {
    const place = typeof placeName === "string" ? placeName.trim() : "";
    const local = typeof locality === "string" ? locality.trim() : "";
    const area = typeof district === "string" ? district.trim() : "";
    const same = (left, right) => left.toLowerCase() === right.toLowerCase();
    const districtName = area && !same(area, local) && !place.toLowerCase().includes(area.toLowerCase())
        ? area
        : "";
    const localityName = local && !place.toLowerCase().includes(local.toLowerCase())
        ? local
        : "";
    const parts = [
        place || local,
        districtName || localityName,
        state,
        country,
    ].filter((part) => typeof part === "string" && part.trim())
        .map((part) => part.trim())
        .filter((part) => !part.includes("+") && !part.match(/^[A-Z0-9]{4,5}\+[A-Z0-9]{2,3}/));

    return parts.filter((part, index) =>
        parts.findIndex((candidate) => candidate.toLowerCase() === part.toLowerCase()) === index
    ).join(", ");
};

const formatDisplayName = (displayName) => {
    const parts = displayName.split(",").map((part) => part.trim()).filter(Boolean);
    return parts.filter((part, index) =>
        parts.findIndex((candidate) => candidate.toLowerCase() === part.toLowerCase()) === index
    ).join(", ");
};

const formatExpoAddress = (address) => {
    const locality = address.city || address.town || address.village || "";
    return formatAddress(
        address.name || address.street,
        locality,
        address.subregion || address.district || address.county || "",
        address.region || address.state || "",
        address.country || ""
    );
};

const formatNominatimAddress = (data) => {
    const address = data.address || {};
    const locality = address.city || address.town || address.village || address.municipality || "";
    const county = address.county && address.county.toLowerCase() !== locality.toLowerCase()
        ? address.county
        : "";

    return formatAddress(
        data.name || address.road || address.pedestrian || "",
        locality,
        address.state_district || address.district || address.city_district || county,
        address.state || "",
        address.country || ""
    );
};

export default function useLocation() {
    const [location, setLocation] = useState(null);
    const [address, setAddress] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const watcherRef = useRef(null);

    const getCurrentLocation = async () => {
        setLoading(true);
        setError(null);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== "granted") {
                setError("Location permission denied");
                setLoading(false);
                return null;
            }

            const current = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.High,
            });

            setLocation(current.coords);

            try {
                const reversePromise = Location.reverseGeocodeAsync({
                    latitude: current.coords.latitude,
                    longitude: current.coords.longitude,
                });
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 3000));

                const addressResult = await Promise.race([reversePromise, timeoutPromise]);

                if (addressResult && addressResult.length > 0) {
                    const addr = addressResult[0];
                    const formatted = formatExpoAddress(addr);

                    setAddress(formatted);
                } else {
                    throw new Error("No address result");
                }
            } catch (geoErr) {
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${current.coords.latitude}&lon=${current.coords.longitude}`, {
                        headers: { "User-Agent": "TripGuard/1.0" }
                    });
                    const data = await res.json();
                    if (data && data.display_name) {
                        setAddress(formatNominatimAddress(data) || formatDisplayName(data.display_name));
                    } else {
                        setAddress(`${current.coords.latitude.toFixed(4)}, ${current.coords.longitude.toFixed(4)}`);
                    }
                } catch (fallbackErr) {
                    setAddress(`${current.coords.latitude.toFixed(4)}, ${current.coords.longitude.toFixed(4)}`);
                }
            }

            setLoading(false);
            return current.coords;
        } catch (err) {
            setError("Could not get location");
            setLoading(false);
            return null;
        }
    };

    const [isWatching, setIsWatching] = useState(false);

    const startWatching = async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
            setError("Location permission denied");
            return;
        }

        try {
            await Location.requestBackgroundPermissionsAsync();
        } catch (e) {
            console.log("Background location not supported in this context.");
        }

        if (watcherRef.current) watcherRef.current.remove();

        watcherRef.current = await Location.watchPositionAsync(
            {
                accuracy: Location.Accuracy.High,
                timeInterval: 60000,
                distanceInterval: 50,
            },
            (newLocation) => {
                setLocation(newLocation.coords);

                Location.reverseGeocodeAsync({
                    latitude: newLocation.coords.latitude,
                    longitude: newLocation.coords.longitude
                }).then(addressResult => {
                    if (addressResult && addressResult.length > 0) {
                        const addr = addressResult[0];
                        const formatted = formatExpoAddress(addr);
                        setAddress(formatted);
                    }
                }).catch(() => { });
            }
        );
        setIsWatching(true);
    };

    const stopWatching = () => {
        if (watcherRef.current) {
            watcherRef.current.remove();
            watcherRef.current = null;
        }
        setIsWatching(false);
    };

    useEffect(() => {
        getCurrentLocation();
        return () => {
            stopWatching();
        };
    }, []);

    return {
        location,
        address,
        loading,
        error,
        isWatching,
        getCurrentLocation,
        startWatching,
        stopWatching,
    };
}
