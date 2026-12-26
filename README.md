# Promise Check

Support chatbots tell customers things like "I have refunded your $40". Sometimes nobody sends the $40.

Promise Check reads support chats, finds the refunds and discounts the bot promised, and compares them with what the shop really did. It is free, open source, and runs on your own computer.

[Online demo](https://zulqarnainoo7.github.io/promise-check/) (read-only, with invented chats)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/cases-dark.png">
  <img alt="Dashboard showing 13 promises that need attention, one coloured square per chat, and a list of broken promises" src="docs/images/cases-light.png">
</picture>

## What it finds

| Verdict         | Meaning                                                   |
| --------------- | --------------------------------------------------------- |
| Broken          | The deadline passed and nothing was sent                  |
| Paid too little | Less money was sent than the bot promised                 |
| Paid too much   | More money was sent, for example the same refund twice    |
| Unclear         | The bot hinted at money, so a person should read it       |
| Still waiting   | Nothing is wrong yet, because the deadline has not passed |
| Kept            | The promise and the record match                          |
| No promise      | No promise was found in the chat                          |

Each result shows its proof: the exact sentence from the bot next to the shop's records.

![One case, with the chat on the left and the shop records on the right](docs/images/case-details.png)

## Run it

You need:

- [Node.js](https://nodejs.org) 22.12 or newer
- [Python](https://www.python.org/downloads/) 3.11 or newer
- [PostgreSQL](https://www.postgresql.org/download/) 14 or newer, running on your computer

**1. Install the packages**

```
npm install
```

**2. Create the settings file.** Copy `.env.example` to a new file named `.env`. In `.env`, replace `YOUR_PASSWORD` with your PostgreSQL password. If the password contains symbols such as `@` or `#`, write them [percent-encoded](https://developer.mozilla.org/en-US/docs/Glossary/Percent-encoding): `@` becomes `%40` and `#` becomes `%23`.

**3. Set up Python and the database**

```
npm run setup
```

**4. Start the app**

```
npm run dev
```

Open http://localhost:3000 and choose **Load 100 sample chats**.

## Choose who reads the chats

Change `AI_PROVIDER` in `.env`, restart the app, then choose **Check all again**.

| Setting  | Cost               | Where chats go        | You also set     |
| -------- | ------------------ | --------------------- | ---------------- |
| `rules`  | Free               | Stay on your computer | Nothing          |
| `ollama` | Free               | Stay on your computer | `OLLAMA_MODEL`   |
| `gemini` | Free up to a limit | Sent to Google        | `GEMINI_API_KEY` |

If the AI does not answer, the app uses the rules for that chat and says so on the page.

The AI only reads. It never decides whether money is owed. Every quote and amount it returns must appear in the chat, or the result is marked Unclear. Normal code then compares the amounts and dates.

## How accurate is it?

Measured on the 100 sample chats:

|                      | `rules`        | `ollama` with `gemma3:4b`             |
| -------------------- | -------------- | ------------------------------------- |
| Read fully correctly | 76 of 100      | 90 of 100                             |
| Promises found       | 42 of 60       | 60 of 60                              |
| False alarms         | 0 of 40        | 8 of 40                               |
| Time                 | Under 1 second | 26 minutes on a laptop, without a GPU |

The rules miss indirect wording such as "you will not be out of pocket". The model finds it, but sometimes reports a promise that is not there, such as "I can't approve a $50 refund for this order." Run `npm run accuracy` to measure your own Ollama or Gemini model.

I wrote both the sample chats and the rules, so expect lower numbers on real chats.

## Use your own chats

Choose **Import a JSON file** on the Cases page. [`samples/import-example.json`](samples/import-example.json) shows the format. Money is in cents, so `6500` means $65.00. One file can hold up to 1,000 chats.

Refunds can come from the same file, or from a Stripe test account: set `PAYMENT_PROVIDER=stripe` and `STRIPE_SECRET_KEY`, and give each chat a `paymentId`. Live Stripe keys are refused.

## How it is built

```mermaid
flowchart LR
  web[Dashboard<br>Next.js] --> api[API<br>Nest.js]
  api --> db[(PostgreSQL<br>data and job queue)]
  api --> reader[Reader<br>FastAPI]
  reader --> ai[Rules, Ollama<br>or Gemini]
  api --> checker[Checker<br>TypeScript]
  api --> pay[Imported records<br>or Stripe]
```

| Folder             | What it does                                      | Built with                               |
| ------------------ | ------------------------------------------------- | ---------------------------------------- |
| `apps/web`         | The dashboard                                     | Next.js, React, TypeScript, Tailwind CSS |
| `apps/api`         | Imports chats, runs the job queue, stores results | Nest.js, TypeScript, PostgreSQL, pg-boss |
| `apps/reader`      | Finds the promise in a chat                       | Python, FastAPI, Pydantic                |
| `packages/checker` | Decides if the promise was kept                   | TypeScript with no other packages        |
| `samples`          | 100 invented chats with the correct answers       | JSON                                     |

[How it works](docs/how-it-works.md) follows one chat through the code. [Decisions](docs/decisions.md) explains why it is built this way.

## Tests

| Command            | What it runs                                                    |
| ------------------ | --------------------------------------------------------------- |
| `npm test`         | Checker, reader and API tests, using a separate test database   |
| `npm run test:e2e` | Browser tests. First run `npx playwright install chromium` once |
| `npm run lint`     | Code style and types                                            |
| `npm run accuracy` | How many sample chats your chosen reader gets right             |

The browser tests load the sample chats into your normal database. They do not delete chats you imported.

## Limits of version 1

- There is no login. The API accepts connections only from your own computer, so do not put it on a public server.
- Only US dollars and English chats are supported.
- Only the first clear promise in a chat is checked.
- When the bot names no amount, as in "a full refund", any refund counts as kept.
- The Ollama, Gemini and Stripe connections are tested against stand-in servers, not in automated tests against the real services.

## License

[MIT](LICENSE). Made by [Muhammad ZulqarNain](https://zulqarnain-dev.netlify.app).
