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
        maxWidth: "70%",
        backgroundColor: "#ffffff",
        borderColor: "#c84d17",
        borderWidth: 2,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 26,
        borderBottomLeftRadius: 0,
        marginBottom: 12,
    },

    text: {
        fontSize: 16,
        color: "#111111",
    },
});