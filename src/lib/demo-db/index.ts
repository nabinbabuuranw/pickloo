/**
 * DEMO DATA LAYER — Phase 3-5 (2026-12-26)
 * Supabase is NOT connected yet. This localStorage-backed repository mirrors
 * the table shapes in supabase/migrations/0001_initial_schema.sql so pages can
 * be built/tested now and swapped for Supabase queries later.
 * ALL seed rows are explicitly DEMO ("Demo Customer", DEMO- order ids).
 * They are never real customers, orders or revenue. Real authorization will
 * be enforced by Supabase RLS + server checks; here permissions are enforced
 * in UI logic only and unit-tested as pure functions.
 */
import { PRODUCTS } from "@/lib/products";
import { FAQS } from "@/lib/faqs";
import { nprToPaisa } from "@/lib/money";

/** Master-prompt staff roles (Phase 5). "customer" is the demo shopper. */
export type Role = "customer" | "super_admin" | "admin" | "order_manager"
  | "product_manager" | "customer_support" | "inventory_manager";
export const ROLES: Role[] = ["customer","super_admin","admin","order_manager",
  "product_manager","customer_support","inventory_manager"];
export const STAFF_ROLES: Role[] = ROLES.filter((r) => r !== "customer");
export const ROLE_LABELS: Record<Role, string> = {
  customer: "Customer (demo)", super_admin: "Super Admin (demo)", admin: "Admin (demo)",
  order_manager: "Order Manager (demo)", product_manager: "Product Manager (demo)",
  customer_support: "Customer Support (demo)", inventory_manager: "Inventory Manager (demo)",
};
/** Map pre-Phase-5 persisted demo role names onto the master-prompt set.
 * Old "admin" (all permissions) -> super_admin; "manager" -> admin;
 * "finance" (payments/refunds) -> order_manager (owns returns/refunds). */
export function normaliseRole(raw: string): Role {
  const map: Record<string, Role> = {
    manager: "admin", order: "order_manager", order_staff: "order_manager",
    support: "customer_support", support_agent: "customer_support",
    inventory: "inventory_manager", inventory_staff: "inventory_manager",
    finance: "order_manager", finance_staff: "order_manager",
  };
  if (map[raw]) return map[raw];
  return (ROLES as string[]).includes(raw) ? raw as Role : "customer";
}

export type Permission =
  | "products:write" | "categories:write" | "inventory:write" | "orders:read" | "orders:write"
  | "customers:read" | "payments:read" | "refunds:write" | "coupons:write" | "promotions:write"
  | "reviews:moderate" | "delivery:write" | "support:write" | "staff:read" | "reports:read"
  | "analytics:read" | "content:write" | "settings:write" | "audit:read" | "notifications:read"
  | "banners:write" | "pages:write" | "returns:write" | "roles:read";

export const ALL_PERMISSIONS: Permission[] = [
  "products:write","categories:write","inventory:write","orders:read","orders:write",
  "customers:read","payments:read","refunds:write","coupons:write","promotions:write",
  "reviews:moderate","delivery:write","support:write","staff:read","reports:read",
  "analytics:read","content:write","settings:write","audit:read","notifications:read",
  "banners:write","pages:write","returns:write","roles:read",
];

const STAFF_BASE: Permission[] = ["orders:read", "notifications:read"];
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  customer: [],
  super_admin: [...ALL_PERMISSIONS],
  admin: ["products:write","categories:write","inventory:write","orders:read","orders:write",
    "customers:read","payments:read","refunds:write","coupons:write","promotions:write",
    "reviews:moderate","delivery:write","support:write","staff:read","reports:read",
    "analytics:read","content:write","notifications:read","banners:write","pages:write",
    "returns:write","roles:read"],
  order_manager: [...STAFF_BASE, "orders:write", "customers:read", "delivery:write",
    "returns:write", "refunds:write", "payments:read", "reports:read"],
  product_manager: [...STAFF_BASE, "products:write", "categories:write", "inventory:write",
    "coupons:write", "promotions:write", "banners:write", "pages:write", "content:write",
    "reviews:moderate", "analytics:read"],
  customer_support: [...STAFF_BASE, "support:write", "customers:read", "reviews:moderate"],
  inventory_manager: [...STAFF_BASE, "inventory:write", "products:write", "categories:write"],
};
export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export {
  ORDER_STATUSES, ORDER_STATUS_LABELS, ORDER_FLOW, ORDER_TRANSITIONS,
  canTransitionOrder, nextOrderStatuses, canCustomerCancel,
  canCustomerRequestReturn, normaliseOrderStatus,
} from "@/lib/order-status";
export type { OrderStatus } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/order-status";
import { ORDER_FLOW, ORDER_STATUSES, ORDER_STATUS_LABELS, canTransitionOrder, canCustomerCancel, canCustomerRequestReturn, normaliseOrderStatus } from "@/lib/order-status";

