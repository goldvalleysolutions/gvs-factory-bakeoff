SCORE: 8/8
THRESHOLD: 7
QUESTIONS: none

## Summary

- Scores 8/8; no questions needed.
- Behaviour follows FE-006 (show `ApiError.message` in `.error-text`, friendly fallback otherwise) and FE-004 (refresh from the API).
- One choice is mine, recorded as an assumption in the spec: on `404 NOT_FOUND`, show "That claim was already removed." instead of the raw "Claim not found", and forget the stored key.
- No design needed: `.error-text` already exists, and `ManageEvent` uses the same pattern.
