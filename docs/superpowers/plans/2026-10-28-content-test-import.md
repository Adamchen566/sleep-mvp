# New Content Test Import Implementation Plan

**Goal:** Import all newly delivered content under the user's explicit approval for app testing.

**Architecture:** Preserve the delivery workspace and its historical QA. Generate a separate approved-for-test manifest and bundled assets. Reuse the current library/glass panels, retain legacy IDs, synchronize new audio IDs through the API. Stream the long interview rather than decoding it into a huge AudioBuffer.

**Tech Stack:** Existing React/TypeScript, Web Audio/HTMLMediaElement, Fastify, Python import/audit, Playwright.

## Global Constraints

User quote: “所有的新内容都直接通过审核,加入app测试”. This is approval for app testing, not evidence that human listening or fact review happened. Include 26 sounds, 6 recipes, 1 supplemental interview and 16 readable manuscripts. No TTS supplier choice/paid call, deployment, new agents, stage approval or automatic stage transition. Keep the minimal visual design; preserve original delivery and existing user data.

### Task 1: reproducible content import

- [x] Add tools/import-test-content.py to validate delivery hashes and copy only distribution audio; generate client metadata and public manifest with source/attribution, user test approval and manuscript bodies.
- [x] Extend Content metadata for interview/category/source links and let the API validate/sync the new audio IDs.

### Task 2: actual app interaction and playback

- [x] Add the new library entries, readable manuscripts and provenance inside existing glass panels; preserve old favorites/IDs, expose all six recipes, correct per-track loop handling.
- [x] Map new content IDs to ambient motifs; support long-media streaming with independent gain, pause/resume, timer, failure and cleanup behavior. Bound decoded cache to active tracks. Retain loading/switch race protection.

### Task 3: verification and records

- [x] Build/typecheck, execute meaningful browser checks for imported MP3 playback, mixing, recipe references, manuscript/source display, stream pause/timer/cleanup and new ID server sync.
- [x] Run impacted existing playback/API/UI checks; record actual results and limitations. Update06 build records, keep06 running. Results:32 unit/service,91 imported-content,26 playback/UI,28 glass,13 account/feedback checks passed; see .opc/stages/06/content-import-build.md.
