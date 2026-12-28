import { useState, useRef } from "react";
import { errorMessage } from "../api/http";
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const inFlight = useRef(false);
  async function run<T>(
    work: () => Promise<T>,
    message?: string,
  ): Promise<T | undefined> {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const result = await work();
      if (message) setSuccess(message);
      return result;
    } catch (e) {
      setError(errorMessage(e));
      return undefined;
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }
  return { busy, error, success, run, setError };
}
