export function Card() {
  return (
    <div>
      <div className="bg-surface p-6 rounded-md" /> {/* expect: ok */}
      <div className="bg-[#7a3e1d]" /> {/* expect: bg-brand */}
      <div className="hover:bg-[#5c2c12]" /> {/* expect: bg-brand-strong */}
      <div className="p-[16px]" /> {/* expect: p-4 */}
      <div className="p-[15px]" /> {/* expect: p-4 */}
      <div className="mt-[1rem]" /> {/* expect: mt-4 */}
      <div className="text-[#fff]" /> {/* expect: text-surface */}
      <div className="bg-red-500" /> {/* expect: flag */}
      <div className="p-5" /> {/* expect: p-4 or p-6 */}
      <div className="-mt-2 m-auto w-5 lg:gap-x-4" /> {/* expect: ok */}
      <div className="md:px-3" /> {/* expect: flag */}
      <div style={{ padding: 16 }} /> {/* expect: p-4 */}
      <div style={{ color: '#2b1d14' }} /> {/* expect: text-ink */}
      <div className={cn('rounded-[12px]', active && 'bg-brand')} /> {/* expect: rounded-md */}
    </div>
  )
}
