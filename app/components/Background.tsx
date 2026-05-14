import { ImageBackground } from "react-native";
import {globalStyles} from "@/styles/global";

// @ts-ignore
export default function Background({ children }) {
    return (
        <ImageBackground
            source={require("../assets/images/appBackground.png")}
            resizeMode="cover"
            style={globalStyles.background}
        >
            {children}
        </ImageBackground>
    );
}
