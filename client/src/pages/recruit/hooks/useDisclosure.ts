import { useState } from 'react'

/** 창을 열고 닫거나 칸을 접고 펴는 상태. 처음에는 닫혀 있다. */
export function useDisclosure() {
  const [isOpen, setOpen] = useState(false)

  return {
    isOpen,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen((current) => !current),
  }
}
