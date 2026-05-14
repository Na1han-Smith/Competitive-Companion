import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function TabLayout() {
    return (
        <Tabs
            initialRouteName="index"
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: false,

                tabBarStyle: {
                    backgroundColor: "#0a4747",
                    borderTopWidth: 0,
                    height: 90,
                    paddingBottom: 10,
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
                name="companion"
                options={{

                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="chatbox-ellipses" size={50} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="index"
                options={{
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="footsteps" size={50} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="reflection"
                options={{
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="journal" size={50} color={color} />
                    ),
                }}
            />
        </Tabs>
    );
}