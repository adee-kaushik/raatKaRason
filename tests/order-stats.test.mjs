import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {getOrderStats} from '../lib/order-stats.js';

const db=new PGlite();
const sql=(strings,...params)=>db.query(strings.reduce((q,s,i)=>q+s+(i<params.length?'$'+(i+1):''),''),params).then(r=>r.rows);
let start,end,weekStart,monthStart;
const at=(date,offset=0)=>new Date(Date.parse(date)+offset).toISOString();
async function add(status,total,created,updated=created){await db.query('INSERT INTO orders(status,total,created_at,updated_at) VALUES($1,$2,$3,$4)',[status,total,created,updated]);}
before(async()=>{
 await db.exec('CREATE TABLE orders(status text,total bigint,created_at timestamptz,updated_at timestamptz)');
 const {rows:[clock]}=await db.query(`SELECT
  date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AS start,
  (date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata')+interval '1 day') AT TIME ZONE 'Asia/Kolkata' AS end,
  date_trunc('week',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AS week,
  date_trunc('month',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AS month`);
 start=clock.start;end=clock.end;weekStart=clock.week;monthStart=clock.month;
});
after(()=>db.close());
test('empty store has zero counts and zero revenue for every period',async()=>{
 const s=await getOrderStats(sql);
 assert.equal(s.today_orders,0);assert.equal(s.active_orders,0);assert.equal(s.delivered_orders,0);assert.equal(s.cancelled_orders,0);
 assert.deepEqual(s.revenue_periods,{day:0,week:0,month:0,total:0});
});
test('daily orders include India midnight and exclude the next midnight',async()=>{
 await add('pending',10,at(start,-1));await add('pending',20,at(start));
 await add('pending',30,at(end,-1));await add('pending',40,at(end));
 const s=await getOrderStats(sql);assert.equal(s.today_orders,2);assert.equal(s.active_orders,4);
 // 00:00 India is 18:30 UTC on the preceding date.
 assert.equal(new Date(start).getUTCHours(),18);assert.equal(new Date(start).getUTCMinutes(),30);
 assert.match(s.report_date,/^\d{4}-\d{2}-\d{2}$/);
});
test('delivery and cancellation use completion time even for orders placed earlier',async()=>{
 await db.exec('TRUNCATE orders');
 await add('delivered',75,at(start,-86400000),at(start));
 await add('delivered',25,at(start,-86400000),at(end,-1));
 await add('cancelled',500,at(start,-86400000),at(start));
 await add('delivered',1000,at(start,-86400000),at(start,-1));
 await add('delivered',2000,at(end),at(end));
 const s=await getOrderStats(sql);
 assert.equal(s.today_orders,0);assert.equal(s.delivered_orders,2);assert.equal(s.cancelled_orders,1);
 assert.equal(s.revenue_periods.day,100);assert.equal(s.revenue_periods.total,3100);
});
test('weekly and monthly revenue follow calendar boundaries and exclude cancelled/active totals',async()=>{
 await db.exec('TRUNCATE orders');
 const entries=[
  ['delivered',11,at(weekStart,-1)],['delivered',22,at(weekStart)],
  ['delivered',33,at(monthStart,-1)],['delivered',44,at(monthStart)],
  ['delivered',55,at(start)],['cancelled',900,at(start)],['packing',800,at(start)],
 ];
 for(const [status,total,date] of entries)await add(status,total,date);
 const s=await getOrderStats(sql);
 assert.equal(s.revenue_periods.total,165);
 assert.equal(s.revenue_periods.week,entries.filter(([status,,date])=>status==='delivered'&&Date.parse(date)>=Date.parse(weekStart)).reduce((sum,[,n])=>sum+n,0));
 assert.equal(s.revenue_periods.month,entries.filter(([status,,date])=>status==='delivered'&&Date.parse(date)>=Date.parse(monthStart)).reduce((sum,[,n])=>sum+n,0));
 assert.equal(s.active_orders,1);
});
test('stats include more than 100 orders and revenue above the 32-bit integer limit',async()=>{
 await db.exec('TRUNCATE orders');
 await db.query("INSERT INTO orders SELECT 'delivered',30000000,$1::timestamptz,$1::timestamptz FROM generate_series(1,150)",[at(start)]);
 const s=await getOrderStats(sql);
 assert.equal(s.today_orders,150);assert.equal(s.delivered_orders,150);
 assert.equal(s.revenue_periods.day,4500000000);assert.equal(Number(s.revenue),4500000000);
});
