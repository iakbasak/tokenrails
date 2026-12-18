export function Card() {
  return (
    <div>
      <div className="bg-surface p-4 rounded-md" /> {/* expect: ok */}
      <div className="bg-[#7a3e1d]" /> {/* expect: bg-brand */}
      <div className="p-[16px]" /> {/* expect: p-4 */}
      <div className="p-[1rem]" /> {/* expect: p-4 */}
      <div className="text-[#FFFFFF]" /> {/* expect: text-surface */}
      <div className="bg-[var(--color-brand)]" /> {/* expect: bg-brand */}
      <div className="border-[#7a3e1e]" /> {/* expect: border-brand */}
      <div className="bg-blue-600" /> {/* expect: flag */}
    </div>
  )
}
