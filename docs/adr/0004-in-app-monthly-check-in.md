# In-app monthly check-in instead of external notifications

Version 1 uses an in-app monthly check-in prompt driven by a stored last-review timestamp; no text/email service is introduced. The spec asked for text/email check-ins, but the app is localStorage-only with no backend, so external delivery would require a new service dependency and secret management. We deferred it rather than add infrastructure prematurely.
