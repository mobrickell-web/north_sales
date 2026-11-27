import { vi } from "vitest";

export function jsonEnvelope<T>(data: T, status = 200) {
  return new Response(
    JSON.stringify({ status: status < 400, data, meta: {} }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

export function errorEnvelope(
  message: string | string[] | undefined,
  status: number,
  extras?: Record<string, unknown>,
) {
  const body: Record<string, unknown> = { status: false, statusCode: status };
  if (message !== undefined) body.message = message;
  if (extras) Object.assign(body, extras);

  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function binaryResponse(blob: Blob, filename: string, status = 200) {
  return new Response(blob, {
    status,
    headers: { "Content-Disposition": `attachment; filename="${filename}"` },
  });
}

export function mockFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
