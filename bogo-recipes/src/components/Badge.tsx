export function Badge({
  children,
  variant = "neutral",
}: {
  children: React.ReactNode;
  variant?: "neutral" | "sale";
}) {
  const styles =
    variant === "sale"
      ? { background: "#16a34a", color: "white" }
      : { background: "#e5e7eb", color: "#374151" };

  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 10px",
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 600,
        ...styles,
      }}
    >
      {children}
    </span>
  );
}
