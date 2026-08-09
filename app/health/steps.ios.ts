import AppleHealthKit, {
    type HealthKitPermissions,
    type HealthValue,
} from "react-native-health";
import { localDate, startOfDayAgo } from "./localDate";
import type { DailySteps } from "./steps";

const permissions: HealthKitPermissions = {
    permissions: { read: [AppleHealthKit.Constants.Permissions.StepCount], write: [] },
};

export async function isStepsAvailable() {
    return new Promise<boolean>((resolve) =>
        AppleHealthKit.isAvailable((_err, ok) => resolve(!!ok))
    );
}

export async function requestStepPermission() {
    return new Promise<boolean>((resolve) =>
        AppleHealthKit.initHealthKit(permissions, (err) => resolve(!err))
    );
}

export async function getDailySteps(days: number): Promise<DailySteps[]> {
    // getDailyStepCountSamples is a statistics query, which is the only kind that
    // de-duplicates iPhone and Garmin writing the same steps. Sample queries don't.
    const samples = await new Promise<HealthValue[]>((resolve, reject) =>
        AppleHealthKit.getDailyStepCountSamples(
            {
                startDate: startOfDayAgo(days - 1).toISOString(),
                endDate: new Date().toISOString(),
            },
            (err, results) => (err ? reject(new Error(String(err))) : resolve(results ?? []))
        )
    );
    return samples.map((s) => ({
        date: localDate(new Date(s.startDate)),
        steps: Math.round(s.value),
    }));
}
