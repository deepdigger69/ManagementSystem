# Backups

The app's data lives in two places in the project folder:

| What | Where |
|---|---|
| Database (users, bids, interviews, offers, profiles, plans, announcements…) | `dev.db` |
| Uploaded resumes (PDF) | `storage/resumes/` |

Every backup saves **both** into one file.

---

## Where backups are saved

```
/home/steve/ManagementSystem-backups/
├── backup-2026-12-07_143222.tar.gz   ← one file per backup (database + resumes)
├── backup-2026-12-08_091700.tar.gz
├── ...
├── backup.log                        ← list of every backup made
└── before-migrations/                ← copies made before database structure changes
```

In the **Files** app: **Home → ManagementSystem-backups**.

The file name is the date and time of the backup: `backup-YEAR-MONTH-DAY_HOURMINUTESECOND.tar.gz`.

---

## Automatic daily backup

Nothing to do: it runs by itself.

- Once a day, while the computer is on, a backup is made. The system checks every hour, so a day is not missed if the computer was off in the morning.
- Each backup is checked for damage before it is kept.
- Backups older than **30 days** are deleted automatically. At least the 7 newest are always kept.

### Check that it is working

```bash
tail ~/ManagementSystem-backups/backup.log
```

Every line is one backup:

```
2026-12-07T19:32:22.551Z OK backup-2026-12-07_143222.tar.gz (50 KB) User=10 Bid=5 Interview=4 Offer=1 Profile=2 Announcement=1
```

- `OK`: the backup was saved, and the line shows what was in it.
- `FAILED`: something went wrong, and the reason is written after it.

---

## Make a backup now

Do this before a big change, for example before deleting many records or updating the app.

```bash
cd ~/Documents/ManagementSystem
npm run backup
```

---

## Restore everything from a backup

Use this if data was deleted or broken by mistake.

1. **Stop the app.** Press **Ctrl+C** in the terminal where `npm run dev` (or `npm start`) is running.
2. **See the list of backups,** newest first:
   ```bash
   cd ~/Documents/ManagementSystem
   npm run restore
   ```
3. **Restore the one you want:**
   ```bash
   npm run restore -- backup-2026-12-07_143222.tar.gz --yes
   ```
4. **Start the app again:**
   ```bash
   npm run dev
   ```

> **Safe to undo.** Before replacing anything, the restore saves the current data as a new backup. If you chose the wrong day, restore that newest backup to go back.

> **Note:** the restore replaces the database **and** all resumes with the ones from the backup. Anything added after that backup is not in it. It is not lost, though: it is in the backup made automatically at step 3.

---

## Get back only one resume

You don't need to restore everything for this.

1. In the backup folder, right-click a backup file and choose **Extract Here**.
2. Open the new folder, then `storage/resumes/`. The PDFs are there.

The PDF file names are random (for example `7e1adbe5-….pdf`). The database records which file belongs to which profile.

---

## Settings (optional)

Add these lines to `.env` in the project folder to change the defaults:

```
BACKUP_DIR="/path/to/another/folder"   # where backups are saved
BACKUP_KEEP_DAYS=60                     # how many days to keep
```

---

## Good to know

- **Same disk.** Backups are on the same disk as the app. They protect against mistakes, bad changes and accidental deletes, but not against the disk breaking or the computer being lost. For that, copy the backup folder to a USB drive or a cloud folder from time to time.
- **Keep backups private.** They contain the real data: passwords are stored only in protected (hashed) form, but there are employee names, profiles, resumes and offers. Don't share backup files.
- **Where the automatic schedule lives:** the user's crontab. Run `crontab -l` to see it, and `crontab -e` to change or remove it.
- **The scripts are** `scripts/backup.mjs` and `scripts/restore.mjs` in the project.
