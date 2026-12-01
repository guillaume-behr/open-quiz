# Changelog

Notable changes to Open Quiz are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/) (before 1.0.0, a minor version may
break compatibility).

Each version starts with **Upgrade actions**: what an administrator must do
beyond `sh ./update.sh`. “None” means the update script is enough. Keep a
copy of `open-quiz-backend/.env` and `open-quiz-backend/.env.database` before
any update; since 1.0.0, `update.sh` backs up the database itself (before
1.0.0: back up PostgreSQL by hand).

## [Unreleased]

### Upgrade actions

- Migration 0013 adds `quiz_participants.skipped_question_ids`, empty for
  every existing participant. It changes no data.
- Migration 0014 makes usernames unique ignoring case. Should two accounts
  have names differing only by case, such as `alice` and `Alice`, the
  managed administrator, or else the oldest account, keeps its name; the
  other is renamed with a suffix (`Alice-2`), shown on the administration
  page: tell that teacher their new username. Other accounts are unchanged.
- Migration 0015 adds `quiz_participants.student_account_id`, filled from
  each participation's class membership. It changes no other data. Exams
  of students who already left their class before the update stay out of
  their history: their membership, the only link, is gone.

### Added

- A student can skip a question during an exam (“Skip the question”), when
  the quiz lets them go back to earlier questions. A skip is no answer: it is
  not counted as one, and the question stays within reach. When the session
  ends, each skipped question still unanswered gets an empty answer that
  scores zero; a blank written answer needs no marking.
- A student who skipped a question confirms their paper on the review step
  even on a quiz without it: the last answer no longer hands the paper in
  before they could come back to what they skipped. A quiz that does not
  allow going back never gains the review this way.
- Skipped questions left unanswered are not counted as answered in the
  teacher's live view and the results.
- The student state gains `answered_question_numbers` and
  `skipped_question_numbers`, the teacher's participant `skipped_count`, and
  `POST /api/quizzes/student/sessions/{join_code}/skip` takes the
  `question_id` shown, like an answer. It answers `QUIZ_SKIP_UNAVAILABLE` in
  a training, or when the quiz does not allow going back.
- A teacher can finish a class exam early, running or paused, as they
  could a make-up: “Finish quiz” asks for confirmation, then grades the
  answers given so far as the timer would. Before, a session holding
  answers could neither be cancelled nor ended, so one student who never
  handed in kept the whole class's exam open until its time ran out.
  `POST /api/quizzes/sessions/{session_id}/finish` answers
  `QUIZ_SESSION_NOT_FINISHABLE` for a session still waiting.
- A student waiting for the start sees a summary of the quiz settings: the
  number of questions by difficulty in their own draw, the duration, whether
  they may go back to earlier questions, whether they review their answers
  before handing in, and whether wrong answers can cost points. The student
  state gains `quiz_settings`, sent while the session waits only.

### Changed

- A wrong choice no longer zeroes a multiple-choice question. Each incorrect
  choice without a negative value of its own takes away its share of the
  question: the share of incorrect choices selected is subtracted from the
  share of the key earned, never below zero. With four correct and two
  incorrect choices, three correct and one incorrect earn a quarter of the
  points; selecting every choice still earns nothing. In a quiz with
  negative points, a distractor given a negative value is still charged as
  written, now on top of that share. Finished sessions whose grades are not
  published are rescored at the next edit of their question only; published
  grades never change.
- In the correction, on the student’s results page and in the teacher’s
  view of a student’s answers, each answer and each expected answer is a
  bullet of its own instead of a comma-separated line.
- The full-screen screen shown to a student joining a quiz no longer links
  to the personal data page; it still names the events reported to the
  teacher.
- In an exam the student may go back in, the server holds what the student
  sees: leaving a question (numbered bar, “Skip the question”, back to the
  summary) first saves the answer on screen, and a change to a question
  already answered or skipped is saved by itself two seconds after the
  student stops changing it, without submitting it again. Such a question offers “Next question” instead of “Submit my
  answer”, except the last one the student can reach (the last one not
  greyed out in the navigation). Coming back from the summary to a
  question, the student goes on through the next ones in order and gets
  back to the summary by submitting the last one. Clearing an answer
  removes it; the question then counts as skipped. Before, an answer
  entered but not submitted stayed in the browser only, and was lost when
  time ran out while the student was on another question.
- The numbered question navigation sits in a bar centred at the bottom of
  the screen, outside the question card. It numbers every question, ten at a
  time with arrows beyond that, and turns the page by itself with a slide:
  skipped questions are light orange until answered, reached but
  unanswered ones grey, and those not seen yet dark grey and out of reach.
  Each number's state is also part of its accessible name.
- The answer review marks skipped questions still unanswered the same way:
  an orange card and a “skipped” badge. Answering one takes the orange away.
- The exam screen no longer shows the class name, and the time left sits in
  the top corner of the question card.
- The teacher's view of a student's answers lists every question the
  student was given, those left unanswered included, as the student's own
  history does. `QuizAnswerReview.id` is `null` for such a question, which
  has nothing to grade.
