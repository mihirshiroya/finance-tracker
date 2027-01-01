create table reminder_preference (
    user_id uuid primary key references app_user(id) on delete cascade,
    enabled boolean not null,
    days_before integer not null check (days_before between 0 and 30)
);

-- Keep ownership consistent even for a write outside the API. The single-column
-- foreign key and unique transaction_id already enforce one-to-one linking.
alter table ledger_transaction add unique (ledger_id,id);
alter table occurrence add foreign key (ledger_id, transaction_id) references ledger_transaction(ledger_id,id);

-- A normal transaction deletion and an undo both restore the bill in the same
-- database transaction. Any rollback also restores the original link.
create function reopen_bill() returns trigger language plpgsql as $$
begin
    update occurrence set state='OPEN', transaction_id=null, created_payment=false,
        dismissed=false, snooze_until=null, version=version+1
    where ledger_id=old.ledger_id and transaction_id=old.id;
    return old;
end;
$$;
create trigger reopen_linked_bill before delete on ledger_transaction
    for each row execute function reopen_bill();