export type TicketStatus = "open" | "assigned" | "in_progress" | "waiting_customer" | "resolved" | "closed";
export const TICKET_STATUSES: TicketStatus[] = ["open","assigned","in_progress","waiting_customer","resolved","closed"];
export const TICKET_STATUS_LABELS: Record<TicketStatus,string> = {
  open:"Open", assigned:"Assigned", in_progress:"In Progress",
  waiting_customer:"Waiting for Customer", resolved:"Resolved", closed:"Closed",
};
export type Priority = "low" | "normal" | "high" | "urgent";

/** Allowed support status transitions (pure, unit-tested). */
export const TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ["assigned", "in_progress", "closed"],
  assigned: ["in_progress", "waiting_customer", "resolved", "closed"],
  in_progress: ["waiting_customer", "resolved", "assigned", "closed"],
  waiting_customer: ["in_progress", "resolved", "closed"],
  resolved: ["closed", "in_progress"],
  closed: ["open"],
};
export function canTransitionTicket(from: TicketStatus, to: TicketStatus): boolean {
  return from === to || TICKET_TRANSITIONS[from].includes(to);
}

export interface DemoProfile { id:string; fullName:string; email:string; phone:string;
  settings:{ emailNotifications:boolean; smsNotifications:boolean; marketingEmails:boolean } }
export interface DemoAddress { id:string; customerId:string; label:string; province:string; district:string;
  municipality:string; ward:string; city:string; locality:string; address:string; isDefault:boolean }
export interface DemoCategory { id:string; slug:string; name:string; description:string; published:boolean }
export interface DemoProduct { id:string; slug:string; name:string; weightGrams:number; pricePaisa:number;
  originalPricePaisa:number; categoryId:string; description:string; stock:number; published:boolean; lowStockThreshold:number }
export interface InventoryLog { id:string; productId:string; change:number; reason:string; createdAt:string; actor:string }
export interface OrderItem { productId:string; name:string; weightGrams:number; unitPricePaisa:number; quantity:number }
export interface DemoOrder { id:string; customerId:string; customerName:string; phone:string; email:string;
  province:string; district:string; municipality:string; ward:string; city:string; locality:string; address:string; instructions:string;
  items:OrderItem[]; subtotalPaisa:number; discountPaisa:number; couponCode:string;
  deliveryPaisa:number|null; totalPaisa:number; status:OrderStatus;
  paymentMethod:"cod"; paymentStatus:"pending"|"collected"|"refunded";
  internalNotes:string[]; history:{status:OrderStatus; at:string; note:string}[]; createdAt:string; demo:true }
export interface DemoPayment { id:string; orderId:string; method:string; amountPaisa:number;
  status:"pending"|"collected"|"failed"|"refunded"; reference:string; createdAt:string }
export interface DemoRefund { id:string; orderId:string; amountPaisa:number; reason:string;
  status:"requested"|"approved"|"rejected"|"processed"; createdAt:string }
export type CouponScope = "all" | "category" | "product";
export interface DemoCoupon { id:string; code:string; type:"percent"|"fixed"; value:number;
  minSubtotalPaisa:number; active:boolean; startsAt:string; expiresAt:string;
  usageLimit:number|null; perCustomerLimit:number|null;
  scopeType:CouponScope; scopeId:string }
export interface DemoCouponUsage { id:string; couponId:string; code:string;
  customerId:string; orderId:string; createdAt:string }
export type BannerPlacement = "hero" | "promo" | "announcement";
export interface DemoBanner { id:string; title:string; subtitle:string; ctaText:string;
  ctaLink:string; placement:BannerPlacement; active:boolean; sortOrder:number }
export interface DemoPage { id:string; slug:string; title:string; body:string;
  status:"draft"|"published"; updatedAt:string }
export interface DemoFaq { id:string; question:string; answer:string; sortOrder:number }
export interface DemoReturn { id:string; orderId:string;
  status:"requested"|"approved"|"received"|"refunded"|"rejected";
  reason:string; notes:string[]; refundId:string; createdAt:string; updatedAt:string }
export interface DemoPromotion { id:string; title:string; description:string; active:boolean }
export interface DemoReview { id:string; customerId:string; customerName:string; productId:string;
  rating:number; title:string; body:string; status:"pending"|"approved"|"rejected"; createdAt:string }
