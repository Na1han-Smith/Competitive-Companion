import { useMemo } from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import { clamp, appColors } from "@/styles/global";

type Props = {
    name: string;
    image: any;
    steps: number;
    isCompanion?: boolean;
    cardWidth: number;
};

export default function PlayerCard({ name, image, steps, isCompanion, cardWidth }: Props) {
    const styles = useMemo(() => getStyles(cardWidth), [cardWidth]);
    const borderColor = isCompanion ? appColors.companionSecondary : appColors.playerSecondary;
    const bannerBackground = isCompanion ? appColors.companionPrimary : appColors.playerPrimary;

    return (
        <View style={[styles.card, { borderColor }]}>
            <View
                style={[
                    styles.banner,
                    {
                        backgroundColor: bannerBackground,
                        borderBottomColor: borderColor,
                    },
                ]}
            >
                <Text style={styles.bannerText} numberOfLines={1}>
                    {name}
                </Text>
            </View>

            <Image source={image} style={styles.image} />

            <View style={styles.statsContainer}>
                <Text style={styles.todayText}>Today&#39;s Steps:</Text>

                <View style={styles.stepsRow}>
                    <Text style={styles.stepsText}>
                        {steps.toLocaleString()}
                    </Text>
                </View>
            </View>
        </View>
    );
}

const getStyles = (cardWidth: number) => {
    return StyleSheet.create({
        card: {
            width: cardWidth,
            backgroundColor: "#f5d7a1",
            borderRadius: clamp(cardWidth * 0.08, 12, 16),
            overflow: "hidden",
            borderWidth: clamp(cardWidth * 0.018, 2, 3),
        },

        banner: {
            paddingVertical: clamp(cardWidth * 0.035, 5, 8),
            paddingHorizontal: 6,
            alignItems: "center",
            borderBottomWidth: 2,
        },

        bannerText: {
            color: "white",
            fontSize: clamp(cardWidth * 0.11, 16, 21),
            fontWeight: "bold",
        },

        image: {
            width: "100%",
            height: cardWidth * 0.86,
            resizeMode: "contain",
            backgroundColor: "#f5d7a1",
        },

        statsContainer: {
            paddingVertical: clamp(cardWidth * 0.03, 5, 8),
            alignItems: "center",
            backgroundColor: "#e6c48f",
        },

        todayText: {
            fontSize: clamp(cardWidth * 0.08, 13, 16),
            color: "#5c3a16",
        },

        stepsRow: {
            flexDirection: "row",
            alignItems: "center",
        },

        stepsText: {
            fontSize: clamp(cardWidth * 0.19, 28, 38),
            fontWeight: "bold",
            color: "#111",
        },
    });
};