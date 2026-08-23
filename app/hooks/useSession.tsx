import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
    getHealth,
    isUnreachable,
    nextMessage,
    reflectionStatus,
    sync,
    type DayRow,
    type Wins,
} from "@/api";
import { getDailySteps, getHourlySteps, requestStepPermission } from "@/health/steps";
import { localDate } from "@/health/localDate";
import { ensureNotificationsScheduled } from "@/notifications";

const STORAGE_KEY = "enrolment";

type Enrolment = {
    participantId: string;
    nickname: string;
    group: string;
    startDate: string;
    studyDays: number;
};

type Session = {
    participantId: string | null;
    group: string | null;
    enrolment: Enrolment | null;
    setEnrolment: (e: Enrolment | null) => void;
    todaySteps: number;
    hourlySteps: number[];
    today: DayRow | null;
    days: DayRow[];
    wins: Wins;
    studyDays: number;
    feedVersion: number;
    stepsError: string | null;
    online: boolean;
    setOnline: (v: boolean) => void;
    refresh: () => Promise<void>;
    reportFeedSeconds: (seconds: number) => Promise<void>;
    reportScoreCheckin: () => Promise<void>;
    reflectionDone: boolean;
    setReflectionDone: (v: boolean) => void;
};

const SessionContext = createContext<Session>({
    participantId: null,
    group: null,
    enrolment: null,
    setEnrolment: () => {},
    todaySteps: 0,
    hourlySteps: [],
    today: null,
    days: [],
    wins: { player: 0, companion: 0 },
    studyDays: 10,
    feedVersion: 0,
    stepsError: null,
    online: true,
    setOnline: () => {},
    refresh: async () => {},
    reportFeedSeconds: async () => {},
    reportScoreCheckin: async () => {},
    reflectionDone: false,
    setReflectionDone: () => {},
});

function lastStudyDate(startDate: string, studyDays: number) {
    const d = new Date(`${startDate}T00:00:00`);
    d.setDate(d.getDate() + studyDays - 1);
    return localDate(d);
}

/**
 * How many days back to read, so the query never reaches past the study start.
 * The window is what participants consented to; days before it are never read.
 */
function daysToRead(startDate: string, studyDays: number) {
    const start = new Date(`${startDate}T00:00:00`).getTime();
    const today = new Date(`${localDate(new Date())}T00:00:00`).getTime();
    const elapsed = Math.floor((today - start) / 86400000) + 1;
    return Math.max(1, Math.min(studyDays, elapsed));
}