export interface DemoDeliveryZone { id:string; name:string; areas:string; feePaisa:number|null; active:boolean }
export interface TicketMessage { id:string; author:string; authorRole:Role; body:string; createdAt:string; attachmentName?:string }
export interface DemoTicket { id:string; customerId:string; customerName:string; subject:string; category:string;
  priority:Priority; status:TicketStatus; assignee:string; orderId:string;
  messages:TicketMessage[]; internalNotes:string[]; createdAt:string; updatedAt:string }
export interface DemoNotification { id:string; audience:"customer"|"admin"; title:string; body:string; read:boolean; createdAt:string }
export interface DemoStaff { id:string; name:string; email:string; role:Role; active:boolean }
export interface AuditEntry { id:string; actorRole:Role; action:string; detail:string; createdAt:string }
export interface SiteSettings { announcement:string; supportEmail:string; supportPhone:string; storeOpen:boolean }

export interface DemoDb {
  version:1; profile:DemoProfile; customers:DemoProfile[]; addresses:DemoAddress[];
  categories:DemoCategory[]; products:DemoProduct[]; inventoryLogs:InventoryLog[];
  orders:DemoOrder[]; payments:DemoPayment[]; refunds:DemoRefund[]; coupons:DemoCoupon[];
  promotions:DemoPromotion[]; reviews:DemoReview[]; deliveryZones:DemoDeliveryZone[];
  tickets:DemoTicket[]; notifications:DemoNotification[]; staff:DemoStaff[];
  banners:DemoBanner[]; pages:DemoPage[]; faqs:DemoFaq[]; returns:DemoReturn[];
  couponUsages:DemoCouponUsage[];
  auditLogs:AuditEntry[]; siteSettings:SiteSettings; orderSeq:number; ticketSeq:number;
}

const t = (d:string)=>`2026-12-${d}T10:00:00.000Z`;
function seedHistory(status:OrderStatus, day:string) {
  const chain: OrderStatus[] = ORDER_FLOW.includes(status)
    ? ORDER_FLOW.slice(0, ORDER_FLOW.indexOf(status)+1)
    : status === "cancelled" ? ["pending","cancelled"]
    : [...ORDER_FLOW, "return_requested",
       ...(status === "returned" || status === "refunded" ? ["returned" as OrderStatus] : []),
       ...(status === "refunded" ? ["refunded" as OrderStatus] : [])];
  return chain.map((st,i)=>({status:st,at:t(day),
    note:i===0?"Demo order created (seed)":`Demo status: ${ORDER_STATUS_LABELS[st]} (seed)`}));
}
function demoOrder(id:string, cust:number, status:OrderStatus, day:string, items:[number,number][], pay:"pending"|"collected"): DemoOrder {
  const names=["Demo Customer","Demo Customer Two","Demo Customer Three"];
  const orderItems=items.map(([pi,q])=>{const p=PRODUCTS[pi];return{productId:p.id,name:p.name,weightGrams:p.weightGrams,unitPricePaisa:p.pricePaisa,quantity:q};});
  const subtotal=orderItems.reduce((s,i)=>s+i.unitPricePaisa*i.quantity,0);
  return { id, customerId: cust===0?"demo-customer-1":`demo-customer-${cust+1}`, customerName:names[cust],
    phone:"9800000000", email:"demo@example.invalid", province:"Koshi", district:"Sunsari",
    municipality:"Inaruwa", ward:"", city:"Inaruwa", locality:"Demo Locality",
    address:"Demo Address (seed data)", instructions:"",
    items:orderItems, subtotalPaisa:subtotal, discountPaisa:0, couponCode:"", deliveryPaisa:null,
    totalPaisa:subtotal, status, paymentMethod:"cod", paymentStatus:pay, internalNotes:[],
    history: seedHistory(status, day),
    createdAt:t(day), demo:true };
}

