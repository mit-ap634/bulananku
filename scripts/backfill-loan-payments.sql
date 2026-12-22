-- backfill-loan-payments.sql
-- Generates a single LoanPaymentHistory record for every LUNAS loan
-- that does NOT already have any payment history.
-- amount = totalAmount (full settlement record)

INSERT INTO LoanPaymentHistory (id, loanId, installmentNumber, amount, periodMonthYear, paidAt, note)
SELECT
  lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) AS id,
  il.id                          AS loanId,
  1                              AS installmentNumber,
  il.totalAmount                 AS amount,
  NULL                           AS periodMonthYear,
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now') AS paidAt,
  'Backfill: lunas (no payment history)'  AS note
FROM InternalLoan il
WHERE il.status = 'LUNAS'
  AND NOT EXISTS (
    SELECT 1 FROM LoanPaymentHistory lph WHERE lph.loanId = il.id
  );

-- Verify: show what was inserted
SELECT
  il.itemName,
  il.sourceName,
  il.totalAmount,
  il.status,
  COUNT(lph.id) AS payment_count,
  SUM(lph.amount) AS total_paid
FROM InternalLoan il
LEFT JOIN LoanPaymentHistory lph ON lph.loanId = il.id
GROUP BY il.id
ORDER BY il.status, il.itemName;