export function SessionProvider({ children }: { children: ReactNode }) {
    const [enrolment, setEnrolmentState] = useState<Enrolment | null>(null);

    const setEnrolment = useCallback((e: Enrolment | null) => {
        setEnrolmentState(e);
        if (e) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(e));
        else void AsyncStorage.removeItem(STORAGE_KEY);
    }, []);

    useEffect(() => {
        AsyncStorage.getItem(STORAGE_KEY)
            .then((raw) => {
                if (raw) setEnrolmentState(JSON.parse(raw));
            })
            .catch(() => {});
    }, []);

    const [todaySteps, setTodaySteps] = useState(0);
    const [hourlySteps, setHourlySteps] = useState<number[]>([]);
    const [today, setToday] = useState<DayRow | null>(null);
    const [days, setDays] = useState<DayRow[]>([]);
    const [wins, setWins] = useState<Wins>({ player: 0, companion: 0 });
    const [stepsError, setStepsError] = useState<string | null>(null);
    const [online, setOnline] = useState(true);
    const [reflectionDone, setReflectionDone] = useState(false);
    const [feedVersion, setFeedVersion] = useState(0);
    const studyDays = enrolment?.studyDays ?? 10;
    const busy = useRef(false);

    const refresh = useCallback(
        async () => {
            if (!enrolment || busy.current) return;
            busy.current = true;
            setStepsError(null);
            try {
                await requestStepPermission();
                const read = await getDailySteps(
                    daysToRead(enrolment.startDate, enrolment.studyDays)
                );
                const now = localDate(new Date());
                setTodaySteps(read.find((d) => d.date === now)?.steps ?? 0);
                setHourlySteps(await getHourlySteps().catch(() => []));
                const last = lastStudyDate(enrolment.startDate, enrolment.studyDays);
                const inWindow = read.filter(
                    (d) => d.date >= enrolment.startDate && d.date <= last && d.date <= now
                );

                const r = await sync(enrolment.participantId, inWindow);
                setToday(r.today);
                setDays(r.days);
                if (r.wins) setWins(r.wins);
                if (inWindow.length) setFeedVersion((v) => v + 1);
                if (
                    (r.startDate && r.startDate !== enrolment.startDate) ||
                    (r.studyDays && r.studyDays !== enrolment.studyDays)
                ) {
                    setEnrolment({
                        ...enrolment,
                        startDate: r.startDate ?? enrolment.startDate,
                        studyDays: r.studyDays ?? enrolment.studyDays,
                    });
                }
                const status = await reflectionStatus(enrolment.participantId).catch(
                    () => null
                );
                if (status) setReflectionDone(status.submitted);
            } catch (e: any) {
                if (isUnreachable(e)) setOnline(false);
                else setStepsError(e?.message ?? "Could not read steps.");
            } finally {
                busy.current = false;
            }
        },
        [enrolment, setEnrolment]
    );

    const reportFeedSeconds = useCallback(
        async (seconds: number) => {
            if (!enrolment || seconds <= 0) return;
            try {
                await sync(enrolment.participantId, [], false, seconds);
            } catch {}
        },
        [enrolment]
    );

    /** One check-in per tap of "Check Scores". */
    const reportScoreCheckin = useCallback(async () => {
        if (!enrolment) return;
        try {
            const r = await sync(enrolment.participantId, [], true);
            setToday(r.today);
            setDays(r.days);
            if (r.wins) setWins(r.wins);
        } catch (e: any) {
            if (isUnreachable(e)) setOnline(false);
        }
    }, [enrolment]);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    const syncNotifications = useCallback(async () => {
        if (!enrolment) return;
        const upcoming = await nextMessage(enrolment.participantId).catch(() => null);
        await ensureNotificationsScheduled(enrolment.startDate, enrolment.studyDays, upcoming);
    }, [enrolment]);

    useEffect(() => {
        void syncNotifications();
    }, [syncNotifications]);

    useEffect(() => {
        const sub = AppState.addEventListener("change", (s) => {
            if (s !== "active") return;
            void refresh();
            void syncNotifications();
        });
        return () => sub.remove();
    }, [refresh, syncNotifications]);

    useEffect(() => {
        let cancelled = false;
        let wasOffline = false;
        let latest = 0;

        const check = async () => {
            const id = ++latest;
            let ok = true;
            try {
                await getHealth();
            } catch {
                ok = false;
            }
            if (cancelled || id !== latest) return;
            setOnline(ok);
            if (ok && wasOffline) void refresh();
            wasOffline = !ok;
        };

        void check();
        const t = setInterval(check, 10000);
        const sub = AppState.addEventListener("change", (s) => {
            if (s === "active") void check();
        });
        return () => {
            cancelled = true;
            clearInterval(t);
            sub.remove();
        };
    }, [refresh]);

    return (
        <SessionContext.Provider
            value={{
                participantId: enrolment?.participantId ?? null,
                group: enrolment?.group ?? null,
                enrolment,
                setEnrolment,
                todaySteps,
                hourlySteps,
                today,
                days,
                wins,
                studyDays,
                feedVersion,
                stepsError,
                online,
                setOnline,
                refresh,
                reportFeedSeconds,
                reportScoreCheckin,
                reflectionDone,
                setReflectionDone,
            }}
        >
            {children}
        </SessionContext.Provider>
    );
}

export const useSession = () => useContext(SessionContext);
