alter table ledger add constraint ledger_currency unique (id, currency);

create table account (
    id uuid primary key default gen_random_uuid(),
    ledger_id uuid not null,
    alias varchar(100) not null check (length(trim(alias)) > 0),
    last_four varchar(4) check (last_four ~ '^[0-9]{4}$'),
    type text not null check (type in ('BANK','CASH','WALLET','CARD')),
    currency char(3) not null,
    opening_minor bigint not null,
    balance_minor bigint not null,
    version bigint not null default 0,
    foreign key (ledger_id, currency) references ledger(id, currency),
    unique (ledger_id, id, currency)
);

create table category (
    id uuid primary key default gen_random_uuid(),
    ledger_id uuid not null references ledger,
    name text not null,
    unique (ledger_id, id),
    unique (ledger_id, name)
);

create function seed_categories(target uuid) returns void language sql as $$
    insert into category(ledger_id, name)
    select target, name from unnest(array['Housing','Food','Transport','Utilities','Health',
        'Shopping','Entertainment','Education','Salary','Other']) as names(name);
$$;
select seed_categories(id) from ledger;

create function new_ledger_categories() returns trigger language plpgsql as $$
begin
    perform seed_categories(new.id);
    return new;
end;
$$;
create trigger ledger_categories after insert on ledger
    for each row execute function new_ledger_categories();

create table ledger_transaction (
    id uuid primary key default gen_random_uuid(),
    ledger_id uuid not null,
    currency char(3) not null,
    posted_on date not null,
    merchant varchar(160) not null,
    notes varchar(2000) not null,
    tags text[] not null,
    version bigint not null default 0,
    foreign key (ledger_id, currency) references ledger(id, currency),
    unique (ledger_id, id, currency)
);
create index transaction_date on ledger_transaction (ledger_id, posted_on desc, id);

create table posting (
    ledger_id uuid not null,
    transaction_id uuid not null,
    account_id uuid not null,
    currency char(3) not null,
    amount_minor bigint not null check (amount_minor <> 0),
    primary key (ledger_id, transaction_id, account_id),
    foreign key (ledger_id, transaction_id, currency) references ledger_transaction(ledger_id, id, currency) on delete cascade,
    foreign key (ledger_id, account_id, currency) references account(ledger_id, id, currency)
);
create index posting_by_account on posting(ledger_id, account_id);

create table category_line (
    ledger_id uuid not null,
    transaction_id uuid not null,
    category_id uuid not null,
    currency char(3) not null,
    amount_minor bigint not null check (amount_minor <> 0),
    primary key (ledger_id, transaction_id, category_id),
    foreign key (ledger_id, transaction_id, currency) references ledger_transaction(ledger_id, id, currency) on delete cascade,
    foreign key (ledger_id, category_id) references category(ledger_id, id)
);

create table idempotency_key (
    ledger_id uuid not null references ledger,
    user_id uuid not null references app_user,
    key varchar(128) not null,
    request_hash bytea not null,
    response jsonb not null,
    primary key (ledger_id, user_id, key)
);

create table audit_log (
    id bigint generated always as identity primary key,
    ledger_id uuid not null references ledger,
    user_id uuid not null references app_user,
    action text not null,
    record_id uuid not null,
    recorded_at timestamptz not null default now()
);
