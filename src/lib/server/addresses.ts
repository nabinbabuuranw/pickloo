import { randomUUID } from "node:crypto";
import { query, withTransaction } from "./db";
import type { RealAddress } from "@/lib/orders-shared";

/* eslint-disable @typescript-eslint/no-explicit-any */
function rowToAddress(r: any): RealAddress {
  return {
    id: r.id, label: r.label, province: r.province, district: r.district,
    municipality: r.municipality, ward: r.ward, city: r.city,
    locality: r.locality, address: r.address, isDefault: r.is_default,
  };
}

export interface AddressInput {
  label: string; province: string; district: string; municipality: string;
  ward?: string; locality: string; address: string; isDefault?: boolean;
}

export async function listAddresses(userId: string): Promise<RealAddress[]> {
  const rows = await query(
    "SELECT * FROM addresses WHERE clerk_user_id = $1 ORDER BY is_default DESC, created_at",
    [userId],
  );
  return rows.map(rowToAddress);
}

export async function createAddress(userId: string, input: AddressInput): Promise<RealAddress> {
  const id = `addr-${randomUUID()}`;
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT COUNT(*)::int AS n FROM addresses WHERE clerk_user_id = $1", [userId]);
    const makeDefault = input.isDefault || rows[0].n === 0;
    if (makeDefault)
      await client.query(
        "UPDATE addresses SET is_default = false WHERE clerk_user_id = $1", [userId]);
    await client.query(
      `INSERT INTO addresses (id, clerk_user_id, label, province, district, municipality,
         ward, city, locality, address, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, userId, input.label, input.province, input.district, input.municipality,
       input.ward ?? "", input.municipality, input.locality, input.address, makeDefault],
    );
  });
  const [created] = (await listAddresses(userId)).filter((a) => a.id === id);
  return created;
}

export async function updateAddress(
  userId: string, id: string, input: AddressInput,
): Promise<RealAddress | null> {
  await withTransaction(async (client) => {
    if (input.isDefault)
      await client.query(
        "UPDATE addresses SET is_default = false WHERE clerk_user_id = $1", [userId]);
    await client.query(
      `UPDATE addresses SET label=$3, province=$4, district=$5, municipality=$6,
         ward=$7, city=$8, locality=$9, address=$10,
         is_default = CASE WHEN $11 THEN true ELSE is_default END
       WHERE id=$1 AND clerk_user_id=$2`,
      [id, userId, input.label, input.province, input.district, input.municipality,
       input.ward ?? "", input.municipality, input.locality, input.address,
       Boolean(input.isDefault)],
    );
  });
  const [updated] = (await listAddresses(userId)).filter((a) => a.id === id);
  return updated ?? null;
}

export async function deleteAddress(userId: string, id: string): Promise<boolean> {
  const rows = await query(
    "DELETE FROM addresses WHERE id = $1 AND clerk_user_id = $2 RETURNING id",
    [id, userId],
  );
  return rows.length > 0;
}
