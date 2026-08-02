const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

export const apiBaseUrl = BASE;
export const isApiConfigured = BASE.length > 0;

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

export function getHealth() {
    return fetch(`${BASE}/health`).then((r) => r.json());
}

export function enroll(nickname: string, groupPassword: string) {
    return post<{ participantId: string; nickname: string; group: string; resumed: boolean }>(
        "/enroll",
        { nickname, groupPassword }
    );
}

// The companion calls an LLM, so this one is slow.
export function sendMessage(participantId: string, userReply?: string) {
    return post<{ userMessage: FeedMessage | null; companionMessage: FeedMessage }>(
        "/companion/message",
        { participantId, userReply },
        45000
    );
}
