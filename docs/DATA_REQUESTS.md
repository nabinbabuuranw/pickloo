# Data requests (owner runbook)

Answer within 7 working days (privacy page promise). Record the request and
its completion in `audit_logs` (action `data_request`).

## (a) List everything held for a phone or email
```sql
SELECT id, created_at, customer_name, phone, email, district, total_paisa, status, clerk_user_id
FROM orders WHERE phone = '+97798XXXXXXXX' OR lower(email) = lower('person@example.com')
ORDER BY created_at;
SELECT id, subject, status, created_at FROM support_tickets
WHERE phone = '+97798XXXXXXXX' OR lower(email) = lower('person@example.com');
```

## (b) Export as text
Run (a), plus order_items for those order ids, and send the customer a plain
summary (order IDs, dates, items, totals, status). Never send claim-code
hashes, other customers' rows, or internal notes.

## (c) Close an account
1. Delete the Clerk user in the Clerk dashboard (sign-in gone).
2. Anonymise order rows, keep money trail:
```sql
UPDATE orders SET clerk_user_id = NULL, claimed_at = NULL, claimed_via = NULL,
  customer_name = 'deleted customer', phone = '', email = '',
  address = '', locality = '', instructions = ''
WHERE clerk_user_id = '<clerk_user_id>';
DELETE FROM order_claim_codes WHERE order_id IN
  (SELECT id FROM orders WHERE customer_name = 'deleted customer');
```
Keep id, items, amounts and dates for the finance record.
3. Audit: `INSERT INTO audit_logs (actor, action, detail, entity, entity_id)
   VALUES ('owner', 'data_request', 'account closed + anonymised', 'account', '<clerk_user_id>');`
