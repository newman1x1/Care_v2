# CARE · Your health, your time.

## GitHub → Vercel, no configuration

1. Extract CARE.zip. Upload **the contents** to a GitHub repository. Check that package.json, package-lock.json, README.md, app/, components/, lib/, tests/ and public/ are at the repository root. Include the hidden .gitignore and .env.example. Never upload real environment files.
2. In Vercel choose **Add New → Project**, import the repository from GitHub and accept the detected Next.js defaults. Leave the root directory unchanged. Click **Deploy**. No keys, data imports or setup commands are needed.
3. Open the deployment. **Demo · This browser only** confirms local mode. Choose **Sign in → Patient demo** or **Staff demo**. This is simulated access. Enter only fictional details. Never use real credentials, patient data or clinical notes.

One IndexedDB database per origin and browser profile holds both views. Each tab remembers its demo identity until closed. Changes survive reloads. Another browser, a different deployment URL or cleared site storage has a separate dataset. Use **Demo · This browser only → Reset demo → Reset all demo data** to restore samples for this origin. This does not touch a shared store.

## Two-minute examination

- Under Sign in choose Register as a patient. Try aarav.sharma@example.test to see DUPLICATE_PATIENT, then use a different invented address. In demo mode you can reopen it via Switch demo patient.
- Book an appointment. Filter by Cardiology, choose a doctor and a day, drag the ribbon or tab to a slot and use the arrow keys. Review, go back once, confirm and reload. Copy the ID and save the PDF and calendar event. The pass lists a fee only.
- In My appointments, use ID lookup. Try BAD, then CARE-00000000, then the saved reference or a screenshot of its QR. Reschedule. Cancel and repeat the lookup to see the current status. Cancelled visits are in History.
- Switch to Staff demo. Try Queue → a Booked visit today → Check in → Mark completed. Alternatively, use Check in by ID with a booked visit for today. Explore Schedule, Patients, Doctors and Departments. Try moving a break over a future booking. The schedule refuses the edit until those bookings are resolved.
- For a race, open two tabs in the same browser, choose the same available slot in each and confirm both. Only one persists. The automated tests also force races and a failed reschedule.

## Optional shared academic mode

In the Vercel project's **Storage**, create or connect a **private Vercel Blob** store with the default environment variable names. Give the project read and write access for the desired environments. The SDK reads the connected BLOB_STORE_ID and Vercel-managed OIDC identity automatically. It can also use an integration-provided BLOB_READ_WRITE_TOKEN. Do not paste credentials into the source or expose them with NEXT_PUBLIC_. Add a strong unique **CARE_ADMIN_PASSWORD** under Project Settings → Environment Variables to enable staff login. Without it staff access is disabled. Redeploy after any change.

Look for **Shared · Academic demo**. Register a new fictional patient with a unique disposable password (10–128 characters), book on one device, then sign in on another at the same deployment URL and look up the ID. Staff use Sign in → Staff sign in. Sign out before switching identities. Seeded and desk-created patients are scheduling records without passwords. Only self-registered patients can sign in. Server sessions use opaque secure HttpOnly cookies for eight hours. Use HTTPS.

The Node route at /api/care owns shared actions. It checks same-origin requests, session and record access. Scrypt hashes passwords. A single versioned private JSON snapshot lives under care/production, care/preview or care/development in the connected store. Previews using that store share their preview namespace. First access creates the snapshot conditionally. Mutations read uncached and revalidate on ETag conflicts, up to six attempts. The response contains only the directory, occupied times and permitted records. Browser data is never imported. Exports recheck access and render locally.

**Limits.** Low-volume coursework only. Each shared write replaces the snapshot conditionally. The 2,000,000-byte cap includes request receipts and sessions. Use a fresh private store for a fresh shared exercise. No clinical, emergency, billing, messaging or regulatory workflows. No identity verification, password recovery or hardened abuse prevention. Anyone with local browser access can see simulated demo data. Provider usage limits apply.

## Run and verify locally

Use Node.js 22.13+ or 24 and npm. From the extracted root run

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Stop the dev server before testing the production build.

```sh
npm run typecheck
npm test
npm run build
npm start
```

In a second terminal run `npx playwright install chromium` if needed, then `npm run browser`. The test uses an isolated browser context against the unconfigured demo. It detects /usr/bin/chromium or accepts CHROMIUM and CARE_URL overrides. Set CARE_SHOTS=1 for screenshots. Downloads and captures go in test-results/. The unit suite uses fake-indexeddb and an in-memory conditional store, with no network or live Blob calls.

## Troubleshooting

- Allow site storage and JavaScript. Use localhost or HTTPS. Refresh if another tab changed a slot. If a connection drops after submitting, check My appointments before retrying.
- A configured store error stays visible. Verify private access, environment scope, default variable names and redeployment. Do not configure a public store. Removing the connection and its variables restores the independent browser demo after redeployment.
- Daily working hours and breaks use half-hour boundaries. The booking window is today through day 60. Default scheduling is Asia/Kolkata. Set NEXT_PUBLIC_CARE_TZ to an IANA zone before building for another location. Use the same zone throughout an exercise. Fees are INR. Dates in existing records are local wall times.
- Reduced motion and browsers without WebGL2 keep the still sculpture. The same times are accessible in the booking form. Upload a QR image or use the manual ID if a camera is unavailable.

## Credits

Original CARE monogram, layouts and procedural Three.js scene. The sculpture still, instrument still lifes and fictional portraits were created for this project with OpenAI image generation. DM Sans and Instrument Serif via Fontsource (SIL OFL), Open Sans for embedded PDF text (Apache 2.0, notices in public/). Lucide icons. Motion uses GSAP. Local export and scanning use pdf-lib, fontkit, qrcode and jsQR. Package versions and license metadata are recorded in package-lock.json. No runtime image, font, analytics or third-party API services are needed in local mode.
