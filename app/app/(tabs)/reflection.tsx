import { View, Text, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getHomeLayoutStyles, globalStyles } from "@/styles/global";
import Background from "../../components/Background";

export default function ReflectionScreen() {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    const { styles } = getHomeLayoutStyles(
        width,
        height,
        insets.top,
        insets.bottom
    );

    return (
        <Background>
            <View style={styles.screen}>
                <Text style={globalStyles.title}>Reflection Page</Text>
                <Text>Daily reflection goes here.</Text>
            </View>
        </Background>
    );
}