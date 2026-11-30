"use client"

import * as React from "react"
import { cn } from "cn"

import { Cancel01, Search01 } from "@/assets/icons"
import { InputWrapper, type InputSize } from "./input"

type SearchFieldProps = Omit<
  React.ComponentProps<"input">,
  "type" | "value" | "onChange" | "size"
> & {
  value: string
  onValueChange: (value: string) => void
  /** Read by screen readers; defaults to the placeholder. */
  label?: string
  size?: InputSize
  /** Classes for the field's box, e.g. its width. */
  className?: string
  inputClassName?: string
}

/**
 * The design system's text input with a search icon and its own clear
 * button, which replaces the browser's. Escape clears it too.
 */
function SearchField({
  value,
  onValueChange,
  label,
  size = "small",
  className,
  inputClassName,
  placeholder,
  onKeyDown,
  ref,
  ...inputProps
}: SearchFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  return (
    <InputWrapper size={size} className={className}>
      <Search01 className="shrink-0" />
      <input
        ref={inputRef}
        type="search"
        aria-label={label ?? placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          // Clears before anything else uses Escape, e.g. closing a dialog.
          if (event.key === "Escape" && value) {
            event.preventDefault()
            event.stopPropagation()
            onValueChange("")
          }
          onKeyDown?.(event)
        }}
        className={cn(
          "w-full min-w-0 bg-transparent font-work text-text-primary outline-none placeholder:text-text-muted",
          inputClassName
        )}
        {...inputProps}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onValueChange("")
            inputRef.current?.focus()
          }}
          className="-m-1 flex shrink-0 cursor-pointer items-center justify-center rounded-full p-1 text-icon-secondary transition-colors hover:bg-neutral-100 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-focus"
        >
          <Cancel01 />
        </button>
      )}
    </InputWrapper>
  )
}

export { SearchField }
export type { SearchFieldProps }
