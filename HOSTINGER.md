# Putting Joy Guru on Hostinger web hosting

One repository, two sites: the portal and the public website.

## 1. The portal, `admin.domain.com`

1. In hPanel, add `admin.domain.com` as **its own website**, not as a subfolder. Choose Node.js and import this GitHub repository, branch `main`.
2. Framework **Next.js**, Node **24.x**, build command `npm run build`. Leave the rest as suggested.
3. Create a MySQL database for this site and connect it. Hostinger adds `DATABASE_URL` for you. It must use `127.0.0.1`, not `localhost`.
4. Add the environment variable `FIRST_PASSWORD`: a password of 12 characters or more for the first login.
5. Deploy, then turn on SSL and Force HTTPS.
6. Log in as `admin` with that password, change it on My Profile, then delete `FIRST_PASSWORD` and restart the app.

The tables are made and updated by the app when it starts.

## 2. The website, `domain.com`

Add it as another website from the same repository, with the same settings but **no** database, so it holds nothing private. Add one environment variable, `PORTAL_URL`, with the portal's address: `https://admin.domain.com`. The website reads its texts and pictures from there, and a change made in the portal shows within a minute.

## 3. Check before real records go in

- Runtime logs of the portal say `Uploaded documents are kept in /home/.../domains/admin.domain.com/joy-guru-files`. If the folder has `hbuilds` or `public_html` in it, stop: updates would delete documents. Set `FILES_DIR` to a folder outside both.
- Upload a document, press Redeploy, and open the document again. Hostinger support does not promise that this folder survives, so do this before trusting it, and again after any change of plan.
- Plan a load on the website. The road must show.
- Change a text under Website in the portal. It must show on `domain.com` within a minute.
- `domain.com/login` must say not found.

Hostinger's temporary address counts as a website, so the portal opens only on an address that starts with `admin.`.

## Updates

Push to `main`, and Hostinger deploys both sites. Before a big change, download a backup of the database and of `joy-guru-files`.

## A forgotten owner password

In phpMyAdmin, empty the `password` of that owner in the `users` table, set `FIRST_PASSWORD` again and restart the app. Delete the variable afterwards.

## The WhatsApp trial

Baileys is not WhatsApp's own, and WhatsApp can block the number. Use a spare one, never the main number or the one on the website.

1. On the portal, log in as the owner and open Trader > Settings > WhatsApp.
2. Press Connect WhatsApp and scan the code with the spare phone.
3. Send only to your own phones for a week or two.
4. After a Redeploy, send again without scanning. The login is kept in the database.
5. If it cannot connect from Hostinger, or the number is blocked, press Disconnect. Notify then opens the staff member's own WhatsApp.

Anyone with a copy of the database can use the number. If a copy is lost, remove the portal from Linked devices on the phone.
