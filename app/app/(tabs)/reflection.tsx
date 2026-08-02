import { useState } from "react";
import {
    View,
    Text,
    ScrollView,
    Pressable,
    StyleSheet,
    useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { clamp, appColors, globalStyles } from "@/styles/global";
import Background from "../../components/Background";

// Daily in-app survey (D1-D9). Placeholder UI - answers are not saved yet.
const SCALE_QUESTIONS = [
    { id: "D1", text: "I felt motivated to be physically active today." },
    { id: "D2", text: "The companion motivated me to increase my step count today." },
    { id: "D3", text: "I wanted to match or beat the companion today." },
    {
        id: "D4",
        text: "I was interested in checking my progress compared with the companion today.",
    },
    { id: "D5", text: "Interacting with the companion felt enjoyable today." },
    { id: "D6", text: "Interacting with the companion felt annoying or discouraging today." },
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

    const [scaleAnswers, setScaleAnswers] = useState<Record<string, number>>({});
    const [d7, setD7] = useState<string | null>(null);
    const [d8, setD8] = useState<string[]>([]);

    const toggleD8 = (option: string) =>
        setD8((prev) =>
            prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option]
        );

    return (
        <Background>
            <ScrollView
                style={styles.screen}
                contentContainerStyle={[
                    styles.content,
                    { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                <Text style={globalStyles.title}>Daily Reflection</Text>
                <Text style={styles.subtitle}>
                    1 = Strongly disagree, 4 = Neither agree nor disagree, 7 = Strongly agree
                </Text>

                {SCALE_QUESTIONS.map((q) => (
                    <View key={q.id} style={styles.questionCard}>
                        <Text style={styles.questionText}>
                            {q.id}. {q.text}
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
                    <View style={styles.textPlaceholder}>
                        <Text style={styles.textPlaceholderText}>Type your answer here…</Text>
                    </View>
                </View>
            </ScrollView>
        </Background>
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

        subtitle: {
            fontSize: clamp(screenWidth * 0.033, 12, 14),
            color: "#5c3a16",
            textAlign: "center",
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

        textPlaceholder: {
            minHeight: 70,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: "#d7c4a5",
            backgroundColor: "#faf3e6",
            padding: 12,
        },

        textPlaceholderText: {
            fontSize: clamp(screenWidth * 0.034, 12, 15),
            color: "#9c8a70",
        },
    });
};
