import { useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appColors } from "@/styles/global";
import Background from "../../components/Background";
import { enroll } from "@/api";
import { useSession } from "@/hooks/useSession";

const HOW_TO_USE = [
    "Rack up steps and leave your companion in the dust",
    "Sneak a peek during the day to see who's ahead",
    "Wind down with your evening reflection",
];

export default function InfoScreen() {
    const insets = useSafeAreaInsets();
    const { enrolment, setEnrolment } = useSession();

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
        <Background>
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
                            You are successfully enrolled in Group {group!.slice(1)}
                        </Text>
                        <Text style={styles.enrolled}>
                            Your nickname is {enrolment!.nickname}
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
            </ScrollView>
        </Background>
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

    error: {
        color: "#8c2f22",
        fontSize: 13,
    },

    enrolled: {
        fontSize: 17,
        fontWeight: "700",
        color: appColors.playerSecondary,
        textAlign: "center",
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
