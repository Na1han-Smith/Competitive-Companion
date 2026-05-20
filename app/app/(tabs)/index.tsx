import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getHomeLayoutStyles } from "@/styles/global";
import Background from "../../components/Background";
import PlayerCard from "../../components/PlayerCard";
import MessageBubbleCompanion from "@/components/MessageBubbleCompanion";
import ReplyOptionsBox from "@/components/ReplyOptionsBox";

export default function HomeScreen() {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { styles, cardWidth } = getHomeLayoutStyles(
        width,
        height,
        insets.top,
        insets.bottom
    );

    return (
        <Background>
            <View style={styles.screen}>

                <View style={styles.playersContainer}>
                    <PlayerCard
                        name={"Companion"}
                        image={require("../../assets/images/companion.png")}
                        steps={320}
                        isCompanion={true}
                        cardWidth={cardWidth}
                    />
                    <PlayerCard
                        name={"Nathan"}
                        image={require("../../assets/images/player.png")}
                        steps={290}
                        isCompanion={false}
                        cardWidth={cardWidth}
                    />
                </View>

                <ScrollView
                    style={styles.messagesSection}
                    contentContainerStyle={styles.messagesContent}
                    showsVerticalScrollIndicator={false}
                >
                    <MessageBubbleCompanion
                        time={"7:00am"}
                        message={"You’re 320 steps behind me. Pick up the pace."}
                    />
                    <MessageBubbleCompanion
                        time={"12:00pm"}
                        message={"I’m 130 steps ahead"}
                    />
                    <MessageBubbleCompanion
                        time={"7:00pm"}
                        message={"You beat me!"}
                    />
                </ScrollView>

                <View style={styles.replyContainer}>
                    <ReplyOptionsBox
                        replies={[
                            "Not for long. I’m catching up.",
                            "You got lucky. I’ll beat you today.",
                        ]}
                        onSend={(message, index) => {
                            console.log("Sent reply:", message, index);
                        }}
                    />
                </View>
            </View>
        </Background>
    );
}