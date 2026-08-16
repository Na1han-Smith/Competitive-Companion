import { useEffect, useMemo } from "react";
import {
    View,
    Text,
    Image,
    ImageBackground,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
} from "react-native";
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

type Props = {
    image: any;
    companionSteps: number;
    playerSteps: number;
    companionWins?: number;
    playerWins?: number;
    offline?: boolean;
    /** Whether the full-screen score view is showing. */
    expanded?: boolean;
    /** Fired when the participant taps "Check Scores" — this is the check-in. */
    onOpen?: () => void;
    /** Fired when the participant taps "Hide" or backs out. */
    onClose?: () => void;
};

export default function CompanionHeroCard({
    image,
    companionSteps,
    playerSteps,
    companionWins = 0,
    playerWins = 0,
    offline = false,
    expanded = false,
    onOpen,
    onClose,
}: Props) {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const styles = useMemo(() => getStyles(width), [width]);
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

    const difference = playerSteps - companionSteps;
    const statusText =
        difference === 0
            ? "You're level with me"
            : difference > 0
                ? `You're ${difference.toLocaleString()} steps ahead`
                : `You're ${Math.abs(difference).toLocaleString()} steps behind`;

    const stepRow = (
        <View style={styles.statsContainer}>
            <View style={styles.statBlock}>
                <Text style={styles.statLabel}>Companion</Text>
                <Text style={[styles.statValue, { color: appColors.companionSecondary }]}>
                    {companionSteps.toLocaleString()}
                </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.statBlock}>
                <Text style={styles.statLabel}>You</Text>
                <Text style={[styles.statValue, { color: appColors.playerSecondary }]}>
                    {playerSteps.toLocaleString()}
                </Text>
            </View>
        </View>
    );

    return (
        <>
            <View style={styles.card}>
                <View style={offline ? styles.dimmed : undefined}>
                    <Animated.View style={[styles.stage, idle]}>
                        <Image source={image} style={styles.image} />
                    </Animated.View>

                    <View style={styles.buttonTray}>
                        <Animated.View style={breathe}>
                            <Pressable
                                onPress={onOpen}
                                disabled={offline}
                                accessibilityRole="button"
                                accessibilityLabel="Check scores"
                                style={({ pressed }) => [
                                    styles.goldButton,
                                    pressed && styles.goldButtonPressed,
                                ]}
                            >
                                <MaterialIcons
                                    name="emoji-events"
                                    size={clamp(width * 0.062, 20, 28)}
                                    color="#5c3a16"
                                />
                                <Text style={styles.goldButtonText}>Check Scores</Text>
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
                    resizeMode="cover"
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
                                <Animated.View style={[styles.stage, idleExpanded]}>
                                    <Image source={image} style={styles.expandedImage} />
                                </Animated.View>

                                <Text style={styles.sectionHeading}>Today&apos;s steps</Text>
                                {stepRow}

                                <View style={styles.statusBar}>
                                    <Text style={styles.statusText}>{statusText}</Text>
                                </View>

                                <Text style={styles.sectionHeading}>Winnings</Text>
                                <View style={styles.winningsPlate}>
                                    <View style={styles.winBlock}>
                                        <Text style={styles.winLabel}>Companion</Text>
                                        <Text style={styles.winNumber}>{companionWins}</Text>
                                    </View>

                                    <Text style={styles.winVs}>vs</Text>

                                    <View style={styles.winBlock}>
                                        <Text style={styles.winLabel}>You</Text>
                                        <Text style={styles.winNumber}>{playerWins}</Text>
                                    </View>
                                </View>
                                <Text style={styles.winFootnote}>Days won so far</Text>
                            </ScrollView>

                            <View style={styles.hideTray}>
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
                                        name="keyboard-arrow-down"
                                        size={clamp(width * 0.06, 20, 26)}
                                        color="#ffe9a8"
                                    />
                                    <Text style={styles.hideButtonText}>Hide</Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                </ImageBackground>
            </Modal>
        </>
    );
}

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

        stage: {
            transformOrigin: "bottom center",
        },

        image: {
            width: "100%",
            height: clamp(screenWidth * 0.52, 150, 260),
            resizeMode: "contain",
            backgroundColor: "#f5d7a1",
        },

        // --- collapsed: golden call to action ---------------------------------

        buttonTray: {
            paddingHorizontal: clamp(screenWidth * 0.04, 12, 20),
            paddingTop: clamp(screenWidth * 0.01, 4, 8),
            paddingBottom: clamp(screenWidth * 0.035, 12, 18),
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
            height: clamp(screenWidth * 0.46, 130, 230),
            resizeMode: "contain",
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

        winningsPlate: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            alignSelf: "center",
            gap: clamp(screenWidth * 0.05, 16, 28),
            backgroundColor: "rgba(58,20,4,0.62)",
            borderRadius: clamp(screenWidth * 0.05, 16, 24),
            borderWidth: 2,
            borderColor: "#f2c14e",
            paddingHorizontal: clamp(screenWidth * 0.06, 20, 34),
            paddingVertical: clamp(screenWidth * 0.02, 8, 14),
        },

        winBlock: {
            alignItems: "center",
        },

        winLabel: {
            fontSize: clamp(screenWidth * 0.03, 10, 13),
            letterSpacing: 2,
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
            fontSize: clamp(screenWidth * 0.04, 14, 19),
            fontWeight: "800",
            letterSpacing: 1,
            color: "#ffe9a8",
            includeFontPadding: false,
        },

        winFootnote: {
            marginTop: clamp(screenWidth * 0.02, 6, 10),
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.032, 11, 14),
            color: "#8a6031",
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
