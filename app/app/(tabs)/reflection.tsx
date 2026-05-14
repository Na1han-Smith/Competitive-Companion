import { View, Text } from "react-native";
import { globalStyles } from "@/styles/global";

export default function ReflectionScreen() {
    return (
        <View style={globalStyles.screen}>
            <Text style={globalStyles.title}>Reflection Page</Text>
            <Text>Daily reflection goes here.</Text>
        </View>
    );
}
