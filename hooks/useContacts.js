import { useState, useEffect } from "react";
import * as Contacts from "expo-contacts/legacy";
import { Alert, Linking } from "react-native";

export default function useContacts() {
    const [contacts, setContacts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [permission, setPermission] = useState({ granted: false });

    useEffect(() => {
        (async () => {
            try {
                const { status } = await Contacts.getPermissionsAsync();
                if (status === "granted") {
                    setPermission({ granted: true });
                    loadContactsDirectly();
                }
            } catch (err) {
                console.warn("[Contacts] Initial permission check:", err?.message);
            }
        })();
    }, []);

    const loadContactsDirectly = async () => {
        setLoading(true);
        setError(null);
        try {
            const { data } = await Contacts.getContactsAsync({
                fields: [
                    Contacts.Fields.PhoneNumbers,
                    Contacts.Fields.Name,
                    Contacts.Fields.FirstName,
                    Contacts.Fields.LastName,
                    Contacts.Fields.Emails,
                ],
            });

            if (Array.isArray(data) && data.length > 0) {
                const formatted = data
                    .filter((c) => c.phoneNumbers && c.phoneNumbers.length > 0 && c.phoneNumbers[0]?.number)
                    .map((c) => {
                        const displayName =
                            c.name ||
                            [c.firstName, c.lastName].filter(Boolean).join(" ").trim() ||
                            c.phoneNumbers[0].number;
                        return {
                            id: c.id,
                            name: displayName,
                            phone: c.phoneNumbers[0].number,
                            email: c.emails && c.emails.length > 0 ? c.emails[0].email : "",
                        };
                    });
                setContacts(formatted);
            } else {
                setContacts([]);
            }
        } catch (err) {
            console.error("[Contacts] Failed to fetch contacts:", err);
            setError(err.message || "Could not load contacts");
        } finally {
            setLoading(false);
        }
    };

    const getContacts = async () => {
        setLoading(true);
        setError(null);
        try {
            const { status } = await Contacts.requestPermissionsAsync();
            if (status !== "granted") {
                setPermission({ granted: false });
                setError("Contacts permission denied");
                setLoading(false);
                Alert.alert(
                    "Permission Required",
                    "Please enable Contacts permission in your phone's app settings to select emergency contacts.",
                    [
                        { text: "Cancel", style: "cancel" },
                        { text: "Open Settings", onPress: () => Linking.openSettings() }
                    ]
                );
                return;
            }

            setPermission({ granted: true });
            await loadContactsDirectly();
        } catch (err) {
            console.error("[Contacts] Request Error:", err);
            setError("Could not load contacts");
            Alert.alert(
                "Contacts Access",
                "Unable to load contacts. Please verify that Contacts permission is enabled for TripGuard in device settings.",
                [
                    { text: "Cancel", style: "cancel" },
                    { text: "Open Settings", onPress: () => Linking.openSettings() }
                ]
            );
        } finally {
            setLoading(false);
        }
    };

    return { contacts, loading, error, getContacts, permission };
}