- A question cannot be deleted, nor moved to another difficulty, while an
  open make-up session may still draw from its bank
  (`QUESTION_USED_BY_MAKEUP`): a student choosing a quiz afterwards could
  find it short of questions.

### Fixed

- Code pasted in a question prompt, a choice or a written answer keeps its
  indentation and line breaks. Text on several lines no longer loses the
  indentation of its first line when saved, and the student's question, the
  quiz preview, the training feedback and the printed quiz show choices and
  expected answers with their line breaks.
- When two code questions follow each other, the output of a program run on
  the first one no longer shows under the second one.
- A choice image larger than about 750 KB can be saved again in the question
  editor. The editor sent each choice image in base64 inside the `payload`
  form field, which a multipart request caps at 1 MiB; it now sends them as
  `choice_images` file parts, like the question image, and each choice names
  its new image by position with `image_file`. A choice may still carry an
  `image` in base64, as a JSON import does.
- A student who left the waiting room and joined again at the very moment
  the teacher started the exam is placed on the first question. The rejoin
  decided from the status it had read before the start, and left them on no
  question while the class worked.
- The exam monitoring keeps watching a student on the final review step,
  where every prompt is listed and the student may still go back: leaving
  full screen or switching tabs there warned no one. Only a handed-in paper
  is no longer watched.
- An answer entered but not yet validated is no longer lost when an exam's
  time runs out: three seconds before the end, the exam page sends the
  answer on screen as it stands, as a paper is collected as it is. Only an
  answer the server does not already hold is sent, and only while no other
  request is under way.
  If a request is under way three seconds before the end, it is sent as
  soon as that request is over, rather than not at all.
- A make-up student who lost their tab, or changed computer, takes their
  quiz back by entering the make-up code again, in the make-up or the
  exam tab. Before, the make-up refused them once started, and choosing
  again was refused too (`MAKEUP_ALREADY_CHOSEN` now says why).
- An exam stays in the history of a student removed from its class, or
  whose class was deleted: the history follows the student account rather
  than the class membership.
- Reloading the exam page while the teacher had paused the exam no longer
  loses the answer typed before: it comes back when the exam resumes.
- Make-up sessions no longer stay forever. The hourly maintenance settles
  one its teacher never finished after `ABANDONED_SESSION_RETENTION_DAYS`,
  with its students' sessions: those that collected answers or skips are
  graded, the others discarded, and the make-up is kept, finished, while a
  session remains, or deleted. One whose student is still taking the exam
  waits for its timer. A finished make-up goes with its last session, at the
  end of the result retention or when the teacher deletes it. Until now an
  open make-up kept its class and banks from being deleted indefinitely, and
  its rows outlived every retention period.
- A quiz offered by a finished make-up can be deleted: only an open make-up,
  which may still draw it, holds it.
- Teacher and administrator usernames ignore case, as student identifiers
  already did: signing in as `ALICE` opens the account `Alice`, an account
  cannot be created under a name another one has in a different case, and
  password attempts against one name count together whatever their case.
  `ADMIN_USERNAME` and the 2FA recovery script match names the same way.
- Deactivating a student or giving them a new password during an exam
  updates the teacher's live view at once, instead of at its next
  reconciliation. A deactivated student cannot come back, so an exam in which
  nobody else can still answer ends, as when its last student leaves; after a
  new password the exam waits for the student to sign in and rejoin. A
  student who had already left keeps the time they left at.
- Stopping the API waits for queries still running for a live feed before
  closing the database pool, so their connections are closed too.
- A student who skipped every question of an exam, then left and joined
  again, comes back to the final review step. The rejoin only looked for
  answers given, and sent them back to the first question.
- Publishing grades waits for a mark being saved at that moment. A mark
  saved alongside the publication could otherwise change grades already
  published.

### Security

- dnspython upgraded to 2.9.2, past CVE-2026-128089.

## [1.1.0] — 2026-11-13

### Upgrade actions

- Migration 0012 lets a question exist without a bank, for the exams that
  still need a deleted question. It changes no data.
- Migration 0011 deletes legacy data no release has written since 0.4:
  cancelled sessions and make-up sessions (with their answers, if any),
  student memberships without an account (their past participations keep
  their results without the student), and stored paste or copy alerts,
  which were already hidden. Back up before updating if you need them.
- Grade level, class and question bank names are now unique per teacher
  ignoring case. Migration 0009 resolves existing names that differ only by
  case: grade levels merge into the oldest one (their classes and banks take
  its name), and a class or a bank of the same level whose name clashes with
  an older one is renamed with a numbered suffix, such as `tg1 (2)`. Nothing
  is deleted; check the renamed ones after updating.
- `backups/` now keeps only the 14 most recent backups: copy older ones
  elsewhere before updating if you need them, or set `OPEN_QUIZ_BACKUP_KEEP`
  in the root `.env`.
- Docker Compose settings (`OPEN_QUIZ_API_WORKERS`, `OPEN_QUIZ_API_MEMORY`…)
  belong in the root `.env`, now listed in `.env.example`; `install.sh`
  creates it on new installs. If you passed any of them on the command line,
  add them to that file. `VITE_API_URL` is no longer read by the deployment:
  the API is always served under the interface origin.
