export default function ContextHelp({ title = '¿Para qué sirve?', children, open = false }) {
  return <details className="merchant-context-help" open={open || undefined}>
    <summary>{title}</summary><div>{children}</div>
  </details>;
}
