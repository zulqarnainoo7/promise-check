# Sample chats

`chats.json` holds 100 invented support chats. No real customer or shop is included.

- `messages` and `records` are the input
- `label` is what a careful person would find in the chat
- `expectedVerdict` is the correct result
- `daysAgo` and `daysAfterChat` are used instead of fixed dates, so "Still waiting" cases stay valid

The person who wrote these chats also wrote the rules in `apps/reader/reader/rules.py`. Results on real chats will be lower.

`import-example.json` shows the format for your own chats.
