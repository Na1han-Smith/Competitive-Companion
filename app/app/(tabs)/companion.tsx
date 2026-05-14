import { View } from "react-native";
import { globalStyles } from "@/styles/global";
import Background from "../../components/Background";
import MessageBubbleCompanion from "../../components/MessageBubbleCompanion";

export default function CompanionScreen() {
    return (
        <Background>
            <View style={globalStyles.screen}>
                <MessageBubbleCompanion time={"7:00am"} message={"You’re 320 steps behind me. Pick up the pace."} />
            </View>
        </Background>
    );
}
