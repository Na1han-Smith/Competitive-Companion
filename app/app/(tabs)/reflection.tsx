import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { clamp, appColors } from "@/styles/global";
import { reflectionStatus, saveReflection } from "@/api";
import { useSession } from "@/hooks/useSession";

const SCALE_QUESTIONS = [
    { id: "d1", label: "D1", text: "I felt motivated to be physically active today." },
    { id: "d2", label: "D2", text: "The companion motivated me to increase my step count today." },
    { id: "d3", label: "D3", text: "I wanted to match or beat the companion today." },
    { id: "d4", label: "D4", text: "I was interested in checking my progress compared with the companion today." },
    { id: "d5", label: "D5", text: "Interacting with the companion felt enjoyable today." },
    { id: "d6", label: "D6", text: "Interacting with the companion felt annoying or discouraging today." },
];

const SCALE_LEGEND: [string, string][] = [
    ["1", "Strongly disagree"],
    ["4", "Neither agree nor disagree"],
    ["7", "Strongly agree"],
];

const D7_OPTIONS = [
    "No",
    "Yes, they increased my steps",
    "Yes, they decreased my steps",
    "Yes, they affected my steps in both ways",
    "Not sure",
];

const D8_OPTIONS = [
    "Sport, gym, or exercise",
    "Weather",
    "Work or university schedule",
    "Social plans",
    "Tiredness or low energy",
    "Injury, illness, or pain",
    "Forgot to wear or carry the tracking device",
    "Technical issue with the app or tracker",
    "The companion influenced my activity",
    "Nothing affected my step count",
    "Other",
];

