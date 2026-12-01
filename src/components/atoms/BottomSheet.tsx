import React, { useEffect, useRef, useState } from 'react'

interface BottomSheetProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  snapPoints?: Array<number>
  initialSnap?: number
  handleContent?: React.ReactNode
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  children,
  snapPoints = [0.3, 0.7],
  initialSnap = 0,
  handleContent,
}) => {
  const [currentSnap, setCurrentSnap] = useState(initialSnap)
  const [isDragging, setIsDragging] = useState(false)
  const [startY, setStartY] = useState(0)
  const [currentY, setCurrentY] = useState(0)
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) {
      setCurrentSnap(initialSnap)
    }
  }, [isOpen, initialSnap])

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true)
    setStartY(e.touches[0].clientY)
    setCurrentY(e.touches[0].clientY)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return
    setCurrentY(e.touches[0].clientY)
  }

  const handleTouchEnd = () => {
    if (!isDragging) return
    setIsDragging(false)

    const deltaY = currentY - startY
    const windowHeight = window.innerHeight
    const currentHeight = snapPoints[currentSnap] * windowHeight

    if (deltaY > 100) {
      if (currentSnap > 0) {
        setCurrentSnap(currentSnap - 1)
      } else {
        onClose()
      }
    } else if (deltaY < -100) {
      if (currentSnap < snapPoints.length - 1) {
        setCurrentSnap(currentSnap + 1)
      }
    }
  }

  const getTranslateY = () => {
    if (isDragging && isOpen) {
      const deltaY = currentY - startY
      const currentHeight = snapPoints[currentSnap] * window.innerHeight
      const newHeight = Math.max(
        0,
        Math.min(window.innerHeight, currentHeight - deltaY),
      )
      return `${100 - (newHeight / window.innerHeight) * 100}%`
    }
    return `${100 - snapPoints[currentSnap] * 100}%`
  }

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/20 z-100 md:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl z-101 md:hidden transition-transform duration-300 ease-out"
        style={{
          transform: `translateY(${isOpen ? getTranslateY() : '100%'})`,
          maxHeight: '90vh',
        }}
      >
        <div
          className="w-full py-4 cursor-grab active:cursor-grabbing"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {handleContent ?? (
            <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto" />
          )}
        </div>
        <div
          className="overflow-y-auto"
          style={{ maxHeight: 'calc(90vh - 60px)' }}
        >
          {children}
        </div>
      </div>
    </>
  )
}
