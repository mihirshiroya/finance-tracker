create table import_batch (
    id uuid primary key default gen_random_uuid(),
    ledger_id uuid not null references ledger on delete cascade,
    created_at timestamptz not null default now(),
    undone boolean not null default false,
    unique (ledger_id, id)
);
create table import_item (
    ledger_id uuid not null,
    batch_id uuid not null,
    transaction_id uuid primary key,
    source_hash bytea not null,
    unique (ledger_id, source_hash),
    foreign key (ledger_id,batch_id) references import_batch(ledger_id,id) on delete cascade,
    foreign key (ledger_id,transaction_id) references ledger_transaction(ledger_id,id) on delete cascade
);
