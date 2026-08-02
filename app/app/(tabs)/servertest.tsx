import { useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { apiBaseUrl, enroll, getHealth, isApiConfigured, sendMessage } from "@/api";
import { useSession } from "@/hooks/useSession";

// ***Dev-only screen - note to self:*** Delete this file and its tab in _layout.tsx before the study.

export default function ServerTestScreen() {
    const [nickname, setNickname] = useState("test-kea");
    const [password, setPassword] = useState("");
    const [reply, setReply] = useState("Not for long. I'm catching up.");
    const { participantId, setParticipantId } = useSession();
    const [busy, setBusy] = useState(false);
    const [log, setLog] = useState<string[]>([]);

    const add = (line: string) => setLog((prev) => [...prev, line]);

    async function run(label: string, fn: () => Promise<void>) {
        setBusy(true);
        add(`→ ${label}`);
        try {
            await fn();
        } catch (e: any) {
            add(`   FAILED: ${e?.message ?? e}`);
        } finally {
            setBusy(false);
        }
    }

    const checkHealth = () =>
        run("GET /health", async () => {
            const h = await getHealth();
            add(`   ok — study day ${h.studyDay} (${h.studyDate})`);
        });

    const doEnroll = () =>
        run(`POST /enroll as ${nickname}`, async () => {
            const r = await enroll(nickname.trim(), password.trim());
            setParticipantId(r.participantId);
            add(`   ${r.resumed ? "resumed" : "created"} — group ${r.group}`);
        });

    const doSend = () =>
        run("POST /companion/message", async () => {
            if (!participantId) throw new Error("enroll first");
            const r = await sendMessage(participantId, reply.trim() || undefined);
            if (r.userMessage) add(`   you: ${r.userMessage.text}`);
            add(`   companion: ${r.companionMessage.text}`);
        });

    return (
        <ScrollView contentContainerStyle={styles.screen}>
            <Text style={styles.title}>Dev tools</Text>
            <Text style={styles.dim}>
                {isApiConfigured ? apiBaseUrl : "EXPO_PUBLIC_API_URL is not set"}
            </Text>
            <Text style={styles.dim}>
                {participantId ? `participant ${participantId}` : "not enrolled"}
            </Text>

            <TouchableOpacity style={styles.btn} onPress={checkHealth} disabled={busy}>
                <Text style={styles.btnText}>Check /health</Text>
            </TouchableOpacity>

            <TextInput
                style={styles.input}
                value={nickname}
                onChangeText={setNickname}
                placeholder="nickname"
                autoCapitalize="none"
            />
            <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="group password"
                autoCapitalize="none"
                secureTextEntry
            />
            <TouchableOpacity style={styles.btn} onPress={doEnroll} disabled={busy}>
                <Text style={styles.btnText}>Enroll</Text>
            </TouchableOpacity>

            <TextInput
                style={styles.input}
                value={reply}
                onChangeText={setReply}
                placeholder="your reply (optional)"
            />
            <TouchableOpacity style={styles.btn} onPress={doSend} disabled={busy}>
                <Text style={styles.btnText}>{busy ? "Working…" : "Send to companion"}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.clear} onPress={() => setLog([])}>
                <Text style={styles.clearText}>Clear log</Text>
            </TouchableOpacity>

            {log.map((line, i) => (
                <Text key={i} style={styles.logLine}>
                    {line}
                </Text>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, paddingTop: 60, gap: 10, backgroundColor: "#0a4747", flexGrow: 1 },
    title: { fontSize: 22, fontWeight: "bold", color: "#ffffff" },
    dim: { fontSize: 12, color: "#9fd8cc" },
    input: {
        backgroundColor: "#ffffff",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 14,
    },
    btn: { backgroundColor: "#37d4af", borderRadius: 8, paddingVertical: 12, alignItems: "center" },
    btnText: { color: "#04302f", fontWeight: "600" },
    clear: { paddingVertical: 8, alignItems: "center" },
    clearText: { color: "#9fd8cc", fontSize: 12 },
    logLine: { color: "#ffffff", fontSize: 12, fontFamily: "monospace" },
});
