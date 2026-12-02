import { describe, expect, it } from "vitest";

import { clientMatchesQuery } from "./client-search";

const client = {
  name: "Acme Client",
  email: "client@acme.test",
  phone: "+1 (555) 123-4567",
};

describe("clientMatchesQuery", () => {
  it("matches everything when the query is empty", () => {
    expect(clientMatchesQuery(client, "   ", "all")).toBe(true);
  });

  it("matches name case-insensitively", () => {
    expect(clientMatchesQuery(client, "acme", "name")).toBe(true);
    expect(clientMatchesQuery(client, "Acme Client", "email")).toBe(false);
  });

  it("matches email case-insensitively", () => {
    expect(clientMatchesQuery(client, "CLIENT@ACME", "email")).toBe(true);
    expect(clientMatchesQuery(client, "client@acme", "name")).toBe(false);
  });

  it("matches phone, ignoring formatting and country digits in the query", () => {
    expect(clientMatchesQuery(client, "5551234567", "phone")).toBe(true);
    expect(clientMatchesQuery(client, "(555) 123-4567", "phone")).toBe(true);
    expect(clientMatchesQuery(client, "123-4567", "phone")).toBe(true);
    expect(clientMatchesQuery(client, "999", "phone")).toBe(false);
    expect(clientMatchesQuery(client, "5551234567", "name")).toBe(false);
  });

  it("searches name, email, and phone in 'all' scope", () => {
    expect(clientMatchesQuery(client, "acme", "all")).toBe(true);
    expect(clientMatchesQuery(client, "acme.test", "all")).toBe(true);
    expect(clientMatchesQuery(client, "5551234567", "all")).toBe(true);
    expect(clientMatchesQuery(client, "zzz", "all")).toBe(false);
  });

  it("handles missing phone", () => {
    const noPhone = { name: "Acme", email: "a@b.test", phone: null };
    expect(clientMatchesQuery(noPhone, "555", "phone")).toBe(false);
    expect(clientMatchesQuery(noPhone, "555", "all")).toBe(false);
    expect(clientMatchesQuery(noPhone, "acme", "all")).toBe(true);
  });
});
