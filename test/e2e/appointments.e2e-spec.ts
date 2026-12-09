import { randomUUID } from "node:crypto";

import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  apiCall,
  applySessionToBrowser,
  getAuthSession,
  uniqueEmail,
  withAdminApi,
} from "./helpers/auth";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:3002";
const ET = "Eastern Time (ET) — US East Coast";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_OFFSET = 7 + (Date.now() % 200);

type Booking = {
  id: string;
  status: string;
  scheduledAtUtc: string;
  rescheduleToken: string;
  cancelToken: string;
};

type AdminAppointmentDetail = {
  id: string;
  status: string;
  scheduledAtUtc: string;
  cancellationReason: string | null;
};

function futureDate(daysAhead: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

function compactUtc(iso: string) {
  return new Date(iso)
    .toISOString()
    .replaceAll(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function bookingPayload(email: string, date: string, time = "9:00 AM") {
  return {
    contactName: "E2E Prospect",
    companyName: "E2E Company",
    email,
    appointmentType: "Initial Consultation",
    date,
    time,
    timezone: ET,
    duration: "30 minutes",
  };
}

async function errorMessage(response: { json(): Promise<unknown> }) {
  const body = (await response.json().catch(() => null)) as {
    message?: string | string[];
  } | null;
  return Array.isArray(body?.message) ? body.message.join(", ") : body?.message;
}

async function bookViaApi(
  request: APIRequestContext,
  email: string,
  date: string,
  time: string,
): Promise<Booking> {
  const response = await request.post(`${API_URL}/api/v1/appointments`, {
    data: bookingPayload(email, date, time),
  });
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { data: Booking };
  return body.data;
}

async function adminAppointment(id: string) {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<AdminAppointmentDetail>(
      context,
      `/api/v1/admin/appointments/${id}`,
    );
    return data;
  });
}

async function expectNotFoundPage(page: Page) {
  await expect(page.getByText("Appointment not found")).toBeVisible();
}

test.describe("E-AP appointments and calendar links", () => {
  test.describe.configure({ mode: "serial" });

  test("E-AP-01: book → accept → reschedule → calendar → cancel", async ({
    page,
    browser,
    request,
  }) => {
    const email = uniqueEmail("e-ap-01");
    const originalDate = futureDate(DAY_OFFSET);
    const movedDate = futureDate(DAY_OFFSET + 1);

    await page.goto("/");
    const bookingResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/appointments") &&
        response.request().method() === "POST",
    );
    await page
      .getByRole("button", {
        name: "Schedule an Introductory Call",
        exact: true,
      })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Schedule an Introductory Call" }),
    ).toBeVisible();
    await dialog.locator("#contactName").fill("E2E Prospect");
    await dialog.locator("#companyName").fill("E2E Company");
    await dialog.locator("#email").fill(email);
    await dialog
      .locator("#appointmentType")
      .selectOption("Initial Consultation");
    await dialog.locator("#date").fill(originalDate);
    await dialog.locator("#time").selectOption("9:00 AM");
    await dialog.locator("#timezone").selectOption(ET);
    await dialog.locator("#duration").selectOption("30 minutes");
    await dialog.getByRole("button", { name: "Submit Form" }).click();

    const bookingResponse = await bookingResponsePromise;
    expect(bookingResponse.status()).toBe(201);
    const bookingBody = (await bookingResponse.json()) as { data: Booking };
    const appointment = bookingBody.data;
    expect(appointment.status).toBe("PENDING");
    expect(appointment.rescheduleToken).toMatch(UUID);
    expect(appointment.cancelToken).toMatch(UUID);
    await expect(
      dialog.getByRole("heading", { name: "Meeting Request Received" }),
    ).toBeVisible();

    const tooEarly = await request.patch(
      `${API_URL}/api/v1/appointments/${appointment.rescheduleToken}/reschedule`,
      { data: { date: movedDate, time: "10:00 AM", timezone: ET } },
    );
    expect(tooEarly.status()).toBe(409);
    expect(await errorMessage(tooEarly)).toContain("awaiting admin approval");

    const adminSession = await getAuthSession("super-admin", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      category: "MASTER_ADMIN",
    });
    const adminContext = await browser.newContext();
    try {
      await applySessionToBrowser(adminContext, adminSession);
      const adminPage = await adminContext.newPage();
      await adminPage.goto("/admin/appointments");
      await adminPage.locator("#admin-search").fill(email);
      const row = adminPage.locator("li").filter({ hasText: email });
      await expect(row).toHaveCount(1, { timeout: 10_000 });
      await row.getByRole("button", { name: "Accept" }).click();
      await expect(
        adminPage.getByText(
          "Booking accepted. Confirmation email will be sent.",
        ),
      ).toBeVisible();
    } finally {
      await adminContext.close();
    }
    expect((await adminAppointment(appointment.id)).status).toBe("CONFIRMED");

    await page.goto(`/appointments/reschedule/${appointment.rescheduleToken}`);
    await expect(
      page.getByRole("heading", { name: "Reschedule appointment" }),
    ).toBeVisible();
    await page.locator("#date").fill(movedDate);
    await page.locator("#time").selectOption("10:00 AM");
    await page.locator("#timezone").selectOption(ET);
    const rescheduleResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/${appointment.rescheduleToken}/reschedule`) &&
        response.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "Confirm new time" }).click();
    const rescheduleResponse = await rescheduleResponsePromise;
    expect(rescheduleResponse.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Appointment rescheduled" }),
    ).toBeVisible();

    const moved = await adminAppointment(appointment.id);
    expect(moved.status).toBe("RESCHEDULED");
    expect(moved.scheduledAtUtc).not.toBe(appointment.scheduledAtUtc);

    await page.getByRole("button", { name: "Add to Calendar" }).click();
    const links = await page
      .getByRole("menu")
      .getByRole("menuitem")
      .evaluateAll((items: Element[]) =>
        items.map((item) => ({
          text: item.textContent ?? "",
          href: item.getAttribute("href") ?? "",
        })),
      );
    expect(links).toHaveLength(3);
    expect(links[0].text).toContain("Google Calendar");
    expect(links[1].text).toContain("Outlook");
    expect(links[2].text).toContain("Apple / Other (.ics)");
    expect(links[0].href).toContain("calendar.google.com/calendar/render");
    expect(links[1].href).toContain(
      "outlook.live.com/calendar/0/deeplink/compose",
    );
    expect(links[2].href).toBe(
      `${API_URL}/api/v1/appointments/${appointment.rescheduleToken}/calendar.ics`,
    );

    const google = new URL(links[0].href);
    const [googleStart, googleEnd] = (
      google.searchParams.get("dates") ?? ""
    ).split("/");
    expect(googleStart).toBe(compactUtc(moved.scheduledAtUtc));
    expect(googleEnd).toBe(
      compactUtc(
        new Date(
          new Date(moved.scheduledAtUtc).getTime() + 30 * 60_000,
        ).toISOString(),
      ),
    );
    const outlook = new URL(links[1].href);
    expect(outlook.searchParams.get("startdt")).toBe(
      new Date(moved.scheduledAtUtc).toISOString(),
    );

    const ics = await request.get(
      `${API_URL}/api/v1/appointments/${appointment.rescheduleToken}/calendar.ics`,
    );
    expect(ics.status()).toBe(200);
    expect(ics.headers()["content-type"]).toContain("text/calendar");
    const icsText = await ics.text();
    expect(icsText).toContain("BEGIN:VCALENDAR");
    expect(icsText).toContain("BEGIN:VEVENT");
    expect(icsText).toContain(
      `UID:${appointment.rescheduleToken}@northpointsalesgroup.com`,
    );
    expect(icsText).toContain("DTSTART:");
    expect(icsText).toContain("DTEND:");
    expect(icsText).toContain("END:VCALENDAR");

    const reason = "Scheduling conflict on our side";
    await page.goto(`/appointments/cancel/${appointment.cancelToken}`);
    await page.locator("#reason").fill(reason);
    const cancelResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/${appointment.cancelToken}/cancel`) &&
        response.request().method() === "DELETE",
    );
    await page.getByRole("button", { name: "Confirm cancellation" }).click();
    const cancelResponse = await cancelResponsePromise;
    expect(cancelResponse.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Appointment cancelled" }),
    ).toBeVisible();

    const cancelled = await adminAppointment(appointment.id);
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancellationReason).toBe(reason);
  });

  test("E-AP-02: bad token/body is rejected without mutation", async ({
    page,
    request,
  }) => {
    const unknown = randomUUID();
    const rescheduleBody = {
      date: futureDate(DAY_OFFSET + 2),
      time: "11:00 AM",
      timezone: ET,
    };

    for (const pathname of [
      `${API_URL}/api/v1/appointments/manage/${unknown}`,
      `${API_URL}/api/v1/appointments/manage/not-a-uuid`,
      `${API_URL}/api/v1/appointments/${unknown}/calendar.ics`,
    ]) {
      expect((await request.get(pathname)).status()).toBe(404);
    }
    expect(
      (
        await request.patch(
          `${API_URL}/api/v1/appointments/${unknown}/reschedule`,
          { data: rescheduleBody },
        )
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.delete(
          `${API_URL}/api/v1/appointments/${unknown}/cancel`,
          {
            data: { reason: "Not mine" },
          },
        )
      ).status(),
    ).toBe(404);

    const badEmail = uniqueEmail("e-ap-02-bad");
    const extra = await request.post(`${API_URL}/api/v1/appointments`, {
      data: {
        ...bookingPayload(badEmail, futureDate(DAY_OFFSET + 2)),
        surprise: "x",
      },
    });
    expect(extra.status()).toBe(400);
    const past = await request.post(`${API_URL}/api/v1/appointments`, {
      data: bookingPayload(badEmail, futureDate(-2)),
    });
    expect(past.status()).toBe(400);
    expect(await errorMessage(past)).toBe(
      "The selected date and time is in the past",
    );

    const badList = await withAdminApi(async (context) => {
      const { data } = await apiCall<{ items: unknown[]; total: number }>(
        context,
        `/api/v1/admin/appointments?search=${encodeURIComponent(badEmail)}`,
      );
      return data;
    });
    expect(badList.total).toBe(0);
    expect(badList.items).toHaveLength(0);

    await page.goto(`/appointments/reschedule/${unknown}`);
    await expectNotFoundPage(page);
    await page.goto(`/appointments/cancel/${unknown}`);
    await expectNotFoundPage(page);

    const validEmail = uniqueEmail("e-ap-02-valid");
    // Each browser project leaves a confirmed booking behind, so use a
    // different slot to avoid the API's slot-availability conflict.
    const validTimes: Record<string, string> = {
      chromium: "1:00 PM",
      firefox: "1:30 PM",
      webkit: "2:00 PM",
    };
    const appointment = await bookViaApi(
      request,
      validEmail,
      futureDate(DAY_OFFSET + 3),
      validTimes[test.info().project.name] ?? "2:30 PM",
    );
    await withAdminApi(async (context) => {
      await apiCall(
        context,
        `/api/v1/admin/appointments/${appointment.id}/accept`,
        { method: "POST" },
      );
    });
    const before = await adminAppointment(appointment.id);
    expect(before.status).toBe("CONFIRMED");

    const pastReschedule = await request.patch(
      `${API_URL}/api/v1/appointments/${appointment.rescheduleToken}/reschedule`,
      { data: { date: futureDate(-1), time: "9:00 AM", timezone: ET } },
    );
    expect(pastReschedule.status()).toBe(400);
    expect(await errorMessage(pastReschedule)).toBe(
      "The selected date and time is in the past",
    );

    const extraReschedule = await request.patch(
      `${API_URL}/api/v1/appointments/${appointment.rescheduleToken}/reschedule`,
      { data: { ...rescheduleBody, surprise: "x" } },
    );
    expect(extraReschedule.status()).toBe(400);

    const after = await adminAppointment(appointment.id);
    expect(after.status).toBe("CONFIRMED");
    expect(after.scheduledAtUtc).toBe(before.scheduledAtUtc);
    expect(after.cancellationReason).toBeNull();
  });
});
