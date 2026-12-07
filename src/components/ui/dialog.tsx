import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useSheetGesture } from "./sheetGesture"

const Dialog = DialogPrimitive.Root

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
))
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /**
   * `sheet`: under 900 px, the dialog rises from the bottom of the visible area and follows the
   * keyboard (`index.css`, `[data-presentation="sheet"]`); centred from 900 px. Forms only:
   * confirmations stay centred. Adapt 2026-12-07: an iOS grabber, and a drag down closes it.
   */
  presentation?: "center" | "sheet"
  /** Sheets only: opens at half height (medium detent) and expands by dragging up, for long lists. */
  expandable?: boolean
  /**
   * `false` when the content brings its own « Annuler / OK » bar (sheets 2026-12-07): the round
   * close button is not shown, and stays only for the drag down, which closes through it.
   */
  closeButton?: boolean
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, presentation = "center", expandable = false, closeButton = true, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onFocus, ...props }, ref) => {
  const sheet = presentation === "sheet"
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const overlayRef = React.useRef<HTMLDivElement>(null)
  const closeRef = React.useRef<HTMLButtonElement>(null)
  const gesture = useSheetGesture({ enabled: sheet, expandable: sheet && expandable, contentRef, overlayRef, closeRef })
  const setContent = React.useCallback((node: HTMLDivElement | null) => {
    contentRef.current = node
    if (typeof ref === "function") ref(node)
    else if (ref) ref.current = node
    if (node && sheet && expandable) node.dataset.detent = "medium"
  }, [ref, sheet, expandable])
  return (
    <DialogPortal>
      <DialogOverlay ref={overlayRef} data-sheet-overlay={sheet ? "" : undefined} />
      <DialogPrimitive.Content
        ref={setContent}
        data-presentation={sheet ? "sheet" : undefined}
        className={cn(
          "fixed left-[50%] top-[50%] z-50 grid w-[calc(100%_-_2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
          className
        )}
        onPointerDown={event => { onPointerDown?.(event); if (!event.defaultPrevented) gesture.onPointerDown(event) }}
        onPointerMove={event => { onPointerMove?.(event); gesture.onPointerMove(event) }}
        onPointerUp={event => { onPointerUp?.(event); gesture.onPointerEnd(event) }}
        onPointerCancel={event => { onPointerCancel?.(event); gesture.onPointerEnd(event) }}
        onFocus={event => { onFocus?.(event); gesture.onFocus(event) }}
        {...props}
      >
        {sheet && <div className="sheet-grabber" data-sheet-handle="" aria-hidden="true" />}
        {children}
        <DialogPrimitive.Close ref={closeRef} hidden={!closeButton} tabIndex={closeButton ? undefined : -1} className={cn("dialog-close absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground", !closeButton && "hidden")}>
          <X className="h-4 w-4" />
          <span className="sr-only">Fermer</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-sheet-handle=""
    className={cn(
      "flex flex-col space-y-1.5 text-center sm:text-left",
      className
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
