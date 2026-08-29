import { useState, useEffect } from "react";
import * as Contacts from "expo-contacts";

export default function useContacts() {
    const [contacts, setContacts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [permission, setPermission] = useState({ granted: false });

    useEffect(() => {
        // Initial check without requesting
        (async () => {
            const { status } = await Contacts.getPermissionsAsync();
            if (status === "granted") {
                setPermission({ granted: true });
                getContacts();
            }
        })();
    }, []);

    const getContacts = async () => {
        setLoading(true);
        setError(null);
        try {
            const { status } = await Contacts.requestPermissionsAsync();
            if (status !== "granted") {
                setPermission({ granted: false });
                setError("Contacts permission denied");
                setLoading(false);
                return;
            }

            setPermission({ granted: true });

            const { data } = await Contacts.getContactsAsync({
                fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name, Contacts.Fields.Emails],
            });

            if (data.length > 0) {
                const formatted = data
                    .filter((c) => c.name && c.phoneNumbers && c.phoneNumbers.length > 0)
                    .map((c) => ({
                        id: c.id,
                        name: c.name,
                        phone: c.phoneNumbers[0].number,
                        email: c.emails && c.emails.length > 0 ? c.emails[0].email : ""
                    }));
                setContacts(formatted);
            }
        } catch (err) {
            setError("Could not load contacts");
        } finally {
            setLoading(false);
        }
    };

    return { contacts, loading, error, getContacts, permission };
}
