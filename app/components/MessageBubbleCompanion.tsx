import { useMemo } from "react";
import { Image, Text, StyleSheet, View, useWindowDimensions } from "react-native";
import { clamp, appColors } from "@/styles/global";

type Props = {
    time: string;
    date: string;
    message: string;
};

export default function MessageBubbleCompanion({ time, date, message }: Props) {
    const { width } = useWindowDimensions();
    const styles = useMemo(() => getStyles(width), [width]);

    return (
        <View style={styles.bubble}>
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <Image
                        source={require("../assets/images/companion.png")}
                        style={styles.avatarImage}
                    />
                </View>
                <Text style={styles.text}>{time}</Text>
                <Text style={styles.date}>{date}</Text>
            </View>

            <Text style={styles.text}>{message}</Text>
        </View>
    );
}

const getStyles = (screenWidth: number) => {
    const bubbleWidth = screenWidth < 360 ? "86%" : screenWidth < 430 ? "78%" : "70%";
    const avatarSize = clamp(screenWidth * 0.062, 22, 28);

    return StyleSheet.create({
        bubble: {
            alignSelf: "flex-start",
            maxWidth: bubbleWidth,
            backgroundColor: "#f6e3e3",
            borderColor: appColors.companionPrimary,
            borderWidth: 2,
            paddingVertical: clamp(screenWidth * 0.028, 10, 14),
            paddingHorizontal: clamp(screenWidth * 0.04, 14, 18),
            borderRadius: clamp(screenWidth * 0.065, 22, 28),
            borderBottomLeftRadius: 0,
            marginBottom: clamp(screenWidth * 0.006, 2, 4),
        },

        header: {
            flexDirection: "row",
            alignItems: "center",
            gap: clamp(screenWidth * 0.018, 5, 8),
            marginBottom: clamp(screenWidth * 0.008, 3, 5),
        },

        avatar: {
            width: avatarSize,
            height: avatarSize,
            borderRadius: avatarSize / 2,
            backgroundColor: "#faf2f2",
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
        },

        avatarImage: {
            width: "100%",
            height: "100%",
            resizeMode: "contain",
        },

        text: {
            fontSize: clamp(screenWidth * 0.041, 15, 17),
            color: "#111111",
        },

        date: {
            fontSize: clamp(screenWidth * 0.034, 12, 14),
            color: "#7a7a7a",
        },
    });
};