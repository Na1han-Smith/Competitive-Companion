import { Linking, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { localDate } from "@/health/localDate";

const CHANNEL_ID = "companion";
const SCHEDULED_KEY = "notificationsScheduledFor";
const TITLE = "Companion";

export type UpcomingMessage = { date: string; slot: string; text: string | null };

const SLOTS = [
    { slot: "morning", hour: 9, jitterMinutes: 20, body: "Your companion is out walking already." },
    { slot: "midday", hour: 14, jitterMinutes: 20, body: "Your companion has something to say." },
    { slot: "evening", hour: 21, jitterMinutes: 0, body: "Results are in — see who won!" },
];

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

// Stable per day and slot, so rescheduling never moves a notification off a time it
// already holds — a re-roll could land in the past and drop the notification entirely.
function jitter(key: string, minutes: number) {
    if (minutes === 0) return 0;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
    return (Math.abs(h) % (minutes * 2 + 1)) - minutes;
}

function dayPlan(startDate: string, dayOffset: number) {
    const day = new Date(`${startDate}T00:00:00`);
    day.setDate(day.getDate() + dayOffset);
    const date = localDate(day);
    return SLOTS.map((s) => {
        const at = new Date(day);
        at.setHours(s.hour, jitter(`${date}:${s.slot}`, s.jitterMinutes), 0, 0);
        return { at, date, slot: s.slot, body: s.body };
    });
}

async function requestPermission() {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
}

export async function scheduleCompanionNotifications(
    startDate: string,
    studyDays: number,
    upcoming?: UpcomingMessage | null
) {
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
        for (const { at, date, slot, body } of dayPlan(startDate, day)) {
            if (at.getTime() <= Date.now()) continue;
            const written =
                upcoming?.text && upcoming.date === date && upcoming.slot === slot
                    ? upcoming.text
                    : body;
            await Notifications.scheduleNotificationAsync({
                content: { title: TITLE, body: written },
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

export async function ensureNotificationsScheduled(
    startDate: string,
    studyDays: number,
    upcoming?: UpcomingMessage | null
) {
    const key = [
        localDate(new Date()),
        upcoming?.date ?? "",
        upcoming?.slot ?? "",
        upcoming?.text ?? "",
    ].join("|");
    try {
        if ((await AsyncStorage.getItem(SCHEDULED_KEY)) === key) return;
        await scheduleCompanionNotifications(startDate, studyDays, upcoming);
        await AsyncStorage.setItem(SCHEDULED_KEY, key);
    } catch {}
}
