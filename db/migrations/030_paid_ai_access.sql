-- Provision after payment using the trusted database operator account.
CREATE TABLE IF NOT EXISTS public.paid_ai_access (
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id text REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);
--> statement-breakpoint
ALTER TABLE public.paid_ai_access ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.paid_ai_access FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.paid_ai_access TO authenticated;
--> statement-breakpoint
DROP POLICY IF EXISTS read_own_paid_access ON public.paid_ai_access;
--> statement-breakpoint
CREATE POLICY read_own_paid_access ON public.paid_ai_access FOR SELECT TO authenticated
USING (user_id = auth.user_id() AND public.is_active_workspace_member(workspace_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.has_paid_ai_access(target_workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.paid_ai_access
    WHERE workspace_id = target_workspace_id AND user_id = auth.user_id() AND expires_at > now());
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.has_paid_ai_access(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.has_paid_ai_access(uuid) TO authenticated;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.check_ai_reservation_entitlement()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM auth.user_id() OR NOT public.has_paid_ai_access(NEW.workspace_id) THEN
    RAISE EXCEPTION 'Paid AI access is required' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS require_paid_ai ON public.cloud_ai_generation_logs;
--> statement-breakpoint
CREATE TRIGGER require_paid_ai BEFORE INSERT ON public.cloud_ai_generation_logs
FOR EACH ROW EXECUTE FUNCTION public.check_ai_reservation_entitlement();
--> statement-breakpoint
NOTIFY pgrst, 'reload schema';
