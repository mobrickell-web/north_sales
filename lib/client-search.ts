/** Which client field(s) a client-search query matches against. */
export type ClientSearchScope = "all" | "name" | "email" | "phone";

export const CLIENT_SEARCH_SCOPE_OPTIONS: {
  value: ClientSearchScope;
  label: string;
}[] = [
  { value: "all", label: "All fields" },
  { value: "name", label: "Name" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
];

export type SearchableClient = {
  name: string;
  email: string;
  phone?: string | null;
};

/** Strip everything but digits so "+1 (555) 123-4567" matches "5551234567". */
function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

/** Case-insensitive substring match on name / email / phone, per scope. */
export function clientMatchesQuery(
  client: SearchableClient,
  query: string,
  scope: ClientSearchScope,
) {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  const name = client.name.toLowerCase();
  const email = client.email.toLowerCase();
  const phone = (client.phone ?? "").toLowerCase();
  const queryDigits = phoneDigits(query);
  const matchesPhone =
    phone.includes(trimmed) ||
    (queryDigits.length > 0 && phoneDigits(phone).includes(queryDigits));

  switch (scope) {
    case "name":
      return name.includes(trimmed);
    case "email":
      return email.includes(trimmed);
    case "phone":
      return matchesPhone;
    default:
      return name.includes(trimmed) || email.includes(trimmed) || matchesPhone;
  }
}
