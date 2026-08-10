import { useMemo } from "react";
import { Text, StyleSheet, View, useWindowDimensions } from "react-native";
import { clamp, appColors } from "@/styles/global";

type Props = {
    time: string;
    date: string;
    message: string;
};

export default function MessageBubbleUser({ time, date, message }: Props) {
    const { width } = useWindowDimensions();
    const styles = useMemo(() => getStyles(width), [width]);

    return (
        <View style={styles.bubble}>
            <View style={styles.header}>
                <Text style={styles.date}>{date}</Text>
                <Text style={styles.text}>{time}</Text>
            </View>

            <Text style={styles.text}>{message}</Text>
        </View>
    );
}

const getStyles = (screenWidth: number) => {
    const bubbleWidth = screenWidth < 360 ? "86%" : screenWidth < 430 ? "78%" : "70%";

    return StyleSheet.create({
        bubble: {
            alignSelf: "flex-end",
            maxWidth: bubbleWidth,
            backgroundColor: "#ffffff",
            borderColor: appColors.playerPrimary,
            borderWidth: 2,
            paddingVertical: clamp(screenWidth * 0.028, 10, 14),
            paddingHorizontal: clamp(screenWidth * 0.04, 14, 18),
            borderRadius: clamp(screenWidth * 0.065, 22, 28),
            borderBottomRightRadius: 0,
            marginBottom: clamp(screenWidth * 0.006, 2, 4),
        },

        header: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: clamp(screenWidth * 0.018, 5, 8),
            marginBottom: clamp(screenWidth * 0.008, 3, 5),
        },

        text: {
            fontSize: clamp(screenWidth * 0.041, 15, 17),
            color: "#111111",
            textAlign: "right",
        },

        date: {
            fontSize: clamp(screenWidth * 0.034, 12, 14),
            color: "#7a7a7a",
        },
    });
};
