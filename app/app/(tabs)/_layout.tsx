import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import Entypo from "@expo/vector-icons/Entypo";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { SessionProvider } from "@/hooks/useSession";

function TabsLayoutContent() {
    const insets = useSafeAreaInsets();
    return (
        <Tabs
            initialRouteName="index"
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: false,
                tabBarStyle: {
                    backgroundColor: "#0a4747",
                    borderTopWidth: 0,
                    height: 48 + insets.bottom,
                    paddingBottom: Math.max(insets.bottom, 4),
                    paddingTop: 4,
                },
                tabBarItemStyle: {
                    justifyContent: "center",
                    alignItems: "center",
                },
                tabBarIconStyle: {
                    width: 30,
                    height: 30,
                },
                tabBarActiveTintColor: "#37d4af",
                tabBarInactiveTintColor: "gray",
            }}
        >
            <Tabs.Screen
                name="history"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Entypo name="area-graph" size={28} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="index"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="footsteps" size={28} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="reflection"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="journal" size={28} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="info"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="information-circle" size={28} color={color} />
                    ),
                }}
            />
        </Tabs>
    );
}

export default function TabLayout() {
    return (
        <SafeAreaProvider>
            <SessionProvider>
                <TabsLayoutContent />
            </SessionProvider>
        </SafeAreaProvider>
    );
}