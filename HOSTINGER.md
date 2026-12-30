# Putting Joy Guru on Hostinger web hosting

One site on `domain.com`: the public website, with the portal at `domain.com/portal`.

## 1. Set it up

1. In hPanel, add `domain.com` as a **Node.js** website and import this GitHub repository, branch `main`.
2. Framework **Next.js**, Node **24.x**, build command `npm run build`. Leave the rest as suggested. The build uses webpack, because Turbopack does not run on Hostinger's older Linux.
3. Create a MySQL database for this site and connect it. `DATABASE_URL` must use `127.0.0.1`, not `localhost`.
4. Add the environment variable `FIRST_PASSWORD`: a password of 12 characters or more for the first login.
5. Deploy, then turn on SSL and Force HTTPS.
6. Open `domain.com/portal` and log in as `admin` with that password, change it on My Profile, then delete `FIRST_PASSWORD` and restart the app.

The tables are made and updated by the app when it starts.

## 2. Check before real records go in

- Runtime logs say `Uploaded documents are kept in /home/.../domains/domain.com/joy-guru-files`. If the folder has `hbuilds` or `public_html` in it, stop: updates would delete documents. Set `FILES_DIR` to a folder outside both.
- Upload a document, press Redeploy, and open the document again. Hostinger support does not promise that this folder survives, so do this before trusting it, and again after any change of plan.
- Plan a load on the website. The road must show.
- Change a text under Website in the portal. It must show on `domain.com`.

## Updates

Push to `main`, and Hostinger deploys it. Before a big change, download a backup of the database and of `joy-guru-files`.

### When an update changes the database

The app updates its tables when it starts, over its own connection. Runtime logs say `The tables are updated:` for each one. If they say an update started and did not finish, restore the backup in phpMyAdmin before trying again.

## A forgotten owner password

In phpMyAdmin, empty the `password` of that owner in the `users` table, set `FIRST_PASSWORD` again and restart the app. Delete the variable afterwards.

## The WhatsApp trial

Baileys is not WhatsApp's own, and WhatsApp can block the number. Use a spare one, never the main number or the one on the website.

1. On the portal, log in as the owner and open WhatsApp > Connection in Trader or in Transport. Each links its own number.
2. Press Connect WhatsApp and scan the code with the spare phone.
3. Send only to your own phones for a week or two.
4. After a Redeploy, send again without scanning. The login is kept in the database.
5. If it cannot connect from Hostinger, or the number is blocked, press Disconnect. Notify then opens the staff member's own WhatsApp.

Anyone with a copy of the database can use the number. If a copy is lost, remove the portal from Linked devices on the phone.
