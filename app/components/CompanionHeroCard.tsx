import { useMemo } from "react";
import { View, Text, Image, StyleSheet, useWindowDimensions } from "react-native";
import { clamp, appColors } from "@/styles/global";

type Props = {
    name: string;
    image: any;
    companionSteps: number;
    playerSteps: number;
};

export default function CompanionHeroCard({
    name,
    image,
    companionSteps,
    playerSteps,
}: Props) {
    const { width } = useWindowDimensions();
    const styles = useMemo(() => getStyles(width), [width]);

    const difference = playerSteps - companionSteps;
    const statusText =
        difference === 0
            ? "You're level with me"
            : difference > 0
                ? `You're ${difference.toLocaleString()} steps ahead`
                : `You're ${Math.abs(difference).toLocaleString()} steps behind`;

    return (
        <View style={styles.card}>
            <View style={styles.banner}>
                <Text style={styles.bannerText} numberOfLines={1}>
                    {name}
                </Text>
            </View>

            <Image source={image} style={styles.image} />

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

        banner: {
            paddingVertical: clamp(screenWidth * 0.02, 6, 10),
            paddingHorizontal: 10,
            alignItems: "center",
            backgroundColor: appColors.companionPrimary,
            borderBottomWidth: 2,
            borderBottomColor: appColors.companionSecondary,
        },

        bannerText: {
            color: "white",
            fontSize: clamp(screenWidth * 0.06, 18, 26),
            fontWeight: "bold",
        },

        image: {
            width: "100%",
            height: clamp(screenWidth * 0.52, 150, 260),
            resizeMode: "contain",
            backgroundColor: "#f5d7a1",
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
    });
};
