# Meeting integration verification

`npm run verify:meeting` exercises the collection login, organizer event creation,
player invitation signup, persistence after reload, player API authorization,
disabled key recovery/rotation, and logout at desktop and mobile widths.

The default verification server snapshots the current workspace's src and
public/meet into tmp/meeting-verification. It uses the isolated FastAPI session
service on port 8031, Next on 3031 and the actual meeting handler on 3032.
Production credentials and the previous release directory are not required.
The backend prerequisites are the same as for npm run verify:integration.
The catalogue is a one-game fixture. The retry case supplies a controlled 503
then a successful response. Other meeting calls use the real HTTP handler.
The local file adapter implements conditional writes within one process.
A local pass does not establish Vercel Blob behaviour or production readiness.

The optional private Blob adapter (MEETING_VERIFICATION_STORAGE=blob) still
requires explicit billing approval and the SDK and local credentials under
tmp/meeting-release-service. It uses a fresh verification/meeting UUID.
Keep all credentials, snapshots and output files out of Git.

Reports and screenshots are in `tmp/meeting-verification`. Traces are disabled
because invitation URLs and administrator request headers contain credentials.
Do not share reports until reviewing them for invitation URLs and personal data.
Failed attempts must be retained separately before running another correction.

Use `localhost:3031`, as configured. Next development-origin checks blocked the
previous `127.0.0.1` environment and prevented the original login prompt from
running. Do not disable those checks or inject localStorage to simulate login.

`npm run verify:meeting:calibrate` runs the valid control followed by the
`MEETING_CALIBRATION_FAULT=player-admin` defect in the isolated HTTP server.
Calibration requires the defect to fail at `player management denial: create`;
an unrelated browser failure does not count. Results are saved under
`tmp/meeting-verification/calibration`.

`npm run verify:meeting:production` is an explicit production-writing acceptance
run: it creates a clearly labelled test event and test invitation. It must only
run within an authorized acceptance task, with a read-only baseline first and
scoped cleanup afterward. Existing events and members must remain unchanged.
It uses the production password; a local development password is not sufficient.
See `docs/meeting-integration.md` for the current production verification gap.

Historical deployment evidence (predates the local file adapter). Isolated desktop/mobile browser flows
pass. Production browser acceptance was completed using the user's valid
existing administrator login and an independent player browser. Both API
boundaries rejected all 30 attempted player management actions, key rotation
and recovery returned 410, and scoped test cleanup left the production data
identical to its baseline. See the final section of the task record for evidence.
The earlier automated production run with an outdated local password remains
preserved as a historical failure; it is not the source of the final PASS.
