CREATE TABLE legacy_import (
    user_id uuid PRIMARY KEY REFERENCES app_user,
    ledger_id uuid UNIQUE NOT NULL REFERENCES ledger,
    fingerprint bytea NOT NULL,
    confirmed_at timestamptz,
    FOREIGN KEY (user_id, ledger_id) REFERENCES membership(user_id,ledger_id)
);

CREATE TABLE legacy_id (
    kind text NOT NULL,
    old_id varchar(24) NOT NULL,
    new_id uuid NOT NULL,
    ledger_id uuid NOT NULL REFERENCES legacy_import(ledger_id),
    PRIMARY KEY(kind, old_id),
    UNIQUE(kind, new_id)
);

-- NULL category represents the overall cap. Imported spending is for
-- reconciliation only: actual spending always comes from category lines.
CREATE TABLE budget (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    ledger_id uuid NOT NULL REFERENCES ledger,
    month date NOT NULL CHECK (extract(day FROM month) = 1),
    category_id uuid,
    limit_minor bigint NOT NULL CHECK (limit_minor >= 0),
    legacy_spent_minor bigint CHECK (legacy_spent_minor >= 0),
    FOREIGN KEY(ledger_id, category_id) REFERENCES category(ledger_id, id),
    UNIQUE NULLS NOT DISTINCT (ledger_id, month, category_id)
);
