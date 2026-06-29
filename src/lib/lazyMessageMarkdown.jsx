import { lazy, Suspense } from "react"

const MessageMarkdownInner = lazy(() =>
  import("./messageMarkdown.jsx").then((module) => ({ default: module.MessageMarkdown }))
)

export function MessageMarkdown({ text, className = "" }) {
  return (
    <Suspense fallback={<span className={className}>{text}</span>}>
      <MessageMarkdownInner text={text} className={className} />
    </Suspense>
  )
}
