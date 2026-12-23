-- DRAFT - DO NOT APPLY
-- ===================================================================
-- Calls (Bar, 2026-12-23). Independent of 0071 to 0074; it touches reports only. Spec: docs/COMPOSE.md, "Call".
-- ===================================================================
--
-- A Call is a fourth thing a creator can publish: a stock, a direction
-- (long, short or hold, the existing `reports.stance`) and a timeframe. It is
-- stored as a short post (type 'short_post', its optional one-line reason in
-- `summary`) with a timeframe, so nothing that reads short posts breaks and
-- the retired 'call' enum value and its constraint stay as they are.
--
-- Only the call itself comes back. Nothing grades, scores or resolves it:
-- that mechanism is for later and is not built here.
--
-- Until this is applied Compose does not offer Call: it checks for the
-- column and hides the type while it is missing.

alter table reports
  add column if not exists call_timeframe text;

alter table reports drop constraint if exists reports_call_timeframe_values;
alter table reports
  add constraint reports_call_timeframe_values
  check (call_timeframe is null or call_timeframe in ('1w', '1m', '3m', '6m', '1y'));

-- A call names its stock and its direction.
alter table reports drop constraint if exists reports_call_needs_stance;
alter table reports
  add constraint reports_call_needs_stance
  check (call_timeframe is null or (ticker is not null and stance is not null) or status = 'draft');

comment on column reports.call_timeframe is
  'Set on a Call: how long the creator gives it (1w, 1m, 3m, 6m, 1y). Frozen once published, like the stance.';

-- Frozen once published, like the ticker and the stance.
create or replace function reports_call_timeframe_frozen() returns trigger
language plpgsql as $$
begin
  if old.locked_at is not null and new.call_timeframe is distinct from old.call_timeframe then
    raise exception 'reports: a published call''s timeframe cannot change';
  end if;
  return new;
end;
$$;

drop trigger if exists reports_call_timeframe_frozen_trg on reports;
create trigger reports_call_timeframe_frozen_trg
  before update of call_timeframe on reports
  for each row execute function reports_call_timeframe_frozen();
