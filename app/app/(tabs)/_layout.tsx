import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import Entypo from "@expo/vector-icons/Entypo";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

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
                    height: 80 + insets.bottom,
                    paddingBottom: Math.max(insets.bottom, 10),
                    paddingTop: 10,
                },
                tabBarItemStyle: {
                    justifyContent: "center",
                    alignItems: "center",
                },
                tabBarIconStyle: {
                    width: 50,
                    height: 50,
                },
                tabBarActiveTintColor: "#37d4af",
                tabBarInactiveTintColor: "gray",
            }}
        >
            <Tabs.Screen
                name="history"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Entypo name="area-graph" size={50} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="index"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="footsteps" size={50} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="reflection"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="journal" size={50} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="servertest"
                options={{
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="bug" size={50} color={color} />
                    ),
                }}
            />
        </Tabs>
    );
}

export default function TabLayout() {
    return (
        <SafeAreaProvider>
            <TabsLayoutContent />
        </SafeAreaProvider>
    );
}