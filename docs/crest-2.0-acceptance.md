# Crest 2.0 acceptance

The local preview is `http://127.0.0.1:4360/?preview=1`. Its progress is stored
separately. Browser verification confirmed zero requests to production Supabase.

| Section | Current evidence and remaining work |
| --- | --- |
| 1. Product | Calendar, habit history, and analytics run as one personal app. |
| 2. Design | Light, dark, and system modes plus six specified accents. The approved star is in the app and PWA assets. |
| 3. Navigation | Four mobile destinations; Settings is a page, with a bottom gear in the resizable desktop rail. |
| 4. Agenda | Existing calendar rows retain their source store and IDs. Overnight intervals, conflicts, moves, and completion persist in the browser. Multi-device race testing for moves remains. |
| 5. Calendar | Six scales, a date popover on click/tap or context menu, and in-grid date selection for a range, comparison, or rest. Cross-month selection and touch emulation passed. Device gesture verification remains. |
| 6. Habits | Five frequencies, three measurements, manual and automatic agenda modes, dated rules, and two-way marks. History uses the same period control as the planner, and the info view is separate from editing. Weekly/monthly auto scheduling currently uses the first eligible days. Verify historical rules against a sanitized full export. |
| 7. Analytics | Five blocks, segment-colored trend, time donut, weekday schedule bars, habit meters, and a rest calendar. Missing/zero cases, overlaps and overnight time are tested. Stability currently needs two observed days. Flexible targets are prorated for partial periods. Confirm with a representative synthetic or sanitized history. |
| 8. Rest | Browser verified hiding existing tasks, adding tasks during rest, and reinstating the original agenda on cancellation. |
| 9. Streak | The confirmed header counter counts only closed days. Daily habits use their dated measurements independently of linked rows. Weekly (Mon–Sun) and monthly quotas can break the streak at the end of a missed cycle, never add badges on their own, and count at most one qualifying observation per day. Targets are prorated by active rule days and rounded up once. Native vibration verification remains. |
| 10. Search | Full-screen search includes all stored tasks and habits, including archives, paginated with a total. Virtual habit rows are indexed for today plus 30 days and older dates with a habit record; merely opening a day is not an index event. Results sort by schedule date, or latest rule / archive date for habits. |
| 11. Settings | Dedicated pages for appearance, security, devices, data, and integrations. The account-only screens show an unavailable or empty state in local preview. |
| 12. Security and data | Password-change and Passkey controls, owner-only audit view, device RPCs, and scheduled/manual backups with size and retention. In preview, local backup creation, readback, restoration, and offline navigation passed. Live Passkeys, the production audit-log setting, device checks, and timed cloud backup execution remain. |
| 13. Integrations | Server-enforced API and MCP switches, per-credential transports and scope changes, approval, and activity history. Isolated HTTP and database tests cover transport denial and approval; compatibility with real external MCP clients remains. |
| 14. Adaptation | 210 browser checks across 360, 390, 768, 1024, and 1440 px in both color schemes, plus system theme and all six accents. Real iPhone and tablet checks remain. |
| 15. Motion | Major transitions and reduced motion are implemented. Timing and tactile checks on devices remain. |
| 16. Removal | Content studio, obsolete profile modal, day notes/energy UI and the knight theme removed. Current preferences are mounted in Settings. Historical content, goals, notes, energy, and calendar records remain readable. |
| 17. Architecture | GitHub Pages frontend and existing Supabase infrastructure. DB and Edge checks run on an isolated GitHub runner. Production rollback rehearsal remains. |
| 18. Release | Awaiting the remaining acceptance checks. Keep deployment coordinated with backend support for the new fields. |

## Preference synchronization

Themes and accents are read from the existing progress snapshot before CSS loads. Reminder delivery is enabled per device, while the time zone, two times and lock-screen privacy sync with the account. A concurrent change within the schedule (zone and both times), or to privacy, pauses sync for explicit review; unrelated changes are retained. For theme, accent and haptics, the confirmed revision wins a same-field conflict and the device shows a dismissible notice.

## Release order

1. Verify the last CI run and the sanitized data round-trip. Keep a recoverable
   production export and check its contents and IDs before rollout.
2. Plan the four Crest 2.0 SQL migrations as a coordinated rollout with the
   Edge gateways; the write guard removes the old browser write RPC grant.
   Production migration versions
   for the V1 security baseline differ from local filenames.
3. Configure Auth and Passkey for the deployed hostname. Verify owner access
   first, then deploy the updated user Edge Function and the separate agent
   function. Exercise the approved flows with a dedicated test identity.
4. Publish the matching PWA commit and verify an update from the installed V1
   app, including offline launch and synchronization. If reverting the PWA,
   keep the forward-compatible backend so V2 data remains restorable.
