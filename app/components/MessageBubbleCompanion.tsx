import { Text, StyleSheet, View } from "react-native";

type Props = {
    time: string;
    message: string;
};

export default function MessageBubbleCompanion({ time, message }: Props) {
    return (
        <View style={styles.bubble}>
            <Text style={styles.text}>{time}</Text>
            <Text style={styles.text}>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    bubble: {
        alignSelf: "flex-start",
        maxWidth: "75%",
        backgroundColor: "#ffffff",
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 18,
        borderBottomLeftRadius: 4,
        marginBottom: 12,
    },

    text: {
        fontSize: 16,
        color: "#111111",
    },
});