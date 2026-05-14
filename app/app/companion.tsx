import { View, Text, StyleSheet } from "react-native";

export default function CompanionScreen() {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>Companion Page</Text>
            <Text>Your AI rival lives here.</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
    },
    title: {
        fontSize: 28,
        fontWeight: "bold",
    },
});