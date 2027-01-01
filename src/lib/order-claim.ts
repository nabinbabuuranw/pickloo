import { normaliseNepalMobile } from "./validation";
export type ClaimDecision = "attach" | "already-mine" | "conflict" | "locked" | "reject";
export function claimDecision(input:{orderClerkUserId:string|null;currentUserId:string;codeOk:boolean;locked:boolean;consumed?:boolean}):ClaimDecision{
  if(input.locked) return "locked";
  if(!input.codeOk) return "reject";
  if(input.orderClerkUserId===input.currentUserId) return "already-mine";
  if(input.orderClerkUserId) return "conflict";
  if(input.consumed) return "reject";
  return "attach";
}
export function nextClaimAttempts(attempts:number){const n=attempts+1;return{attempts:n,locked:n>=5};}
export function phonesMatch(submitted:string,stored:string){
  const a=normaliseNepalMobile(submitted); const b=normaliseNepalMobile(stored);
  return Boolean(a&&b&&a===b);
}
export const CLAIM_GENERIC_ERROR="We could not match that order. Check the order ID, phone number and code.";
