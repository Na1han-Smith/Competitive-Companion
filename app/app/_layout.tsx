import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "@/hooks/useSession";
import Background from "@/components/Background";

const transparentTheme = {
    ...DefaultTheme,
    colors: { ...DefaultTheme.colors, background: "transparent" },
};

export default function RootLayout() {
    return (
        <SafeAreaProvider>
            <ThemeProvider value={transparentTheme}>
                <SessionProvider>
                    <Background>
                        <Stack
                            screenOptions={{
                                headerShown: false,
                                contentStyle: { backgroundColor: "transparent" },
                            }}
                        />
                    </Background>
                    <StatusBar style="dark" />
                </SessionProvider>
            </ThemeProvider>
        </SafeAreaProvider>
    );
}
