import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export function AiMarkdown({ children }: { children: string }) {
  return <div className="ai-markdown">
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => <div className="mb-1.5 mt-2 text-[13px] font-semibold text-ink first:mt-0">{children}</div>,
        h2: ({ children }) => <div className="mb-1.5 mt-2 text-[12px] font-semibold text-ink first:mt-0">{children}</div>,
        h3: ({ children }) => <div className="mb-1 mt-2 text-[11px] font-semibold text-ink first:mt-0">{children}</div>,
        p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
        ul: ({ children }) => <ul className="my-1.5 list-disc space-y-0.5 pl-4 first:mt-0 last:mb-0">{children}</ul>,
        ol: ({ children }) => <ol className="my-1.5 list-decimal space-y-0.5 pl-4 first:mt-0 last:mb-0">{children}</ol>,
        li: ({ children }) => <li className="pl-0.5">{children}</li>,
        strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
        em: ({ children }) => <em className="text-slate-600">{children}</em>,
        code: ({ children, className }) => className
          ? <code className="my-1 block overflow-x-auto rounded-md bg-slate-900 p-2 font-mono text-[10px] leading-5 text-slate-100">{children}</code>
          : <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">{children}</code>,
        a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer" className="text-brand-600 underline underline-offset-2">{children}</a>,
        blockquote: ({ children }) => <blockquote className="my-1.5 border-l-2 border-brand-200 pl-2.5 text-slate-500">{children}</blockquote>,
        table: ({ children }) => <div className="my-2 overflow-x-auto rounded-md border border-line"><table className="w-full border-collapse text-left text-[10px]">{children}</table></div>,
        thead: ({ children }) => <thead className="bg-slate-50 text-slate-500">{children}</thead>,
        th: ({ children }) => <th className="border-b border-line px-2 py-1.5 font-medium">{children}</th>,
        td: ({ children }) => <td className="border-b border-line px-2 py-1.5 align-top last:border-0">{children}</td>,
        hr: () => <hr className="my-2 border-line" />,
      }}
    >
      {children}
    </ReactMarkdown>
  </div>
}
