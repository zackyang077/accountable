# Accountable product specification

<!-- e2e/security.spec.ts uses the original title as a marker to detect this file being served: Spec: the Accountable MVP -->

## Problem and purpose

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

Accountable brings those records together in a sales CRM for one salesperson on their own computer. The salesperson can follow a deal from first contact to close, see how much business they have won, and pick up the next follow-up. A fresh installation opens on a Dashboard with fictional sales data to explore. The salesperson can clear it when they're ready to enter their own records.

| From the Dashboard | Where to find the answer |
|---|---|
| Which companies do we deal with? | Open Organizations for the company list. |
| Who are our contacts? | Open Contacts and, if needed, filter by Lead, Qualified or Customer. |
| What's in the pipeline? | Read the open value and forecast on the Dashboard. Open Pipeline for individual deals by stage. |
| What happened last with a customer? | Open Contacts, then the customer's record. The newest timeline entry is first. |
| What needs doing next? | Read the Dashboard's Follow-ups, ordered by due date. |

**Current scope.** Accountable runs locally, offline after installation, in a light desktop layout. It has one user, one pipeline with fixed stages and one currency (US dollars). Reporting is on the Dashboard. Calls and emails are logged by hand. Shared accounts, sign-in, remote hosting, email/calendar/phone integrations, AI features, tags, custom fields, data import/export, dark mode and a phone layout are outside the current product.

## Records and forms

| Record | Fields and relationships |
|---|---|
| Organization | A company. Name is required. Website, industry and notes are optional. An organization can have many contacts and deals. |
| Contact | A person. Name and organization are required when adding. Email, phone and job title are optional. Status is Lead (the default), Qualified or Customer. Leads and customers share the Contacts table. |
| Deal | A potential sale. Name, organization, main contact, stage, value and close date are required. Stage defaults to New, or to the column where the deal is added. Probability defaults to the stage's usual value. The close date is an expected date while open and the actual date once closed. |
| Activity | A note, call or email logged against exactly one contact or one deal. Each has a type, description and time. Follow-up date and completion are optional. New activities default to Note and the current time. |

- **F1–F2.** Add and Edit use dialogs. Adding from a record page or pipeline column prefills the known links or stage. Field errors appear beside the relevant input.
- **F3–F5.** Organization and contact pickers support search. If a name is missing, the salesperson can add the record in a second dialog and return to the original form with it selected. Choosing an organization narrows the main-contact choices. Choosing a contact first fills in their organization if available. A deal can keep a contact from a different organization. To replace an existing link, the salesperson chooses another record. Only deleting a linked record leaves the field blank. It then displays as “None” and can stay blank on later edits.
- **F6–F7.** Email must have a valid address format. Websites accept HTTP or HTTPS and default to HTTPS when the scheme is omitted. Values are whole US dollars from zero to one trillion. Probabilities are whole percentages from 0 to 100. An open deal can have a past or future close date. A closed deal's date must be today or earlier.
- **F8.** Changing stage in the deal form immediately shows the new probability and, for Won or Lost, the close date. Both are editable before saving. Moving between open stages preserves the date already entered. Selecting a closed stage and returning to an open stage before saving restores the open date.
- **F9–F11.** Names can repeat. Rapid repeated clicks submit a save or delete once. If a write fails, the dialog keeps its contents and reports the error. If a form cannot load required choices, it closes with a message.

## Navigation and tables

- **N1–N3.** The top bar shows today's date and links to Dashboard, Organizations, Contacts, Deals and Pipeline. The app opens on Dashboard. Sections and record pages have their own addresses and support refresh, Back and Forward. The supported layout starts at 1280 pixels wide.
- **N4.** A deleted record or an invalid record address shows a message and a link back to its section. An unknown page links back to Dashboard. Deleted IDs stay retired so old links cannot open a different record.
- **N5–N6.** When the backend is unreachable, the app asks the salesperson to check that Accountable is running. Failed reads can be retried. A failed refresh keeps the previous data visible with a warning that it may be out of date. The app retries failed reads when the connection returns.

| Table | Columns | Default order |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value, Last activity | Name, ascending |
| Contacts | Name, Organization, Job title, Email, Phone, Status, Last activity | Name, ascending |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Earliest close date first |