export function seedDemoDb(): DemoDb {
  const profile:DemoProfile={id:"demo-customer-1",fullName:"Demo Customer",email:"demo@example.invalid",
    phone:"9800000000",settings:{emailNotifications:true,smsNotifications:false,marketingEmails:false}};
  const orders=[
    demoOrder("DEMO-1001",0,"delivered","20",[[1,1]],"collected"),
    demoOrder("DEMO-1002",0,"shipped","24",[[0,2]],"pending"),
    demoOrder("DEMO-1003",1,"pending","25",[[2,1]],"pending"),
    demoOrder("DEMO-1004",2,"confirmed","25",[[0,1],[1,1]],"pending"),
    demoOrder("DEMO-1005",1,"delivered","18",[[2,1]],"collected"),
    demoOrder("DEMO-1006",0,"pending","26",[[0,1]],"pending"),
    demoOrder("DEMO-1007",2,"return_requested","19",[[0,1]],"collected"),
  ];
  return {
    version:1, profile,
    customers:[profile,
      {...profile,id:"demo-customer-2",fullName:"Demo Customer Two",email:"demo2@example.invalid"},
      {...profile,id:"demo-customer-3",fullName:"Demo Customer Three",email:"demo3@example.invalid"}],
    addresses:[{id:"addr-demo-1",customerId:"demo-customer-1",label:"Home (demo)",province:"Koshi",
      district:"Sunsari",municipality:"Inaruwa",ward:"",city:"Inaruwa",locality:"Demo Locality",
      address:"Demo Address (seed data)",isDefault:true}],
    categories:[{id:"cat-pickloo-family",slug:"chicken-pickle",name:"Pickloo Family",
      description:"Pickloo signature chicken pickle.",published:true}],
    products:PRODUCTS.map((p,i)=>({id:p.id,slug:p.slug,name:p.name,weightGrams:p.weightGrams,
      pricePaisa:p.pricePaisa,originalPricePaisa:p.originalPricePaisa,categoryId:"cat-pickloo-family",
      description:p.description,stock:[24,18,4][i],published:true,lowStockThreshold:5})),
    inventoryLogs:[{id:"inv-demo-1",productId:PRODUCTS[2].id,change:-2,reason:"Demo seed adjustment",createdAt:t("25"),actor:"Demo Admin"}],
    orders,
    payments:orders.map((o,i)=>({id:`pay-demo-${i+1}`,orderId:o.id,method:"Cash on Delivery",
      amountPaisa:o.totalPaisa,status:o.paymentStatus==="collected"?"collected":"pending",
      reference:`DEMO-PAY-${1001+i}`,createdAt:o.createdAt})),
    refunds:[{id:"ref-demo-1",orderId:"DEMO-1005",amountPaisa:nprToPaisa(200),
      reason:"Demo refund request (seed)",status:"requested",createdAt:t("26")}],
    coupons:[{id:"coupon-demo-1",code:"DEMO10",type:"percent",value:10,
      minSubtotalPaisa:nprToPaisa(500),active:true,startsAt:"2026-12-01",expiresAt:"2027-12-31",
      usageLimit:null,perCustomerLimit:null,scopeType:"all",scopeId:""}],
    couponUsages:[],
    promotions:[{id:"promo-demo-1",title:"Demo promotion (seed)",
      description:"Placeholder promotion — owner must confirm any real offer before publishing.",active:false}],
    reviews:[{id:"rev-demo-1",customerId:"demo-customer-1",customerName:"Demo Customer",
      productId:PRODUCTS[1].id,rating:5,title:"Demo review (seed)",
      body:"Seed review for moderation testing only — not a real customer review.",status:"pending",createdAt:t("24")}],
    deliveryZones:[
      {id:"zone-demo-1",name:"Inaruwa / Sunsari",areas:"Inaruwa, Sunsari (confirm exact areas)",feePaisa:null,active:true},
      {id:"zone-demo-2",name:"Koshi Province",areas:"Biratnagar, Dharan, Itahari (confirm)",feePaisa:null,active:true},
      {id:"zone-demo-3",name:"Nationwide",areas:"Rest of Nepal (confirm)",feePaisa:null,active:false}],
    tickets:[{id:"DEMO-T-1001",customerId:"demo-customer-1",customerName:"Demo Customer",
      subject:"Demo ticket: delivery question (seed)",category:"Order question",priority:"normal",
      status:"open",assignee:"",orderId:"DEMO-1002",
      messages:[{id:"msg-demo-1",author:"Demo Customer",authorRole:"customer",
        body:"Seed support message for testing the inbox. Not a real customer message.",createdAt:t("25")}],
      internalNotes:[],createdAt:t("25"),updatedAt:t("25")}],
    notifications:[
      {id:"notif-demo-1",audience:"customer",title:"Demo order shipped",
        body:"DEMO-1002 is marked Shipped in demo data.",read:false,createdAt:t("24")},
      {id:"notif-demo-2",audience:"admin",title:"Demo low stock",
        body:"Hot Large Pickloo demo stock is below its demo threshold.",read:false,createdAt:t("25")}],
    staff:[
      {id:"staff-demo-1",name:"Demo Super Admin",email:"admin-demo@example.invalid",role:"super_admin",active:true},
      {id:"staff-demo-2",name:"Demo Support Agent",email:"support-demo@example.invalid",role:"customer_support",active:true},
      {id:"staff-demo-3",name:"Demo Order Manager",email:"order-demo@example.invalid",role:"order_manager",active:true},
      {id:"staff-demo-4",name:"Demo Product Manager",email:"product-demo@example.invalid",role:"product_manager",active:true},
      {id:"staff-demo-5",name:"Demo Inventory Manager",email:"inventory-demo@example.invalid",role:"inventory_manager",active:true}],
    banners:[
      {id:"banner-demo-announcement",placement:"announcement",sortOrder:1,active:true,
       title:"We make everyday food exciting.",
       subtitle:"",ctaText:"",ctaLink:""},
      {id:"banner-demo-hero",placement:"hero",sortOrder:1,active:true,
       title:"Chicken pickle, done right.",
       subtitle:"Small-batch handcrafted chicken pickle from Inaruwa-1, Sunsari, Nepal.",
       ctaText:"Shop Now",ctaLink:"/shop"},
      {id:"banner-demo-promo",placement:"promo",sortOrder:1,active:true,
       title:"Everyday food, made exciting.",
       subtitle:"Made in Inaruwa · Cash on Delivery · Signature chicken pickle from Inaruwa-1, Sunsari, Nepal. Questions? Call +977 9716311232.",
       ctaText:"Shop the Range",ctaLink:"/shop"}],
    pages:[
      {id:"page-about",slug:"about",title:"About Us",status:"published",updatedAt:t("26"),
       body:"Pickloo is a growing Nepali food brand from Inaruwa-1, Sunsari. Signature small-batch chicken pickle — spicy and masala-daar, for dal-bhat, noodles and snacks."},
      {id:"page-faq",slug:"faq",title:"FAQ",status:"published",updatedAt:t("26"),
       body:"Frequently asked questions are managed in the FAQ manager below. Public /faq still shows verified copy until the backend connects."},
      {id:"page-contact",slug:"contact",title:"Contact Us",status:"published",updatedAt:t("26"),
       body:"Inaruwa-1, Sunsari, Nepal · +977 9716311232 · iconiquepickloo@gmail.com · Instagram/TikTok @pickloo.np."},
      {id:"page-shipping",slug:"shipping",title:"Shipping Policy",status:"draft",updatedAt:t("26"),
       body:"DRAFT — delivery areas, charges and times pending owner confirmation. Do not publish promises that are not verified."},
      {id:"page-returns",slug:"returns",title:"Return & Refund Policy",status:"draft",updatedAt:t("26"),
       body:"DRAFT — return window, conditions and refund method pending owner confirmation."},
      {id:"page-privacy",slug:"privacy",title:"Privacy Policy",status:"draft",updatedAt:t("26"),
       body:"DRAFT — privacy policy text pending owner/legal confirmation."},
      {id:"page-terms",slug:"terms",title:"Terms & Conditions",status:"draft",updatedAt:t("26"),
       body:"DRAFT — terms text pending owner/legal confirmation."}],
    faqs:FAQS.map((f,i)=>({id:`faq-demo-${i+1}`,question:f.question,answer:f.answer,sortOrder:i+1})),
    returns:[{id:"ret-demo-1",orderId:"DEMO-1007",status:"requested",
      reason:"Demo return request (seed)",notes:["Seeded for the returns inbox — not a real return."],
      refundId:"",createdAt:t("26"),updatedAt:t("26")}],
    auditLogs:[{id:"audit-demo-1",actorRole:"super_admin",action:"demo.seed",
      detail:"Demo database seeded locally (no Supabase).",createdAt:t("26")}],
    siteSettings:{announcement:"We make everyday food exciting.",
      supportEmail:"iconiquepickloo@gmail.com",supportPhone:"+977 9716311232",storeOpen:true},
    orderSeq:1008, ticketSeq:1002,
  };
}

