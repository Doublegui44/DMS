-- Year-end close (D-095): the loss account and the two result mapping keys, added to charts that
-- are already installed (a fresh database gets them from installDefaultChart).
INSERT INTO "account" ("code", "label", "class", "type", "postable", "requiresAnalytic", "isReceivable", "isPayable", "active")
SELECT '129000', 'Résultat de l''exercice (perte)', 1, 'EQUITY', true, false, false, false, true
WHERE EXISTS (SELECT 1 FROM "account" WHERE "code" = '120000')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "account_mapping" ("id", "key", "accountCode")
SELECT 'yearend_' || m.key, m.key, m.code
FROM (VALUES ('YEAR_RESULT_PROFIT', '120000'), ('YEAR_RESULT_LOSS', '129000')) AS m(key, code)
WHERE EXISTS (SELECT 1 FROM "account" WHERE "code" = m.code)
  AND NOT EXISTS (SELECT 1 FROM "account_mapping" a WHERE a."key" = m.key AND a."siteId" IS NULL AND a."brandId" IS NULL);
