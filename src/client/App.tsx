import { useEffect, useState } from "react";

type Status = "checking" | "up" | "down";

export function App() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => setStatus(r.ok ? "up" : "down"))
      .catch(() => setStatus("down"));
  }, []);

  return (
    <main className="shell">
      <h1>Design Drill</h1>
      <p className="tagline">Five system design questions a day. Short, original, and explained.</p>
      <p className="muted">Server: {status}</p>
    </main>
  );
}
