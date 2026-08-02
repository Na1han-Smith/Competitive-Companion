import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getHomeLayoutStyles } from "@/styles/global";
import Background from "../../components/Background";
import CompanionHeroCard from "../../components/CompanionHeroCard";
import MessageBubbleCompanion from "@/components/MessageBubbleCompanion";
import MessageBubbleUser from "@/components/MessageBubbleUser";
import ReplyOptionsBox from "@/components/ReplyOptionsBox";
import { sendMessage, type FeedMessage } from "@/api";
import { useSession } from "@/hooks/useSession";

function shortTime(iso: string) {
    const d = new Date(iso);
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, "0");
    return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
}

export default function HomeScreen() {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { styles } = getHomeLayoutStyles(width, height, insets.top, insets.bottom);

    const { participantId } = useSession();
    const [messages, setMessages] = useState<FeedMessage[]>([]);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const scrollRef = useRef<ScrollView>(null);
    useEffect(() => {
        const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
        return () => clearTimeout(t);
    }, [messages.length, sending]);

    async function onSend(text: string) {
        if (sending) return;
        if (!participantId) {
            setError("Enroll on the dev tab first.");
            return;
        }
        setSending(true);
        setError(null);
        try {
            const r = await sendMessage(participantId, text);
            setMessages((prev) => [
                ...prev,
                ...(r.userMessage ? [r.userMessage] : []),
                r.companionMessage,
            ]);
        } catch (e: any) {
            setError(e?.message ?? "Could not send that.");
        } finally {
            setSending(false);
        }
    }

    return (
        <Background>
            <View style={styles.screen}>
                <View style={styles.playersContainer}>
                    <CompanionHeroCard
                        image={require("../../assets/images/companion.png")}
                        companionSteps={320}
                        playerSteps={290}
                    />
                </View>

                <ScrollView
                    ref={scrollRef}
                    style={styles.messagesSection}
                    contentContainerStyle={styles.messagesContent}
                    showsVerticalScrollIndicator={false}
                >
                    {messages.map((m) =>
                        m.sender === "companion" ? (
                            <MessageBubbleCompanion
                                key={m.id}
                                time={shortTime(m.createdAt)}
                                message={m.text}
                            />
                        ) : (
                            <MessageBubbleUser
                                key={m.id}
                                time={shortTime(m.createdAt)}
                                message={m.text}
                            />
                        )
                    )}

                    {sending ? <ActivityIndicator style={local.spinner} /> : null}

                    {error ? <Text style={local.error}>{error}</Text> : null}
                </ScrollView>

                <View style={styles.replyContainer}>
                    <ReplyOptionsBox
                        replies={[
                            "Not for long. I’m catching up.",
                            "You got lucky. I’ll beat you today.",
                        ]}
                        onSend={(message) => void onSend(message)}
                    />
                </View>
            </View>
        </Background>
    );
}

const local = StyleSheet.create({
    spinner: { marginVertical: 12 },
    error: {
        fontSize: 13,
        color: "#ffffff",
        backgroundColor: "rgba(0,0,0,0.45)",
        borderRadius: 8,
        padding: 8,
    },
});
