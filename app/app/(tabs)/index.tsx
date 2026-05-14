import { View, Text } from "react-native";
import { globalStyles } from "@/styles/global";
import Background from "../../components/Background";

export default function HomeScreen() {
    return (
        <Background>
            <View style={globalStyles.screen}>
                <Text style={globalStyles.title}>
                    Competitive Companion
                </Text>
            </View>
        </Background>
    );
}