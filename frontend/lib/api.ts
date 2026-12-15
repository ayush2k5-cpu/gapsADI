import {
    GenerateRequest, GenerateResponse,
    AnalyzeRequest, AnalyzeResponse,
    MoodboardRequest, MoodboardResponse,
    TranslateRequest, TranslateResponse,
    ExportRequest,
    CBFCRequest, CBFCResponse,
    CharacterPortraitsResponse
} from "./types";
import { API_URL } from "./server";

const request = async (path: string, init: RequestInit): Promise<Response> => {
    const res = await fetch(`${API_URL}${path}`, init);
    if (res.status === 429) {
        const error = new Error("Too many requests right now. Please wait about a minute and try again.");
        error.name = "RateLimitError";
        throw error;
    }
    return res;
};

export const generateScreenplay = async (payload: GenerateRequest): Promise<GenerateResponse> => {
    const res = await request(`/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.code || "Failed to generate screenplay");
    }
    return res.json();
};

export const analyzeScreenplay = async (payload: AnalyzeRequest): Promise<AnalyzeResponse> => {
    const res = await request(`/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.code || "Failed to analyze screenplay");
    }
    return res.json();
};

export const getMoodboard = async (payload: MoodboardRequest): Promise<MoodboardResponse> => {
    const res = await request(`/api/moodboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.code || "Failed to fetch moodboard");
    }
    return res.json();
};

export const translateScreenplay = async (payload: TranslateRequest): Promise<TranslateResponse> => {
    const res = await request(`/api/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.code || "Failed to translate screenplay");
    }
    return res.json();
};

export const exportScreenplay = async (payload: ExportRequest): Promise<Blob> => {
    const formData = new URLSearchParams();
    formData.append("project_id", payload.project_id);
    formData.append("format", payload.format);
    if (payload.screenplay_override) {
        formData.append("screenplay_override", payload.screenplay_override);
    }

    const res = await request(`/api/export`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString()
    });
    if (!res.ok) throw new Error("Failed to export screenplay");
    return res.blob();
};

export const getCBFCRating = async (payload: CBFCRequest): Promise<CBFCResponse> => {
    const res = await request(`/api/cbfc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to get CBFC rating");
    return res.json();
};

export const getCharacterPortraits = async (projectId: string, tone: number): Promise<CharacterPortraitsResponse> => {
    const res = await request(`/api/character-portraits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: projectId, tone })
    });
    if (!res.ok) throw new Error("Failed to fetch portraits");
    return res.json();
};
