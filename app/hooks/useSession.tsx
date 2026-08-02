import { createContext, useContext, useState, type ReactNode } from "react";

type Session = {
    participantId: string | null;
    setParticipantId: (id: string | null) => void;
};

const SessionContext = createContext<Session>({
    participantId: null,
    setParticipantId: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
    const [participantId, setParticipantId] = useState<string | null>(null);
    return (
        <SessionContext.Provider value={{ participantId, setParticipantId }}>
            {children}
        </SessionContext.Provider>
    );
}

export const useSession = () => useContext(SessionContext);
