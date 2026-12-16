import { beforeEach, describe, expect, it, vi } from "vitest";

const hasCollectionSessionMock = vi.fn();
const startRadarParseMock = vi.fn();
const pollLocalRelayJobMock = vi.fn();

vi.mock("@/lib/collection-session", () => ({
  hasCollectionSession: (...args: unknown[]) => hasCollectionSessionMock(...args),
}));

vi.mock("@/lib/overseas-radar-pipeline", () => ({
  readPipelineConfigFromEnv: () => ({ googleEnabled: false, relayBaseUrl: "" }),
  startRadarParse: (...args: unknown[]) => startRadarParseMock(...args),
  pollLocalRelayJob: (...args: unknown[]) => pollLocalRelayJobMock(...args),
}));

import { POST as postParse } from "./route";
import { GET as getJobStatus } from "./[jobId]/route";

describe("/api/radar/parse authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects anonymous POST /api/radar/parse with 401 without invoking pipeline", async () => {
    hasCollectionSessionMock.mockResolvedValue(false);
    const req = new Request("http://localhost/api/radar/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://youtu.be/UDH-JQwC8wM" }),
    });
    const res = await postParse(req);
    expect(res.status).toBe(401);
    expect(startRadarParseMock).not.toHaveBeenCalled();
  });

  it("rejects anonymous GET /api/radar/parse/[jobId] with 401 without polling relay", async () => {
    hasCollectionSessionMock.mockResolvedValue(false);
    const req = new Request("http://localhost/api/radar/parse/job-1234");
    const res = await getJobStatus(req, { params: Promise.resolve({ jobId: "job-1234" }) });
    expect(res.status).toBe(401);
    expect(pollLocalRelayJobMock).not.toHaveBeenCalled();
  });

  it("allows authenticated admin POST /api/radar/parse", async () => {
    hasCollectionSessionMock.mockResolvedValue(true);
    startRadarParseMock.mockResolvedValue({
      status: "stopped",
      provider: "none",
      code: "LOCAL_RELAY_UNCONFIGURED",
      reason: "本機未啟動",
      googleCalls: 0,
      localDispatches: 0,
    });
    const req = new Request("http://localhost/api/radar/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://youtu.be/UDH-JQwC8wM" }),
    });
    const res = await postParse(req);
    expect(res.status).toBe(200);
    expect(startRadarParseMock).toHaveBeenCalledTimes(1);
  });

  it("allows authenticated admin GET /api/radar/parse/[jobId]", async () => {
    hasCollectionSessionMock.mockResolvedValue(true);
    pollLocalRelayJobMock.mockResolvedValue({
      jobId: "job-1234",
      videoId: "UDH-JQwC8wM",
      canonicalUrl: "https://www.youtube.com/watch?v=UDH-JQwC8wM",
      status: "queued",
      progress: "排隊中",
    });
    const req = new Request("http://localhost/api/radar/parse/job-1234");
    const res = await getJobStatus(req, { params: Promise.resolve({ jobId: "job-1234" }) });
    expect(res.status).toBe(200);
    expect(pollLocalRelayJobMock).toHaveBeenCalledTimes(1);
  });
});
