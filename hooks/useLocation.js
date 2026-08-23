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
                const addressResult = await Location.reverseGeocodeAsync({
                    latitude: current.coords.latitude,
                    longitude: current.coords.longitude,
                });

                if (addressResult.length > 0) {
                    const addr = addressResult[0];
                    const formatted = [addr.name, addr.street, addr.city, addr.region, addr.country]
                        .filter(Boolean)
                        .join(", ");
                    setAddress(formatted);
                }
            } catch (geoErr) {
                console.log("Geocoding failed:", geoErr);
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
