import { StyleSheet } from "react-native";

export const globalStyles = StyleSheet.create({
    screen: {
        flex: 1,
        justifyContent: "flex-start",
        alignItems: "center",
        paddingTop: 48,
    },

    playersContainer: {
        flexDirection: "row",
        gap: 16,
        justifyContent: "center",
        alignItems: "flex-start",
    },

    messageContainer: {
        marginTop: 24,
        width: "100%",
        alignItems: "flex-start",
        paddingHorizontal: 20,
    },

    title: {
        fontSize: 28,
        fontWeight: "bold",
        textAlign: "center",
    },

    background: {
        flex: 1,
    },
});