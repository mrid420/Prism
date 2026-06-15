import anim1 from "../assets/anim1.webp"

export default function P1SequenceLoader({ className }) {
  return (
    <img
      src={anim1}
      alt=""
      className={className}
      draggable={false}
    />
  )
}
