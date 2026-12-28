import * as React from "react";

export const inputStyles = "flex w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:border-purple-500 focus-visible:ring-4 focus-visible:ring-purple-500/15 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-200";

export const Input = React.forwardRef(({ className = "", type = "text", ...props }, ref) => {
  return (
    <input
      type={type}
      ref={ref}
      className={`${inputStyles} h-11 file:border-0 file:bg-transparent file:text-sm file:font-medium ${className}`}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef(({ className = "", ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={`${inputStyles} min-h-24 py-3 leading-relaxed resize-none ${className}`}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
