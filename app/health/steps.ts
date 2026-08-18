// Metro swaps in steps.android.ts / steps.ios.ts on device. This file is the shared
// contract TypeScript checks them against, and the no-op fallback for web.

export type DailySteps = { date: string; steps: number; hourly: number[] };

export function isStepModuleLinked(): boolean {
    return false;
}

export async function isStepsAvailable(): Promise<boolean> {
    return false;
}

export async function requestStepPermission(): Promise<boolean> {
    return false;
}

export async function getDailySteps(days: number): Promise<DailySteps[]> {
    return [];
}

export async function getHourlySteps(): Promise<number[]> {
    return [];
}

export async function openStepSettings(): Promise<void> {}
