import { useCallback, useState } from "react";

/** Throw inside a submit action to show this message instead of the fallback. */
export class SubmitError extends Error {}

export type RunSubmit = (action: () => Promise<void>, fallbackError: string) => Promise<void>;

/** Track the busy state and the last error or success message for a set of actions. */
export function useSubmit() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const clearMessages = useCallback(() => {
    setError("");
    setSuccess("");
  }, []);

  const submit: RunSubmit = async (action, fallbackError) => {
    clearMessages();
    setIsSubmitting(true);

    try {
      await action();
    } catch (caught) {
      setError(caught instanceof SubmitError ? caught.message : fallbackError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, error, success, setSuccess, clearMessages, submit };
}
