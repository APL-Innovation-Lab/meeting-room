import { useState } from "react";

/**
 * A field's unsubmitted value. It snaps back to `submitted` whenever a search changes it, so the
 * form never shows a stale choice from before the last navigation.
 */
export function useDraft<T>(submitted: T): [T, (value: T) => void] {
    const [draft, setDraft] = useState({ submitted, value: submitted });
    const value = Object.is(draft.submitted, submitted) ? draft.value : submitted;
    return [value, next => setDraft({ submitted, value: next })];
}
