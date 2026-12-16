/** Ready-made accounts for local development: one click signs in as any of them. */
export const DEMO_ACCOUNTS = [
  { id: "demo-maya", email: "maya@example.com", name: "Maya Chen" },
  { id: "demo-tom", email: "tom@example.com", name: "Tom Okafor" },
  { id: "demo-priya", email: "priya@example.com", name: "Priya Raman" },
  { id: "demo-sam", email: "sam@example.com", name: "Sam Lindqvist" },
] as const;

export type DemoAccountId = (typeof DEMO_ACCOUNTS)[number]["id"];
