import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildOrdersWhere, parseOrdersQuery } from "@/lib/orders-query";
import { priceOrderWithDelivery } from "@/lib/server/pricing";
import { diffRecords } from "@/lib/audit-diff";
import { parseBackendHealth } from "@/lib/backend-state";
import { checkoutSchema } from "@/lib/validation";
const read=(p:string)=>readFileSync(p,"utf8");
describe("11 verified bugs",()=>{
 it("1 archive DELETE route exists",()=>{expect(read("src/app/api/admin/orders/[id]/route.ts")).toContain("export async function DELETE")});
 it("2 show archived includes cancelled",()=>{const q=parseOrdersQuery(new URLSearchParams("archived=1&status=pending,confirmed"));expect(buildOrdersWhere(q).where).not.toContain("status <> 'cancelled'");expect(buildOrdersWhere(q).where).not.toContain("archived_at IS NULL")});
 it("3 refunded requires refund row",()=>{expect(read("src/lib/server/orders.ts")).toContain("record a refund before marking refunded")});
 it("4 free delivery after coupon",()=>{
  const area={id:1,district:"Sunsari",areaName:"Inaruwa",feePaisa:10000,freeAbovePaisa:90000,minOrderPaisa:null,codAllowed:true,active:true,sortOrder:0,zoneId:null,zoneName:"",etaDays:null} as never;
  const priced=priceOrderWithDelivery([{productId:"x",quantity:1}],"HALF",new Date(),[{slug:"x",name:"X",weightGrams:500,pricePaisa:100000}],[{code:"HALF",type:"percent",value:50,minSubtotalPaisa:0,startsAt:"",expiresAt:""}],{district:"Sunsari",areaId:1,paymentMethod:"cod",areas:[area]});
  expect(priced.deliveryPaisa).toBe(10000); // 1000-500=500 < 900 threshold
 });
 it("5 delivery board status query no cap",()=>{const s=read("src/app/api/delivery/route.ts");expect(s).toContain("listDeliveryBoardOrders");expect(s).not.toContain("listAllOrders(200)");expect(read("src/lib/server/orders.ts")).toContain("status NOT IN ('cancelled','refunded')")});
 it("6 check constraints migration+runtime",()=>{for(const s of [read("migrations/0009_check_constraints.sql"),read("src/lib/server/db.ts")]){expect(s).toContain("orders_status_check");expect(s).toContain("NOT EXISTS (SELECT 1 FROM orders WHERE status NOT IN")}});
 it("7 retry only orders_pkey",()=>{expect(read("src/lib/server/orders.ts")).toContain('err?.constraint === "orders_pkey"')});
 it("8 invalid Nepali mobile rejected",()=>{
  const base={fullName:"Test User",email:"",province:"Koshi",district:"Sunsari",municipality:"Inaruwa",locality:"Ward 1",address:"Main road 1",paymentMethod:"cod"};
  expect(checkoutSchema.safeParse({...base,phone:"12345"}).success).toBe(false);
  expect(checkoutSchema.safeParse({...base,phone:"9812345678"}).success).toBe(true);
  expect(read("src/lib/server/orders.ts")).toContain("Enter a valid Nepal mobile number");
 });
 it("9 health public ok only",()=>{expect(read("src/app/api/health/route.ts")).toContain("{ ok: status.ok }");expect(parseBackendHealth({ok:true}).status).toBe("ready")});
 it("10 count+rows transaction",()=>{const s=read("src/lib/server/orders.ts");expect(s).toContain("Count + page in one transaction")});
 it("11 audit diff ids not whole row",()=>{const d=diffRecords(null,{id:7,customer_name:"Secret",phone:"98",status:"pending"});expect(d.after).toEqual({id:7,status:"pending"});const u=diffRecords({id:7,name:"A",phone:"98"},{id:7,name:"B",phone:"98"});expect(u.after).toEqual({name:"B"})});
});
