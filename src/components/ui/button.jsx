import * as React from "react";

export const Button = React.forwardRef(({
  className = "",
  variant = "default",
  size = "default",
  asChild = false,
  children,
  ...props
}, ref) => {
  const baseStyles = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer [&_svg]:shrink-0";

  const variants = {
    default: "btn-premium text-white",
    secondary: "bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200/80 hover:border-slate-300",
    outline: "border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700",
    ghost: "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
    "ghost-danger": "text-slate-500 hover:text-rose-600 hover:bg-rose-50",
    light: "bg-slate-900 text-white hover:bg-slate-800 shadow-sm",
    accent: "border border-purple-200 bg-purple-50 hover:bg-purple-100/80 hover:border-purple-300 text-purple-700",
    danger: "bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200 hover:border-rose-300",
  };

  const sizes = {
    default: "h-10 px-4 text-sm",
    sm: "h-8 rounded-lg px-3 text-xs",
    lg: "h-12 rounded-xl px-6 text-base",
    icon: "h-10 w-10 p-0",
    "icon-sm": "h-8 w-8 rounded-lg p-0",
    "icon-lg": "h-12 w-12 p-0",
  };

  const variantClass = variants[variant] || variants.default;
  const sizeClass = sizes[size] || sizes.default;

  return (
    <button
      ref={ref}
      className={`${baseStyles} ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
});

Button.displayName = "Button";
