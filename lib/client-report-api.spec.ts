import { afterEach, describe, expect, it, vi } from "vitest";

import { downloadClientReport } from "./client-report-api";
import { stubDownloadAnchors } from "../test/helpers/download";
import {
  binaryResponse,
  errorEnvelope,
  mockFetch,
} from "../test/helpers/fetch";

describe("client report download API", () => {
  let downloads: ReturnType<typeof stubDownloadAnchors> | null = null;

  afterEach(() => {
    downloads?.restore();
    downloads = null;
    vi.unstubAllGlobals();
  });

  // S-EN-05
  it("downloads the report blob using the server filename", async () => {
    downloads = stubDownloadAnchors();
    const blob = new Blob(["report"], { type: "application/pdf" });
    const fetchMock = mockFetch(binaryResponse(blob, "report.pdf"));

    await downloadClientReport("report/1");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/client/reports/report%2F1/download"),
      { method: "GET", credentials: "include" },
    );
    expect(downloads.createObjectURL).toHaveBeenCalledWith(blob);
    const anchor = downloads.click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.href).toBe("blob:test-download");
    expect(anchor.download).toBe("report.pdf");
    expect(downloads.revokeObjectURL).toHaveBeenCalledWith(
      "blob:test-download",
    );
  });

  // S-EN-05
  it("does not create an anchor for denied or failed downloads", async () => {
    downloads = stubDownloadAnchors();
    const fetchMock = mockFetch(
      errorEnvelope("Forbidden", 403),
      errorEnvelope("Down", 500),
    );

    await expect(downloadClientReport("report/1")).rejects.toThrow(
      "You are not allowed to download this report.",
    );
    await expect(downloadClientReport("report/1")).rejects.toThrow(
      "Download failed (HTTP 500).",
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(downloads.createObjectURL).not.toHaveBeenCalled();
    expect(downloads.click).not.toHaveBeenCalled();
  });
});
