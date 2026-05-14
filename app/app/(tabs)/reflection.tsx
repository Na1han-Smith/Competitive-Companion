import { View, Text } from "react-native";
import { globalStyles } from "@/styles/global";
import Background from "../../components/Background";

export default function ReflectionScreen() {
    return (
        <Background>
            <View style={globalStyles.screen}>
                <Text style={globalStyles.title}>Reflection Page</Text>
                <Text>Daily reflection goes here.</Text>
            </View>
        </Background>
    );
}
