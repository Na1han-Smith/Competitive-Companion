import { useEffect, useMemo } from "react";
import { View, Text, Image, StyleSheet, useWindowDimensions } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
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
};

export default function CompanionHeroCard({
    image,
    companionSteps,
    playerSteps,
    companionWins = 0,
    playerWins = 0,
    offline = false,
}: Props) {
    const { width } = useWindowDimensions();
    const styles = useMemo(() => getStyles(width), [width]);
    const bob = useSharedValue(0);
    const sway = useSharedValue(0);
    const pop = useSharedValue(0);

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
    }, [bob, sway, pop]);

    const idle = useAnimatedStyle(() => ({
        transform: [
            { translateY: -7 * bob.value },
            { rotate: `${-2.5 + 5 * sway.value}deg` },
            { scaleX: 1 - 0.05 * pop.value },
            { scaleY: 1 + 0.07 * pop.value },
        ],
    }));

    const difference = playerSteps - companionSteps;
    const statusText =
        difference === 0
            ? "You're level with me"
            : difference > 0
                ? `You're ${difference.toLocaleString()} steps ahead`
                : `You're ${Math.abs(difference).toLocaleString()} steps behind`;

    return (
        <View style={styles.card}>
            <View style={offline ? styles.dimmed : undefined}>
                <Animated.View style={[styles.stage, idle]}>
                    <Image source={image} style={styles.image} />
                </Animated.View>

                <View style={styles.scoreboard} pointerEvents="none">
                    <View style={styles.scorePlate}>
                        <Text style={styles.scoreLabel}>WINS</Text>
                        <View style={styles.scoreRow}>
                            <Text style={styles.scoreNumber}>{companionWins}</Text>
                            <Text style={styles.scoreVs}>vs</Text>
                            <Text style={styles.scoreNumber}>{playerWins}</Text>
                        </View>
                    </View>
                </View>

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

                <View style={styles.statusBar}>
                    <Text style={styles.statusText}>{statusText}</Text>
                </View>
            </View>

            {offline ? (
                <View style={styles.offline}>
                    <MaterialIcons name="wifi-off" size={34} color="#ffffff" />
                    <Text style={styles.offlineText}>Please connect to the internet</Text>
                </View>
            ) : null}
        </View>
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

        scoreboard: {
            position: "absolute",
            top: clamp(screenWidth * 0.015, 4, 10),
            left: 0,
            right: 0,
            alignItems: "center",
            zIndex: 2,
        },

        scorePlate: {
            alignItems: "center",
            backgroundColor: "rgba(58,20,4,0.62)",
            borderRadius: 999,
            borderWidth: 2,
            borderColor: "#f2c14e",
            paddingHorizontal: clamp(screenWidth * 0.05, 16, 26),
            paddingTop: clamp(screenWidth * 0.008, 2, 5),
            paddingBottom: clamp(screenWidth * 0.012, 4, 8),
        },

        scoreLabel: {
            fontSize: clamp(screenWidth * 0.028, 9, 12),
            letterSpacing: 3,
            fontWeight: "700",
            color: "#ffe9a8",
        },

        scoreRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: clamp(screenWidth * 0.03, 10, 16),
        },

        scoreNumber: {
            fontSize: clamp(screenWidth * 0.095, 30, 46),
            fontWeight: "900",
            color: "#ffc93c",
            textShadowColor: "rgba(0,0,0,0.6)",
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 3,
            includeFontPadding: false,
        },

        scoreVs: {
            fontSize: clamp(screenWidth * 0.038, 13, 18),
            fontWeight: "800",
            letterSpacing: 1,
            color: "#ffe9a8",
            includeFontPadding: false,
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
