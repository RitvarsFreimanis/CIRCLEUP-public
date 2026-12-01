import { useEffect, useState } from 'react'
import ArrowUpThinIcon from '@/assets/icons/arrow-up-thin.svg?react'

export const FishingHook = () => {
  const [scrollPercent, setScrollPercent] = useState(0)
  const [visible, setVisible] = useState(false)
  const [bottomOffset, setBottomOffset] = useState(72)

  useEffect(() => {
    const nav = document.getElementById('mobile-nav')
    const updateOffset = () => {
      const height = nav?.getBoundingClientRect().height ?? 0
      setBottomOffset(height > 0 ? height + 16 : 40)
    }
    updateOffset()
    const observer = nav && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateOffset)
      : null
    if (nav) observer?.observe(nav)
    window.addEventListener('resize', updateOffset)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateOffset)
    }
  }, [])

  useEffect(() => {
    const scrollContainer = document.querySelector('#scroll-container')
    if (!scrollContainer) return

    const handleScroll = () => {
      const scrollTop = scrollContainer.scrollTop
      const docHeight =
        scrollContainer.scrollHeight - scrollContainer.clientHeight
      const scrolled = docHeight > 0 ? Math.max(0, Math.min(100, (scrollTop / docHeight) * 100)) : 0
      setScrollPercent(scrolled)
      setVisible(scrollTop > 0)
    }

    handleScroll()
    scrollContainer.addEventListener('scroll', handleScroll)
    return () => scrollContainer.removeEventListener('scroll', handleScroll)
  }, [])

  const handleClick = () => {
    const scrollContainer = document.querySelector('#scroll-container')
    if (!scrollContainer) return
    scrollContainer.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div
      onClick={handleClick}
      style={{ bottom: bottomOffset }}
      className={`z-50 fixed max-md:-translate-x-1/2 left-1/2 md:left-1/4 size-13 rounded-full bg-white shadow-8 flex items-center justify-center cursor-pointer transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <svg className="absolute w-13 h-13 -rotate-90" viewBox="0 0 26 26">
        <circle
          cx="13"
          cy="13"
          r="11.5"
          stroke="#E5E7EB"
          strokeWidth="2"
          fill="none"
        />
        <circle
          cx="13"
          cy="13"
          r="11.5"
          stroke="#4ADE80"
          strokeWidth="2"
          fill="none"
          strokeDasharray={2 * Math.PI * 11.5}
          strokeDashoffset={2 * Math.PI * 11.5 * (1 - scrollPercent / 100)}
          strokeLinecap="round"
          className="transition-all duration-100"
        />
      </svg>
      <ArrowUpThinIcon className="text-primary size-6 relative z-10" />
    </div>
  )
}
