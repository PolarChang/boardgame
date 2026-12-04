import { expect, it } from "vitest";
import { source, excerpts, rahdo } from "./overseas-radar";
it("合併影片網址並保留不同時間點", () => {
  expect(source("https://youtu.be/UDH-JQwC8wM?t=2h18m55s")).toEqual(source(rahdo));
  expect(source(rahdo).key).toBe(source(rahdo.split("&")[0]).key);
  expect(source(rahdo).at).toBe(8335);
  expect(() => source("https://youtube.com.example.org/watch?v=UDH-JQwC8wM")).toThrow();
});
it("解析字幕與時間戳文字", () => {
  expect(excerpts("WEBVTT\n\n00:04:23.000 --> 00:04:27.000\n第一行\n第二行\n\n[24:00] 展場")).toBe("00:04:23 第一行\n00:04:23 第二行\n24:00 展場");
});
