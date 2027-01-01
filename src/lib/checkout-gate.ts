/** Option A flag, default OFF (Option B guest checkout is live). Rollback = unset/false. */
export function loginRequiredAtCheckout(env:Record<string,string|undefined>=process.env):boolean{
  return env.REQUIRE_LOGIN_AT_CHECKOUT==="true";
}