- With 2 API workers or more (`OPEN_QUIZ_API_WORKERS`), also set
  `OPEN_QUIZ_API_PIDS` to about `100 × workers + 64` in the root `.env`.
- `ADMIN_USERNAME` may now only contain letters, digits, `.`, `_` and `-`,
  like a teacher's username: the backend refuses to start otherwise. A name
  with a space could never sign in anyway.
- In production the API now answers 400 to a request whose `Host` header is
  neither the name in `FRONTEND_ORIGIN` nor an internal one. Check that your
  reverse proxy forwards the name the browser asked for (`proxy_set_header
  Host $host` with Nginx; Caddy does by default). If the API is published
  under another name than the interface (`VITE_API_URL`), list it in
  `TRUSTED_HOSTS` in `open-quiz-backend/.env`.
- The API container is limited to 2 GB of memory and the proxy to 512 MB.
  With several workers, or if large imports fail, raise `OPEN_QUIZ_API_MEMORY`
  in the root `.env` (docs/deployment.md).
- Optional: the Nginx example gained per-address limits and moved its proxy
  headers to the server block. Compare it with your virtual host.
- At startup the backend applies migration 0004, which adds CHECK
  constraints on session statuses, quiz modes and question settings. A
  database holding a value the application never writes makes it fail as a
  whole: the schema stays as it was, and the backend log names the constraint.
- At startup the backend applies migration 0005, which clears the monitoring
  alerts recorded for a copy.
- At startup the backend applies migration 0006, which adds the “show
  provisional grades” option to quizzes and sessions. Existing quizzes keep
  showing provisional grades.
- At startup the backend applies migration 0007, which adds a column to
  quiz participants for resumed exams.

### Added

- The deployment guide describes upgrading PostgreSQL to a new major version
  (backup, fresh volume, restore, and going back), which CI now runs; a
  troubleshooting section on logs, health checks and common failures; and
  `docs/architecture.md` gives an overview of services and state.
- Each backup gets a `<dump>.meta` file: the revision, the schema revision
  and fingerprints of the encryption keys. `restore.sh` refuses a backup whose
  keys differ from `open-quiz-backend/.env` unless `--force-key-mismatch` is
  given.
- `install.sh`, `update.sh`, `backup.sh` and `restore.sh` take a lock
  (`.open-quiz.lock`): a second one fails at once instead of running
  alongside; a lock left by a dead process is taken over.
- `update.sh --version vX.Y.Z` installs a release; without it the script still
  follows the branch, and now says that it deploys unreleased changes.
- `update.sh --rollback` returns to the code, images and data of the
  deployment before the last update. Each update records what it needs in
  `backups/*.rollback` and keeps the previous images as `open-quiz-rollback`
  (the last three per service); an update that fails prints the command.
- `update.sh --wait-timeout SECONDS` (or `OPEN_QUIZ_WAIT_TIMEOUT`, also read
  by `restore.sh`) for migrations that need more than 120 seconds.
- Version tags create a GitHub release from their `CHANGELOG.md` section.
- Teachers can format question prompts: `**bold**`, `*italic*`, `` `code` ``
  and line breaks, with a toolbar, Ctrl+B / Ctrl+I shortcuts and a live
  preview in the question editor. Formatting shows to students, in results and
  on printed copies; prompts stay plain text, so existing questions and JSON
  imports are unchanged.
- In their results, students see each question's points at the top right of it,
  in a green, orange or red pill for full, partial or no credit.
- During an exam, students see how many points the current question is worth,
  next to the question number. The student API sends it as `total_points` on
  the question, in exam mode only; training sessions are unchanged.

### Changed

- The API code is organized in layers (`core`, `domain`, `live`, `records`,
  `services`, `responses`, `routers`), and a test keeps each layer importing
  only from those below it; `docs/architecture.md` describes them. Schemas
  are split by resource, and routes are grouped under `routers/quizzes`,
  `routers/question_banks` and `routers/classes`. The frontend pages use
  kebab-case file names, and the legal pages are split one per file. No
  behaviour or API change.
- Deleting a question bank that quizzes draw from now says so in its
  confirmation: those quizzes stop drawing from it, and one that drew only
  from it needs another bank before its next launch. Question banks report
  `quiz_count` for this.
- `scripts/reset_two_factor.py` now resets an account exactly like
  **Recover access** with a 2FA reset: it also empties the account's password
  attempt buckets, and revokes its sessions instead of deleting them. It no
  longer migrates the database; run it once the backend has started. A
  student sign-in refused by its attempt limit is now audited
  (`student_auth.login_rate_limited`), like a teacher's.
- Slow work no longer holds a database connection: question images decode,
  class imports hash their passwords and bank exports stream after the
  request has given its connection back. Class imports use at most three of
  the four password-hashing slots, so sign-ins always find one. Exports read
  choices and code in one query each instead of one per question.
- The connection pool is set by `DATABASE_POOL_SIZE` (5),
  `DATABASE_MAX_OVERFLOW` (10) and `DATABASE_POOL_TIMEOUT_SECONDS` (10, down
  from 30). A request that finds the pool, or image decoding, busy for too
  long answers 503 with the code `SERVER_BUSY` and a `Retry-After` header
  instead of 500.
