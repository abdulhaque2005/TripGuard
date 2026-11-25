import { View, Text, Pressable, StyleSheet, Image, Linking, Share } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { router } from "expo-router";
import StatusBadge from "./StatusBadge";
import { BASE_DOMAIN } from "../services/api";

export default function TripCard({ trip, onInvite }) {
    const { colors } = useTheme();

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        const d = new Date(dateStr);
        return d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
    };

    const handleShareFamily = async (e) => {
        e.stopPropagation();
        const start = formatDate(trip.startDate) || "TBD";
        const end = formatDate(trip.endDate) || "TBD";
        const memberCount = trip.memberDetails?.length || 1;
        const msg =
            `🛡️ *TripGuard Family Travel Update*\n\n` +
            `✈️ *Trip*: ${trip.title}\n` +
            `📍 *Destination*: ${trip.destination}${trip.origin ? ` (from ${trip.origin})` : ""}\n` +
            `📅 *Travel Dates*: ${start} — ${end}\n` +
            `👥 *Travelers*: ${memberCount} Explorer(s)\n` +
            (trip.inviteCode ? `🔑 *Invite Code*: ${trip.inviteCode}\n` : "") +
            `\n🚨 *Safety Status*: Protected & tracked with TripGuard Live Safety.`;

        const waUrl = `whatsapp://send?text=${encodeURIComponent(msg)}`;
        try {
            const canOpen = await Linking.canOpenURL(waUrl);
            if (canOpen) {
                await Linking.openURL(waUrl);
            } else {
                await Share.share({ message: msg });
            }
        } catch (err) {
            Share.share({ message: msg });
        }
    };

    return (
        <Pressable
            onPress={() => router.push(`/trip/${trip._id}`)}
            style={({ pressed }) => [
                styles.card,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                    shadowColor: colors.text,
                    shadowOpacity: 0.05,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 2,
                },
            ]}
        >
            <View style={styles.header}>
                <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={[styles.title, { color: colors.text, marginRight: 0 }]} numberOfLines={1}>
                        {trip.title}
                    </Text>
                    {trip.inviteCode && (
                        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
                            <Ionicons name="key" size={12} color={colors.primary} style={{ marginRight: 4 }} />
                            <Text selectable style={{ fontSize: 11, color: colors.primary, fontWeight: "800", letterSpacing: 1 }}>
                                INVITE: {trip.inviteCode}
                            </Text>
                        </View>
                    )}
                </View>
                <StatusBadge status={trip.status} />
            </View>

            <View style={styles.routeContainer}>
                <View style={styles.routePoint}>
                    <View style={[styles.iconWrapper, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="location-outline" size={16} color={colors.primary} />
                    </View>
                    <Text style={[styles.routeText, { color: colors.textSecondary }]} numberOfLines={1}>
                        {trip.origin || "Not specified"}
                    </Text>
                </View>

                <View style={styles.routeDivider}>
                    <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                    <Ionicons name="airplane" size={16} color={colors.primary} style={styles.planeIcon} />
                    <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                </View>

                <View style={styles.routePoint}>
                    <View style={[styles.iconWrapper, { backgroundColor: colors.primary + "15" }]}>
                        <Ionicons name="location" size={16} color={colors.primary} />
                    </View>
                    <Text style={[styles.routeText, { color: colors.textSecondary }]} numberOfLines={1}>
                        {trip.destination}
                    </Text>
                </View>
            </View>

            {trip.memberDetails && trip.memberDetails.length > 0 && (
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16, paddingHorizontal: 4 }}>
                    {trip.memberDetails.map((member, index) => (
                        <View key={member._id} style={{
                            width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary,
                            justifyContent: "center", alignItems: "center",
                            marginLeft: index > 0 ? -8 : 0, borderWidth: 2, borderColor: colors.card,
                            overflow: "hidden"
                        }}>
                            {member.avatar ? (
                                <Image source={{ uri: member.avatar.startsWith("http") ? member.avatar : `${BASE_DOMAIN}${member.avatar}` }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
                            ) : (
                                <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "700" }}>{member.name ? member.name.charAt(0).toUpperCase() : "U"}</Text>
                            )}
                        </View>
                    ))}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginLeft: 8, fontWeight: "600" }}>
                        {trip.memberDetails.length} Member{trip.memberDetails.length > 1 ? "s" : ""}
                    </Text>
                </View>
            )}

            <View style={[styles.footer, { borderTopColor: colors.border }]}>
                <View style={styles.footerItem}>
                    <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
                    <Text style={[styles.footerText, { color: colors.textMuted }]}>
                        {formatDate(trip.startDate) || "TBD"} — {formatDate(trip.endDate) || "TBD"}
                    </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {trip.budget > 0 && (
                        <View style={[styles.footerItem, { marginRight: 4 }]}>
                            <Ionicons name="wallet-outline" size={14} color="#2eaa65" />
                            <Text style={[styles.footerText, { color: "#2eaa65", fontWeight: "700" }]}>
                                ₹{trip.budget}
                            </Text>
                        </View>
                    )}

                    <Pressable
                        onPress={handleShareFamily}
                        style={({ pressed }) => [
                            {
                                flexDirection: "row",
                                alignItems: "center",
                                backgroundColor: "#25D36618",
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                            },
                            pressed && { opacity: 0.7 }
                        ]}
                    >
                        <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#25D366", marginLeft: 4 }}>Family</Text>
                    </Pressable>

                    {onInvite && (
                        <Pressable onPress={(e) => { e.stopPropagation(); onInvite(trip); }} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", backgroundColor: colors.primary + "15", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }, pressed && { opacity: 0.7 }]}>
                            <Ionicons name="person-add" size={14} color={colors.primary} />
                            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary, marginLeft: 4 }}>Invite</Text>
                        </Pressable>
                    )}
                </View>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 20,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
    },
    title: {
        fontSize: 18,
        fontWeight: "700",
        flex: 1,
        marginRight: 12,
    },
    routeContainer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 16,
    },
    routePoint: {
        flex: 1,
        alignItems: "center",
    },
    iconWrapper: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 8,
    },
    routeText: {
        fontSize: 14,
        fontWeight: "600",
        textAlign: "center",
    },
    routeDivider: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        width: 80,
    },
    dashLine: {
        flex: 1,
        height: 1,
    },
    planeIcon: {
        marginHorizontal: 4,
    },
    footer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 12,
        borderTopWidth: 1,
    },
    footerItem: {
        flexDirection: "row",
        alignItems: "center",
    },
    footerText: {
        fontSize: 13,
        marginLeft: 6,
    },
});
