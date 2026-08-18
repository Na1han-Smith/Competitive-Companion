import { useEffect, useMemo, useState } from "react";
import {
    View,
    Text,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
} from "react-native";
import { Image, ImageBackground } from "expo-image";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";
import { clamp, appColors } from "@/styles/global";
import StepChart from "./StepChart";

const MIN_LEAD = 200;
const MAX_TRAIL = 850;

type Props = {
    image: any;
    companionSteps: number;
    playerSteps: number;
    hourlySteps?: number[];
    companionHourly?: number[] | null;
    companionWins?: number;
    playerWins?: number;
    offline?: boolean;
    /** Whether the full-screen score view is showing. */
    expanded?: boolean;
    /** Fired when the participant taps "Check Scores" — this is the check-in. */
    onOpen?: () => void;
    /** Fired when the participant taps "Hide" or backs out. */
    onClose?: () => void;
    resultsMode?: boolean;
    resultsMessage?: string | null;
    onDismissResults?: () => void;
    onReflection?: () => void;
};

export default function CompanionHeroCard({
    image,
    companionSteps,
    playerSteps,
    hourlySteps = [],
    companionHourly = null,
    companionWins = 0,
    playerWins = 0,
    offline = false,
    expanded = false,
    onOpen,
    onClose,
    resultsMode = false,
    resultsMessage = null,
    onDismissResults,
    onReflection,
}: Props) {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const styles = useMemo(() => getStyles(width), [width]);
    const [chartWidth, setChartWidth] = useState(0);
    const chartHeight = clamp(width * 0.5, 150, 210);
    const bob = useSharedValue(0);
    const sway = useSharedValue(0);
    const pop = useSharedValue(0);
    const pulse = useSharedValue(0);

    useEffect(() => {
        const ease = Easing.inOut(Easing.quad);
        bob.value = withRepeat(withTiming(1, { duration: 1100, easing: ease }), -1, true);
        sway.value = withRepeat(withTiming(1, { duration: 1700, easing: ease }), -1, true);
        pop.value = withRepeat(
            withSequence(
                withDelay(4200, withTiming(1, { duration: 130, easing: ease })),
                withTiming(0, { duration: 260, easing: Easing.out(Easing.quad) })
            ),
            -1,
            false
        );
        pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: ease }), -1, true);
    }, [bob, sway, pop, pulse]);

    const idle = useAnimatedStyle(() => ({
        transform: [
            { translateY: -7 * bob.value },
            { rotate: `${-2.5 + 5 * sway.value}deg` },
            { scaleX: 1 - 0.05 * pop.value },
            { scaleY: 1 + 0.07 * pop.value },
        ],
    }));

    // A second copy: one animated style cannot drive two mounted views.
    const idleExpanded = useAnimatedStyle(() => ({
        transform: [
            { translateY: -7 * bob.value },
            { rotate: `${-2.5 + 5 * sway.value}deg` },
            { scaleX: 1 - 0.05 * pop.value },
            { scaleY: 1 + 0.07 * pop.value },
        ],
    }));

    const breathe = useAnimatedStyle(() => ({
        transform: [{ scale: 1 + 0.025 * pulse.value }],
    }));

    const outcome =
        playerSteps > companionSteps
            ? "won"
            : playerSteps < companionSteps
                ? "lost"
                : "tie";
    const resultTitle =
        outcome === "won"
            ? "You Won!!!"
            : outcome === "lost"
                ? "Companion Beat You!"
                : "Dead Even!";

    const difference = playerSteps - companionSteps;
    const statusText =
        difference === 0
            ? "You're level with me"
            : difference === -MIN_LEAD
                ? "You're not far behind!"
                : difference === MAX_TRAIL
                    ? "You're well ahead!"
                    : difference > 0
                        ? `You're ${difference.toLocaleString()} steps ahead`
                        : `You're ${Math.abs(difference).toLocaleString()} steps behind`;

    const stepRow = (
        <View style={styles.statsContainer}>
            <View style={styles.statBlock}>
                <Text style={styles.statLabel}>Companion</Text>
                <Text style={[styles.statValue, { color: appColors.companionPrimary }]}>
                    {companionSteps.toLocaleString()}
                </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.statBlock}>
                <Text style={styles.statLabel}>You</Text>
                <Text style={[styles.statValue, { color: appColors.playerPrimary }]}>
                    {playerSteps.toLocaleString()}
                </Text>
            </View>
        </View>
    );

    return (
        <>
            <View style={styles.card}>
                <View style={offline ? styles.dimmed : undefined}>
                    <View style={styles.stageWrap}>
                        <Animated.View style={[styles.stage, idle]}>
                            <Image
                                source={image}
                                style={styles.image}
                                contentFit="contain"
                                cachePolicy="memory-disk"
                                priority="high"
                                transition={0}
                            />
                        </Animated.View>
                    </View>

                    <View style={styles.buttonTray}>
                        <Animated.View style={breathe}>
                            <Pressable
                                onPress={onOpen}
                                disabled={offline}
                                accessibilityRole="button"
                                accessibilityLabel="Check scores"
                                style={({ pressed }) => [
                                    styles.goldButton,
                                    resultsMode && styles.greenButton,
                                    pressed &&
                                        (resultsMode
                                            ? styles.greenButtonPressed
                                            : styles.goldButtonPressed),
                                ]}
                            >
                                <MaterialIcons
                                    name={resultsMode ? "celebration" : "emoji-events"}
                                    size={clamp(width * 0.062, 20, 28)}
                                    color={resultsMode ? "#eafff5" : "#5c3a16"}
                                />
                                <Text
                                    style={[
                                        styles.goldButtonText,
                                        resultsMode && styles.greenButtonText,
                                    ]}
                                >
                                    {resultsMode ? "Results!" : "Check Scores"}
                                </Text>
                            </Pressable>
                        </Animated.View>
                    </View>
                </View>

                {offline ? (
                    <View style={styles.offline}>
                        <MaterialIcons name="wifi-off" size={34} color="#ffffff" />
                        <Text style={styles.offlineText}>Please connect to the internet</Text>
                    </View>
                ) : null}
            </View>

            <Modal
                visible={expanded}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={onClose}
            >
                <ImageBackground
                    source={require("../assets/images/appBackground.png")}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    priority="high"
                    transition={0}
                    style={styles.overlay}
                >
                    <View
                        style={[
                            styles.overlayInset,
                            {
                                paddingTop: insets.top + clamp(width * 0.03, 10, 18),
                                paddingBottom: insets.bottom + clamp(width * 0.03, 10, 18),
                            },
                        ]}
                    >
                        <View style={styles.expandedCard}>
                            <ScrollView
                                contentContainerStyle={styles.expandedContent}
                                showsVerticalScrollIndicator={false}
                                bounces={false}
                            >
                                <View style={styles.stageWrap}>
                                    <Animated.View style={[styles.stage, idleExpanded]}>
                                        <Image
                                            source={image}
                                            style={styles.expandedImage}
                                            contentFit="contain"
                                            cachePolicy="memory-disk"
                                            priority="high"
                                            transition={0}
                                        />
                                    </Animated.View>
                                </View>

                                <View style={styles.winningsPlate}>
                                    <Text style={styles.winningsTitle}>Winnings</Text>
                                    <View style={styles.winningsRow}>
                                        <View style={styles.winBlock}>
                                            <Text style={styles.winNumber}>{companionWins}</Text>
                                            <Text style={styles.winLabel}>Companion</Text>
                                        </View>

                                        <Text style={styles.winVs}>vs</Text>

                                        <View style={styles.winBlock}>
                                            <Text style={styles.winNumber}>{playerWins}</Text>
                                            <Text style={styles.winLabel}>You</Text>
                                        </View>
                                    </View>
                                </View>

                                <Text style={styles.sectionHeading}>Today&apos;s steps</Text>
                                {stepRow}

                                <View style={styles.statusBar}>
                                    <Text style={styles.statusText}>{statusText}</Text>
                                </View>

                                {hourlySteps.length > 0 ? (
                                    <>
                                        <View
                                            style={styles.chartWrap}
                                            onLayout={(e) =>
                                                setChartWidth(e.nativeEvent.layout.width)
                                            }
                                        >
                                            {chartWidth > 0 ? (
                                                <StepChart
                                                    width={chartWidth}
                                                    height={chartHeight}
                                                    hourly={hourlySteps}
                                                    companionHourly={companionHourly}
                                                    playerSteps={playerSteps}
                                                    companionSteps={companionSteps}
                                                />
                                            ) : null}
                                        </View>
                                        <View style={styles.legend}>
                                            <Text style={styles.legendCompanion}>● Companion</Text>
                                            <Text style={styles.legendPlayer}>● You</Text>
                                        </View>
                                    </>
                                ) : null}
                            </ScrollView>

                            <View style={styles.hideTray}>
                                {resultsMode ? (
                                    <Pressable
                                        onPress={onReflection}
                                        accessibilityRole="button"
                                        accessibilityLabel="Go to reflection"
                                        style={({ pressed }) => [
                                            styles.hideButton,
                                            styles.reflectionButton,
                                            pressed && styles.reflectionButtonPressed,
                                        ]}
                                    >
                                        <Text style={styles.hideButtonText}>Reflection</Text>
                                        <MaterialIcons
                                            name="chevron-right"
                                            size={clamp(width * 0.06, 20, 26)}
                                            color="#eafff5"
                                        />
                                    </Pressable>
                                ) : (
                                    <Pressable
                                        onPress={onClose}
                                        accessibilityRole="button"
                                        accessibilityLabel="Hide scores"
                                        style={({ pressed }) => [
                                            styles.hideButton,
                                            pressed && styles.hideButtonPressed,
                                        ]}
                                    >
                                        <MaterialIcons
                                            name="keyboard-arrow-up"
                                            size={clamp(width * 0.06, 20, 26)}
                                            color="#ffe9a8"
                                        />
                                        <Text style={styles.hideButtonText}>Hide</Text>
                                    </Pressable>
                                )}
                            </View>
                        </View>
                    </View>

                    {resultsMessage ? (
                        <View style={styles.popupScrim}>
                            <View style={styles.popup}>
                                <Text
                                    style={[
                                        styles.popupTitle,
                                        outcome === "won" && styles.popupTitleWon,
                                    ]}
                                >
                                    {resultTitle}
                                </Text>
                                <Text style={styles.popupMessage}>{resultsMessage}</Text>
                                <Pressable
                                    onPress={onDismissResults}
                                    accessibilityRole="button"
                                    accessibilityLabel="Dismiss results"
                                    style={({ pressed }) => [
                                        styles.popupButton,
                                        pressed && styles.goldButtonPressed,
                                    ]}
                                >
                                    <Text style={styles.popupButtonText}>OK</Text>
                                </Pressable>
                            </View>
                        </View>
                    ) : null}
                </ImageBackground>
            </Modal>
        </>
    );
}


