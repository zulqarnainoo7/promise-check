CREATE TABLE chats (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id  text NOT NULL UNIQUE,
  order_number text NOT NULL,
  customer     text NOT NULL,
  payment_id   text,
  chatted_on   date NOT NULL,
  paid_cents   integer NOT NULL CHECK (paid_cents >= 0),
  messages     jsonb NOT NULL,
  is_sample    boolean NOT NULL DEFAULT false,
  state        text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'checked', 'failed')),
  problem      text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Only unfinished chats are ever looked up by state, so the index stays small.
CREATE INDEX chats_unfinished ON chats (state) WHERE state <> 'checked';

CREATE TABLE payment_records (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chat_id      uuid NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('refund', 'discount')),
  amount_cents integer CHECK (amount_cents > 0),
  code         text,
  recorded_on  date NOT NULL
);

CREATE INDEX payment_records_chat ON payment_records (chat_id);

CREATE TABLE cases (
  chat_id     uuid PRIMARY KEY REFERENCES chats (id) ON DELETE CASCADE,
  verdict     text NOT NULL CHECK (
    verdict IN ('broken', 'short', 'over', 'unclear', 'waiting', 'kept', 'no_promise')
  ),
  reason      text NOT NULL,
  promise     jsonb,
  unclear     boolean NOT NULL,
  records     jsonb NOT NULL,
  due_on      date,
  owed_cents  integer NOT NULL DEFAULT 0,
  over_cents  integer NOT NULL DEFAULT 0,
  read_by     text NOT NULL,
  used_backup boolean NOT NULL,
  note        text,
  handled_at  timestamptz,
  checked_at  timestamptz NOT NULL DEFAULT now()
);
