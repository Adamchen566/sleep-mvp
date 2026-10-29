# DeepSeek recommendation integration

Goal: connect the existing preference-composition action to real DeepSeek, retain thev1.2 UI, actual public audio IDs, max3 tracks and existing audio/timer safety.

Authorization: current user explicitly requests“接入ds做推荐”. Existing local environment has a DeepSeek key; never print it, put it in client code, copy it to the source export or log upstream error bodies. Use officialapi.deepseek.com,cheapdeepseek-flash non-thinking/JSON. First live validation limited to2short requests; no purchases, deployment or TTS work. This updates the previous no-provider-call state for this concrete recommendation task only.

- [x] Add server candidate filtering/rule scoring, DeepSeek JSON adapter, validation, timeout, bounded cache/single-flight, persistent request idempotency and request caps; do not use story quotas.
- [x] Wire/v1/recommendations into the existing sparkle action. Capture mix/preference revision so slow results cannot overwrite new edits. Keep actual current gains, preserve user quiet levels, show truthful provider/fallback status through accessible feedback; disable only the in-flight action.
- [x] Verify using explicit mocked provider boundaries for deterministic tests, never treating them as live evidence. Test real service/SQLite through HTTP and the browser; validate1–2 actual short provider requests using the local environment key after restarting only this task's API.
- [x] Record results, status and model documentation; update the requested source snapshot without secrets, DBs or replacing unrelated edits. Keep06running.

Docs checked2026-10-28: officialDeepSeek models/pricing,chat completions,JSON mode. Defaultmodeldeepseek-flash;thinkingdisabled;max_tokens256;temperature0.2;no automatic provider retries. Hosted prices can change; token usage/call caps are recorded, not presented as a guaranteed RMBbill.

2026-10-29 outcome:60 service/unit and19 isolated browser checks pass, build passes. Existing2 live attempts returned401; do not repeat known-invalid key. Provider success is still blocked until a valid key is installed; tested fallback is not AI success. No purchases, TTS, public deployment or stage approval.