// Claude Opus 5.0 used to assist in style of components below
const getStyles = (screenWidth: number) => {
    return StyleSheet.create({
        card: {
            width: "100%",
            backgroundColor: "#f5d7a1",
            borderRadius: clamp(screenWidth * 0.05, 14, 22),
            overflow: "hidden",
            borderWidth: clamp(screenWidth * 0.008, 2, 3),
            borderColor: appColors.companionSecondary,
        },

        stageWrap: {
            paddingTop: clamp(screenWidth * 0.028, 9, 15),
            backgroundColor: "#f5d7a1",
        },

        stage: {
            transformOrigin: "bottom center",
        },

        image: {
            width: "100%",
            height: clamp(screenWidth * 0.38, 112, 190),
            backgroundColor: "#f5d7a1",
        },

        // --- collapsed: golden call to action ---------------------------------

        buttonTray: {
            paddingHorizontal: clamp(screenWidth * 0.04, 12, 20),
            paddingTop: 0,
            paddingBottom: clamp(screenWidth * 0.025, 9, 14),
            backgroundColor: "#e6c48f",
        },

        goldButton: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: clamp(screenWidth * 0.025, 8, 12),
            paddingVertical: clamp(screenWidth * 0.035, 12, 18),
            paddingHorizontal: clamp(screenWidth * 0.05, 16, 26),
            borderRadius: 999,
            backgroundColor: "#ffc93c",
            borderWidth: clamp(screenWidth * 0.008, 2, 3),
            borderColor: "#a86a12",
            shadowColor: "#3a1404",
            shadowOpacity: 0.45,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
        },

        goldButtonPressed: {
            backgroundColor: "#f2b21f",
            transform: [{ scale: 0.97 }],
        },

        greenButton: {
            backgroundColor: appColors.playerPrimary,
            borderColor: appColors.playerSecondary,
        },

        greenButtonPressed: {
            backgroundColor: appColors.playerSecondary,
            transform: [{ scale: 0.97 }],
        },

        greenButtonText: {
            color: "#eafff5",
        },

        goldButtonText: {
            fontSize: clamp(screenWidth * 0.055, 18, 26),
            fontWeight: "900",
            letterSpacing: 0.5,
            color: "#5c3a16",
            includeFontPadding: false,
        },

        // --- expanded: full screen score view ---------------------------------

        overlay: {
            flex: 1,
        },

        overlayInset: {
            flex: 1,
            paddingHorizontal: clamp(screenWidth * 0.04, 12, 20),
        },

        expandedCard: {
            flex: 1,
            backgroundColor: "#f5d7a1",
            borderRadius: clamp(screenWidth * 0.06, 18, 28),
            overflow: "hidden",
            borderWidth: clamp(screenWidth * 0.008, 2, 3),
            borderColor: appColors.companionSecondary,
        },

        expandedContent: {
            flexGrow: 1,
            justifyContent: "center",
            paddingBottom: clamp(screenWidth * 0.03, 10, 16),
        },

        expandedImage: {
            width: "100%",
            height: clamp(screenWidth * 0.36, 110, 180),
            backgroundColor: "#f5d7a1",
        },

        sectionHeading: {
            marginTop: clamp(screenWidth * 0.035, 12, 18),
            marginBottom: clamp(screenWidth * 0.015, 5, 9),
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.031, 11, 14),
            letterSpacing: 3,
            textTransform: "uppercase",
            fontWeight: "800",
            color: "#8a6031",
        },

        statsContainer: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-around",
            paddingVertical: clamp(screenWidth * 0.02, 6, 10),
            backgroundColor: "#e6c48f",
        },

        statBlock: {
            flex: 1,
            alignItems: "center",
        },

        divider: {
            width: 2,
            alignSelf: "stretch",
            backgroundColor: "#c9a97a",
        },

        statLabel: {
            fontSize: clamp(screenWidth * 0.035, 12, 16),
            color: "#5c3a16",
        },

        statValue: {
            fontSize: clamp(screenWidth * 0.075, 24, 36),
            fontWeight: "bold",
        },

        statusBar: {
            paddingVertical: clamp(screenWidth * 0.016, 5, 9),
            alignItems: "center",
            backgroundColor: appColors.companionSecondary,
        },

        statusText: {
            color: "white",
            fontSize: clamp(screenWidth * 0.037, 13, 16),
            fontWeight: "600",
        },

        chartWrap: {
            width: "100%",
            marginTop: clamp(screenWidth * 0.035, 12, 18),
            paddingHorizontal: clamp(screenWidth * 0.02, 6, 12),
        },

        legend: {
            flexDirection: "row",
            justifyContent: "center",
            gap: clamp(screenWidth * 0.05, 16, 26),
            marginTop: clamp(screenWidth * 0.01, 4, 8),
        },

        legendCompanion: {
            color: appColors.companionPrimary,
            fontWeight: "700",
            fontSize: clamp(screenWidth * 0.032, 11, 14),
        },

        legendPlayer: {
            color: appColors.playerPrimary,
            fontWeight: "700",
            fontSize: clamp(screenWidth * 0.032, 11, 14),
        },

        winningsPlate: {
            alignSelf: "stretch",
            marginTop: clamp(screenWidth * 0.025, 8, 14),
            marginHorizontal: clamp(screenWidth * 0.06, 20, 38),
            backgroundColor: "rgba(58,20,4,0.62)",
            borderRadius: clamp(screenWidth * 0.05, 16, 24),
            borderWidth: 2,
            borderColor: "#f2c14e",
            paddingHorizontal: clamp(screenWidth * 0.03, 10, 18),
            paddingTop: clamp(screenWidth * 0.012, 4, 8),
            paddingBottom: clamp(screenWidth * 0.02, 8, 13),
        },

        winningsTitle: {
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.03, 10, 13),
            letterSpacing: 3,
            textTransform: "uppercase",
            fontWeight: "800",
            color: "#ffe9a8",
        },

        winningsRow: {
            flexDirection: "row",
            alignItems: "center",
        },

        winBlock: {
            flex: 1,
            alignItems: "center",
        },

        winLabel: {
            marginTop: -2,
            fontSize: clamp(screenWidth * 0.026, 9, 12),
            letterSpacing: 1,
            fontWeight: "700",
            color: "#ffe9a8",
        },

        winNumber: {
            fontSize: clamp(screenWidth * 0.105, 34, 52),
            fontWeight: "900",
            color: "#ffc93c",
            textShadowColor: "rgba(0,0,0,0.6)",
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 3,
            includeFontPadding: false,
        },

        winVs: {
            width: clamp(screenWidth * 0.16, 52, 74),
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.075, 26, 38),
            fontWeight: "900",
            letterSpacing: 1,
            color: "#ffe9a8",
            includeFontPadding: false,
        },

        hideTray: {
            paddingHorizontal: clamp(screenWidth * 0.04, 12, 20),
            paddingTop: clamp(screenWidth * 0.02, 8, 12),
            paddingBottom: clamp(screenWidth * 0.03, 10, 16),
            backgroundColor: "#e6c48f",
            borderTopWidth: 2,
            borderTopColor: "#c9a97a",
        },

        hideButton: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: clamp(screenWidth * 0.015, 5, 9),
            paddingVertical: clamp(screenWidth * 0.032, 11, 16),
            borderRadius: 999,
            backgroundColor: appColors.companionSecondary,
            borderWidth: 2,
            borderColor: "#a86a12",
        },

        hideButtonPressed: {
            backgroundColor: "#5c1f06",
            transform: [{ scale: 0.98 }],
        },

        reflectionButton: {
            backgroundColor: appColors.playerPrimary,
            borderColor: appColors.playerSecondary,
        },

        reflectionButtonPressed: {
            backgroundColor: appColors.playerSecondary,
            transform: [{ scale: 0.98 }],
        },

        popupScrim: {
            ...StyleSheet.absoluteFillObject,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: clamp(screenWidth * 0.09, 28, 52),
            backgroundColor: "rgba(0,0,0,0.6)",
        },

        popup: {
            width: "100%",
            alignItems: "center",
            backgroundColor: "#f5d7a1",
            borderRadius: clamp(screenWidth * 0.06, 18, 28),
            borderWidth: clamp(screenWidth * 0.008, 2, 3),
            borderColor: "#f2c14e",
            paddingHorizontal: clamp(screenWidth * 0.055, 18, 30),
            paddingVertical: clamp(screenWidth * 0.055, 18, 30),
            gap: clamp(screenWidth * 0.035, 12, 20),
        },

        popupTitle: {
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.075, 26, 38),
            fontWeight: "900",
            color: appColors.companionSecondary,
        },

        popupTitleWon: {
            color: appColors.playerSecondary,
        },

        popupMessage: {
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.042, 15, 19),
            lineHeight: clamp(screenWidth * 0.058, 21, 26),
            color: "#5c3a16",
        },

        popupButton: {
            alignSelf: "stretch",
            alignItems: "center",
            paddingVertical: clamp(screenWidth * 0.032, 11, 16),
            borderRadius: 999,
            backgroundColor: "#ffc93c",
            borderWidth: 2,
            borderColor: "#a86a12",
        },

        popupButtonText: {
            fontSize: clamp(screenWidth * 0.048, 16, 21),
            fontWeight: "900",
            letterSpacing: 1,
            color: "#5c3a16",
        },

        hideButtonText: {
            fontSize: clamp(screenWidth * 0.045, 15, 20),
            fontWeight: "800",
            letterSpacing: 1,
            color: "#ffe9a8",
            includeFontPadding: false,
        },

        dimmed: {
            opacity: 0.25,
        },

        offline: {
            ...StyleSheet.absoluteFillObject,
            alignItems: "center",
            justifyContent: "center",
            gap: clamp(screenWidth * 0.02, 6, 10),
            paddingHorizontal: clamp(screenWidth * 0.06, 20, 32),
            backgroundColor: "rgba(0,0,0,0.35)",
        },

        offlineText: {
            color: "#ffffff",
            fontSize: clamp(screenWidth * 0.042, 15, 18),
            fontWeight: "600",
            textAlign: "center",
        },
    });
};