/* ---------- Pure order / coupon logic (ready to move server-side) ---------- */
export interface TotalsLine { unitPricePaisa:number; quantity:number;
  productId?:string; categoryId?:string }
export interface CouponContext { now?:Date; customerId?:string;
  lines?:TotalsLine[]; usages?:DemoCouponUsage[] }
/** Pure coupon validation (server-ready): active window, minimum subtotal,
 * total + per-customer usage limits, category/product scope. Discount is
 * computed on the eligible (in-scope) subtotal only. */
export function validateCoupon(coupon:DemoCoupon|undefined, subtotalPaisa:number,
  context:CouponContext={}):
  { ok:true; discountPaisa:number } | { ok:false; error:string } {
  const now = context.now ?? new Date();
  if (!coupon) return {ok:false,error:"Coupon code not found."};
  if (!coupon.active) return {ok:false,error:"This coupon is not active."};
  if (coupon.startsAt && new Date(coupon.startsAt) > now)
    return {ok:false,error:"This coupon is not active yet."};
  if (new Date(coupon.expiresAt) < now) return {ok:false,error:"This coupon has expired."};
  if (subtotalPaisa < coupon.minSubtotalPaisa)
    return {ok:false,error:"Order subtotal is below this coupon's minimum."};
  const usages = (context.usages ?? []).filter(u=>u.couponId===coupon.id);
  if (coupon.usageLimit !== null && usages.length >= coupon.usageLimit)
    return {ok:false,error:"This coupon has reached its usage limit."};
  if (coupon.perCustomerLimit !== null && context.customerId &&
      usages.filter(u=>u.customerId===context.customerId).length >= coupon.perCustomerLimit)
    return {ok:false,error:"You have reached this coupon's per-customer limit."};
  let eligible = subtotalPaisa;
  if (coupon.scopeType !== "all") {
    if (!context.lines) return {ok:false,error:"This coupon applies to selected items only."};
    eligible = context.lines
      .filter(l=>coupon.scopeType==="product" ? l.productId===coupon.scopeId
                                             : l.categoryId===coupon.scopeId)
      .reduce((sum,l)=>sum+l.unitPricePaisa*l.quantity,0);
    if (eligible <= 0)
      return {ok:false,error:coupon.scopeType==="product"
        ? "This coupon does not apply to the items in your cart."
        : "This coupon does not apply to this category."};
  }
  const discount = coupon.type==="percent"
    ? Math.floor(eligible * Math.min(100,Math.max(0,coupon.value)) / 100)
    : Math.min(eligible, coupon.value);
  return {ok:true,discountPaisa:discount};
}
export function calculateOrderTotals(lines:TotalsLine[], coupon?:DemoCoupon,
  deliveryPaisa:number|null=null, context:CouponContext={}) {
  const subtotalPaisa=lines.reduce((s,l)=>s+l.unitPricePaisa*l.quantity,0);
  const v=coupon?validateCoupon(coupon,subtotalPaisa,{lines,...context}):null;
  const discountPaisa=v?.ok?v.discountPaisa:0;
  return { subtotalPaisa, discountPaisa, deliveryPaisa,
    totalPaisa: Math.max(0, subtotalPaisa - discountPaisa + (deliveryPaisa ?? 0)),
    couponError: v && !v.ok ? v.error : "" };
}
/** Highest-priority active banner for a placement (demo layer). */
export function activeBanner(db:DemoDb, placement:BannerPlacement): DemoBanner|undefined {
  return [...(db.banners ?? [])]
    .filter(b=>b.placement===placement && b.active)
    .sort((a,b)=>a.sortOrder-b.sortOrder)[0];
}

