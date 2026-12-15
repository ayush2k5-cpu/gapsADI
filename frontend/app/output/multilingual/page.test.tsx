import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import MultilingualPage from "./page";
import * as api from "@/lib/api";

const router = { push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api", () => ({ translateScreenplay: vi.fn() }));
vi.mock("@/components/OutputNav", () => ({ default: () => null }));

describe("MultilingualPage", () => {
    it("says translation is unavailable instead of showing English as the target language", async () => {
        localStorage.setItem("gapsadi_response_gen", JSON.stringify({ project_id: "p1", screenplay: "INT. HOUSE - DAY" }));
        vi.mocked(api.translateScreenplay).mockResolvedValue({
            translated_screenplay: "INT. HOUSE - DAY",
            language: "Hindi",
            note: "Culturally Generated — Not Translated",
            fallback: true,
        });
        const user = userEvent.setup();
        render(<MultilingualPage />);
        await user.click(screen.getByRole("button", { name: "HINDI" })); // view toggle; the pill reads "Hindi"

        expect(await screen.findByText("Translation unavailable, showing original")).toBeInTheDocument();
        expect(screen.queryByText(/Sarvam AI/)).not.toBeInTheDocument();
        expect(screen.getAllByText(/INT\. HOUSE - DAY/)).toHaveLength(1);
    });
});
