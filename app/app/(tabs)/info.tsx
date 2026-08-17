import { useState } from "react";
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appColors } from "@/styles/global";
import { enroll } from "@/api";
import { useSession } from "@/hooks/useSession";
import { openStepSettings } from "@/health/steps";
import { openNotificationSettings } from "@/notifications";

const HOW_TO_USE = [
    "Rack up steps and leave your companion in the dust",
    "Sneak a peek during the day to see who's ahead",
    "Wind down with your evening reflection",
];

const SETTINGS_HINT = Platform.select({
    ios: "In the Health app:\nProfile → Apps → Companion",
    android: "In Health Connect:\nApp permissions → Companion",
    default: "Allow step access for Competitive Companion in your device's health settings.",
});

export default function InfoScreen() {
    const insets = useSafeAreaInsets();
    const { enrolment, setEnrolment, stepsError } = useSession();

    const [nickname, setNickname] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function onEnroll() {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            const r = await enroll(nickname.trim(), password.trim());
            setEnrolment({
                participantId: r.participantId,
                nickname: r.nickname,
                group: r.group,
                startDate: r.startDate,
                studyDays: r.studyDays,
            });
            setNickname(r.nickname);
        } catch (e: any) {
            setError(e?.message ?? "Could not enrol.");
        } finally {
            setBusy(false);
        }
    }

    const group = enrolment?.group ?? null;
    const enrolled = enrolment !== null;
    const bullets = group === "GC"
        ? [...HOW_TO_USE.slice(0, 2), "Chat with your companion", HOW_TO_USE[2]]
        : HOW_TO_USE;

    return (
            <ScrollView
                contentContainerStyle={[
                    styles.content,
                    { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
                ]}
            >
                {!enrolled ? (
                    <View style={styles.card}>
                        <TextInput
                            style={styles.input}
                            value={nickname}
                            onChangeText={setNickname}
                            placeholder="Nickname"
                            autoCapitalize="none"
                        />
                        <TextInput
                            style={styles.input}
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Group password"
                            autoCapitalize="none"
                            secureTextEntry
                        />
                        <TouchableOpacity style={styles.button} onPress={onEnroll} disabled={busy}>
                            {busy ? (
                                <ActivityIndicator color="#ffffff" />
                            ) : (
                                <Text style={styles.buttonText}>Enrol</Text>
                            )}
                        </TouchableOpacity>
                        {error ? <Text style={styles.error}>{error}</Text> : null}
                    </View>
                ) : (
                    <View style={styles.card}>
                        <Text style={styles.enrolled}>
                            ✓ You&#39;re in: {" "}
                            <Text style={styles.enrolledValue}>Group {group!.slice(1)}</Text>
                        </Text>
                        <Text style={styles.enrolled}>
                            ✓ Nickname: {" "}
                            <Text style={styles.enrolledValue}>{enrolment!.nickname}</Text>
                        </Text>
                    </View>
                )}

                <View style={styles.card}>
                    <Text style={styles.heading}>Using The App:</Text>
                    {bullets.map((line) => (
                        <View key={line} style={styles.bulletRow}>
                            <Text style={styles.bullet}>{"•"}</Text>
                            <Text style={styles.bulletText}>{line}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.card}>
                    <Text style={styles.heading}>Step Data</Text>
                    <Text style={styles.bulletText}>
                        Companion needs permission to read your step count.
                    </Text>

                    <TouchableOpacity
                        style={styles.button}
                        onPress={() => void openStepSettings()}
                    >
                        <Text style={styles.buttonText}>
                            {Platform.OS === "android"
                                ? "Open Health Connect settings"
                                : "Open Health settings"}
                        </Text>
                    </TouchableOpacity>

                    <Text style={styles.note}>{SETTINGS_HINT}</Text>
                    {stepsError ? <Text style={styles.error}>{stepsError}</Text> : null}
                </View>

                <View style={styles.card}>
                    <Text style={styles.heading}>Notifications</Text>
                    <Text style={styles.bulletText}>
                        Companion would like to send you notifications.
                    </Text>

                    <TouchableOpacity
                        style={styles.button}
                        onPress={() => void openNotificationSettings()}
                    >
                        <Text style={styles.buttonText}>Notification settings</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: {
        paddingHorizontal: 20,
        gap: 14,
    },

    card: {
        backgroundColor: "rgba(255,255,255,0.94)",
        borderRadius: 16,
        padding: 16,
        gap: 10,
    },

    input: {
        backgroundColor: "#ffffff",
        borderColor: "#cccccc",
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 12,
        fontSize: 16,
    },

    button: {
        backgroundColor: appColors.playerPrimary,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: "center",
    },

    buttonText: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "700",
    },

    note: {
        fontSize: 13,
        color: "#4a3b22",
        lineHeight: 18,
    },

    error: {
        color: "#8c2f22",
        fontSize: 13,
    },

    enrolled: {
        fontSize: 17,
        fontWeight: "700",
        color: appColors.playerSecondary,
        lineHeight: 24,
    },

    enrolledValue: {
        color: "#8f5f2c",
    },

    heading: {
        fontSize: 18,
        fontWeight: "700",
        color: "#111111",
    },

    bulletRow: {
        flexDirection: "row",
        gap: 8,
    },

    bullet: {
        fontSize: 16,
        color: "#111111",
        lineHeight: 22,
    },

    bulletText: {
        flex: 1,
        fontSize: 16,
        color: "#111111",
        lineHeight: 22,
    },
});
