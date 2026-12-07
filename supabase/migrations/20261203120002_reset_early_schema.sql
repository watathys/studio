-- 0001 created early placeholder versions of `styles` and `credit_ledger`
-- (plus a balance view). The real schema in the later migrations replaces them.
-- `if exists` keeps this safe whether or not 0001 was applied with data.
-- `waitlist` from 0001 is kept as is.
drop view  if exists public.credit_balances;
drop table if exists public.credit_ledger;
drop table if exists public.styles;
