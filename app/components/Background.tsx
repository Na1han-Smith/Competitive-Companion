import { ImageBackground } from "expo-image";
import { globalStyles } from "@/styles/global";

// @ts-ignore
export default function Background({ children }) {
    return (
        <ImageBackground
            source={require("../assets/images/appBackground.png")}
            contentFit="cover"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            style={globalStyles.background}
        >
            {children}
        </ImageBackground>
    );
}
