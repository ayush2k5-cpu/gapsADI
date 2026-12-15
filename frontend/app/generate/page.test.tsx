import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import GeneratePage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/server", () => ({ useServerWaking: () => false, WAKING_MESSAGE: "" }));

describe("GeneratePage story length", () => {
    it("keeps submit disabled until 10 characters and caps input at 400", () => {
        // jsdom has no IntersectionObserver, which onViewportEnter needs
        vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
        render(<GeneratePage />);
        const input = screen.getByRole("textbox");
        const submit = screen.getByRole("button", { name: "ROLL CAMERA" });

        expect(input).toHaveAttribute("maxlength", "400");
        fireEvent.change(input, { target: { value: "123456789    " } });
        expect(submit).toBeDisabled();
        fireEvent.change(input, { target: { value: "1234567890" } });
        expect(submit).toBeEnabled();
    });
});
