Directorate of Agriculture — Modern Digital Cockpit (GitHub Pages Upload Bundle)
=================================================================================

Repository target: itappdoa/agri-portal (branch: main)

SAFE UPLOAD (Does NOT affect any existing subdirectory or CNAME)
----------------------------------------------------------------
Upload ONLY the contents of this folder into the ROOT of itappdoa/agri-portal:
  - index.html
  - admin.html
  - styles.css
  - admin.css
  - data.js
  - store.js
  - app.js
  - admin.js
  - auth-config.js
  - portal-content.json
  - assets/kerala-agri-hero.jpg

Do NOT delete or modify:
  aimstracker/, cug/, exam/, infra/, itmap/, pmp/, responses/, travelsplit/, vc/, CNAME

Tip: On GitHub web UI, click "Add file" -> "Upload files", drag all files above
(keeping the assets/ folder intact), write a commit message, and commit to main.

DEFAULT ADMIN CONSOLE LOGIN
---------------------------
URL:      /admin.html
User ID:  doaadmin
Password: Keralam@2026

Password is stored as a salted SHA-256 hash inside auth-config.js.

HOW TO CHANGE PASSWORD
----------------------
1. Sign in to admin.html
2. Go to Overview & Backup -> "Admin Password & GitHub Pages Publishing"
3. Enter your new User ID and Password (min 8 chars)
4. Click "Download Updated auth-config.js"
5. Upload/replace auth-config.js in the root of itappdoa/agri-portal

HOW TO PUBLISH CONTENT EDITS TO GITHUB PAGES
--------------------------------------------
1. Edit anything (EN & Malayalam) inside admin.html and click "Save All Changes"
2. Click "Download portal-content.json"
3. Upload/replace portal-content.json in the root of itappdoa/agri-portal

SECURITY NOTE
-------------
Because itappdoa/agri-portal is a public static GitHub Pages repository, browser-side
login deters casual visitors only and should not protect confidential secrets.
For production server-side security, place admin.html behind SSO, Cloudflare Access,
or a backend authentication service.