export interface CheckoutCustomer { fullName:string; phone:string; email?:string; province:string;
  district:string; municipality?:string; ward?:string; city?:string; locality:string;
  address:string; deliveryInstructions?:string }
/** Creates a DEMO order in a cloned DB. Pure — caller persists. */
export function createDemoOrder(db:DemoDb, customer:CheckoutCustomer, items:OrderItem[], couponCode=""):
  { db:DemoDb; order:DemoOrder } {
  if (items.length===0) throw new Error("Cannot create a demo order with no items");
  const next=structuredClone(db);
  const coupon=next.coupons.find(c=>c.code.toUpperCase()===couponCode.trim().toUpperCase() && couponCode.trim()!=="");
  const lines=items.map(i=>({...i,categoryId:PRODUCTS.find(p=>p.id===i.productId)?.category}));
  const totals=calculateOrderTotals(lines, coupon, null,
    {customerId:next.profile.id, usages:next.couponUsages});
  const id=`DEMO-${next.orderSeq++}`;
  const now=new Date().toISOString();
  const order:DemoOrder={ id, customerId:next.profile.id, customerName:customer.fullName,
    phone:customer.phone, email:customer.email??"", province:customer.province, district:customer.district,
    municipality:customer.municipality??customer.city??"", ward:customer.ward??"",
    city:customer.city??customer.municipality??"", locality:customer.locality, address:customer.address,
    instructions:customer.deliveryInstructions??"", items, subtotalPaisa:totals.subtotalPaisa,
    discountPaisa:totals.discountPaisa, couponCode:coupon&&totals.discountPaisa>0?coupon.code:"",
    deliveryPaisa:null, totalPaisa:totals.totalPaisa, status:"pending", paymentMethod:"cod",
    paymentStatus:"pending", internalNotes:[],
    history:[{status:"pending",at:now,note:"Demo order created locally — orders not live"}],
    createdAt:now, demo:true };
  next.orders=[order,...next.orders];
  if (coupon && totals.discountPaisa>0)
    next.couponUsages=[{id:`usage-${id}`,couponId:coupon.id,code:coupon.code,
      customerId:next.profile.id,orderId:id,createdAt:now},...(next.couponUsages??[])];
  next.payments=[{id:`pay-${id}`,orderId:id,method:"Cash on Delivery",amountPaisa:order.totalPaisa,
    status:"pending",reference:`DEMO-PAY-${id.slice(5)}`,createdAt:now},...next.payments];
  next.notifications=[{id:`notif-${id}`,audience:"admin",title:"New demo order",
    body:`${id} created in demo checkout.`,read:false,createdAt:now},...next.notifications];
  return {db:next,order};
}

