alter table ledger add column frozen boolean not null default false;

create view balance_discrepancy as
select a.ledger_id, a.id
from account a left join posting p on p.account_id=a.id and p.ledger_id=a.ledger_id
group by a.id
having a.balance_minor <> a.opening_minor::numeric + coalesce(sum(p.amount_minor),0);

create table job_health (
    job text primary key,
    finished_at timestamptz not null default now(),
    status text not null check (status in ('OK','ERROR','MISMATCH'))
);
