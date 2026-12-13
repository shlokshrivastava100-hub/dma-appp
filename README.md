# Deepak Memorial Academy – Student Management App

Red-and-yellow, minimalist school portal with two sign-ins.

| Role | What they get |
|---|---|
| **Teacher** | Dashboard, add/edit/delete students, daily attendance (P / A / Late), weekly / unit / half-yearly / annual tests with mark entry, low-attendance and low-marks alerts, CSV export, teacher accounts, class/subject setup |
| **Student** | Own dashboard, attendance ring and monthly calendar, weekly-test trend, subject averages, every test with class average, class rank, profile, password change |

## Demo sign-ins (sample data is preloaded)

| Role | ID | Password |
|---|---|---|
| Teacher | `teacher` | `dma@2026` |
| Student | `DMA26001` … `DMA26020` | the student's date of birth as DDMMYYYY (open the student in the Teacher portal to see it) |

Change the teacher password on first use. Then go to **More → Clear all student data** and enter your real students.

## Get the APK (no Android Studio needed)

1. Create a free GitHub account and a new **private** repository.
2. Upload everything in this folder to it.
3. Open the **Actions** tab → **Build APK** → **Run workflow**.
4. After about 5 minutes, download the `DeepakMemorialAcademy-apk` artifact, unzip it, and install `app-debug.apk` on an Android phone (allow "install unknown apps").

Or locally, with Android Studio installed: `npm install`, `npx cap sync android`, `npx cap open android`, then Build → Build APK.

This produces a **debug-signed** APK. It installs fine on phones for in-school use. Publishing on Google Play needs a release keystore and an `.aab`.

## Read this before rolling it out

1. **Data is stored on each phone, not on a server.** A teacher who enters attendance on their phone does not update what students see on theirs. As built, the app works for one shared device (office computer or tablet), or as a demo. Real multi-device use needs a backend (Firebase or Supabase are the usual picks). All data access goes through `db`, `persist()` and `loadDb()` in `www/app.js`, which is where that change belongs.
2. **Login is not real security.** Password hashes sit in the phone's local storage, and anyone with the device can read or edit them. It keeps honest users on their own screen. It does not protect records from a determined person.
3. Uninstalling the app or clearing its data **deletes all records**. Use the CSV export regularly.
4. CSV export on Android uses the Share sheet via Capacitor plugins. That path is written but has not been run on a real device.
5. Not built: fee management, timetable, parent login, notifications, photo upload.

## Project layout

```
www/            the whole app (index.html, styles.css, app.js)
android/        generated Android project (icons, splash, theme already branded)
capacitor.config.json
.github/workflows/build-apk.yml
```

Preview in a browser: `npx serve www` (or any static server), then open the printed address.
