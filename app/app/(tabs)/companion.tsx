import { View, Text } from "react-native";
import { globalStyles } from "@/styles/global";
import Background from "../../components/Background";


export default function CompanionScreen() {
    return (
        <Background>
            <View style={globalStyles.screen}>
                <Text style={globalStyles.title}>Companion Page</Text>
                <Text>Your AI rival lives here.</Text>
            </View>
        </Background>
    );
}
