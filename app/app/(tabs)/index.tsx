import { View, Text } from "react-native";
import { globalStyles } from "@/styles/global";

export default function HomeScreen() {
    return (
        <View style={globalStyles.screen}>
            <Text style={globalStyles.title}>Competitive Companion</Text>
        </View>
    );
}