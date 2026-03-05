import { useEffect, useRef } from 'react'
import { Message } from '../store'

interface Props {
  messages: Message[]
  streamingText: string
  thinkingText: string
}

export function MessageList({ messages, streamingText, thinkingText }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingText, thinkingText])

  return (
    <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col gap-1 py-2">
      {messages.map(msg => (
        <MessageBubble key={msg.id} message={msg} />
      ))}

      {thinkingText && (
        <div className="flex items-start gap-2 px-3 py-1.5 animate-fade-in">
          <Avatar />
          <div className="bg-white/5 rounded-xl px-3 py-2 border border-white/10 max-w-[85%]">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-violet-400 text-[10px] font-medium">thinking</span>
              <PulseDots />
            </div>
            <p className="text-white/40 text-xs italic">{thinkingText}</p>
          </div>
        </div>
      )}

      {streamingText && (
        <div className="flex items-start gap-2 px-3 py-1.5">
          <Avatar />
          <div className="bg-white/10 rounded-xl px-3 py-2 border border-violet-500/20 max-w-[85%]">
            <FormattedText text={streamingText} />
            <span className="inline-block w-0.5 h-3.5 bg-violet-400 ml-0.5 animate-blink align-middle" />
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  )
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user'
  return (
    <div className={`flex items-start gap-2 px-3 py-1 ${isUser ? 'flex-row-reverse' : ''}`}>
      {!isUser && <Avatar />}
      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
        isUser
          ? 'bg-violet-600/30 border border-violet-500/30 text-white ml-auto'
          : 'bg-white/10 border border-white/10 text-white/90'
      }`}>
        <FormattedText text={message.content} />
      </div>
    </div>
  )
}

function Avatar() {
  return (
    <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
      <span className="text-[9px] font-bold text-white">O</span>
    </div>
  )
}

function PulseDots() {
  return (
    <div className="flex gap-0.5 items-center">
      {[0, 1, 2].map(i => (
        <div key={i} className="w-1 h-1 rounded-full bg-violet-400 animate-bounce"
          style={{ animationDelay: `${i * 150}ms` }} />
      ))}
    </div>
  )
}

// Basic markdown: **bold**, `code`, ```code blocks```, newlines
function FormattedText({ text }: { text: string }) {
  // Handle code blocks first
  const parts = text.split(/(```[\s\S]*?```)/g)
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((part, i) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const code = part.slice(3, -3).replace(/^\w*\n/, '') // strip language tag
          return (
            <code key={i} className="block bg-black/30 rounded-lg px-2 py-1.5 my-1 text-xs font-mono text-green-300 overflow-x-auto">
              {code}
            </code>
          )
        }
        // Inline formatting
        return <InlineFormatted key={i} text={part} />
      })}
    </span>
  )
}

function InlineFormatted({ text }: { text: string }) {
  // Bold **text** and inline `code`
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**'))
          return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>
        if (part.startsWith('`') && part.endsWith('`'))
          return <code key={i} className="bg-white/10 px-1 py-0.5 rounded text-xs font-mono text-violet-300">{part.slice(1, -1)}</code>
        return <span key={i}>{part}</span>
      })}
    </>
  )
}
