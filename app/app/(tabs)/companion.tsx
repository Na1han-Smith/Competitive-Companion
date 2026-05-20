import { View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getHomeLayoutStyles } from "@/styles/global";
import Background from "../../components/Background";

export default function CompanionScreen() {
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
            </View>
        </Background>
    );
}