'use client'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

interface Question {
  title: string
  text?: string
  action: string
  danger?: boolean
}

const Context = createContext<(question: Question) => Promise<boolean>>(async () => false)
export const useConfirm = () => useContext(Context)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null)
  const [open, setOpen] = useState(false)
  const answer = useRef<(yes: boolean) => void>(undefined)

  const ask = useCallback((next: Question) => {
    answer.current?.(false)
    setQuestion(next)
    setOpen(true)
    return new Promise<boolean>((resolve) => (answer.current = resolve))
  }, [])

  const close = (yes: boolean) => {
    answer.current?.(yes)
    answer.current = undefined
    setOpen(false)
  }

  return (
    <Context.Provider value={ask}>
      {children}
      {question && (
        <Dialog
          open={open}
          onOpenChange={(next) => !next && close(false)}
          title={question.title}
          description={question.text}
          footer={
            <>
              <Button variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button variant={question.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
                {question.action}
              </Button>
            </>
          }
        />
      )}
    </Context.Provider>
  )
}
