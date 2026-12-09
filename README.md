# Between the Pages

A private reading shelf for custom books, page progress, star ratings, tags, and notes. Books can include a language and get a cover color from a 21-color palette.

## Create the database

1. Create a **Free** project in the [Supabase dashboard](https://supabase.com/dashboard). Save the generated database password in your password manager.
2. Keep **Allow new users to sign up** disabled while you set up the database. Open **SQL Editor** and run the files in [supabase/migrations](supabase/migrations) in filename order. Run each file once. On an existing deployment, apply only the migrations it has not already run. Accounts already in Supabase require explicit approval once the account approval migration runs.
3. Under **Authentication → Users**, add your own account if you do not have one yet. Use **Auto Confirm User** for the account you create yourself. Copy the user ID for your account and run the following in **SQL Editor**, replacing `YOUR_USER_ID` with that ID. Confirm that the query returns one row with your user ID.

   ```sql
   insert into reading_internal.approved_readers (user_id, is_admin)
   select id, true from auth.users
   where id = 'YOUR_USER_ID'::uuid and email_confirmed_at is not null
   on conflict (user_id) do update set is_admin = true
   returning user_id;
   ```

4. Get the **Project URL** and **Publishable key** from the project's **Connect** dialog or API settings. Set the variables below. The publishable key is intended for browser use. Keep the database password and secret keys in your password manager.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, for example `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key beginning with `sb_publishable_` |

## Deploy to Vercel Hobby

Use a personal Hobby account and keep the default `.vercel.app` address. From the project folder, with Node.js 24:

```sh
npx vercel login
npx vercel link
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
npx vercel deploy --prod
```

When linking, choose your Hobby account and create a project. Paste each value at the corresponding prompt. Alternatively, import a personal repository into Vercel and enter the same variables before selecting **Deploy**. Open the production URL and sign in with the account you created in Supabase. Books and notes will appear when you sign in on another device.

## Share the app

1. In Supabase Authentication, set the **Site URL** to your production app URL so confirmation links return to the app. Keep **Confirm Email** enabled, set the password minimum to at least 8 characters, and configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) to deliver confirmation emails to friends and family. The default mail service sends only to project team addresses.
2. After applying the migrations, assigning the administrator, and deploying the app, turn on **Allow new users to sign up** and share the app URL.
3. Friends select **Create an account** on the sign-in screen and verify their email. Open **Account requests** from your signed-in account and approve the addresses you recognize. Users waiting for approval can choose **Check for approval** to open their shelf after you approve them.

## Run locally

Copy `.env.example` to `.env.local`, fill in the values above, and run:

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). This version starts with an empty shelf. Data from an earlier browser-only build stays in that browser's storage.

## Calendar

The Calendar groups progress by day in the Europe/Kyiv time zone. Each book appears once per day with its title and the completion percentage at the last save that day. Adding a book records its page count, including zero. The entered page is its starting baseline and does not count as reading that day. Changes saved before the calendar migration have no dated history. Deleting a book also removes its notes and calendar entries.

Pages read totals count positive page differences from each book’s previous recorded day (or its saved starting page for the first record). For example, page 0 yesterday and page 30 today counts as 30 pages today. Days without changes carry forward the last recorded page count. For a book already at page 100 before calendar tracking, the first update to page 120 counts as 20 pages. This calculation also applies to the language chart and existing history with a saved starting baseline. Imports recorded by the earlier zero-baseline trigger cannot be distinguished reliably from reading; their original starting pages must be recovered separately. The periods are today, the current week starting Monday, the current calendar month, and the current year starting January 1.

To log missed reading, select a past day in the Calendar, choose **Add lostpages**, pick a book from your shelf, and enter the number of pages you read. If you already logged that book on the selected day, enter only the additional pages. The shelf updates when this is the latest entry for the book.

To fix a mistaken page count, select the original date in the Calendar, then choose **Correct entry** for the book. This replaces that day’s saved page and recalculates page and language totals. Correcting the latest entry also updates the shelf’s current page and reading status without logging new progress today. Ordinary shelf saves record new progress, including rereading; they do not repair earlier entries. Existing mistaken entries must be corrected explicitly. Choose **Today** to return to the current Kyiv date.

Editing a book’s total pages refreshes today’s existing calendar entry without logging reading activity. Earlier days keep their saved totals. If there is no entry today, changing the total does not create one.

The language chart shows each language's page count and share for the selected period. It uses the language currently saved on each book and groups books with a blank language under Unspecified.

Vercel Hobby is for personal, non-commercial use. Supabase Free may pause the database after a week of inactivity. Restore it from the dashboard if this happens.
