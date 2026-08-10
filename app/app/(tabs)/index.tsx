import { useEffect, useRef, useState } from "react";
import {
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
import { isUnreachable, sendMessage, type FeedMessage } from "@/api";
import { useSession } from "@/hooks/useSession";

const TYPING_PAUSE_MS = 700;
const OPENING_REPLIES: [string, string] = ["How are we doing?", "Ready for today?"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function shortDate(iso: string) {
    const d = new Date(iso);
    if (d.toDateString() === new Date().toDateString()) return "Today";
    const n = d.getDate();
    const tens = n % 100;
    const suffix = tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
    return `${n}${suffix} ${MONTHS[d.getMonth()]}`;
}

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

    const { participantId, todaySteps, today, stepsError, online, setOnline } = useSession();
    const [messages, setMessages] = useState<FeedMessage[]>([]);
    const [replies, setReplies] = useState<[string, string]>(OPENING_REPLIES);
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
            setError("Enrol on the info tab first.");
            return;
        }
        const pending: FeedMessage = {
            id: -Date.now(),
            sender: "user",
            text,
            createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, pending]);
        setSending(true);
        setError(null);
        try {
            const r = await sendMessage(participantId, text);
            await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS));
            setMessages((prev) => [...prev, r.companionMessage]);
            setReplies(r.replies);
        } catch (e: any) {
            setMessages((prev) => prev.filter((m) => m.id !== pending.id));
            if (isUnreachable(e)) {
                setOnline(false);
                setError("Message not sent — you're offline.");
            } else {
                setError(e?.message ?? "Could not send that.");
            }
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
                        companionSteps={today?.companion_steps ?? 0}
                        playerSteps={todaySteps}
                        offline={!online}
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
                                date={shortDate(m.createdAt)}
                                message={m.text}
                            />
                        ) : (
                            <MessageBubbleUser
                                key={m.id}
                                time={shortTime(m.createdAt)}
                                date={shortDate(m.createdAt)}
                                message={m.text}
                            />
                        )
                    )}

                    {sending ? (
                        <Text style={local.typing}>Companion is typing…</Text>
                    ) : null}

                    {error ? <Text style={local.error}>{error}</Text> : null}

                    {stepsError ? <Text style={local.error}>{stepsError}</Text> : null}
                </ScrollView>

                <View style={styles.replyContainer}>
                    <ReplyOptionsBox
                        replies={replies}
                        onSend={(message) => void onSend(message)}
                    />
                </View>
            </View>
        </Background>
    );
}

const local = StyleSheet.create({
    typing: {
        alignSelf: "flex-start",
        fontSize: 14,
        fontStyle: "italic",
        color: "#444444",
        backgroundColor: "rgba(255,255,255,0.92)",
        borderRadius: 16,
        paddingVertical: 8,
        paddingHorizontal: 14,
    },
    error: {
        fontSize: 13,
        color: "#ffffff",
        backgroundColor: "rgba(0,0,0,0.45)",
        borderRadius: 8,
        padding: 8,
    },
});
