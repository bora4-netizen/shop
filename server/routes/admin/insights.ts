import { Router } from 'express';
import { HttpError, asyncRoute, type AppRequest } from '../../http';
import { buildExcelReport, buildPdfReport, type ReportData } from '../../exports';
import { serializeCustomer, serializeOrder } from '../../serialize';

type Range = { from: string; to: string; fromTs: string; toTs: string };

function dateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getRange(query: Record<string, unknown>): Range {
  const today = dateString(new Date());
  const defaultFrom = dateString(new Date(Date.now() - 29 * 86400_000));
  const from = typeof query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : defaultFrom;
  const to = typeof query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : today;
  if (from > to) throw new HttpError(400, 'Start date must be before end date.');
  return { from, to, fromTs: `${from}T00:00:00.000Z`, toTs: `${to}T23:59:59.999Z` };
}

function previousRange(range: Range): Range {
  const days = Math.round((new Date(range.toTs).getTime() - new Date(range.fromTs).getTime()) / 86400_000) + 1;
  const to = dateString(new Date(new Date(range.fromTs).getTime() - 86400_000));
  const from = dateString(new Date(new Date(range.fromTs).getTime() - days * 86400_000));
  return { from, to, fromTs: `${from}T00:00:00.000Z`, toTs: `${to}T23:59:59.999Z` };
}

