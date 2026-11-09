'use client'

import { motion, useReducedMotion } from 'framer-motion'

type Props = {
  children: React.ReactNode
  className?: string
  delay?: number
  y?: number
}

/** Fade + rise on scroll. Collapses to a plain element when motion is reduced. */
export function Reveal({ children, className, delay = 0, y = 22 }: Props) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-70px' }}
      transition={{ duration: 0.55, delay, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.div>
  )
}
