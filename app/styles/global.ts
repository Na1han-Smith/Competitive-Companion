import { StyleSheet } from "react-native";

export const clamp = (value: number, min: number, max: number) => {
    return Math.min(Math.max(value, min), max);
};

export const appColors = {
    playerPrimary: "#0d8f5f",
    playerSecondary: "#0b533a",
    companionPrimary: "#c84d17",
    companionSecondary: "#7e2c09",
};

export const getHomeLayoutStyles = (
    screenWidth: number,
    screenHeight: number,
    safeTop: number = 0,
    safeBottom: number = 0
) => {
    const horizontalPadding = clamp(screenWidth * 0.04, 12, 20);
    const cardGap = clamp(screenWidth * 0.035, 10, 16);
    const cardWidth = (screenWidth - horizontalPadding * 2 - cardGap) / 2;

    return {
        cardWidth,
        styles: StyleSheet.create({
            screen: {
                flex: 1,
                justifyContent: "flex-start",
                alignItems: "center",
                paddingTop: safeTop + clamp(screenHeight * 0.012, 8, 14),
                paddingHorizontal: horizontalPadding,
            },

            playersContainer: {
                width: "100%",
                flexDirection: "row",
                gap: cardGap,
                justifyContent: "center",
                alignItems: "flex-start",
            },

            messagesSection: {
                flex: 1,
                width: "100%",
                marginTop: clamp(screenHeight * 0.006, 4, 8),
            },

            messagesContent: {
                gap: clamp(screenHeight * 0.006, 4, 8),
                paddingBottom: clamp(screenHeight * 0.006, 4, 8),
            },

            // The tab bar already covers the bottom inset, so don't add it again.
            replyContainer: {
                width: "92%",
                alignSelf: "center",
                paddingTop: clamp(screenHeight * 0.006, 4, 8),
                paddingBottom: clamp(screenHeight * 0.004, 2, 5),
            },
        }),
    };
};

export const globalStyles = StyleSheet.create({
    title: {
        fontSize: 28,
        fontWeight: "bold",
        textAlign: "center",
    },

    background: {
        flex: 1,
    },
});