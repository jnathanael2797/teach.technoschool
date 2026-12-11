# TechnoSchool LMS

Teaching materials for schools: ICT (15 series) and STEAM. Built with Next.js and Postgres, made for Vercel.

## Who does what

| Login | Can do |
| --- | --- |
| Super admin | Create schools, allot books, set teacher limits, add teachers for any school, send login emails, add staff, send notices. Can also upload materials |
| Content admin | Series, books, chapters and all materials |
| School | Add teachers up to its limit (10 by default), choose each teacher's books, add its own materials, see usage, send notices to its teachers |
| Teacher | Books, timetable, notices, and class mode on the smartboard |

**Class mode** shows only books and materials: no names, timetable or notices. The server refuses every other page until the class is ended, so the Back button can't reveal anything. A teacher opens it with Start class, with a 6-digit class code from their phone, or by ticking "This is a classroom smartboard" when signing in.

## Put it live on Vercel

1. Put this folder in a private GitHub repository.
2. In Vercel: Add New > Project > import the repository.
3. Under Environment Variables add `SETUP_KEY`: any long secret phrase. Deploy.
4. In the project, open Storage:
   - Create **Neon** (Postgres), region Singapore, and connect it. This adds `DATABASE_URL`.
   - Create a **Blob** store with **Private** access, region Singapore, and connect it. This adds `BLOB_READ_WRITE_TOKEN`.
5. Add the email settings below, then Deployments > Redeploy. The tables and the book catalogue load during this deploy.
6. Open `/setup` on your site, type the setup key and create your super admin.

Vercel's Hobby plan is for non-commercial use, so a company needs Pro before schools start using it.

### Email

Any SMTP service works. For Gmail, turn on 2-step verification, create an app password, then set:

    SMTP_HOST=smtp.gmail.com
    SMTP_PORT=465
    SMTP_USER=you@gmail.com
    SMTP_PASS=the app password
    MAIL_FROM=TechnoSchool <you@gmail.com>

Check it with Settings > Send me a test email. Without email, login links can still be copied or sent by WhatsApp.

### Your own domain

Add it in Vercel > Domains, then set `APP_URL` (for example `https://lms.example.com`) so emails use it.

## Materials

- PDFs open page by page with a pen. PowerPoint, Word and Excel files open in Microsoft's online viewer, which fetches the file through a link that expires after 20 minutes. If a large presentation won't open, upload it as a PDF too.
- For long videos, an unlisted YouTube or Vimeo link costs less than storing the video.
- "Teacher guide" materials are hidden from the smartboard unless you choose to show them.

## Run it on your computer

Needs Node 22 and Postgres.

    npm install
    DATABASE_URL=postgres://... SETUP_KEY=test LOCAL_UPLOADS=1 npm run dev

The first catalogue is in `db/catalogue.txt`. It loads once; after that, change books in the app.
