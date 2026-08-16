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
    for (const b of buckets) {
        const date = localDate(new Date(b.startDate));
        totals.set(date, (totals.get(date) ?? 0) + b.value);
    }
    return [...totals].map(([date, steps]) => ({ date, steps: Math.round(steps) }));
}

/** Health permissions live in the Health app on iOS, not in the app's own settings page. */
export async function openStepSettings() {
    try {
        await Linking.openURL("x-apple-health://");
    } catch {
        await Linking.openSettings();
    }
}
