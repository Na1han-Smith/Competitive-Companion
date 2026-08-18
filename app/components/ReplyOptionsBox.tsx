import { useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { clamp, appColors } from "@/styles/global";

type Props = {
    replies: [string, string];
    onSend: (message: string, index: number) => void;
};

export default function ReplyOptionsBox({ replies, onSend }: Props) {
    const { width } = useWindowDimensions();
    const styles = useMemo(() => getStyles(width), [width]);

    return (
        <View style={styles.container}>
            {replies.map((reply, index) => (
                <View key={index} style={styles.replyRow}>
                    <Text style={styles.arrow}>{">"}</Text>

                    <Text style={styles.replyText} numberOfLines={3}>
                        {reply}
                    </Text>

                    <Pressable
                        style={({ pressed }) => [
                            styles.sendButton,
                            pressed && styles.sendButtonPressed,
                        ]}
                        onPress={() => onSend(reply, index)}
                    >
                        <Text style={styles.sendText}>Send</Text>
                    </Pressable>
                </View>
            ))}
        </View>
    );
}

const getStyles = (screenWidth: number) => {
    return StyleSheet.create({
        container: {
            width: "100%",
            gap: clamp(screenWidth * 0.015, 4, 8),
        },

        replyRow: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "#eaeaea",
            borderColor: appColors.playerPrimary,
            borderWidth: 3,
            borderRadius: clamp(screenWidth * 0.035, 12, 16),
            paddingVertical: clamp(screenWidth * 0.025, 8, 12),
            paddingHorizontal: clamp(screenWidth * 0.03, 10, 14),
        },

        arrow: {
            fontSize: clamp(screenWidth * 0.065, 22, 28),
            fontWeight: "700",
            color: "#0b5a92",
            marginRight: clamp(screenWidth * 0.025, 8, 12),
        },

        replyText: {
            flex: 1,
            fontSize: clamp(screenWidth * 0.04, 14, 16),
            color: "#111111",
            marginRight: clamp(screenWidth * 0.03, 10, 14),
        },

        sendButton: {
            minWidth: clamp(screenWidth * 0.16, 62, 78),
            backgroundColor: "#0b5a92",
            paddingVertical: clamp(screenWidth * 0.022, 7, 10),
            paddingHorizontal: clamp(screenWidth * 0.03, 10, 14),
            borderRadius: clamp(screenWidth * 0.03, 10, 14),
            alignItems: "center",
        },

        sendButtonPressed: {
            opacity: 0.75,
        },

        sendText: {
            color: "#ffffff",
            fontSize: clamp(screenWidth * 0.038, 14, 16),
            fontWeight: "700",
        },
    });
};
