import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import AddPlayLogModal from "./AddPlayLogModal";
import { readPlayLogs } from "@/lib/playlog-storage";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [] })); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("reads back the next-session reminder after saving a play", () => {
  const saved = vi.fn();
  render(<AddPlayLogModal onSaved={saved} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("遊戲名稱"), { target: { value: "Brass" } });
  fireEvent.change(screen.getAllByPlaceholderText("玩家名稱")[0], { target: { value: "小林" } });
  fireEvent.change(screen.getByLabelText("下次開桌要提醒什麼？（選填）"), { target: { value: "  開局重看補牌流程  " } });
  fireEvent.click(screen.getByRole("button", { name: "儲存紀錄" }));
  expect(saved).toHaveBeenCalledOnce();
  expect(readPlayLogs()[0].nextSessionReminder).toBe("開局重看補牌流程");
});

it("keeps form values and does not report success when storage is full", async () => {
  const saved = vi.fn();
  render(<AddPlayLogModal onSaved={saved} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("遊戲名稱"), { target: { value: "Brass" } });
  fireEvent.change(screen.getAllByPlaceholderText("玩家名稱")[0], { target: { value: "小林" } });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
  fireEvent.click(screen.getByRole("button", { name: "儲存紀錄" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("輸入內容仍保留");
  expect(screen.getByLabelText("遊戲名稱")).toHaveValue("Brass");
  expect(saved).not.toHaveBeenCalled();
});

it("protects unsaved input when cancelling or pressing Escape", () => {
  const close = vi.fn();
  vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<AddPlayLogModal onSaved={vi.fn()} onClose={close} />);
  fireEvent.change(screen.getByLabelText("遊戲名稱"), { target: { value: "Brass" } });
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(close).not.toHaveBeenCalled();
  expect(screen.getByLabelText("遊戲名稱")).toHaveValue("Brass");
});

it("preserves corrupt existing local records when attempting a new save", async () => {
  localStorage.setItem("boardgame_playlogs", "{broken");
  render(<AddPlayLogModal onSaved={vi.fn()} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("遊戲名稱"), { target: { value: "Brass" } });
  fireEvent.change(screen.getAllByPlaceholderText("玩家名稱")[0], { target: { value: "小林" } });
  fireEvent.click(screen.getByRole("button", { name: "儲存紀錄" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(localStorage.getItem("boardgame_playlogs")).toBe("{broken");
});