- **T1–T3.** Each table has an Add button, Edit and Delete actions on each row, and a link to each record. Search matches text columns as the salesperson types and ignores case. Column headers toggle ascending and descending order. Blanks sort last in either direction. Stages sort in pipeline order and statuses sort Lead, Qualified, Customer.
- **T4–T5.** Search, filters, sort and page are kept in the address. Search and sort apply before pagination, at 50 rows per page. If a deletion removes the last row on the last page, the table returns to the last remaining page.
- **T6–T7.** Contacts can be filtered by status and searched within that selection. The status buttons show counts across all contacts. Dashboard links can also open a stage-filtered Deals table with a button to show every stage. An empty table offers to add the first record. When there are no matches, **Clear search** clears the search and active status or stage filter and returns to page one.
- **T8–T9.** An open deal is Late if its close date is before today. The Deals table shows a Late label beside that date and leaves expected revenue blank for closed deals. Last activity on Organizations and Contacts is the date of the newest entry on the corresponding timeline.

## Record pages and timelines

| Page | Record details | Related records and actions |
|---|---|---|
| Organization (R1) | Company details and notes | Linked contacts and deals, Add contact, Add deal and the combined timeline |
| Contact (R2) | Contact details, status and linked organization | Deals where this person is the main contact, Add deal, Log activity and the contact timeline |
| Deal (R3) | Stage, value, probability, close date, organization and main contact, plus expected revenue while open and a Late label when applicable | Log activity and the deal timeline |

- **R4–R5.** Each page has Edit and Delete. Deleting from a record page returns to its section's table. Related records appear as short linked lists.
- **A1–A2.** The contact or deal where an activity is logged owns it. The salesperson can edit or delete the activity from any timeline that shows it. Its owner stays fixed. Editing an activity without changing the time preserves the exact timestamp.
- **A3.** An activity can have one follow-up date. Marking it done on a timeline or the Dashboard removes it from the Dashboard and marks it done on the timeline. Unticking it on the timeline returns it to the Dashboard. A failed tick restores that follow-up's previous state.
- **A4–A5.** Timelines show the newest entries first with their type, time, description, follow-up and link to the owning record. The first page shows up to 50 entries. Show more loads the next page. An entry appears once, and a failed request leaves the loaded entries visible.

A deal's timeline contains its own activities and automatic stage changes. A contact's timeline includes their own activities and the timelines of deals where they are currently the main contact. An organization's timeline combines its contacts' and deals' timelines, including deals reached through one of its contacts. A shared entry appears once. Changing a deal's main contact moves its history to the new contact's timeline.

## Pipeline and stage changes

| Stage, in board order | Usual probability | Close date on moving to this stage | Effect on main contact |
|---|---:|---|---|
| New | 5% | Keep current date | Keep status |
| Qualified | 20% | Keep current date | Keep status |
| Proposal | 40% | Keep current date | Keep status |
| Negotiation | 70% | Keep current date | Keep status |
| Won | 100% | Today | Set to Customer if linked |
| Lost | 0% | Today | Keep status |

- **S1–S2.** The first four stages are open. Won and Lost are closed. Moving to a different stage applies the defaults above, with any overrides saved in the deal form. The move adds a read-only timeline entry such as “Moved from Proposal to Negotiation.” It appears on linked timelines and in recent activity. Adding a deal directly at Won also makes the main contact a Customer. Creating a deal does not record a stage change.
- **S3–S6.** Reordering within a stage changes only the card's position. A manually set probability lasts until the next stage change. Reopening a closed deal keeps its close date until edited. Winning a deal with no main contact still counts as a win. Contact status can be edited separately. Moving a deal to Qualified does not qualify the contact, and reopening or losing a deal does not undo a promotion to Customer.
- **P1–P3.** All deals appear as cards in the six stage columns. The board shows the open pipeline's total value and expected revenue. Each column shows count and value. Open columns also show expected revenue. For each open deal, multiply value by probability and round to the nearest dollar, rounding halves up, then sum those rounded amounts. For example, a $1,010 deal at 5% contributes $51 to the forecast.
- **P4.** Drag a card to any position in its own or another column. Cards and totals update on drop. A successful move persists through refresh and restart. A failed move rolls back and reports the failure, including when other moves are pending.
- **P5–P7.** Cards show value, deal name, organization, main contact, probability and close date. A late card has a Late label and a pale raspberry background. Clicking a card opens the deal. Each column has an Add deal button. New deals and deals moved through the edit form appear at the top of the destination column.
- **P8–P9.** Dropping a deal into Won or Lost reports the close-date change and any contact promoted to Customer. With a card focused, Space picks it up or drops it, the arrow keys move it, Escape cancels the drag, and Enter opens the deal. Column headings stay visible while the cards scroll.

