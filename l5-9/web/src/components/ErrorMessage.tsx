interface ErrorMessageProps {
  children: React.ReactNode;
  className?: string;
}

/** 统一的合约/操作错误展示：紧凑红底块，无多余图标 */
export function ErrorMessage({ children, className = '' }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className={`rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error ${className}`}
    >
      {children}
    </div>
  );
}
