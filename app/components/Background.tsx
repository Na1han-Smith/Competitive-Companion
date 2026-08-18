import type { ReactNode } from "react";
import { ImageBackground } from "expo-image";
import { globalStyles } from "@/styles/global";

export default function Background({ children }: { children: ReactNode }) {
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
