import { LocalTime } from "./local-time";

/** A hairline grid of account metadata (role, created, last sign-in, password age). */
export function AccountFacts({
  role,
  createdAt,
  lastLoginAt,
  passwordChangedAt,
}: {
  role: "owner" | "editor";
  createdAt: string;
  lastLoginAt: string | null;
  passwordChangedAt: string;
}) {
  const facts = [
    { label: "Role", value: <span className="capitalize">{role}</span> },
    { label: "Account created", value: <LocalTime iso={createdAt} /> },
    { label: "Last sign-in", value: lastLoginAt ? <LocalTime iso={lastLoginAt} /> : "Never" },
    { label: "Password changed", value: <LocalTime iso={passwordChangedAt} /> },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px border border-rule-soft bg-rule-soft md:grid-cols-4">
      {facts.map((fact) => (
        <div key={fact.label} className="bg-paper px-4 py-3">
          <dt className="meta">{fact.label}</dt>
          <dd className="mt-1 text-sm text-ink">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
