const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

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

export async function getHealth(timeoutMs = 5000) {
    if (!isApiConfigured) throw new Error("EXPO_PUBLIC_API_URL is not set");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(`${BASE}/health?t=${Date.now()}`, {
            signal: controller.signal,
            cache: "no-store",
            headers: { "Cache-Control": "no-cache" },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

export type EnrolResponse = {
    participantId: string;
    nickname: string;
    group: string;
    startDate: string;
    studyDays: number;
    resumed: boolean;
};

export function enroll(nickname: string, groupPassword: string) {
    return post<EnrolResponse>("/enroll", { nickname, groupPassword });
}

export type DayRow = {
    date_local: string;
    user_steps: number;
    companion_steps: number;
    companion_hourly: number[] | null;
    day_number: number;
};

export type Wins = { player: number; companion: number };

export type SyncResponse = {
    today: DayRow | null;
    days: DayRow[];
    wins: Wins;
    startDate?: string;
    studyDays?: number;
};

export function sync(
    participantId: string,
    days: { date: string; steps: number; hourly?: number[] }[],
    scoreCheckin = false,
    secondsOnFeed = 0
) {
    return post<SyncResponse>("/sync", {
        participantId,
        days,
        scoreCheckin,
        secondsOnFeed,
    });
}

export type UpcomingResponse = { date: string; slot: string; text: string | null };

/** The next scheduled message, written ahead of time so the notification can carry it. */
export function nextMessage(participantId: string) {
    return post<UpcomingResponse>("/companion/next", { participantId }, 45000);
}

export type HistoryResponse = { messages: FeedMessage[] };

export function messageHistory(participantId: string, limit = 50) {
    return post<HistoryResponse>("/companion/history", { participantId, limit });
}

export type CompanionMessageResponse = {
    userMessage: FeedMessage | null;
    companionMessage: FeedMessage;
    extraMessage: FeedMessage | null;
    replies: string[];
};

export function sendMessage(
    participantId: string,
    opts: { userReply?: string; results?: boolean } = {}
) {
    return post<CompanionMessageResponse>(
        "/companion/message",
        { participantId, ...opts },
        45000
    );
}

export type ResultsResponse = { message: string };

export function resultsMessage(participantId: string) {
    return post<ResultsResponse>("/companion/results", { participantId }, 45000);
}

export type ReflectionAnswers = {
    d1: number;
    d2: number;
    d3: number;
    d4: number;
    d5: number;
    d6: number;
    d7: string | null;
    d8: string[];
    d9: string | null;
};

export type ReflectionRow = ReflectionAnswers & {
    date_local: string;
    d8: any;
    submitted_at: number;
};

export type SaveReflectionResponse = { reflection: ReflectionRow };

export type ReflectionStatusResponse = {
    date: string;
    submitted: boolean;
    reflection: ReflectionRow | null;
};

export function saveReflection(participantId: string, answers: ReflectionAnswers) {
    return post<SaveReflectionResponse>("/reflection", { participantId, ...answers });
}

export function reflectionStatus(participantId: string) {
    return post<ReflectionStatusResponse>("/reflection/status", { participantId });
}
