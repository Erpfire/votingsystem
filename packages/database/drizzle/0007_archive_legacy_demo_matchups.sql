UPDATE "comparisons" SET "status" = 'ARCHIVED', "updated_at" = now()
WHERE "id" IN (
  '6ac6fe4b-7d5b-40ad-8c1d-0ecc2cfaf341',
  'cb4a65a7-0102-44bf-99dd-9b97c17b5531',
  'c0ba493b-5c06-44be-9cf0-cc37ca5ac500'
) AND "status" <> 'ARCHIVED';
--> statement-breakpoint
UPDATE "categories" SET "status" = 'ARCHIVED', "updated_at" = now()
WHERE "id" IN ('5f2bb1bd-038a-416f-b73a-0031af6e6ae1', '9aedb7ff-ff89-4f16-94c7-eef81dd1c1f5')
  AND "status" <> 'ARCHIVED';
