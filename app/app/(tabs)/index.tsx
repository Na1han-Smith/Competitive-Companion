import { View } from "react-native";
import { globalStyles } from "@/styles/global";
import Background from "../../components/Background";
import PlayerCard from "../../components/PlayerCard";
import MessageBubbleCompanion from "@/components/MessageBubbleCompanion";

export default function HomeScreen() {
    return (
        <Background>
            <View style={globalStyles.screen}>
                <View style={globalStyles.playersContainer}>
                    <PlayerCard name={"Companion"}
                        image={require("../../assets/images/companion.png")}
                        steps={320}
                        isCompanion={true}
                    />
                    <PlayerCard
                        name={"Nathan"}
                        image={require("../../assets/images/player.png")}
                        steps={290}
                        isCompanion={false}
                    />
                </View>

                <View style={globalStyles.messageContainer}>
                    <MessageBubbleCompanion
                        time={"7:00am"}
                        message={"You’re 320 steps behind me. Pick up the pace."}
                    />
                </View>
            </View>
        </Background>
    );
}