/** Apply a validated order status transition to a cloned DB. Pure — caller
 * persists. Throws on invalid transitions so UI bugs cannot skip states.
 * COD is marked collected on delivery and refunded on refund. */
export function transitionOrder(db:DemoDb, orderId:string, to:OrderStatus,
  actor:string, note=""): DemoDb {
  const next=structuredClone(db);
  const order=next.orders.find(o=>o.id===orderId);
  if(!order) throw new Error("Order not found");
  if(!canTransitionOrder(order.status,to))
    throw new Error(`Invalid order transition: ${ORDER_STATUS_LABELS[order.status]} -> ${ORDER_STATUS_LABELS[to]}`);
  order.status=to;
  order.history.push({status:to,at:new Date().toISOString(),
    note:note||`Status set to ${ORDER_STATUS_LABELS[to]} by ${actor} (demo)`});
  if(to==="delivered" && order.paymentStatus==="pending"){
    order.paymentStatus="collected";
    const pay=next.payments.find(x=>x.orderId===order.id); if(pay) pay.status="collected";
  }
  if(to==="refunded"){
    order.paymentStatus="refunded";
    const pay=next.payments.find(x=>x.orderId===order.id); if(pay) pay.status="refunded";
  }
  next.notifications=[{id:`notif-${order.id}-${to}-${Date.now()}`,audience:"customer",
    title:`Demo order ${ORDER_STATUS_LABELS[to]}`,
    body:`${order.id} is now ${ORDER_STATUS_LABELS[to]} (demo).`,
    read:false,createdAt:new Date().toISOString()},...next.notifications];
  return next;
}
/** Customer cancellation request (demo layer): Pending/Confirmed only,
 * and only for the owning demo customer. */
export function requestOrderCancellation(db:DemoDb, orderId:string, customerId:string): DemoDb {
  const order=db.orders.find(o=>o.id===orderId);
  if(!order || order.customerId!==customerId) throw new Error("Order not found");
  if(!canCustomerCancel(order.status))
    throw new Error("Cancellation is only available while Pending or Confirmed");
  return transitionOrder(db,orderId,"cancelled","customer",
    "Cancellation requested by customer (demo)");
}
/** Customer return request (demo layer): Delivered orders only. */
export function requestOrderReturn(db:DemoDb, orderId:string, customerId:string): DemoDb {
  const order=db.orders.find(o=>o.id===orderId);
  if(!order || order.customerId!==customerId) throw new Error("Order not found");
  if(!canCustomerRequestReturn(order.status))
    throw new Error("Returns can only be requested after delivery");
  const next=transitionOrder(db,orderId,"return_requested","customer",
    "Return requested by customer (demo)");
  const now=new Date().toISOString();
  next.returns=[{id:`ret-${orderId}-${Date.now()}`,orderId,status:"requested",
    reason:"Return requested by customer (demo)",notes:[],refundId:"",
    createdAt:now,updatedAt:now},...(next.returns??[])];
  return next;
}
/** Admin: approve a requested return (order -> Returned). Pure. */
export function approveReturn(db:DemoDb, orderId:string, actor:string, note=""): DemoDb {
  const next=transitionOrder(db,orderId,"returned",actor,
    note||"Return approved and received (demo)");
  const now=new Date().toISOString();
  const rec=(next.returns??[]).find(r=>r.orderId===orderId && r.status==="requested");
  if (rec) { rec.status="received"; rec.updatedAt=now;
    if (note) rec.notes.push(note); }
  else next.returns=[{id:`ret-${orderId}-${Date.now()}`,orderId,status:"received",
    reason:"Return approved by admin (demo)",notes:note?[note]:[],refundId:"",
    createdAt:now,updatedAt:now},...(next.returns??[])];
  return next;
}
/** Admin: process the refund for a returned order (order -> Refunded,
 * refund record processed for the full demo order total). Pure. */
