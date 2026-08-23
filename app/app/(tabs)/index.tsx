import { useCallback, useEffect, useRef, useState } from "react";
import {
    AppState,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getHomeLayoutStyles } from "@/styles/global";
import CompanionHeroCard from "@/components/CompanionHeroCard";
import MessageBubbleCompanion from "@/components/MessageBubbleCompanion";
import MessageBubbleUser from "@/components/MessageBubbleUser";
import ReplyOptionsBox from "@/components/ReplyOptionsBox";
import { isUnreachable, messageHistory, resultsMessage as fetchResults, sendMessage, type FeedMessage } from "@/api";
import { useSession } from "@/hooks/useSession";
import { localDate } from "@/health/localDate";

const TYPING_PAUSE_MS = 700;
const SECOND_GAP_MS = 2000;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const OPENING_REPLIES: [string, string] = ["Think you can keep up with me today?", "Right, I'm off for a walk."];
const SLOT_KEY = "companionSlot";
const RESULTS_KEY = "companionResults";
const RESULTS_HOUR = 21;
const READ_KEY = "readMessages";
const REPLIES_KEY = "companionReplies";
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

function slotNow(d = new Date()) {
    const h = d.getHours();
    if (h < 12) return "morning";
    if (h < 21) return "midday";
    return "evening";
}

