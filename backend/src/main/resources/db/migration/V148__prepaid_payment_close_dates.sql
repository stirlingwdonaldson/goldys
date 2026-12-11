create index if not exists idx_canonical_payment_prepaid_current
    on canonical_payment (sale_number)
    where superseded_at is null
      and (lower(btrim(payment_type_name)) like 'prepaid%'
           or lower(payment_type_name) like '%deposit%');
