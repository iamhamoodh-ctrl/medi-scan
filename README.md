# MediScan AI — Android + AI backend

This repository turns the supplied Google Stitch export into an Android WebView app and adds a secure Gemini-powered medicine image-analysis/chat backend.

## What's included
- Android app (minSdk 26 / Android 8.0+) with camera/gallery image selection.
- Stitch-inspired MediScan UI: Home, Scanner, Medicine report, Saved scans, AI Consultant, Settings.
- Cloudflare Worker API: `POST /identify` and `POST /chat`.
- GitHub Actions workflow builds a debug APK and publishes it as an artifact.

## Important safety and accuracy limits
This is an informational prototype, not a medical device or a substitute for a pharmacist/doctor. Image AI cannot reliably identify every loose tablet. Never use colour/shape alone as proof. The model is instructed to return unknowns rather than guess, but its output still needs independent verification. It cannot prove a medicine is genuine, determine country of origin from appearance, or reliably determine prescription status without jurisdiction-specific authoritative data. Do not use it to choose doses or change treatment.

## 1. Deploy the AI backend (required for AI)
1. Create a Cloudflare account and install Wrangler (`npm install -g wrangler`).
2. In this folder run:
   ```bash
   cd cloudflare-worker
   npx wrangler login
   npx wrangler secret put GEMINI_API_KEY
   ```
   Paste your Google AI Studio Gemini API key when prompted. Never put the key in the Android app, GitHub source, or a public repository.
3. Optional model setting: `npx wrangler secret` is not required; set `GEMINI_MODEL` as a Worker variable in Cloudflare dashboard (default `gemini-2.5-flash`).
4. Deploy:
   ```bash
   npx wrangler deploy
   ```
5. Copy the Worker URL, e.g. `https://mediscan-ai-api.<your-subdomain>.workers.dev`.

## 2. Connect app to backend
Open MediScan AI → Settings → paste the Worker URL → Save backend URL. The app stores this URL on the device. The API key stays on Cloudflare.

## 3. Build APK with GitHub (no Android Studio required)
1. Create a new GitHub repository, e.g. `MediScanAI`.
2. Upload the contents of this project (the files inside this folder, not the parent folder) to the repository root.
3. Open GitHub → repository → Actions.
4. Select **Build MediScan AI APK** → **Run workflow** (or push to `main`).
5. Wait for the workflow to finish successfully.
6. Open the completed workflow run → Artifacts → download `MediScanAI-debug-apk`.
7. Extract the downloaded ZIP; install `app-debug.apk` on your Android phone. Allow installation from that source if Android asks.

## 4. Test
- Configure the Worker URL in Settings.
- Scan a medicine box with readable front label and ingredient panel.
- Verify the result against the physical package and a pharmacist / official regulator.
- Test a chat question in AI Consultant.

## Notes
- The current prototype stores scan history in local browser storage on the device. Clearing app data removes it.
- Images are transmitted to the configured Worker for AI analysis. Do not upload personal prescriptions or images containing personal data unless you accept that processing.
- CORS is open for this prototype. For production, add rate limiting, abuse protection, authentication, stricter origin controls, logging controls and a privacy policy.
- Before Play Store release, add proper app icon, signing configuration, privacy disclosures, accessibility testing and jurisdiction-specific verified medicine sources.
