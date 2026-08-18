import { Linking, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { localDate } from "@/health/localDate";

const CHANNEL_ID = "companion";
const SCHEDULED_KEY = "notificationsScheduledOn";
const TITLE = "Companion";
const MESSAGE_BODY = "Your companion has sent you a message…";
const RESULTS_BODY = "Results are in — see who won!";

const SLOTS = [
    { hour: 9, jitterMinutes: 20, body: MESSAGE_BODY },
    { hour: 14, jitterMinutes: 20, body: MESSAGE_BODY },
    { hour: 21, jitterMinutes: 0, body: RESULTS_BODY },
];

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

function jitter(minutes: number) {
    return minutes === 0 ? 0 : Math.round((Math.random() * 2 - 1) * minutes);
}

function slotTimes(dayOffset: number, startDate: string) {
    return SLOTS.map((slot) => {
        const at = new Date(`${startDate}T00:00:00`);
        at.setDate(at.getDate() + dayOffset);
        at.setHours(slot.hour, jitter(slot.jitterMinutes), 0, 0);
        return { at, body: slot.body };
    });
}

async function requestPermission() {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
}

export async function scheduleCompanionNotifications(startDate: string, studyDays: number) {
    if (Platform.OS === "web") return;
    if (!(await requestPermission())) return;

    if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
            name: "Companion messages",
            importance: Notifications.AndroidImportance.HIGH,
        });
    }

    await Notifications.cancelAllScheduledNotificationsAsync();
    for (let day = 0; day < studyDays; day++) {
        for (const { at, body } of slotTimes(day, startDate)) {
            if (at.getTime() <= Date.now()) continue;
            await Notifications.scheduleNotificationAsync({
                content: { title: TITLE, body },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: at,
                    channelId: CHANNEL_ID,
                },
            });
        }
    }
}

export async function openNotificationSettings() {
    try {
        await Linking.openSettings();
    } catch {}
}

export async function ensureNotificationsScheduled(startDate: string, studyDays: number) {
    const today = localDate(new Date());
    try {
        if ((await AsyncStorage.getItem(SCHEDULED_KEY)) === today) return;
        await scheduleCompanionNotifications(startDate, studyDays);
        await AsyncStorage.setItem(SCHEDULED_KEY, today);
    } catch {}
}
