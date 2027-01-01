alter table account add unique (ledger_id, id);

create table schedule (
    id uuid primary key default gen_random_uuid(),
    ledger_id uuid not null references ledger,
    account_id uuid not null,
    category_id uuid not null,
    name varchar(100) not null,
    amount_minor bigint not null check (amount_minor <> 0),
    anchor date not null,
    frequency text not null check (frequency in ('ONCE','WEEKLY','FORTNIGHTLY','MONTHLY','YEARLY')),
    tentative boolean not null check (not tentative or amount_minor > 0),
    paused boolean not null default false,
    generated_through date,
    version bigint not null default 0,
    unique (ledger_id, id),
    foreign key (ledger_id, account_id) references account(ledger_id,id),
    foreign key (ledger_id, category_id) references category(ledger_id,id)
);

create table occurrence (
    id uuid primary key default gen_random_uuid(),
    ledger_id uuid not null,
    schedule_id uuid not null,
    account_id uuid not null,
    category_id uuid not null,
    name varchar(100) not null,
    amount_minor bigint not null check (amount_minor <> 0),
    original_date date not null,
    due_date date not null,
    tentative boolean not null check (not tentative or amount_minor > 0),
    state text not null default 'OPEN' check (state in ('OPEN','SKIPPED','PAID','PAUSED')),
    adjusted boolean not null default false,
    dismissed boolean not null default false,
    created_payment boolean not null default false,
    snooze_until date,
    version bigint not null default 0,
    transaction_id uuid unique references ledger_transaction,
    check ((state='PAID') = (transaction_id is not null)),
    unique (schedule_id,original_date),
    foreign key (ledger_id,schedule_id) references schedule(ledger_id,id),
    foreign key (ledger_id,account_id) references account(ledger_id,id),
    foreign key (ledger_id,category_id) references category(ledger_id,id)
);
create index occurrence_due on occurrence(ledger_id,due_date);
