import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from './db/index.ts';

export interface ClientMembership {
  id: string;
  name: string;
  slug: string;
  role: string;
}

/** The client companies a person belongs to, by name. */
export async function listClientsForUser(userId: string): Promise<ClientMembership[]> {
  const { member, organization } = schema;
  return getDb()
    .select({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      role: member.role,
    })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .where(eq(member.userId, userId))
    .orderBy(asc(organization.name));
}
