import { useEffect, useState } from "react";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export const WAKING_MESSAGE = "Server waking up, this takes about a minute...";

// True while the backend has not answered a ping for more than 5 s (free hosting sleeps when idle).
export function useServerWaking() {
    const [waking, setWaking] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setWaking(true), 5000);
        const done = () => {
            clearTimeout(timer);
            setWaking(false);
        };
        // no-cors: only the arrival of a response matters, not its content
        fetch(API_URL, { mode: "no-cors", cache: "no-store" }).then(done, done);
        return () => clearTimeout(timer);
    }, []);

    return waking;
}