export default function HomeScreen() {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { styles } = getHomeLayoutStyles(width, height, insets.top);

    const {
        participantId,
        group,
        todaySteps,
        hourlySteps,
        today,
        wins,
        feedVersion,
        stepsError,
        online,
        setOnline,
        reportFeedSeconds,
        reportScoreCheckin,
        reflectionDone,
    } = useSession();
    const canReply = group === "GC";
    const [messages, setMessages] = useState<FeedMessage[]>([]);
    const [replies, setReplies] = useState<[string, string]>(OPENING_REPLIES);
    const [sending, setSending] = useState(false);
    const [typing, setTyping] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [scoresOpen, setScoresOpen] = useState(false);
    const [readIds, setReadIds] = useState<number[]>([]);

    const applyReplies = useCallback((next?: string[]) => {
        if (next?.length !== 2) return;
        const pair = next as [string, string];
        setReplies(pair);
        void AsyncStorage.setItem(REPLIES_KEY, JSON.stringify(pair));
    }, []);

    useEffect(() => {
        AsyncStorage.getItem(REPLIES_KEY)
            .then((raw) => {
                if (!raw) return;
                const saved = JSON.parse(raw);
                if (saved?.length === 2) setReplies(saved as [string, string]);
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        AsyncStorage.getItem(READ_KEY)
            .then((raw) => {
                if (raw) setReadIds(JSON.parse(raw));
            })
            .catch(() => {});
    }, []);

    const persistRead = useCallback((next: number[]) => {
        setReadIds(next);
        void AsyncStorage.setItem(READ_KEY, JSON.stringify(next.slice(-200)));
    }, []);

    const markRead = useCallback(
        (id: number) => {
            if (readIds.includes(id)) return;
            persistRead([...readIds, id]);
        },
        [readIds, persistRead]
    );

    const markAllRead = useCallback(() => {
        const ids = messages.filter((m) => m.sender === "companion").map((m) => m.id);
        const next = [...new Set([...readIds, ...ids])];
        if (next.length !== readIds.length) persistRead(next);
    }, [messages, readIds, persistRead]);

    const [resultsMessage, setResultsMessage] = useState<string | null>(null);
    const resultsMode = new Date().getHours() >= RESULTS_HOUR && !reflectionDone;

    const loadingResults = useRef(false);
    const loadResults = useCallback(async () => {
        if (!participantId || loadingResults.current) return;
        loadingResults.current = true;
        const today = localDate(new Date());
        try {
            const cached = await AsyncStorage.getItem(RESULTS_KEY);
            const parsed = cached ? JSON.parse(cached) : null;
            if (parsed?.date === today && parsed?.text) {
                setResultsMessage(parsed.text);
                return;
            }
            const r = await fetchResults(participantId);
            setResultsMessage(r.message);
            await AsyncStorage.setItem(
                RESULTS_KEY,
                JSON.stringify({ date: today, text: r.message })
            );
        } catch (e: any) {
            if (isUnreachable(e)) setOnline(false);
            setResultsMessage("That's today done. Time for your evening reflection.");
        } finally {
            loadingResults.current = false;
        }
    }, [participantId, setOnline]);

    // Opening the score view is the declared "check-in" measure.
    const openScores = useCallback(() => {
        setScoresOpen(true);
        void reportScoreCheckin();
        if (resultsMode) void loadResults();
    }, [reportScoreCheckin, resultsMode, loadResults]);

    const goToReflection = useCallback(() => {
        setScoresOpen(false);
        setResultsMessage(null);
        router.navigate("/reflection");
    }, []);

    const scrollRef = useRef<ScrollView>(null);
    useEffect(() => {
        const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
        return () => clearTimeout(t);
    }, [messages.length, sending, typing]);

    // Reload the stored feed, then add one companion message per time slot per day.
    const loading = useRef(false);
    const refreshFeed = useCallback(async () => {
        if (!participantId || loading.current) return;
        loading.current = true;
        try {
            const h = await messageHistory(participantId);
            setMessages(h.messages);

            const slot = `${localDate(new Date())}:${slotNow()}`;
            if ((await AsyncStorage.getItem(SLOT_KEY)) !== slot) {
                const r = await sendMessage(participantId);
                await AsyncStorage.setItem(SLOT_KEY, slot);
                setMessages((prev) => [...prev, r.companionMessage]);
                if (r.extraMessage) setMessages((prev) => [...prev, r.extraMessage as FeedMessage]);
                applyReplies(r.replies);
            }
        } catch (e: any) {
            if (isUnreachable(e)) setOnline(false);
        } finally {
            loading.current = false;
        }
    }, [participantId, setOnline, applyReplies]);

    useEffect(() => {
        void refreshFeed();
    }, [refreshFeed, feedVersion]);

    useEffect(() => {
        const sub = AppState.addEventListener("change", (s) => {
            if (s === "active") void refreshFeed();
        });
        return () => sub.remove();
    }, [refreshFeed]);

    // Time on this screen is the declared "companion feed" measure.
    useFocusEffect(
        useCallback(() => {
            let start = Date.now();
            const flush = () => {
                if (!start) return;
                const seconds = Math.round((Date.now() - start) / 1000);
                start = 0;
                void reportFeedSeconds(seconds);
            };
            const sub = AppState.addEventListener("change", (s) => {
                if (s === "active") start = Date.now();
                else flush();
            });
            return () => {
                flush();
                sub.remove();
            };
        }, [reportFeedSeconds])
    );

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
        setTyping(true);
        setError(null);
        try {
            markAllRead();
            const r = await sendMessage(participantId, { userReply: text });
            await pause(TYPING_PAUSE_MS);
            setMessages((prev) => [...prev, r.companionMessage]);
            if (r.extraMessage) {
                setTyping(false);
                await pause(SECOND_GAP_MS);
                setTyping(true);
                await pause(TYPING_PAUSE_MS);
                setMessages((prev) => [...prev, r.extraMessage as FeedMessage]);
            }
            applyReplies(r.replies);
        } catch (e: any) {
            setMessages((prev) => prev.filter((m) => m.id !== pending.id));
            if (isUnreachable(e)) {
                setOnline(false);
                setError("Message not sent — you're offline.");
            } else {
                setError(e?.message ?? "Could not send that.");
            }
        } finally {
            setTyping(false);
            setSending(false);
        }
    }

    return (
        <View style={styles.screen}>
            <View style={styles.playersContainer}>
                <CompanionHeroCard
                    image={require("../../assets/images/companion.png")}
                    companionSteps={today?.companion_steps ?? 0}
                    companionHourly={today?.companion_hourly ?? null}
                    playerSteps={todaySteps}
                    hourlySteps={hourlySteps}
                    companionWins={wins.companion}
                    playerWins={wins.player}
                    offline={!online}
                    expanded={scoresOpen}
                    onOpen={openScores}
                    onClose={() => setScoresOpen(false)}
                    resultsMode={resultsMode}
                    resultsMessage={resultsMessage}
                    onDismissResults={() => setResultsMessage(null)}
                    onReflection={goToReflection}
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
                            unread={!readIds.includes(m.id)}
                            showTick={!canReply}
                            onRead={() => markRead(m.id)}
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

                {typing ? (
                    <Text style={local.typing}>Companion is typing…</Text>
                ) : null}

                {error ? <Text style={local.error}>{error}</Text> : null}

                {stepsError ? <Text style={local.error}>{stepsError}</Text> : null}
            </ScrollView>

            {canReply ? (
                <View style={styles.replyContainer}>
                    <ReplyOptionsBox
                        replies={replies}
                        onSend={(message) => void onSend(message)}
                    />
                </View>
            ) : null}
        </View>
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
