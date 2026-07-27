-- Harden SECURITY DEFINER functions that should not be callable via the Data API.
-- These remain usable as triggers / internal DB functions.

revoke all on function public.create_profile_for_new_user() from public;
revoke all on function public.create_profile_for_new_user() from anon;
revoke all on function public.create_profile_for_new_user() from authenticated;

revoke all on function public.protect_profile_privileges() from public;
revoke all on function public.protect_profile_privileges() from anon;
revoke all on function public.protect_profile_privileges() from authenticated;

revoke all on function public.rls_auto_enable() from public;
revoke all on function public.rls_auto_enable() from anon;
revoke all on function public.rls_auto_enable() from authenticated;

-- Keep purge callable by signed-in clients (App calls it via supabase.rpc).
revoke all on function public.purge_expired_deleted_conversations() from public;
revoke all on function public.purge_expired_deleted_conversations() from anon;
grant execute on function public.purge_expired_deleted_conversations() to authenticated;