- Question and choice images carry their hash as `ETag` and
  `Cache-Control: private, no-cache`: a browser that already holds one gets
  304 without the image being read again. Other API responses stay
  `no-store`.
- Question banks stay fully editable after exams used them. Deleting a
  question or a bank used by a finished exam is no longer refused
  (`QUESTION_IN_LAUNCHED_QUIZ` is gone): the exam keeps the questions it
  asked, which leave the bank and are deleted with the last session that
  needs them. A deleted bank is removed from the quizzes that drew from it.
  Editing a question no longer changes what published sessions show: they
  keep a copy of the question as it was, while unpublished sessions follow
  the edit and are regraded, as before. Editing or deleting a question, or
  deleting its bank, is still refused while an exam or make-up session that
  drew from it is open (`QUESTION_IN_ACTIVE_SESSION`,
  `QUESTION_BANK_IN_USE`).
- Migration 0010 declares what deleting a row does to the rows referring to
  it (`ON DELETE CASCADE` or `SET NULL`): deleting a question, a bank, a
  class, a quiz, a session or an account lets PostgreSQL remove the
  dependent rows, instead of each route listing them by hand. Deletes that
  were refused stay refused.
- `docs/nginx.conf` enables HTTP/2, waits 150 s on question-bank imports and
  exports as the frontend does, and explains how to size the per-address
  connection limit. `install.sh` no longer claims the administrator password
  is stored nowhere: it stays in `open-quiz-backend/.env`.
- Backups are pruned to the 14 most recent (`OPEN_QUIZ_BACKUP_KEEP` in the
  root `.env`, or `backup.sh --keep N`) by `backup.sh`, `update.sh` and
  `restore.sh`, which used to keep them all.
- The deployment no longer claims to support an API on another origin, which
  `docker-compose.yml` never published: `VITE_API_URL` is a development
  setting only, and the interface's CSP allows `'self'` alone. A root
  `.env.example` lists the Docker Compose settings, and `update.sh` warns about
  one set in the shell but not in `.env`.
- Instances ask search engines not to index them (`robots.txt` and
  `X-Robots-Tag: noindex`); see the deployment guide to change it. The
  interface proxy no longer runs Caddy's admin API, and its CSP drops the
  unused `manifest-src`.
- The database container no longer has a process limit, which refused
  connections before `max_connections`; the API's limit counts threads and is
  now 256, set with `OPEN_QUIZ_API_PIDS` (about `100 × workers + 64`).
- The backend image no longer ships uv: dependencies are installed in a
  build stage. The frontend build uses Node's bundled Corepack, and
  `package.json` pins pnpm with its hash.
- Training never draws written questions, which need a teacher's review it
  never gets. The training question count of a class is checked against a
  bank's other questions, which question-bank summaries report as
  `trainable_question_count`; a bank with none cannot be chosen for training.
- The results list filters a class by its id (`class_id`) instead of a
  search on its name (`class_search`, removed), and accepts a start range
  (`started_from`, `started_before`).
- Copying content during an exam no longer warns the teacher, as pasting
  already did not: the monitoring notice no longer lists it, the API refuses a
  `copy_attempt` event with 422, and alerts already recorded for a copy are
  cleared.
- The grade-level routes moved under the classes: `/api/grade-levels` is now
  `/api/classes/grade-levels`.
- An unknown makeup session action now answers 422 instead of 404.
- PostgreSQL now refuses session statuses, quiz modes, difficulties and answer
  modes outside the values the application uses.
- Listing or exporting results no longer deletes expired exam results: they
  are hidden at once and deleted by the hourly maintenance, which reports them
  in `security.data_retention_enforced`. The `quiz.results_retention_purged`
  audit event is gone.
- The backend runs on uvloop 0.23.0, which no longer calls
  `asyncio.iscoroutinefunction` (removed in Python 3.16), with anyio 4.15.1
  and Starlette 1.7.0.
- The Python runner loads the Pyodide loader from `/pyodide/` with the rest of
  the runtime instead of bundling it, which shrinks its worker to about 1 kB.

### Fixed

- Cancelling a quiz session or a make-up session can no longer delete an
  answer a student submitted at the same moment: the check that nobody has
  answered now holds the session's lock until the session is deleted.
- A malformed paging header from the server no longer shows `NaN` pages.

- The last answer or hand-in that ends an exam now tells every student at
  once; those who had already handed in waited up to 25 seconds to see it.
- Turning a choice question that students already answered into a written
  one now sends their answers to manual grading, instead of keeping the
  automatic mark of a choice answer as if a teacher had given it.
- Editing a question with a new image no longer keeps the question and its
  sessions locked while the image is decoded.
- A sign-in session deleted by a sign-in on another device while it was
  being renewed is now refused with a 401, not a 500.
- `update.sh`: retrying an update that failed before replacing the running
  deployment (a build error, say) now makes `--rollback` restore the retry's
  backup, which holds what was written in between, and no longer prunes the
  backup a pending rollback needs.
- Saving a question that reuses an image no longer fails with a 500 when the
  unused-image purge runs at the same moment; two questions created at once
  can no longer push a bank past 500 questions; a class import refuses a
  student name made only of spaces.
