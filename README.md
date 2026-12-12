# Modera Counseling website

The site for moderacounseling.com. Free to run: GitHub stores it, Netlify hosts it, and the editor lives at moderacounseling.com/admin.

## What's in this folder

- `content/`: all the words on the site, one file per page, plus `articles/` for Resource Center articles. The editor changes these files.
- `static/`: photos, the stylesheet, the browser-tab icon and the editor (`static/admin/`).
- `build.js`: turns the content into web pages. Netlify runs it automatically; it needs no extra software.
- `netlify.toml`: tells Netlify how to build and publish the site.

## One-time setup

1. **GitHub:** sign in to her GitHub account, create a new repository named `modera-site`, and upload everything in this folder (not a `dist` folder, if one exists).
2. **Editor settings:** in `static/admin/config.yml`, her GitHub username (modera26) is already filled in.
3. **Netlify:** sign in with GitHub, choose "Add new site", then "Import an existing project", and pick `modera-site`. The build settings fill in from `netlify.toml`. Deploy.
4. **Editor sign-in:**
   - In GitHub, go to Settings, Developer settings, OAuth Apps, New OAuth App. Use homepage `https://moderacounseling.com` and callback URL `https://api.netlify.com/auth/done`.
   - Copy the Client ID and generate a Client Secret.
   - In Netlify, open the site, go to Site configuration, Access & security, OAuth, Install provider, choose GitHub, and paste both.
5. **Domain:** in Netlify, go to Domain management and add `moderacounseling.com` and `www.moderacounseling.com`. In Namecheap, add the DNS records Netlify shows. Leave every email (MX and TXT) record exactly as it is. HTTPS turns on by itself.
6. **Test:** open `https://moderacounseling.com/admin`, sign in with GitHub, make a small edit, and publish. The live site updates in about a minute.

## Still to fill in

- Cancellation fee: replace `[$__]` on the Insurance and Fees page.
- TherapyNotes links: add them under "Contact details and booking links" when she has them. The buttons switch over automatically.
