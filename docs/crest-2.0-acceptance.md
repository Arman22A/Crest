# Crest 2.0 acceptance

The local preview is `http://127.0.0.1:4360/?preview=1`. Its progress is stored
separately. Browser verification confirmed zero requests to production Supabase.

| Section | Current evidence and remaining work |
| --- | --- |
| 1. Product | Calendar, habit history, and analytics run as one personal app. |
| 2. Design | Light, dark, and system modes plus six specified accents. The approved star is in the app and PWA assets. |
| 3. Navigation | Bottom navigation on phones, resizable desktop rail, independent search and settings. |
| 4. Agenda | Existing calendar rows retain their source store and IDs. Overnight intervals, conflicts, moves, and completion persist in the browser. Multi-device race testing for moves remains. |
| 5. Calendar | Six scales, keyboard/context menu, date rings, swipe and pinch handlers. Device gesture verification remains. |
| 6. Habits | Five frequencies, three measurements, manual and automatic agenda modes, dated rules, and two-way marks. Weekly/monthly auto scheduling currently uses the first eligible days. Verify historical rules against a sanitized full export. |
| 7. Analytics | Five blocks, comparison, missing/zero cases, overlapping and overnight time tests. Stability currently needs two observed days. Flexible targets are prorated for partial periods. Confirm with realistic input sets. |
| 8. Rest | Browser verified hiding existing tasks, adding tasks during rest, and reinstating the original agenda on cancellation. |
| 9. Streak | Three fixed colors, header placement, and rest-aware rules implemented. Long-history and native vibration verification remain. |
| 10. Search | Full-screen search and type filters. Archived habits are included. Results for tasks are capped at 100. |
| 11. Settings | Appearance, device options, backup and export controls available. |
| 12. Security and data | Existing sign-in plus Passkey UI, session-bound RLS, device RPCs, and scheduled/manual backups. Password sign-in, sync, and backup round-trip run on CI. Production Passkey setup, actual device tests, and timed backup execution remain. |
| 13. Integrations | Isolated HTTP test covers credentials, MCP initialize and call, approval, execution, and replay rejection. New scheduled habits and analytics share the browser calculation module. Legacy generated template rows and real MCP client compatibility still require verification. |
| 14. Adaptation | Browser checks at 360, 390, 768, 1024, and 1440 px. Real iPhone and tablet checks remain. |
| 15. Motion | Major transitions and reduced motion are implemented. Timing and tactile checks on devices remain. |
| 16. Removal | Content studio UI and editing code removed. Existing content, goals, notes, energy, and calendar stores remain part of the backup format. Some inaccessible legacy settings markup and helper code remain. |
| 17. Architecture | GitHub Pages frontend and existing Supabase infrastructure. DB and Edge checks run on an isolated GitHub runner. Production rollback rehearsal remains. |
| 18. Release | Awaiting the remaining acceptance checks. Keep deployment coordinated with backend support for the new fields. |

## Release order

1. Verify the last CI run and the sanitized data round-trip. Keep a recoverable
   production export and check its contents and IDs before rollout.
2. Apply only the two Crest 2.0 SQL migrations. Production migration versions
   for the V1 security baseline differ from local filenames.
3. Configure Auth and Passkey for the deployed hostname. Verify owner access
   first, then deploy the updated user Edge Function and the separate agent
   function. Exercise the approved flows with a dedicated test identity.
4. Publish the matching PWA commit and verify an update from the installed V1
   app, including offline launch and synchronization. If reverting the PWA,
   keep the forward-compatible backend so V2 data remains restorable.
