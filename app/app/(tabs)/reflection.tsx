import { View, Text, StyleSheet } from "react-native";

export default function ReflectionScreen() {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>Reflection Page</Text>
            <Text>Daily reflection goes here.</Text>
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