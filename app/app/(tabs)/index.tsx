import { View } from "react-native";
import { globalStyles } from "@/styles/global";
import Background from "../../components/Background";
import PlayerCard from "../../components/PlayerCard";

export default function HomeScreen() {
    return (
        <Background>
            <View style={globalStyles.screen}>

                <View style={{ flexDirection: "row", gap: 16, justifyContent: "center"}}>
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
            </View>
        </Background>
    );
}