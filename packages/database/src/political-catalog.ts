import { sql, type AnyColumn } from 'drizzle-orm'

export const politicsCategoryId = 'c141a52b-c673-426b-a539-c12c42541eaf'

export function inPublishedPolitics(category: AnyColumn) {
  return sql`${category} in (
    with recursive political_categories(id) as (
      select id from categories where id = ${politicsCategoryId}::uuid and status = 'PUBLISHED'
      union
      select child.id from categories child join political_categories parent on child.parent_id = parent.id
      where child.status = 'PUBLISHED'
    )
    select id from political_categories
  )`
}