export default function ReflectionScreen() {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const styles = getStyles(width);
    const { participantId, setReflectionDone } = useSession();

    const [scaleAnswers, setScaleAnswers] = useState<Record<string, number>>({});
    const [d7, setD7] = useState<string | null>(null);
    const [d8, setD8] = useState<string[]>([]);
    const [d9, setD9] = useState("");
    const [saving, setSaving] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const toggleD8 = (option: string) =>
        setD8((prev) =>
            prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option]
        );

    // Today's saved answers come back from the server, so a restart never loses them.
    useEffect(() => {
        if (!participantId) return;
        reflectionStatus(participantId)
            .then((r) => {
                const x = r.reflection;
                if (!x) return;
                setScaleAnswers({
                    d1: x.d1, d2: x.d2, d3: x.d3, d4: x.d4, d5: x.d5, d6: x.d6,
                });
                setD7(x.d7 ?? null);
                setD8(typeof x.d8 === "string" ? JSON.parse(x.d8 || "[]") : (x.d8 ?? []));
                setD9(x.d9 ?? "");
                setSubmitted(true);
                setReflectionDone(true);
            })
            .catch(() => {});
    }, [participantId, setReflectionDone]);

    async function onSubmit() {
        if (saving) return;
        if (!participantId) {
            setError("Enrol on the info tab first.");
            return;
        }
        const missing = SCALE_QUESTIONS.find((q) => !scaleAnswers[q.id]);
        if (missing) {
            setError(`Please answer ${missing.label}.`);
            return;
        }
        if (!d7) {
            setError("Please answer D7.");
            return;
        }
        setSaving(true);
        setError(null);
        try {
            await saveReflection(participantId, {
                d1: scaleAnswers.d1,
                d2: scaleAnswers.d2,
                d3: scaleAnswers.d3,
                d4: scaleAnswers.d4,
                d5: scaleAnswers.d5,
                d6: scaleAnswers.d6,
                d7,
                d8,
                d9: d9.trim() || null,
            });
            setSubmitted(true);
            setReflectionDone(true);
        } catch (e: any) {
            setError(e?.message ?? "Could not save your reflection.");
        } finally {
            setSaving(false);
        }
    }

    return (
            <ScrollView
                style={styles.screen}
                contentContainerStyle={[
                    styles.content,
                    { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.headerCard}>
                    <Text style={styles.title}>Daily Reflection ✨</Text>
                    <Text style={styles.tagline}>So… how did today treat you?</Text>

                    <View style={styles.legend}>
                        {SCALE_LEGEND.map(([value, meaning]) => (
                            <Text key={value} style={styles.legendText}>
                                <Text style={styles.legendNumber}>{value}</Text> = {meaning}
                            </Text>
                        ))}
                    </View>
                </View>

                {SCALE_QUESTIONS.map((q) => (
                    <View key={q.id} style={styles.questionCard}>
                        <Text style={styles.questionText}>
                            {q.label}. {q.text}
                        </Text>

                        <View style={styles.scaleRow}>
                            {[1, 2, 3, 4, 5, 6, 7].map((value) => {
                                const selected = scaleAnswers[q.id] === value;
                                return (
                                    <Pressable
                                        key={value}
                                        onPress={() =>
                                            setScaleAnswers((prev) => ({ ...prev, [q.id]: value }))
                                        }
                                        style={[styles.scaleDot, selected && styles.scaleDotActive]}
                                    >
                                        <Text
                                            style={[
                                                styles.scaleDotText,
                                                selected && styles.scaleDotTextActive,
                                            ]}
                                        >
                                            {value}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                ))}

                <View style={styles.questionCard}>
                    <Text style={styles.questionText}>
                        D7. Were your steps today affected by factors outside the app?
                    </Text>
                    <View style={styles.optionsWrap}>
                        {D7_OPTIONS.map((option) => {
                            const selected = d7 === option;
                            return (
                                <Pressable
                                    key={option}
                                    onPress={() => setD7(option)}
                                    style={[styles.chip, selected && styles.chipActive]}
                                >
                                    <Text
                                        style={[styles.chipText, selected && styles.chipTextActive]}
                                    >
                                        {option}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <View style={styles.questionCard}>
                    <Text style={styles.questionText}>
                        D8. Which factors affected your step count today? Select all that apply.
                    </Text>
                    <View style={styles.optionsWrap}>
                        {D8_OPTIONS.map((option) => {
                            const selected = d8.includes(option);
                            return (
                                <Pressable
                                    key={option}
                                    onPress={() => toggleD8(option)}
                                    style={[styles.chip, selected && styles.chipActive]}
                                >
                                    <Text
                                        style={[styles.chipText, selected && styles.chipTextActive]}
                                    >
                                        {option}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <View style={styles.questionCard}>
                    <Text style={styles.questionText}>
                        D9. Optional: Briefly explain how these factors affected your step count
                        today.
                    </Text>
                    <TextInput
                        style={styles.textInput}
                        value={d9}
                        onChangeText={setD9}
                        placeholder="Type your answer here…"
                        placeholderTextColor="#9c8a70"
                        multiline
                        maxLength={1000}
                    />
                </View>

                {error ? <Text style={styles.error}>{error}</Text> : null}

                <Pressable style={styles.submit} onPress={() => void onSubmit()} disabled={saving}>
                    {saving ? (
                        <ActivityIndicator color="#ffffff" />
                    ) : (
                        <Text style={styles.submitText}>
                            {submitted ? "Update today's reflection" : "Submit"}
                        </Text>
                    )}
                </Pressable>

                {submitted ? (
                    <View style={styles.savedBanner}>
                        <Text style={styles.savedTitle}>Saved ✓</Text>
                        <Text style={styles.savedText}>
                            You can change your answers until the end of the day.
                        </Text>
                    </View>
                ) : null}
            </ScrollView>
    );
}

const getStyles = (screenWidth: number) => {
    const horizontalPadding = clamp(screenWidth * 0.04, 12, 20);

    return StyleSheet.create({
        screen: {
            flex: 1,
        },

        content: {
            paddingHorizontal: horizontalPadding,
            gap: clamp(screenWidth * 0.03, 10, 16),
        },

        headerCard: {
            backgroundColor: "rgba(255,255,255,0.95)",
            borderRadius: clamp(screenWidth * 0.045, 14, 20),
            borderWidth: 2,
            borderColor: appColors.companionPrimary,
            paddingVertical: clamp(screenWidth * 0.035, 12, 16),
            paddingHorizontal: clamp(screenWidth * 0.035, 12, 16),
            alignItems: "center",
            gap: 6,
        },

        title: {
            fontSize: clamp(screenWidth * 0.075, 26, 34),
            fontWeight: "800",
            color: appColors.companionPrimary,
            textAlign: "center",
            letterSpacing: 0.5,
        },

        tagline: {
            fontSize: clamp(screenWidth * 0.034, 12, 15),
            color: appColors.companionSecondary,
            fontStyle: "italic",
            textAlign: "center",
        },

        legend: {
            marginTop: 4,
            alignSelf: "stretch",
            backgroundColor: "#faf3e6",
            borderWidth: 1,
            borderColor: "#e2d2b6",
            borderRadius: 10,
            paddingVertical: 8,
            paddingHorizontal: 12,
            gap: 2,
        },

        legendText: {
            fontSize: clamp(screenWidth * 0.033, 12, 14),
            color: "#3d2a12",
            fontWeight: "500",
            lineHeight: clamp(screenWidth * 0.048, 18, 21),
        },

        legendNumber: {
            fontWeight: "800",
            color: appColors.companionPrimary,
        },

        questionCard: {
            backgroundColor: "#ffffff",
            borderRadius: clamp(screenWidth * 0.04, 12, 18),
            borderWidth: 2,
            borderColor: appColors.companionPrimary,
            padding: clamp(screenWidth * 0.035, 12, 16),
            gap: 10,
        },

        questionText: {
            fontSize: clamp(screenWidth * 0.038, 14, 16),
            color: "#111111",
            fontWeight: "600",
        },

        scaleRow: {
            flexDirection: "row",
            justifyContent: "space-between",
        },

        scaleDot: {
            width: clamp(screenWidth * 0.098, 32, 44),
            height: clamp(screenWidth * 0.098, 32, 44),
            borderRadius: 999,
            borderWidth: 2,
            borderColor: appColors.companionSecondary,
            alignItems: "center",
            justifyContent: "center",
        },

        scaleDotActive: {
            backgroundColor: appColors.companionPrimary,
        },

        scaleDotText: {
            fontSize: clamp(screenWidth * 0.036, 13, 16),
            color: appColors.companionSecondary,
            fontWeight: "600",
        },

        scaleDotTextActive: {
            color: "#ffffff",
        },

        optionsWrap: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
        },

        chip: {
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: appColors.companionSecondary,
        },

        chipActive: {
            backgroundColor: appColors.companionPrimary,
        },

        chipText: {
            fontSize: clamp(screenWidth * 0.034, 12, 15),
            color: appColors.companionSecondary,
        },

        chipTextActive: {
            color: "#ffffff",
        },

        textInput: {
            minHeight: 70,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: "#d7c4a5",
            backgroundColor: "#faf3e6",
            padding: 12,
            fontSize: clamp(screenWidth * 0.034, 12, 15),
            color: "#111111",
            textAlignVertical: "top",
        },

        submit: {
            backgroundColor: appColors.playerPrimary,
            borderRadius: 12,
            paddingVertical: 14,
            alignItems: "center",
        },

        submitText: {
            color: "#ffffff",
            fontSize: 16,
            fontWeight: "700",
        },

        error: {
            color: "#ffffff",
            backgroundColor: "rgba(0,0,0,0.45)",
            borderRadius: 8,
            padding: 8,
            fontSize: 13,
        },

        savedBanner: {
            backgroundColor: "rgba(255,255,255,0.95)",
            borderWidth: 2,
            borderColor: appColors.playerPrimary,
            borderRadius: 12,
            paddingVertical: 10,
            paddingHorizontal: 12,
            gap: 2,
        },

        savedTitle: {
            textAlign: "center",
            color: appColors.playerPrimary,
            fontSize: clamp(screenWidth * 0.042, 15, 18),
            fontWeight: "800",
        },

        savedText: {
            textAlign: "center",
            color: appColors.playerSecondary,
            fontSize: clamp(screenWidth * 0.034, 12, 15),
            fontWeight: "600",
        },
    });
};