- "tle" no longer creates a second level next to "Tle": classes, banks and
  imports reuse the existing level, so training banks match their classes.
  Class and bank names clash ignoring case through every route, imports
  included, and a level created concurrently no longer reports the class or
  bank name as taken.
- Migration 0008 indexes running sessions, session creation dates and the
  foreign keys composite primary keys left unindexed; stores Unix timestamps
  in 64 bits, so sign-in and rate limiting keep working after 2038; makes
  `quiz_session_student_questions.student_id` a foreign key (rows pointing at
  a deleted student are cleared) with positions unique per student
  identifier; and drops the server defaults only databases adopted from
  0.4.0 had. Migrations and the drift test now compare server defaults.
- A cancelled `restore.sh` no longer rewrites `open-quiz-backend/.env` or
  creates `.env.database` on a deployment from before the API's own role.
- After an update, a page opened from a bookmark or a link (such as
  `/teacher/dashboard`) no longer stays blank: every application page is now
  sent with `Cache-Control: no-cache`, as the home page already was.
- The Python runner's files are served from `/pyodide/<version>/` and cached
  for good, so a Pyodide update can no longer mix old and new files; the
  source map is no longer shipped.
- A missing file (a path with an extension) answers 404 instead of the
  application page, and `/robots.txt` exists.
- Saving, cancelling or deleting a question returns to the same place in
  the bank's question list, with its order and filters, instead of its top.
- The deployment guide no longer says that `restore.sh` alone returns to the
  state before an update: it restores the data only, and the new backend
  re-applies its migrations.
- Filtering results by class no longer also shows classes whose name
  contains the chosen one (“5e A” also matched “5e AB”).
- The results schedule shows every session of the week on screen, not only
  those of the current page, and no longer jumps back when the page changes.
- An emptied or out-of-range score is refused with a message instead of
  saving a 0, and a failed grade says so.
- The quiz duration can be cleared and typed again (“30” no longer becomes
  “130”).
- Exam quizzes keep the API's order across pages instead of being sorted
  again within each page.
- A failed save of a class's training banks also restores the question
  counts.
- “Run” in the Python runner works when the site is served over plain HTTP.
- A student's quiz history reloads when the student changes and no longer
  shows a stale answer.
- The browser now checks usernames and student identifiers before sending
  them: their pattern was invalid under the `v` flag, so browsers ignored it.
- The teacher and administrator dashboards keep their section in the URL
  (`?section=`): a reload stays on it, Back returns to the previous one and a
  section can be bookmarked.
- A request keeps its timeout when the caller can also cancel it, a retry
  after a token refresh gets a full timeout of its own, and a list superseded
  by new filters or another page cancels its request.
- A new grade level takes the place the API gives it, instead of one the
  browser computed with different rules.
