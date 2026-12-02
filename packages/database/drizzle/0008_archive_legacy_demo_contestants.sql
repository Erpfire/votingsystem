UPDATE "contestants" SET "status" = 'ARCHIVED', "updated_at" = now()
WHERE "id" IN (
  '92e59d77-8bdf-4345-afaa-b64bc5aede18',
  '47591819-11d6-4bec-86b9-82d5abece023',
  '141e32cd-548a-48fc-a0dc-17c4ba67d241',
  'ead3bc4c-a50b-4b64-802e-5de6c087057b',
  '1dc516f2-375a-4baf-a753-4e003f73ce3f',
  '6d9e6ab5-f53c-4fd8-9c66-1b873a532137'
) AND "status" <> 'ARCHIVED';
