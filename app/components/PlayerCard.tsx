import { View, Text, Image, StyleSheet } from "react-native";

type Props = {
    name: string;
    image: any;
    steps: number;
    isCompanion?: boolean;
};

export default function PlayerCard({ name, image, steps, isCompanion }: Props) {
    const borderColor = isCompanion ? "#7a4b1f" : "#b88a00";
    const bannerBackground = isCompanion ? "#c84d17" : "#f2c200";

    return (
        <View style={[styles.card, { borderColor }]}>
            <View style={[styles.banner, { backgroundColor: bannerBackground, borderBottomColor: borderColor }]}>
                <Text style={styles.bannerText}>{name}</Text>
            </View>

            <Image source={image} style={styles.image} />

            <View style={styles.statsContainer}>
                <Text style={styles.todayText}>Today</Text>
                <View style={styles.stepsRow}>
                    <Text style={styles.shoe}>👟</Text>
                    <Text style={styles.stepsText}>
                        {steps.toLocaleString()}
                    </Text>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        width: 160,
        backgroundColor: "#f5d7a1",
        borderRadius: 14,
        overflow: "hidden",
        borderWidth: 3,
    },

    banner: {
        paddingVertical: 6,
        alignItems: "center",
        borderBottomWidth: 2,
    },

    bannerText: {
        color: "white",
        fontSize: 18,
        fontWeight: "bold",
    },

    image: {
        width: "100%",
        height: 150,
        resizeMode: "cover",
    },

    statsContainer: {
        paddingVertical: 10,
        alignItems: "center",
        backgroundColor: "#e6c48f",
    },

    todayText: {
        fontSize: 14,
        color: "#5c3a16",
        marginBottom: 4,
    },

    stepsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },

    shoe: {
        fontSize: 18,
    },

    stepsText: {
        fontSize: 30,
        fontWeight: "bold",
        color: "#111",
    },
});