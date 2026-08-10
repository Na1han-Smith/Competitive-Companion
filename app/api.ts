const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

export const apiBaseUrl = BASE;
export const isApiConfigured = BASE.length > 0;

/** True only when the request never landed — not for errors the server returned. */
export const isUnreachable = (e: any) =>
    typeof e?.message === "string" && e.message.startsWith("Could not reach");

export type FeedMessage = {
    id: number;
    sender: "companion" | "user";
    text: string;
    createdAt: string;
};

async function post<T>(path: string, body: object, timeoutMs = 15000): Promise<T> {
    if (!isApiConfigured) throw new Error("EXPO_PUBLIC_API_URL is not set");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
        res = await fetch(`${BASE}${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
    } catch {
        throw new Error(`Could not reach ${BASE}`);
    } finally {
        clearTimeout(timer);
    }

    const data = await res.json().catch(() => ({}) as any);
    if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
    return data as T;
}

// Needs its own timeout: a dead network often hangs rather than failing, and a ping
// that never settles leaves the app believing whatever it last thought.
export async function getHealth(timeoutMs = 5000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(`${BASE}/health`, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

export function enroll(nickname: string, groupPassword: string) {
    return post<{
        participantId: string;
        nickname: string;
        group: string;
        startDate: string;
        studyDays: number;
        resumed: boolean;
    }>("/enroll", { nickname, groupPassword });
}

export type DayRow = {
    date_local: string;
    user_steps: number;
    companion_steps: number;
    day_number: number;
};

export function sync(
    participantId: string,
    days: { date: string; steps: number }[],
    appOpen = false
) {
    return post<{ today: DayRow | null; days: DayRow[] }>("/sync", {
        participantId,
        days,
        appOpen,
    });
}

// The companion calls an LLM, so this one is slow.
export function sendMessage(participantId: string, userReply?: string) {
    return post<{
        userMessage: FeedMessage | null;
        companionMessage: FeedMessage;
        replies: [string, string];
    }>("/companion/message", { participantId, userReply }, 45000);
}
