import { View, Text } from "react-native";
import { globalStyles } from "@/styles/global";

export default function CompanionScreen() {
    return (
        <View style={globalStyles.screen}>
            <Text style={globalStyles.title}>Companion Page</Text>
            <Text>Your AI rival lives here.</Text>
        </View>
    );
}
