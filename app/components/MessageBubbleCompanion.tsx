import { useMemo } from "react";
import {
    Pressable,
    Text,
    StyleSheet,
    View,
    useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { clamp, appColors } from "@/styles/global";

type Props = {
    time: string;
    date: string;
    message: string;
    unread?: boolean;
    showTick?: boolean;
    onRead?: () => void;
};

export default function MessageBubbleCompanion({
    time,
    date,
    message,
    unread = false,
    showTick = false,
    onRead,
}: Props) {
    const { width } = useWindowDimensions();
    const styles = useMemo(() => getStyles(width), [width]);

    return (
        <View style={styles.bubble}>
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <Image
                        source={require("../assets/images/companionAvatar.png")}
                        style={styles.avatarImage}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                        priority="high"
                        transition={0}
                    />
                </View>
                <Text style={styles.text}>{time}</Text>
                <Text style={styles.date}>{date}</Text>
                {unread ? <Text style={styles.new}>- new</Text> : null}
            </View>

            <Text style={styles.text}>{message}</Text>

            {showTick ? (
                <Pressable
                    onPress={unread ? onRead : undefined}
                    disabled={!unread}
                    accessibilityRole="button"
                    accessibilityLabel="Mark as read"
                    hitSlop={8}
                    style={[styles.tick, !unread && styles.tickDone]}
                >
                    <MaterialIcons
                        name="check"
                        size={clamp(width * 0.042, 15, 19)}
                        color="#ffffff"
                    />
                </Pressable>
            ) : unread ? (
                <View style={styles.dot} />
            ) : null}
        </View>
    );
}

const getStyles = (screenWidth: number) => {
    const bubbleWidth = screenWidth < 360 ? "86%" : screenWidth < 430 ? "78%" : "70%";
    const avatarSize = clamp(screenWidth * 0.062, 22, 28);
    const markSize = clamp(screenWidth * 0.062, 22, 28);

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

        tick: {
            alignSelf: "flex-end",
            marginTop: clamp(screenWidth * 0.015, 5, 8),
            width: markSize,
            height: markSize,
            borderRadius: markSize / 2,
            backgroundColor: "#1e88e5",
            alignItems: "center",
            justifyContent: "center",
        },

        tickDone: {
            opacity: 0.3,
        },

        dot: {
            position: "absolute",
            right: clamp(screenWidth * 0.022, 7, 11),
            top: clamp(screenWidth * 0.022, 7, 11),
            width: markSize * 0.5,
            height: markSize * 0.5,
            borderRadius: markSize / 4,
            backgroundColor: "#1e88e5",
        },

        header: {
            flexDirection: "row",
            alignItems: "center",
            gap: clamp(screenWidth * 0.018, 5, 8),
            marginBottom: clamp(screenWidth * 0.008, 3, 5),
            paddingRight: markSize,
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
        },

        text: {
            fontSize: clamp(screenWidth * 0.041, 15, 17),
            color: "#111111",
        },

        date: {
            fontSize: clamp(screenWidth * 0.034, 12, 14),
            color: "#7a7a7a",
        },

        new: {
            fontSize: clamp(screenWidth * 0.034, 12, 14),
            fontWeight: "700",
            color: "#1e88e5",
        },
    });
};