export function processReturnRefund(db:DemoDb, orderId:string, actor:string, note=""): DemoDb {
  const order=db.orders.find(o=>o.id===orderId);
  if(!order) throw new Error("Order not found");
  const next=transitionOrder(db,orderId,"refunded",actor,
    note||"Refund processed (demo — no money moves)");
  const now=new Date().toISOString();
  const refund:DemoRefund={id:`ref-${orderId}-${Date.now()}`,orderId,
    amountPaisa:order.totalPaisa,reason:note||"Return refund (demo)",
    status:"processed",createdAt:now};
  next.refunds=[refund,...next.refunds];
  const rec=(next.returns??[]).find(r=>r.orderId===orderId && r.status!=="refunded");
  if (rec) { rec.status="refunded"; rec.refundId=refund.id; rec.updatedAt=now;
    if (note) rec.notes.push(note); }
  return next;
}
/** Migrate a persisted pre-Phase-4 demo DB (old status names) in place. */
export function migrateDemoDb(db:DemoDb): DemoDb {
  const seed=seedDemoDb();
  db.banners ??= seed.banners; db.pages ??= seed.pages; db.faqs ??= seed.faqs;
  db.returns ??= []; db.couponUsages ??= [];
  for(const o of db.orders){
    o.status=normaliseOrderStatus(o.status);
    for(const h of o.history) h.status=normaliseOrderStatus(h.status);
    o.municipality ??= o.city ?? ""; o.ward ??= "";
  }
  for(const a of db.addresses){ a.municipality ??= a.city ?? ""; a.ward ??= ""; }
  for(const c of db.coupons){
    c.startsAt ??= ""; c.usageLimit ??= null; c.perCustomerLimit ??= null;
    c.scopeType ??= "all"; c.scopeId ??= "";
  }
  for(const st of db.staff) st.role=normaliseRole(st.role);
  for(const tk of db.tickets) for(const m of tk.messages) m.authorRole=normaliseRole(m.authorRole);
  for(const a of db.auditLogs) a.actorRole=normaliseRole(a.actorRole);
  return db;
}

export function adjustStock(db:DemoDb, productId:string, change:number, reason:string, actor:string): DemoDb {
  const next=structuredClone(db);
  const p=next.products.find(x=>x.id===productId);
  if(!p) throw new Error("Product not found");
  p.stock=Math.max(0,p.stock+change);
  next.inventoryLogs=[{id:`inv-${Date.now()}`,productId,change,reason,createdAt:new Date().toISOString(),actor},
    ...next.inventoryLogs];
  return next;
}

export function reportAggregates(db:DemoDb) {
  const live=db.orders.filter(o=>o.status!=="cancelled");
  const revenuePaisa=live.filter(o=>o.paymentStatus==="collected").reduce((s,o)=>s+o.totalPaisa,0);
  const grossPaisa=live.reduce((s,o)=>s+o.totalPaisa,0);
  const byStatus=Object.fromEntries(ORDER_STATUSES.map(s=>[s,db.orders.filter(o=>o.status===s).length]));
  const byProduct=new Map<string,{name:string;quantity:number;totalPaisa:number}>();
  for(const o of live) for(const i of o.items){
    const cur=byProduct.get(i.productId)??{name:i.name,quantity:0,totalPaisa:0};
    cur.quantity+=i.quantity; cur.totalPaisa+=i.unitPricePaisa*i.quantity; byProduct.set(i.productId,cur);
  }
  return { demo:true as const, totalOrders:db.orders.length, pendingOrders:byStatus.pending??0,
    deliveredOrders:byStatus.delivered??0, customers:db.customers.length, products:db.products.length,
    lowStock:db.products.filter(p=>p.stock<=p.lowStockThreshold),
    revenuePaisa, grossPaisa, discountsPaisa:live.reduce((s,o)=>s+o.discountPaisa,0),
    refundsPaisa:db.refunds.filter(r=>r.status==="processed").reduce((s,r)=>s+r.amountPaisa,0),
    byStatus, byProduct:[...byProduct.values()],
    openTickets:db.tickets.filter(x=>x.status!=="resolved"&&x.status!=="closed").length };
}
export function ordersToCsv(db:DemoDb): string {
  const esc=(v:string|number)=>`"${String(v).replace(/"/g,'""')}"`;
  const rows=[["demo_order_id","customer","status","payment_status","subtotal_paisa","discount_paisa","total_paisa","created_at"].join(",")];
  for(const o of db.orders) rows.push([o.id,o.customerName,o.status,o.paymentStatus,o.subtotalPaisa,o.discountPaisa,o.totalPaisa,o.createdAt].map(esc).join(","));
  return rows.join("\n");
}
export function withAudit(db:DemoDb, actorRole:Role, action:string, detail:string): DemoDb {
  db.auditLogs=[{id:`audit-${Date.now()}-${db.auditLogs.length}`,actorRole,action,detail,
    createdAt:new Date().toISOString()},...db.auditLogs];
  return db;
}
export const uid=(prefix:string)=>`${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