- An open dialog no longer renders twice each time its parent renders.
- Names and titles with an apostrophe, an ampersand or angle brackets show
  as typed instead of as HTML entities (“D'Artagnan”, not “D&#39;Artagnan”).
  The remaining hard-coded French or English texts now follow the chosen
  language: label colons, quiz durations, chart percentages, page titles,
  JSON import locations, Python runner failures, export file names and the
  language names on printed code; dates and numbers use the language the
  interface resolved, never a raw browser value.

- Pressing Enter in the student fields of the class dialog adds the student,
  and pressing Enter in a question filter of the question-bank dialog no
  longer saves and closes the dialog. Switching a question to written answer
  and back restores its correct choice instead of moving it to the first one
  (single choice keeps the first correct choice and says so when several were
  marked). Choice rows keep their own state when a choice is added or removed.
- Retake (make-up) sessions now use the same controls as class sessions:
  cancelling or finishing one early asks for confirmation first, the spinner
  shows on the action actually running while the others wait, an action's
  error shows in the session dialog only, and the Delete button, which did
  nothing for a retake, is no longer offered.
- Live updates no longer freeze silently on a connection that died without
  closing (a laptop waking up, a network change, a proxy dropping the
  stream): a connection that has sent nothing for 60 seconds is replaced, at
  once when the tab comes back to the foreground or the network returns. The
  student's quiz and the teacher's supervision window say when they are
  reconnecting, and a student's connection closes once the session is over.
- Errors in the administration space and the class list now show where the
  action was taken: a failed teacher deletion, access reset, problem report
  or class deletion is explained inside its still-open dialog instead of
  behind it, and a print or download error no longer reappears in the next
  form opened. Printing one class's credentials no longer disables the other
  classes. The user and problem-report lists show their loading state, and a
  failed load with a button to try again, instead of reading as empty; grade
  levels that fail to load say so too.
- A question prompt with many asterisks (pasted Markdown, an imported bank)
  no longer freezes the question editor and every student's tab: parsing the
  prompt's formatting took exponential time, and now takes about a
  millisecond for any prompt. Formatting is read exactly as before.
- The teacher and administrator dashboards restore the session once: signing
  in, changing the language or moving between pages no longer renews it
  again. A teacher who opens the administration page is sent back to their
  dashboard instead of being signed out, and a session that can no longer be
  renewed returns to the sign-in form with a message instead of leaving a
  dashboard whose every request fails.
- Rotating only `TOTP_ENCRYPTION_KEY` no longer revokes every session nor
  logs a `JWT_SECRET` rotation: the secret's fingerprint now depends on
  `JWT_SECRET` alone. The first start after this update recognises the
  fingerprint stored by earlier releases and keeps the sessions.
- The first start no longer turns an existing teacher whose username equals
  `ADMIN_USERNAME` into the administrator (which overwrote their password and
  hid their quizzes and classes); it refuses to start and says why.
- A device signed out by the limit of ten sessions per account no longer
  raises a false “refresh token reuse” alarm that also revoked the account's
  other sessions; it is simply asked to sign in again.
- Signing in no longer holds a database connection while it waits for the
  password hash, and no longer sweeps every expired session of every account
  (the hourly maintenance already does).
- A two-factor code typed with non-ASCII digits (such as `١٢٣٤٥٦`) is refused
  with 422 instead of a server error, and no longer counts as an attempt.
- A request body sent without `Content-Length` (chunked) that grows past the
  limit answers 413 `REQUEST_BODY_TOO_LARGE`, as one announced too large
  does, instead of a bare 400.
- Two first sign-ins of a teacher at the same moment (a double click, two
  devices) no longer fail with a server error: both start the same
  two-factor enrollment.
- An exam answer being written is no longer lost when the page is reloaded,
  the tab crashes or the browser restarts within its session: unsubmitted
  answers are kept in `sessionStorage` (`open-quiz-exam-draft:*`) and removed
  once submitted, when the paper is handed in or the exam ends, and on
  logout. An answer the student cleared now stays cleared instead of showing
  the recorded one again.
- A student answer now names the question it was given for (`question_id`,
  required). An answer from a page that shows another question than the
  server's current one is refused with 409 `ANSWER_QUESTION_MISMATCH` instead
  of being recorded against the wrong question; the page then shows the
  current question and keeps the answer as a draft. A page loaded before the
  update has to be reloaded to answer.
- Exam countdowns follow the server's clock: session states carry
  `server_now`, so a school computer whose clock is off no longer shows the
  wrong time left, and changing the computer's clock during an exam does not
  move the timer. The timer no longer flashes `0:00` when it appears, and
  screen readers announce when 10, 5 and 1 minute are left.
- A student who lost their exam tab (closed window, crashed browser, another
  device) can join again with the same code and resume where they were, on
  a new participant token. The old tab stops working and is told the exam
  was resumed elsewhere (401 `QUIZ_PARTICIPANT_SESSION_RESUMED`); once the
  exam has started, the teacher sees a `session_resumed` monitoring alert.
- Sending the last answer again after an exam finished (a double click, a
  network retry) no longer resets its grade, which kept the teacher from
  publishing the grades. An answer arriving while the exam is finishing is
  refused instead of being recorded ungraded.
- When the last two students hand in at the same moment, the exam now
  finishes instead of running on until its time is up.
- Pausing or resuming an exam, or a make-up session, at the moment it
  finishes no longer reopens it.
- Make-up sessions no longer fill the teacher's list of running exams with
  one entry per student, which could push the class's own exam out of it.
- A paused make-up session can be finished without resuming it first.
- The class-session routes (`/api/quizzes/sessions/{id}/start`, `pause`,
  `resume`, `cancel`) now refuse a make-up student's session with 409
  `QUIZ_SESSION_IS_MAKEUP`. Cancelling one through them used to keep that
  student from choosing a quiz again.
- Timed exams keep ending on time, and data retention keeps running, after an
  unexpected error: any failed run is logged and retried, instead of only a
  database error. An exam that cannot be finished no longer keeps every
  other due exam from finishing.
- Editing a question no longer changes grades that were already published:
  only finished sessions whose grades are not published yet are regraded.
  The edit response gains `published_sessions_not_regraded`, and the question
  bank tells the teacher how many published sessions kept their grades.
- A question can no longer be edited while an exam or make-up session that
  drew it is waiting, running or paused: the API answers 409
  `QUESTION_IN_ACTIVE_SESSION`. Training attempts do not block an edit.
- Regrading after a question edit rescores only that question's answers, in
  a fixed number of queries, instead of every answer of every session that
  used it.
- Scores, maximum scores and their medians are reported to two decimals in
  the results, the student history and the CSV export: totals such as
  `0.6300000000000001` no longer appear. A mark given by hand is stored to two
  decimals too.

### Removed

- The `cancelled` session status, the masking of retired paste alerts,
  the unused columns `quizzes.easy_points`, `medium_points` and
  `hard_points`, `questions.correction_mode` and
  `refresh_session_families.parent_session_id`, and the purge of expired
  problem reports on each request (the hourly maintenance does it; reports
  past retention are hidden meanwhile).

### Security

- Class imports are limited per teacher (`CLASS_IMPORT_ATTEMPTS` per
  `CLASS_IMPORT_WINDOW_SECONDS`, 30 per 15 minutes by default), since an
  import tells whether a student identifier exists on the instance.
  `SECURITY.md` documents that trade-off.
- A successful sign-in gives back only its own attempt instead of resetting
  the account's attempt counter, so the owner signing in no longer hands
  whoever is guessing their password a fresh allowance.
- Password hashes made with older, weaker parameters are upgraded at the
  next sign-in. Because sessions are bound to the hash, an upgrade signs the
  account out of its other devices, as a password change does (teachers'
  other browsers renew their session on their own, but ask for the
  two-factor code once more).
- “Clear this device's data” (`/cookie-settings`) works from any tab: the
  logout route clears the refresh and two-factor trust cookies even without
  the session proof, which only the tab that signed in holds (it then leaves
  the server-side session to expire instead of revoking it, and answers 204
  instead of 403). The page reports a failure instead of claiming success,
  and clears every `open-quiz-*` key in both browser storages; its storage
  table now lists them all.
- Student tokens no longer go into the browser history. After a student
  logs out, Back, Forward or a reload on a shared computer can no longer
  bring the next person into the previous student's training or dashboard.
  Logging out also revokes the student's training participations on the
  server; exam participations stay valid, so a student can sign in again and
  resume a running exam.
- A student who left an exam's waiting room without answering no longer
  finds that exam, and its correction, in their history.
- A new quiz option, “Show provisional grades” (on by default, and for every
  existing quiz), decides whether students see the correction and their
  provisional score in their history before the grades are published. When
  it is off, the history lists only their own answers until publication. A
  session keeps the value it was launched with. The student history gains
  `correction_available`, and its per-answer `score` can be `null`.
- Students no longer receive the real ids of answer choices, which follow the
  order the teacher wrote them in and so could reveal the answer behind the
  shuffle. Each participant now sees, sends and loads images for choices
  through opaque tokens of their own (`id`, `selected_choice_ids` and
  `correct_choice_ids` become strings in the student API, and
  `/api/quizzes/student/sessions/{code}/choices/{token}/image`). Teacher
  payloads and stored answers keep the real ids. A page loaded before the
  update has to be reloaded to answer.
- Wrong passwords sent from elsewhere no longer lock an account out of a
  browser it trusts: a browser holding the account's two-factor trust cookie
  has an attempt limit of its own. Before, ten wrong passwords every fifteen
  minutes kept any teacher, or the administrator, from signing in.
- Python snippets can no longer reach `fetch`, `importScripts` or `indexedDB`
  through `WorkerGlobalScope.prototype`, nor `WebSocketStream` and the
  navigator's storage, locks and device APIs.
- Uploaded images are only read by the JPEG, PNG, WebP and GIF decoders,
  whatever type the upload declares.
- One account may hold four live sockets on a feed; a fifth is closed with
  code 1013.
- The API decodes two images and computes four password hashes at a time, and
  a question bank import may decode at most a billion pixels.
- The proxy no longer doubles the security headers the API already sets.

## [1.0.0] — 2026-11-03

First stable version: from here on, a version that breaks compatibility or
the upgrade path changes the major number.

### Upgrade actions

- At its first start, the backend adopts the existing database into Alembic
  migrations by itself, then applies the pending ones, including the move of
  question images into `stored_images`. Keep the backup taken before the
  update until the instance has restarted cleanly.
- **From 0.4.x, back up by hand before the first `sh ./update.sh`**: the
  0.4 script that fetches this version applies the migrations without taking
  a backup, so the backups `update.sh` takes afterwards already hold the new
  schema. From the deployment directory:
  `docker compose exec -T open-quiz-database pg_dump --username=open_quiz --dbname=open_quiz --format=custom > open-quiz-before-1.0.0.dump`.
  Should the update go wrong, `sh ./restore.sh open-quiz-before-1.0.0.dump`
  brings that data back, and the API migrates it again at startup.
- The API now connects to PostgreSQL with its own unprivileged role,
  `open_quiz_app`, and the database container no longer receives the
  application's secrets. `update.sh` migrates the deployment by itself: it moves
  `POSTGRES_PASSWORD` into the new `open-quiz-backend/.env.database`, adds
  `DATABASE_PASSWORD` to `.env`, points `DATABASE_URL` at the new role, creates
  the role and hands it the database. The `update.sh` that fetches this
  version still runs the previous script, which leaves the instance running as
  before: **run `sh ./update.sh` a second time** to apply the migration. Back up
  `.env.database` alongside `.env` from now on. Docker Compose 2.24 or later is
  required.
- Student sessions now last 2 hours by default instead of 12. Set
  `STUDENT_ACCESS_TOKEN_HOURS` (2 to 12) in `open-quiz-backend/.env` to keep
  longer sessions.

### Added

- A browser that completed two-factor authentication skips the code until
  midnight, device time (24 hours at most): the password alone signs in again.
  A password change, a new TOTP enrollment, a disabled account or the
  "clear data from this device" button end it; `TWO_FACTOR_BROWSER_TRUST=false`
  turns it off.
- The database schema is managed by Alembic migrations, applied at startup
  under a lock so that a single backend migrates.
- Every API error carries a stable `code`, and the interface translates errors
  from that code into all eight languages.
- Playwright browser tests run on every pull request, and backend tests
  enforce 100% coverage. mypy checks the backend types and Vitest runs the
  frontend unit tests.
- `backup.sh` and `restore.sh` back up and restore the database, and
  `update.sh` takes a backup before rebuilding (`--no-backup` skips it).
- Several API workers can serve one instance (`OPEN_QUIZ_API_WORKERS`): live
  updates reach every worker through PostgreSQL `LISTEN/NOTIFY`.
- Running sessions end when their timer runs out, even when nobody has them
  open.
- The API logs every request as one JSON line, with the route template and no
  IP address or identifier.
- `README.en.md`, an English README, and this changelog.

### Changed

- The API is split into one router per domain, with the session lifecycle,
  grading, question draws and result summaries moved to `app/services`.
- Docker base images are pinned, and Dependabot proposes their updates.
- Question images are stored once per distinct content in `stored_images`,
  and listing questions no longer reads them.
- The Compose subnet follows `OPEN_QUIZ_SUBNET_PREFIX`, and the proxy
  addresses the API trusts follow it.
- A malformed setting fails at startup with the variable's name and the
  expected type.
- Pyodide is copied from its npm package at build time instead of being
  committed.

### Removed

- The former `question_bank_ids` format for a class's practice banks: the
  interface sends `question_banks` with a question count for each bank, and
  the old format is now rejected instead of read as an empty selection.
- Unused interface translations and code paths kept for timestamps without a
  time zone, which PostgreSQL never returns for these columns.

### Fixed

- A student who leaves the waiting room and rejoins after the quiz started
  now gets the first question, instead of a page with no question that
  counted them as finished.
- Search boxes match `%` and `_` literally instead of as wildcards.
- Pressing Tab on a selection of whole lines in the code editor no longer
  indents the line after the selection.
- Saving a student account clears its sign-in lockout, so a teacher can undo
  a lockout caused by a classmate guessing the identifier.
- Selecting a make-up quiz discards the student’s running practice sessions
  on its banks, which could otherwise reveal the expected answers.
- Student access tokens last `STUDENT_ACCESS_TOKEN_HOURS` (2 by default, 2 to 12) instead of a fixed 12 hours, and signing out revokes them server-side.
- Make-up sessions accept students who were absent from the original exam,
  and quizzes are regraded when their question bank changes.
- A quiz translation is no longer erased by a late reset.
- Removing unused question images no longer aborts the data-retention run
  when a teacher reuses one of those images at the same moment.
- Hourly data retention keeps running after a database error instead of
  stopping until the backend restarts.

### Security

- Dependencies upgraded past reported advisories: minimatch, dnspython,
  filelock, msgpack, urllib3 and i18next-http-backend.
- The API's PostgreSQL role is no longer a superuser and the database
  container holds only its own password: a SQL injection could no longer read
  server files or run programs, and a compromised database no longer exposes
  `JWT_SECRET` or the student credential key.
- Two-factor codes are capped per account and per day
  (`TWO_FACTOR_DAILY_ATTEMPTS`, 30 by default) on top of the 15-minute window,
  which still allowed about a thousand guesses a day to someone holding the
  password. A successful login does not reset the daily cap; an administrator's
  credential reset and `scripts.reset_two_factor` do.

## [0.4.0] — 2026-09-29

### Upgrade actions

- None.

### Changed

- Grades are read on a single scale, with the points one hover away.
- Sign-in rate-limit buckets are wider, and known accounts get through an
  exhausted authentication budget.
- The database container drops its Linux capabilities, like the other
  containers.

### Fixed

- Join codes are reclaimed, and live sockets keep talking through idle
  periods.
- A paste is no longer reported as an exam monitoring alert.
- Negative points no longer pay for selecting more choices.
- A student keeps an unsent answer when stepping back a question.

### Security

- httpx upgraded past three advisories.

## [0.3.5] — 2026-09-11

### Upgrade actions

- Fill in the privacy and legal notice variables (`LEGAL_HOST_*`,
  `PRIVACY_*`) in `open-quiz-backend/.env`: the public pages show “Not
  provided” until they are set. See [README.en.md](README.en.md#-first-steps).

### Added

- Every record has a retention period and a way to be erased, and the
  privacy pages state what is monitored, kept and stored.
- Students see a provisional correction before grades are published.
- Students can review their answers before hand-in, and teachers get an
  enlarged session display to project.

### Changed

- Partial-credit grades use a red-to-green gradient instead of solid red.
- Code views and editors disable font ligatures.

### Fixed

- Tab indents in the student code editor.
- A concurrent duplicate of a participant’s last answer is accepted.
- The class label of the API and of the interface match when the name is
  empty.
- The secret backup written by the rotation script is created unreadable by
  other accounts.

## [0.3.0] — 2026-08-29

First version described in this changelog; `v0.1.0` is an earlier tag.

[Unreleased]: https://github.com/guillaume-behr/open-quiz/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/guillaume-behr/open-quiz/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/guillaume-behr/open-quiz/compare/v0.4.0...v1.0.0
[0.4.0]: https://github.com/guillaume-behr/open-quiz/compare/v0.3.5...v0.4.0
[0.3.5]: https://github.com/guillaume-behr/open-quiz/compare/v0.3.0...v0.3.5
[0.3.0]: https://github.com/guillaume-behr/open-quiz/compare/v0.1.0...v0.3.0
