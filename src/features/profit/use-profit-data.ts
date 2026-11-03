import { isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { orders, overheadMonths } from '@/db/schema';
import type { MonthKey } from '@/domain/month';
import type { ProfitOrder } from '@/domain/profit';

export interface ProfitData {
  /** false until both live queries have delivered their first result */
  loaded: boolean;
  orders: ProfitOrder[];
  /** months whose overhead is closed (their shares are frozen) */
  closedMonths: ReadonlySet<MonthKey>;
}

/** What the profit report needs, kept live: the stored figures of every order and the closed months. */
export function useProfitData(): ProfitData {
  const orderRows = useLiveQuery(
    db
      .select({
        id: orders.id,
        clientName: orders.clientName,
        status: orders.status,
        dueAt: orders.dueAt,
        price: orders.price,
        directCost: orders.directCost,
        overheadShare: orders.overheadShare,
      })
      .from(orders),
  );
  const closedRows = useLiveQuery(
    db.select({ month: overheadMonths.month }).from(overheadMonths).where(isNotNull(overheadMonths.closedAt)),
  );

  return useMemo(
    () => ({
      loaded: Boolean(orderRows.updatedAt && closedRows.updatedAt),
      orders: orderRows.data,
      closedMonths: new Set(closedRows.data.map((row) => row.month)),
    }),
    [orderRows, closedRows],
  );
}
