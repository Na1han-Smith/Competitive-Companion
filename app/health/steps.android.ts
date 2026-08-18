import { Linking } from "react-native";
import {
    aggregateGroupByDuration,
    aggregateGroupByPeriod,
    getSdkStatus,
    initialize,
    openHealthConnectSettings,
    requestPermission,
    SdkAvailabilityStatus,
} from "react-native-health-connect";
import { localDate, startOfDayAgo } from "./localDate";
import type { DailySteps } from "./steps";

export function isStepModuleLinked() {
    return typeof getSdkStatus === "function";
}

export async function isStepsAvailable() {
    return (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE;
}

export async function requestStepPermission() {
    if (!(await isStepsAvailable())) return false;
    await initialize();
    const granted = await requestPermission([{ accessType: "read", recordType: "Steps" }]);
    return granted.some((p) => "recordType" in p && p.recordType === "Steps");
}

export async function getDailySteps(days: number): Promise<DailySteps[]> {
    if (!(await isStepsAvailable())) return [];
    await initialize();
    const groups = await aggregateGroupByDuration({
        recordType: "Steps",
        timeRangeFilter: {
            operator: "between",
            startTime: startOfDayAgo(days - 1).toISOString(),
            endTime: new Date().toISOString(),
        },
        timeRangeSlicer: { duration: "HOURS", length: 1 },
    });
    const totals = new Map<string, number>();
    const hourly = new Map<string, number[]>();
    for (const g of groups) {
        const at = new Date(g.startTime);
        const date = localDate(at);
        const value = g.result.COUNT_TOTAL ?? 0;
        totals.set(date, (totals.get(date) ?? 0) + value);
        if (!hourly.has(date)) hourly.set(date, new Array(24).fill(0));
        hourly.get(date)![at.getHours()] += value;
    }
    return [...totals].map(([date, steps]) => ({
        date,
        steps: Math.round(steps),
        hourly: (hourly.get(date) ?? new Array(24).fill(0)).map((v) => Math.round(v)),
    }));
}

export async function getHourlySteps(): Promise<number[]> {
    if (!(await isStepsAvailable())) return [];
    await initialize();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const groups = await aggregateGroupByDuration({
        recordType: "Steps",
        timeRangeFilter: {
            operator: "between",
            startTime: start.toISOString(),
            endTime: new Date().toISOString(),
        },
        timeRangeSlicer: { duration: "HOURS", length: 1 },
    });
    const hours = new Array(24).fill(0);
    const today = localDate(start);
    for (const g of groups) {
        const d = new Date(g.startTime);
        if (localDate(d) === today) hours[d.getHours()] += g.result.COUNT_TOTAL ?? 0;
    }
    return hours.map((v) => Math.round(v));
}

/** Step permissions live in Health Connect on Android, not in the app's own settings page. */
export async function openStepSettings() {
    try {
        openHealthConnectSettings();
    } catch {
        await Linking.openSettings();
    }
}