## Dashboard

| Figure (H1–H4) | How to read it |
|---|---|
| Daily summary | Counts of overdue follow-ups and late deals, based on today's local date. |
| Revenue won and deals won | Full value and count of deals currently Won, grouped by the calendar month of their close date. Each headline gives this month's figure alongside last month's. Both link to all Won deals, newest close date first. |
| Monthly charts | A line chart for won revenue and a separate bar chart for wins cover the current month and the preceding eleven. Months without wins count as zero. The current month is marked “so far.” |
| Open pipeline and expected revenue | Total value and number of open deals, the probability-weighted forecast, and its share of open value. Both figures link to the Pipeline. |
| Pipeline band | The four open stages, sized by value and labeled with stage name, value and count. Select the band to open the board. |

Editing a won deal's close date moves its revenue and win into the revised month. Reopening or deleting it removes that win from the monthly figures.

- **H5. Sales funnel.** Each existing deal contributes its current value to every stage from New through the furthest stage it has ever reached, including skipped stages. A backward move keeps that earlier progress. For example, a deal that reached Proposal before it was lost still counts toward New, Qualified and Proposal. Lost has no funnel step. The funnel shows the value at each step and the percentage carried forward from the preceding step when that preceding value is positive.
- **H6. Follow-ups.** All unfinished follow-ups appear in due-date order, oldest first. A date before today is overdue. Today and later are upcoming. Each item has its description, date, link to its contact or deal and a checkbox. The heading gives both counts.
- **H7. Recent activity.** The ten newest activities and stage changes up to the current time link to their contact or deal. Future-dated entries become eligible when their time arrives.
- **H8–H9.** Charts and lists have empty states, and an empty open pipeline has a zero expected share. Follow-ups and Recent activity scroll independently. The five questions in [Problem and purpose](#problem-and-purpose) can each be answered within two clicks of the Dashboard.

## Deleting records

**D1.** A confirmation dialog names the record (an activity uses its description), explains the consequences and warns that deletion is permanent. For an organization, contact or deal, the dialog loads counts of the affected records. Deletion is disabled if those counts cannot be read.

| Deleting | What happens on confirmation (D2–D3) |
|---|---|
| Organization | Its contacts and deals survive with a blank organization. Won deals continue to count on the Dashboard. |
| Contact | Deals survive with a blank main contact. Activities logged directly on the contact are deleted. Deal activities, stage changes and won revenue survive. |
| Deal | Its activities and stage changes are deleted. Its value leaves the funnel and, if Won, the won figures. |
| Activity | The activity and its follow-up disappear from all timelines and the Dashboard. |

## Sample data and local operation

- **M1–M2.** Starting the app with a new database seeds fictional records. Dates are relative to the day of seeding. Restarting preserves edits and leaves an intentionally emptied database empty.
- **M3–M5.** The sample contains 24 organizations across at least six industries, 75 contacts across all statuses, 80 deals and 300 activities. Of the 36 open deals, at least five are late and some are due in each of the next three months. The 32 Won and 12 Lost deals span the past year, with wins in every month and at least two this month, even when seeded on the first. Deal histories populate the timelines and funnel. The activities cover notes, calls and emails, with at least six overdue follow-ups and ten upcoming. Sample email addresses and websites use the reserved `.example` domain.
- **C1–C3.** With Node 24 or later and uv installed, `npm run dev` sets up the app, starts both servers and prints the address (normally `http://localhost:5173`). The first setup downloads dependencies. Subsequent starts and ordinary use work offline, including fonts and charts. Ctrl+C stops the servers. Saved edits and board positions persist across refreshes and restarts.
- **C4–C6.** `npm run seed` replaces existing records with a fresh sample and `npm run empty` clears them. Against an existing database, both report the counts to be removed and ask the operator to type `yes`. They also support an explicit `--yes` flag for unattended use. Either command can initialize a missing database directly. Both work while the app is running. Refresh to see the result, including the empty screens where the salesperson can begin adding records.

The default SQLite file is `data/accountable.db`. A backup is a manual copy of that file. Setup and backup instructions are in [Local setup and project status](STATUS.md#running-accountable).

## Visual design and accessibility

The desktop shell uses a floating navigation bar, a pale gray-green page, white panels and Midnight text. The active section is Sea Green. On the Dashboard the revenue chart leads the left column, with pipeline figures, monthly wins and the sales funnel below. Follow-ups and Recent activity share the right column. On record pages the details and linked records sit beside the timeline. The [design reference](mockups/4-chosen-design.html) shows the Dashboard and Pipeline layouts.

| Stage | Stage color |
|---|---|
| New | Sea Green `#06D6A0` |
| Qualified | Marigold `#FFC145` |
| Proposal | Coral `#F78C6B` |
| Negotiation | Cerulean `#118AB2` |
| Won | Midnight `#073B4C` |
| Lost | Raspberry `#EF476F` |

Column headers, charts and chips pair each stage color with its name. Small Negotiation chips use darker Cerulean (`#107FA4`). Lost, Late and Overdue chips use darker Raspberry (`#D23E62`). Contact status uses Coral for Lead, Marigold for Qualified and Sea Green for Customer. The timeline's round icons distinguish calls, emails, notes and stage changes.

The revenue chart draws a Midnight line over a Sea Green area. Its final segment is dashed, and the current month's bar in the wins chart is lighter to mark a partial month. Both monthly charts expose their values in a table for screen readers. The funnel labels each segment and shows the percentage between adjacent stages. Text uses Instrument Sans, the Dashboard summary uses Instrument Serif, and money, dates and counts use JetBrains Mono. All three fonts ship with the app.

**Q1–Q4.** Performance targets use a dataset of 1,000 contacts, 500 deals and 5,000 activities. Over five measurements the median targets are under 200 ms for dashboard data, one second for a table to open, 100 ms for search to update and 250 ms for the longest task during a drag. The supported browser is Google Chrome. The desktop layouts are checked at 1440 × 900 and 1280 × 720 on macOS. Windows and Linux use the same commands and have not been verified. Controls support keyboard navigation and visible focus. Motion respects the system's reduced-motion setting. The browser checks also cover console errors and requests to external hosts.

## Architecture and API

React and Vite serve the frontend on the local computer. Vite proxies `/api` requests to FastAPI (port 8765 by default). SQLAlchemy Core reads and writes SQLite, and Alembic upgrades the database on startup. A new database is built and seeded under a temporary name before it takes its final place. Migrations preserve existing rows and links. Record writes, stage changes and their side effects run in transactions, as do reset and empty operations. The [technology stack](TECH_STACK.md) describes the project dependencies.

| JSON route under `/api` | Purpose |
|---|---|
| `GET /meta` | Ordered stages and usual probabilities, contact statuses and activity types |
| `GET` or `POST` on `/organizations`, `/contacts`, `/deals` | Read all rows for a table or create a record |
| `GET`, `PATCH` or `DELETE` on a record's `/{id}` path | Read, edit or delete an individual organization, contact or deal |
| `GET …/{id}/delete-impact` and `GET …/{id}/timeline` | Read deletion counts or the timeline for an organization, contact or deal. Timelines support limit and offset. |
| `POST /deals/{id}/move` | Set the stage and place the deal before a target card or at the end of the column |
| `POST /activities`, `PATCH /activities/{id}`, `DELETE /activities/{id}` | Log, edit or delete an activity, including marking its follow-up done |
| `GET /dashboard` | Read the summary, monthly figures, pipeline, funnel, follow-ups and recent activity together |

Lists are searched, sorted and paginated in the browser. Timeline pages are assembled on the server. Close and follow-up dates use local calendar days. Activity and stage-change times are stored in UTC and displayed locally. The app checks for a new day while open and when the user returns, refreshing the Dashboard and date-sensitive labels. Invalid fields return 422 with field messages. Missing records return 404.

## Security

Both servers listen on loopback. The backend accepts the local hostnames `localhost` and `127.0.0.1`, and requires JSON for requests that create or update records. Cross-origin access is disabled. The frontend server restricts file access to its frontend and package/cache paths. The SQLite database stays outside the served files and is ignored by Git.

## Verification

From the repository root, `npm test` runs the TypeScript check, pytest for the backend, Vitest for the frontend and project scripts, and Playwright in installed Google Chrome. Each browser worker has its own servers and temporary database. The speed checks run last on one worker. The command reports all layers and exits with an error if any fail. The browser tests exercise the five questions above, record and board flows, dashboard calculations, offline requests, failure recovery and access to local data.

`npm run check` runs the complete test suite along with frontend formatting and linting, backend formatting, linting and type checking, and a repository secret scan. The maximum cyclomatic complexity is 15 per function. Backend statement coverage and frontend statement, branch, function and line coverage must each reach 80% in the unit suites. `npm run check:quick` runs these same checks and skips the Playwright suites. `npm run format` applies both formatters.
