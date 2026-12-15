"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { useFormStatus } from "react-dom";
import {
  initialActionState,
  type ActionState,
} from "@/lib/action-state";
import { Alert } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export type StateAction = (
  state: ActionState,
  formData: FormData,
) => Promise<ActionState>;

const subscribeNothing = () => () => {};

export function SubmitButton({
  children,
  className,
  pendingLabel,
}: {
  children: ReactNode;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn("btn btn-primary", className)}
    >
      {pending ? (
        <>
          <Loader2 size={15} className="animate-spin" />
          {pendingLabel ?? "Menyimpan…"}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  submitLabel = "Simpan",
  className,
  secondary,
  onSuccess,
  resetOnSuccess = false,
  footerClassName,
}: {
  action: StateAction;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
  secondary?: ReactNode;
  onSuccess?: () => void;
  resetOnSuccess?: boolean;
  footerClassName?: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state.ok) {
      onSuccess?.();
      if (resetOnSuccess) {
        // Reset is a side effect of a completed action, not derived state.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFormKey((key) => key + 1);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  return (
    <form key={formKey} action={formAction} className={cn("space-y-4", className)}>
      {state.message ? (
        <Alert tone={state.ok ? "success" : "danger"}>{state.message}</Alert>
      ) : null}
      {children}
      <div
        className={cn(
          "flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4",
          footerClassName,
        )}
      >
        {secondary}
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

export function DrawerModal({
  open,
  onClose,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  // Hydration-safe "is the browser ready for a portal" flag.
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        style={wide ? { maxWidth: 780 } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface/95 px-5 py-4 backdrop-blur sm:px-6">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-btn h-8 w-8 rounded-lg"
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ModalForm({
  trigger,
  triggerClassName,
  title,
  description,
  action,
  submitLabel = "Simpan",
  children,
  wide,
  secondary,
}: {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  description?: string;
  action: StateAction;
  submitLabel?: string;
  children: ReactNode;
  wide?: boolean;
  secondary?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={triggerClassName ?? "btn btn-primary"}
      >
        {trigger}
      </button>
      <DrawerModal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
        wide={wide}
      >
        <ActionForm
          action={action}
          submitLabel={submitLabel}
          onSuccess={() => setOpen(false)}
          secondary={
            secondary ?? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setOpen(false)}
              >
                Batal
              </button>
            )
          }
        >
          {children}
        </ActionForm>
      </DrawerModal>
    </>
  );
}

export function ConfirmForm({
  action,
  message,
  children,
  label,
  className,
}: {
  action: (formData: FormData) => void | Promise<void>;
  message: string;
  children?: ReactNode;
  label: ReactNode;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
      className="inline"
    >
      {children}
      <button type="submit" className={className ?? "btn btn-sm btn-danger-soft"}>
        {label}
      </button>
    </form>
  );
}

export function ButtonLink({
  href,
  children,
  className,
  target,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  target?: string;
}) {
  return (
    <a
      href={href}
      className={className ?? "btn btn-outline"}
      target={target}
      rel={target === "_blank" ? "noopener noreferrer" : undefined}
    >
      {children}
    </a>
  );
}
