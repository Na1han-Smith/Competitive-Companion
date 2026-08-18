import { Linking, NativeModules } from "react-native";
import AppleHealthKit, {
    type HealthKitPermissions,
    type HealthValue,
} from "react-native-health";
import { localDate, startOfDayAgo } from "./localDate";
import type { DailySteps } from "./steps";

const permissions: HealthKitPermissions = {
    permissions: { read: [AppleHealthKit.Constants.Permissions.StepCount], write: [] },
};

let nativeModule: any;
function healthKit(): any {
    if (nativeModule === undefined) {
        nativeModule = (NativeModules as any).AppleHealthKit ?? null;
    }
    return nativeModule;
}

export function isStepModuleLinked() {
    return typeof healthKit()?.initHealthKit === "function";
}

export async function isStepsAvailable() {
    const hk = healthKit();
    if (typeof hk?.isAvailable !== "function") return false;
    return new Promise<boolean>((resolve) =>
        hk.isAvailable((_err: unknown, ok: boolean) => resolve(!!ok))
    );
}

export async function requestStepPermission() {
    const hk = healthKit();
    if (typeof hk?.initHealthKit !== "function") {
        throw new Error("Step tracking is not available in this build of the app.");
    }
    return new Promise<boolean>((resolve) =>
        hk.initHealthKit(permissions, (err: unknown) => resolve(!err))
    );
}

export async function getDailySteps(days: number): Promise<DailySteps[]> {
    const hk = healthKit();
    if (typeof hk?.getDailyStepCountSamples !== "function") {
        throw new Error("Step tracking is not available in this build of the app.");
    }
    const buckets = await new Promise<HealthValue[]>((resolve, reject) =>
        hk.getDailyStepCountSamples(
            {
                startDate: startOfDayAgo(days - 1).toISOString(),
                endDate: new Date().toISOString(),
                period: 60,
                ascending: true,
            },
            (err: unknown, results: HealthValue[]) =>
                err ? reject(new Error(String(err))) : resolve(results ?? [])
        )
    );
    const totals = new Map<string, number>();
    const hourly = new Map<string, number[]>();
    for (const b of buckets) {
        const at = new Date(b.startDate);
        const date = localDate(at);
        totals.set(date, (totals.get(date) ?? 0) + b.value);
        if (!hourly.has(date)) hourly.set(date, new Array(24).fill(0));
        hourly.get(date)![at.getHours()] += b.value;
    }
    return [...totals].map(([date, steps]) => ({
        date,
        steps: Math.round(steps),
        hourly: (hourly.get(date) ?? new Array(24).fill(0)).map((v) => Math.round(v)),
    }));
}

export async function getHourlySteps(): Promise<number[]> {
    const hk = healthKit();
    if (typeof hk?.getDailyStepCountSamples !== "function") return [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const buckets = await new Promise<HealthValue[]>((resolve, reject) =>
        hk.getDailyStepCountSamples(
            {
                startDate: start.toISOString(),
                endDate: new Date().toISOString(),
                period: 60,
                ascending: true,
            },
            (err: unknown, results: HealthValue[]) =>
                err ? reject(new Error(String(err))) : resolve(results ?? [])
        )
    );
    const hours = new Array(24).fill(0);
    const today = localDate(start);
    for (const b of buckets) {
        const d = new Date(b.startDate);
        if (localDate(d) === today) hours[d.getHours()] += b.value;
    }
    return hours.map((v) => Math.round(v));
}

/** Health permissions live in the Health app on iOS, not in the app's own settings page. */
export async function openStepSettings() {
    try {
        await Linking.openURL("x-apple-health://");
    } catch {
        await Linking.openSettings();
    }
}
