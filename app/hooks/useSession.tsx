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
import { sync, type DayRow } from "@/api";
// Relative, not "@/health/steps": keeps Metro's .android/.ios platform resolution
// on the plain path-resolution route.
import { getDailySteps, requestStepPermission } from "../health/steps";
import { localDate } from "../health/localDate";

type Enrolment = { participantId: string; startDate: string; studyDays: number };

type Session = {
    participantId: string | null;
    setEnrolment: (e: Enrolment | null) => void;
    todaySteps: number;
    today: DayRow | null;
    days: DayRow[];
    studyDays: number;
    stepsError: string | null;
    refresh: (appOpen?: boolean) => Promise<void>;
};

const SessionContext = createContext<Session>({
    participantId: null,
    setEnrolment: () => {},
    todaySteps: 0,
    today: null,
    days: [],
    studyDays: 10,
    stepsError: null,
    refresh: async () => {},
});

function lastStudyDate(startDate: string, studyDays: number) {
    const d = new Date(`${startDate}T00:00:00`);
    d.setDate(d.getDate() + studyDays - 1);
    return localDate(d);
}

export function SessionProvider({ children }: { children: ReactNode }) {
    const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
    const [todaySteps, setTodaySteps] = useState(0);
    const [today, setToday] = useState<DayRow | null>(null);
    const [days, setDays] = useState<DayRow[]>([]);
    const [stepsError, setStepsError] = useState<string | null>(null);

    const studyDays = enrolment?.studyDays ?? 10;
    const busy = useRef(false);

    const refresh = useCallback(
        async (appOpen = false) => {
            if (!enrolment || busy.current) return;
            busy.current = true;
            setStepsError(null);
            try {
                await requestStepPermission();
                const read = await getDailySteps(enrolment.studyDays);
                const now = localDate(new Date());
                setTodaySteps(read.find((d) => d.date === now)?.steps ?? 0);

                // /sync rejects the whole batch if any date sits outside the study
                // window, so filter before sending rather than letting it 400.
                const last = lastStudyDate(enrolment.startDate, enrolment.studyDays);
                const inWindow = read.filter(
                    (d) => d.date >= enrolment.startDate && d.date <= last && d.date <= now
                );

                const r = await sync(enrolment.participantId, inWindow, appOpen);
                setToday(r.today);
                setDays(r.days);
            } catch (e: any) {
                setStepsError(e?.message ?? "Could not read steps.");
            } finally {
                busy.current = false;
            }
        },
        [enrolment]
    );

    useEffect(() => {
        void refresh(true);
    }, [refresh]);

    // Steps climb while the app sits in the background, so re-read on return.
    useEffect(() => {
        const sub = AppState.addEventListener("change", (s) => {
            if (s === "active") void refresh(true);
        });
        return () => sub.remove();
    }, [refresh]);

    return (
        <SessionContext.Provider
            value={{
                participantId: enrolment?.participantId ?? null,
                setEnrolment,
                todaySteps,
                today,
                days,
                studyDays,
                stepsError,
                refresh,
            }}
        >
            {children}
        </SessionContext.Provider>
    );
}

export const useSession = () => useContext(SessionContext);
