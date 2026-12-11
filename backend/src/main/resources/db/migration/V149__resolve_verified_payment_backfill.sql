insert into ingestion_payment_resolution
    (payload_sha256, original_raw_record_id, correction_raw_record_id)
select original.payload_sha256, original.id, published.id
from raw_record original
join raw_record published
  on published.id = 'f31f644b-4117-4320-9d6a-4f94f104b341'
 and published.payload_sha256 = original.payload_sha256
where original.id = '53b7b0ee-911a-4518-80aa-e9a020b2fc08'
  and original.payload_sha256 = '707ff5031198fd675591c37882008f9fa37c6798050e7488250ccde418897f19'
on conflict (payload_sha256) do nothing;
