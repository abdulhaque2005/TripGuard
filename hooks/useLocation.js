import { useState, useEffect, useRef } from "react";
import * as Location from "expo-location";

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
                    const formatted = [addr.name, addr.street, addr.city, addr.region, addr.country]
                        .filter(Boolean)
                        .join(", ");
                    setAddress(formatted);
                } else {
                    throw new Error("No address result");
                }
            } catch (geoErr) {
                console.log("Expo Geocoding failed, trying Nominatim fallback...");
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${current.coords.latitude}&lon=${current.coords.longitude}`, {
                        headers: { "User-Agent": "TripGuard/1.0" }
                    });
                    const data = await res.json();
                    if (data && data.display_name) {
                        const parts = data.display_name.split(",").slice(0, 4).join(",");
                        setAddress(parts);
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

    const startWatching = async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
            setError("Location permission denied");
            return;
        }

        watcherRef.current = await Location.watchPositionAsync(
            {
                accuracy: Location.Accuracy.High,
                timeInterval: 5000,
                distanceInterval: 10,
            },
            (newLocation) => {
                setLocation(newLocation.coords);
            }
        );
    };

    const stopWatching = () => {
        if (watcherRef.current) {
            watcherRef.current.remove();
            watcherRef.current = null;
        }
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
        getCurrentLocation,
        startWatching,
        stopWatching,
    };
}
