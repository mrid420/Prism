import { useEffect, useState } from "react"

const FRAME_FPS = 30

function getFrameUrls(animationData) {
  return animationData.assets
    .filter(asset => asset.t === "seq" && asset.p)
    .sort((a, b) => {
      const aNum = Number.parseInt(a.id.replace("imgSeq_", ""), 10)
      const bNum = Number.parseInt(b.id.replace("imgSeq_", ""), 10)
      return aNum - bNum
    })
    .map(asset => asset.p)
}

export default function P1SequenceLoader({ className }) {
  const [frames, setFrames] = useState([])
  const [frameIndex, setFrameIndex] = useState(0)

  useEffect(() => {
    let cancelled = false
    import("../assets/p1.json")
      .then((module) => {
        if (!cancelled) setFrames(getFrameUrls(module.default))
      })
      .catch(() => {
        if (!cancelled) setFrames([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (frames.length === 0) return undefined
    const intervalId = window.setInterval(() => {
      setFrameIndex(index => (index + 1) % frames.length)
    }, 1000 / FRAME_FPS)
    return () => window.clearInterval(intervalId)
  }, [frames])

  if (frames.length === 0) {
    return <span className="spinner input-textarea-extraction-spinner" aria-hidden="true" />
  }

  return (
    <img
      src={frames[frameIndex]}
      alt=""
      className={className}
      draggable={false}
    />
  )
}
