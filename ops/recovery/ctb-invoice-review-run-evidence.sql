with raws as (
  select rr.id raw_id, rr.ingestion_run_id run_id, rr.fetcher_identity, rr.payload_sha256,
         rr.payload_bytes = first_value(rr.payload_bytes) over (
           partition by rr.fetcher_identity, rr.payload_sha256 order by rr.fetched_at, rr.id) same_bytes
  from raw_record rr
  join ingestion_run r on r.id = rr.ingestion_run_id and r.connector_name = 'ctb-invoices'
),
runs as (
  select r.id, r.status, r.started_at, r.completed_at, w.raw_id, w.fetcher_identity, w.payload_sha256, w.same_bytes,
         exists (select 1 from ingestion_failure f where f.ingestion_run_id = r.id and not f.note) has_failure,
         exists (select 1 from ingestion_stage g where g.ingestion_run_id = r.id
                 and g.stage = 'CANONICALIZED' and g.outcome = 'SUCCESS')
           and not exists (select 1 from ingestion_stage g
                           where g.ingestion_run_id = r.id and g.outcome = 'FAILED') strict_ok,
         exists (select 1 from canonical_invoice ci where ci.raw_record_id = w.raw_id) published
  from ingestion_run r join raws w on w.run_id = r.id
  where (select count(*) from raw_record x where x.ingestion_run_id = r.id) = 1
),
failed as (
  select * from runs
  where status in ('FAILED','PARTIAL') and has_failure and same_bytes
    and not exists (select 1 from ingestion_incident_resolution z where z.failed_run_id = runs.id)
)
select f.id failed_run_id, f.status, f.started_at, left(f.payload_sha256, 8) sha8, f.raw_id failed_raw_id,
       (select s.id from runs s where s.payload_sha256 = f.payload_sha256 and s.fetcher_identity = f.fetcher_identity
          and s.same_bytes and s.started_at > f.started_at and s.completed_at is not null
          and s.status in ('SUCCESS','PARTIAL') and not s.has_failure and s.strict_ok
        order by s.started_at limit 1) strict_recovery_run_id,
       sb.id same_bytes_run_id, sb.raw_id same_bytes_raw_id,
       (select string_agg(distinct n.failure_type, ',') from ingestion_failure n
         where n.ingestion_run_id = sb.id and n.failure_type like '%WITHHELD') held_notes
from failed f
left join lateral (
  select s.id, s.raw_id from runs s
  where s.payload_sha256 = f.payload_sha256 and s.fetcher_identity = f.fetcher_identity
    and s.same_bytes and s.started_at > f.started_at and s.completed_at is not null
    and s.status in ('SUCCESS','PARTIAL') and not s.has_failure and (s.strict_ok or s.published)
  order by s.started_at limit 1
) sb on true
order by f.started_at;
