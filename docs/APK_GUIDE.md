# StudySphere Android APK & Play Store Guide (Zero Budget)

StudySphere is already **PWA + Play Store ready** with:
- Real PNG icons (`192×192`, `512×512`, `512×512 maskable`)
- `public/manifest.json` with education category & app shortcuts
- `public/sw.js` v2 with offline shell + HTTPS audio/PDF caching
- Public `/privacy` (DPDP & minor-safe) and `/terms` pages
- Zero broad Android storage permissions

## Option A — Easiest (5 Minutes, No Coding): PWABuilder
1. Open **https://www.pwabuilder.com/** on your Xiaomi Pad 8 or laptop.
2. Paste your live Vercel URL (`https://your-app.vercel.app`) and click **Start**.
3. Check the score (icons, manifest, service worker & HTTPS should all be green).
4. Click **Package for Stores → Android → Generate Package**.
5. Download the ZIP — it contains:
   - **`.apk`** (to install directly on your Xiaomi Pad 8 / friends' phones)
   - **`.aab`** (to upload later to Google Play Store!)

## Option B — Capacitor Native Wrapper (For Future Play Billing / FCM Push)
When you want native plugins later (AdMob, Firebase Push, Razorpay native):
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init StudySphere com.studysphere.app --web-dir out
npx cap add android
```
*(Set `output: 'export'` temporarily or point Capacitor `server.url` to your live Vercel HTTPS URL so Supabase Auth & SSR security headers keep working.)*
