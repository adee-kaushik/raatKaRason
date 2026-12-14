// Reporting follows calendar days in India, independent of the server timezone.
// Terminal order states cannot be edited, so updated_at records delivery/cancellation.
export async function getOrderStats(sql) {
 const [stats] = await sql`
  WITH local_clock AS (
   SELECT now() AT TIME ZONE 'Asia/Kolkata' AS local_now
  ), periods AS (
   SELECT
    local_now::date::text AS report_date,
    date_trunc('day',local_now) AT TIME ZONE 'Asia/Kolkata' AS day_start,
    (date_trunc('day',local_now)+interval '1 day') AT TIME ZONE 'Asia/Kolkata' AS day_end,
    date_trunc('week',local_now) AT TIME ZONE 'Asia/Kolkata' AS week_start,
    (date_trunc('week',local_now)+interval '1 week') AT TIME ZONE 'Asia/Kolkata' AS week_end,
    date_trunc('month',local_now) AT TIME ZONE 'Asia/Kolkata' AS month_start,
    (date_trunc('month',local_now)+interval '1 month') AT TIME ZONE 'Asia/Kolkata' AS month_end
   FROM local_clock
  )
  SELECT
   (SELECT report_date FROM periods) AS report_date,
   count(*)::int AS total_orders,
   count(*) FILTER(WHERE created_at>=p.day_start AND created_at<p.day_end)::int AS today_orders,
   count(*) FILTER(WHERE status IN('pending','accepted','packing','out_for_delivery'))::int AS active_orders,
   count(*) FILTER(WHERE status='delivered' AND updated_at>=p.day_start AND updated_at<p.day_end)::int AS delivered_orders,
   count(*) FILTER(WHERE status='cancelled' AND updated_at>=p.day_start AND updated_at<p.day_end)::int AS cancelled_orders,
   coalesce(sum(total) FILTER(WHERE status='delivered'),0)::bigint AS revenue,
   json_build_object(
    'day',coalesce(sum(total) FILTER(WHERE status='delivered' AND updated_at>=p.day_start AND updated_at<p.day_end),0),
    'week',coalesce(sum(total) FILTER(WHERE status='delivered' AND updated_at>=p.week_start AND updated_at<p.week_end),0),
    'month',coalesce(sum(total) FILTER(WHERE status='delivered' AND updated_at>=p.month_start AND updated_at<p.month_end),0),
    'total',coalesce(sum(total) FILTER(WHERE status='delivered'),0)
   ) AS revenue_periods
  FROM orders CROSS JOIN periods p
 `;
 return stats;
}