function fillDaily(rows: Record<string, any>[], range: Range): Record<string, any>[] {
  const map = new Map(rows.map((row) => [String(row.date), row]));
  const points: Record<string, any>[] = [];
  const cursor = new Date(range.fromTs);
  while (dateString(cursor) <= range.to) {
    const key = dateString(cursor);
    const row = map.get(key) as Record<string, any> | undefined;
    points.push({
      ...(row ?? {}),
      date: key,
      revenue: Number(row?.revenue ?? 0),
      orders: Number(row?.orders ?? 0),
      tax: Number(row?.tax ?? 0),
      discounts: Number(row?.discounts ?? 0),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return points;
}

type ReportType = 'revenue' | 'orders' | 'products' | 'customers' | 'inventory' | 'promotions';

const REPORT_TYPES: ReportType[] = ['revenue', 'orders', 'products', 'customers', 'inventory', 'promotions'];

function resolveReportType(raw: unknown): ReportType {
  const value = String(raw ?? 'revenue');
  const type = (value === 'sales' ? 'revenue' : value) as ReportType;
  if (!REPORT_TYPES.includes(type)) throw new HttpError(400, 'Unknown report type.');
  return type;
}

function buildReport(db: AppRequest['db'], type: ReportType, range: Range): ReportData {
  const period = `${range.from} to ${range.to}`;
  if (type === 'revenue') {
    const rows = db.prepare(`
      SELECT date(created_at) AS date, COUNT(*) AS orders, SUM(tax) AS tax,
        SUM(discount) AS discounts, SUM(total) AS revenue
      FROM orders WHERE status <> 'Cancelled' AND created_at BETWEEN ? AND ? GROUP BY date(created_at) ORDER BY date
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const filled = fillDaily(rows, range);
    return {
      title: 'Revenue Report',
      subtitle: `Roast & Ritual · ${period}`,
      columns: [
        { key: 'date', label: 'Date', width: 16 },
        { key: 'orders', label: 'Orders', width: 12 },
        { key: 'tax', label: 'Tax', width: 14 },
        { key: 'discounts', label: 'Discounts', width: 14 },
        { key: 'revenue', label: 'Revenue', width: 16 },
      ],
      rows: filled,
      summary: [
        { label: 'Revenue', value: `$${filled.reduce((sum, row) => sum + row.revenue, 0).toFixed(2)}` },
        { label: 'Orders', value: String(filled.reduce((sum, row) => sum + row.orders, 0)) },
        { label: 'Period', value: period },
      ],
    };
  }
  if (type === 'orders') {
    const rows = db.prepare(`
      SELECT o.code, o.customer_name, o.status, o.order_type, p.status AS payment, o.total, o.created_at
      FROM orders o LEFT JOIN payments p ON p.order_id = o.id
      WHERE o.created_at BETWEEN ? AND ? ORDER BY o.created_at DESC
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    return {
      title: 'Orders Report',
      subtitle: `Roast & Ritual · ${period}`,
      columns: [
        { key: 'code', label: 'Order', width: 14 },
        { key: 'created_at', label: 'Placed', width: 24 },
        { key: 'customer_name', label: 'Customer', width: 24 },
        { key: 'status', label: 'Status', width: 20 },
        { key: 'payment', label: 'Payment', width: 14 },
        { key: 'total', label: 'Total', width: 14 },
      ],
      rows,
      summary: [
        { label: 'Orders', value: String(rows.length) },
        { label: 'Order value', value: `$${rows.reduce((sum, row) => sum + Number(row.total), 0).toFixed(2)}` },
        { label: 'Period', value: period },
      ],
    };
  }
  if (type === 'products') {
    const rows = db.prepare(`
      SELECT p.name, c.name AS category, COUNT(oi.id) AS units, SUM(oi.line_total) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id LEFT JOIN categories c ON c.id = p.category_id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ?
      GROUP BY COALESCE(p.id, oi.product_id) ORDER BY units DESC
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    return {
      title: 'Product Performance Report',
      subtitle: `Roast & Ritual · ${period}`,
      columns: [
        { key: 'name', label: 'Product', width: 30 },
        { key: 'category', label: 'Category', width: 20 },
        { key: 'units', label: 'Units sold', width: 14 },
        { key: 'revenue', label: 'Revenue', width: 16 },
      ],
      rows,
      summary: [
        { label: 'Units sold', value: String(rows.reduce((sum, row) => sum + Number(row.units), 0)) },
        { label: 'Revenue', value: `$${rows.reduce((sum, row) => sum + Number(row.revenue), 0).toFixed(2)}` },
        { label: 'Period', value: period },
      ],
    };
  }
  if (type === 'customers') {
    const rows = db.prepare(`
      SELECT c.name, c.email, c.phone, c.created_at,
        COUNT(o.id) AS orders, COALESCE(SUM(o.total), 0) AS spend, MAX(o.created_at) AS last_order
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.id AND o.status <> 'Cancelled'
        AND o.created_at BETWEEN ? AND ?
      WHERE c.created_at BETWEEN ? AND ?
      GROUP BY c.id ORDER BY spend DESC
    `).all(range.fromTs, range.toTs, range.fromTs, range.toTs) as Record<string, any>[];
    return {
      title: 'Customers Report',
      subtitle: `Roast & Ritual · ${period}`,
      columns: [
        { key: 'name', label: 'Customer', width: 24 },
        { key: 'email', label: 'Email', width: 28 },
        { key: 'phone', label: 'Phone', width: 18 },
        { key: 'orders', label: 'Orders', width: 12 },
        { key: 'spend', label: 'Spend', width: 14 },
        { key: 'last_order', label: 'Last order', width: 24 },
      ],
      rows,
      summary: [
        { label: 'Customers', value: String(rows.length) },
        { label: 'Spend', value: `$${rows.reduce((sum, row) => sum + Number(row.spend), 0).toFixed(2)}` },
        { label: 'Period', value: period },
      ],
    };
  }
  if (type === 'promotions') {
    const rows = db.prepare(`
      SELECT pc.code, pc.type, pc.value, pc.min_order_amount, pc.label,
        COUNT(o.id) AS redemptions, COALESCE(SUM(o.total), 0) AS revenue,
        pc.used_count, pc.active, pc.expires_at
      FROM promo_codes pc
      LEFT JOIN orders o ON o.promo_id = pc.id AND o.status <> 'Cancelled'
        AND o.created_at BETWEEN ? AND ?
      GROUP BY pc.id ORDER BY redemptions DESC, pc.code
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const formatted = rows.map((row) => ({
      ...row,
      active: row.active ? 'Yes' : 'No',
    }));
    return {
      title: 'Promotions Report',
      subtitle: `Roast & Ritual · ${period}`,
      columns: [
        { key: 'code', label: 'Code', width: 16 },
        { key: 'type', label: 'Type', width: 12 },
        { key: 'value', label: 'Value', width: 10 },
        { key: 'min_order_amount', label: 'Min order', width: 14 },
        { key: 'redemptions', label: 'Redemptions', width: 16 },
        { key: 'revenue', label: 'Revenue', width: 14 },
        { key: 'used_count', label: 'Used total', width: 14 },
        { key: 'active', label: 'Active', width: 10 },
      ],
      rows: formatted,
      summary: [
        { label: 'Promotions', value: String(rows.length) },
        { label: 'Redemptions', value: String(rows.reduce((sum, row) => sum + Number(row.redemptions), 0)) },
        { label: 'Period', value: period },
      ],
    };
  }
  if (type === 'inventory') {
    const rows = db.prepare(`
      SELECT p.name, c.name AS category, p.stock_qty, p.low_stock_threshold, p.is_available,
        COUNT(a.id) AS adjustments
      FROM products p JOIN categories c ON c.id = p.category_id
      LEFT JOIN inventory_adjustments a ON a.product_id = p.id AND a.created_at BETWEEN ? AND ?
      GROUP BY p.id ORDER BY p.stock_qty ASC
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    return {
      title: 'Inventory Report',
      subtitle: `Roast & Ritual · ${period}`,
      columns: [
        { key: 'name', label: 'Product', width: 30 },
        { key: 'category', label: 'Category', width: 20 },
        { key: 'stock_qty', label: 'In stock', width: 12 },
        { key: 'low_stock_threshold', label: 'Threshold', width: 14 },
        { key: 'adjustments', label: 'Adjustments', width: 15 },
        { key: 'is_available', label: 'Available', width: 12 },
      ],
      rows: rows.map((row) => ({ ...row, is_available: row.is_available ? 'Yes' : 'No' })),
      summary: [
        { label: 'Products', value: String(rows.length) },
        { label: 'Low / out', value: String(rows.filter((row) => row.stock_qty <= row.low_stock_threshold).length) },
        { label: 'Period', value: period },
      ],
    };
  }
  throw new HttpError(400, 'Unknown report type.');
}

function buildRevenueSeries(db: AppRequest['db'], range: Range, group: string): Record<string, any>[] {
  if (group === 'day') {
    const rows = db.prepare(`
      SELECT date(created_at) AS date, COUNT(*) AS orders, SUM(tax) AS tax,
        SUM(discount) AS discounts, SUM(total) AS revenue
      FROM orders WHERE status <> 'Cancelled' AND created_at BETWEEN ? AND ? GROUP BY date(created_at)
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    return fillDaily(rows, range).map((point) => ({ ...point, label: point.date }));
  }
  const format = group === 'week' ? '%Y-W%W' : group === 'month' ? '%Y-%m' : '%Y';
  const rows = db.prepare(`
    SELECT strftime(?, created_at) AS period, COUNT(*) AS orders, COALESCE(SUM(tax), 0) AS tax,
      COALESCE(SUM(discount), 0) AS discounts, COALESCE(SUM(total), 0) AS revenue
    FROM orders WHERE status <> 'Cancelled' AND created_at BETWEEN ? AND ? GROUP BY period ORDER BY period
  `).all(format, range.fromTs, range.toTs) as Record<string, any>[];
  return rows.map((row) => ({
    date: row.period,
    label: row.period,
    period: row.period,
    revenue: Number(row.revenue),
    orders: Number(row.orders),
    tax: Number(row.tax),
    discounts: Number(row.discounts),
  }));
}

export function adminInsightsRouter(): Router {
  const router = Router();

  const dashboardHandler = asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const range = getRange(req.query as Record<string, unknown>);
    const group = ['day', 'week', 'month', 'year'].includes(String(req.query.group)) ? String(req.query.group) : 'day';
    const today = dateString(new Date());
    const scalars = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN status <> 'Cancelled' THEN total ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN status <> 'Cancelled' THEN 1 ELSE 0 END), 0) AS valid_orders,
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END), 0) AS completed_orders,
        COALESCE(SUM(CASE WHEN date(created_at) = ? AND status <> 'Cancelled' THEN total ELSE 0 END), 0) AS today_revenue,
        COALESCE(SUM(CASE WHEN date(created_at) = ? AND status <> 'Cancelled' THEN 1 ELSE 0 END), 0) AS today_orders
      FROM orders WHERE created_at BETWEEN ? AND ?
    `).get(today, today, range.fromTs, range.toTs) as Record<string, any>;
    const activeOrders = (db.prepare(`
      SELECT COUNT(*) AS count FROM orders
      WHERE status IN ('New Order', 'Confirmed', 'Preparing', 'Ready for Pickup')
    `).get() as { count: number }).count;
    const productCount = (db.prepare('SELECT COUNT(*) AS count FROM products').get() as { count: number }).count;
    const lowStockCount = (db.prepare('SELECT COUNT(*) AS count FROM products WHERE stock_qty <= low_stock_threshold').get() as { count: number }).count;
    const revenueSeries = buildRevenueSeries(db, range, group);
    const recentOrders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 8').all() as Record<string, any>[];
    const bestSellers = db.prepare(`
      SELECT COALESCE(p.name, oi.name) AS name, SUM(oi.quantity) AS units, SUM(oi.line_total) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ?
      GROUP BY COALESCE(p.id, oi.product_id) ORDER BY units DESC LIMIT 10
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const categorySales = db.prepare(`
      SELECT COALESCE(c.name, 'Uncategorized') AS name, SUM(oi.line_total) AS revenue, SUM(oi.quantity) AS units
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id LEFT JOIN categories c ON c.id = p.category_id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ?
      GROUP BY COALESCE(c.id, 'uncategorized') ORDER BY revenue DESC
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const paymentMix = db.prepare(`
      SELECT p.method AS name, COUNT(*) AS orders, SUM(o.total) AS revenue
      FROM orders o JOIN payments p ON p.order_id = o.id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ?
      GROUP BY p.method ORDER BY revenue DESC
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const lowStock = db.prepare(`
      SELECT id, name, image, stock_qty, low_stock_threshold FROM products
      WHERE stock_qty <= low_stock_threshold ORDER BY stock_qty ASC LIMIT 8
    `).all() as Record<string, any>[];
    const recentCustomers = db.prepare('SELECT * FROM customers ORDER BY created_at DESC LIMIT 5').all() as Record<string, any>[];

    const totalRevenue = Number(scalars.total_revenue);
    const validOrders = Number(scalars.valid_orders);
    const bestSellerRows = bestSellers.map((row) => ({
      name: row.name,
      units: Number(row.units),
      revenue: Number(row.revenue),
    }));

    res.json({
      range,
      group,
      kpis: {
        totalRevenue,
        todayRevenue: Number(scalars.today_revenue),
        todayOrders: Number(scalars.today_orders),
        totalOrders: validOrders,
        allOrders: Number(scalars.total_orders),
        ordersCount: validOrders,
        completedOrders: Number(scalars.completed_orders),
        averageOrderValue: validOrders ? totalRevenue / validOrders : 0,
        activeOrders: Number(activeOrders),
        lowStockCount,
        totalProducts: productCount,
      },
      revenueSeries,
      series: revenueSeries,
      recentOrders: recentOrders.map((row) => serializeOrder(db, row)),
      bestSellers: bestSellerRows,
      topProducts: bestSellerRows,
      categorySales: categorySales.map((row) => ({ name: row.name, revenue: Number(row.revenue), units: Number(row.units) })),
      paymentMix: paymentMix.map((row) => ({ name: row.name, revenue: Number(row.revenue), orders: Number(row.orders) })),
      lowStock: lowStock.map((row) => ({
        id: row.id,
        name: row.name,
        image: row.image,
        stockQty: row.stock_qty,
        threshold: row.low_stock_threshold,
      })),
      recentCustomers: recentCustomers.map((row) => serializeCustomer(db, row)),
    });
  });

  router.get('/overview', dashboardHandler);
  router.get('/dashboard', dashboardHandler);

  router.get('/analytics', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const range = getRange(req.query as Record<string, unknown>);
    const group = ['day', 'week', 'month', 'year'].includes(String(req.query.group)) ? String(req.query.group) : 'day';
    const format = group === 'day' ? '%Y-%m-%d' : group === 'week' ? '%Y-W%W' : group === 'month' ? '%Y-%m' : '%Y';
    const previous = previousRange(range);
    const summarize = (r: Range) => db.prepare(`
      SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue,
        COALESCE(SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END), 0) AS completed
      FROM orders WHERE status <> 'Cancelled' AND created_at BETWEEN ? AND ?
    `).get(r.fromTs, r.toTs) as Record<string, any>;
    const current = summarize(range);
    const prior = summarize(previous);
    const series = db.prepare(`
      SELECT strftime(?, created_at) AS period, SUM(total) AS revenue, COUNT(*) AS orders
      FROM orders WHERE status <> 'Cancelled' AND created_at BETWEEN ? AND ? GROUP BY period ORDER BY period
    `).all(format, range.fromTs, range.toTs) as Record<string, any>[];
    const bestSellers = db.prepare(`
      SELECT COALESCE(p.name, oi.name) AS name, SUM(oi.quantity) AS units, SUM(oi.line_total) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ?
      GROUP BY COALESCE(p.id, oi.product_id) ORDER BY units DESC LIMIT 10
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const categorySales = db.prepare(`
      SELECT COALESCE(c.name, 'Uncategorized') AS name, SUM(oi.line_total) AS revenue, SUM(oi.quantity) AS units
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id LEFT JOIN categories c ON c.id = p.category_id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ?
      GROUP BY COALESCE(c.id, 'uncategorized') ORDER BY revenue DESC
    `).all(range.fromTs, range.toTs) as Record<string, any>[];
    const paymentMix = db.prepare(`
      SELECT p.method AS name, COUNT(*) AS orders, SUM(o.total) AS revenue
      FROM orders o JOIN payments p ON p.order_id = o.id
      WHERE o.status <> 'Cancelled' AND o.created_at BETWEEN ? AND ? GROUP BY p.method
    `).all(range.fromTs, range.toTs) as Record<string, any>[];

    const revenue = Number(current.revenue);
    const priorRevenue = Number(prior.revenue);
    res.json({
      range,
      group,
      kpis: {
        revenue,
        orders: Number(current.orders),
        completedOrders: Number(current.completed),
        averageOrderValue: Number(current.orders) ? revenue / Number(current.orders) : 0,
        revenueChange: priorRevenue ? ((revenue - priorRevenue) / priorRevenue) * 100 : revenue > 0 ? 100 : 0,
        orderChange: Number(prior.orders) ? ((Number(current.orders) - Number(prior.orders)) / Number(prior.orders)) * 100 : 0,
      },
      series: series.map((row) => ({ period: row.period, revenue: Number(row.revenue), orders: Number(row.orders) })),
      bestSellers: bestSellers.map((row) => ({ name: row.name, units: Number(row.units), revenue: Number(row.revenue) })),
      categorySales: categorySales.map((row) => ({ name: row.name, revenue: Number(row.revenue), units: Number(row.units) })),
      paymentMix: paymentMix.map((row) => ({ name: row.name, orders: Number(row.orders), revenue: Number(row.revenue) })),
    });
  }));

  router.get('/reports', asyncRoute((req, res) => {
    const type = resolveReportType(req.query.type);
    const range = getRange(req.query as Record<string, unknown>);
    res.json({ report: buildReport((req as AppRequest).db, type, range) });
  }));

  router.get('/reports/export', asyncRoute(async (req, res) => {
    const type = resolveReportType(req.query.type);
    const rawFormat = String(req.query.format ?? 'pdf');
    const format = rawFormat === 'xlsx' ? 'excel' : rawFormat;
    if (!['pdf', 'excel'].includes(format)) throw new HttpError(400, 'Unknown export format.');
    const range = getRange(req.query as Record<string, unknown>);
    const report = buildReport((req as AppRequest).db, type, range);
    const isPdf = format === 'pdf';
    const buffer = isPdf ? await buildPdfReport(report) : await buildExcelReport(report);
    const filename = `roast-ritual-${type}-${range.from}-to-${range.to}.${isPdf ? 'pdf' : 'xlsx'}`;
    res.setHeader('Content-Type', isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  }));

  return router;
}
