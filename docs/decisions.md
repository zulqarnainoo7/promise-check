# Decisions

The main choices in this project, and what each one costs.

## The AI reads, normal code decides

A language model understands "you will not be out of pocket" better than any list of words. But it can also invent an amount. So the model only finds the sentence, and `judge.ts` does the comparison.

**Cost:** promises that need judgement, such as "I will make it right", end up as Unclear for a person to read.

## Python for reading, TypeScript for the rest

The reader is a separate FastAPI service. It has one job and one endpoint, so another project could use it without the dashboard.

**Cost:** you must install two languages, and there is one more program to start. For a project this small, one language would also work.

## PostgreSQL as the queue

Redis is the usual choice for job queues. Here pg-boss keeps jobs in the database the app already needs, so there is nothing more to install.

**Cost:** it handles fewer jobs per second than Redis. The slow part here is the AI, so this does not matter.

## Plain SQL instead of an ORM

There are three tables and about ten queries. Writing them in SQL keeps them easy to read and to try in any database tool.

**Cost:** TypeScript cannot check the queries. The API tests run against a real PostgreSQL database for this reason.

## No login

The app is meant for one person on one computer. The API listens only on `127.0.0.1` and refuses requests from other websites.

**Cost:** it cannot be put on a public server without adding accounts first.

## Rules as the default reader

Anyone can download the project and see it work without a key, a model or an account.

**Cost:** the first impression is the weakest reader. The page and the README both say what the rules miss.

## The rules were not tuned to the samples

The rules get 76 of the 100 samples right. Adding the missed phrases would raise that number without making the rules better on real chats.

## Vitest instead of Jest

Nest.js 12 uses modern JavaScript modules. Vitest supports them directly, while Jest needs extra setup.
