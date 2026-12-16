export function getThemeClasses(theme: string = 'emerald') {
  switch (theme) {
    case 'blue':
      return {
        bg: 'bg-blue-600',
        text: 'text-blue-600',
        border: 'border-blue-600',
        hoverBg: 'hover:bg-blue-700',
        lightBg: 'bg-blue-50',
        ring: 'focus:ring-blue-500/20',
        badgeBg: 'bg-blue-100 text-blue-800 border-blue-300',
      };
    case 'amber':
      return {
        bg: 'bg-amber-600',
        text: 'text-amber-600',
        border: 'border-amber-600',
        hoverBg: 'hover:bg-amber-700',
        lightBg: 'bg-amber-50',
        ring: 'focus:ring-amber-500/20',
        badgeBg: 'bg-amber-100 text-amber-800 border-amber-300',
      };
    case 'violet':
      return {
        bg: 'bg-violet-600',
        text: 'text-violet-600',
        border: 'border-violet-600',
        hoverBg: 'hover:bg-violet-700',
        lightBg: 'bg-violet-50',
        ring: 'focus:ring-violet-500/20',
        badgeBg: 'bg-violet-100 text-violet-800 border-violet-300',
      };
    case 'rose':
      return {
        bg: 'bg-rose-600',
        text: 'text-rose-600',
        border: 'border-rose-600',
        hoverBg: 'hover:bg-rose-700',
        lightBg: 'bg-rose-50',
        ring: 'focus:ring-rose-500/20',
        badgeBg: 'bg-rose-100 text-rose-800 border-rose-300',
      };
    case 'slate':
      return {
        bg: 'bg-slate-700',
        text: 'text-slate-700',
        border: 'border-slate-700',
        hoverBg: 'hover:bg-slate-800',
        lightBg: 'bg-slate-100',
        ring: 'focus:ring-slate-500/20',
        badgeBg: 'bg-slate-200 text-slate-800 border-slate-300',
      };
    case 'emerald':
    default:
      return {
        bg: 'bg-emerald-600',
        text: 'text-emerald-600',
        border: 'border-emerald-600',
        hoverBg: 'hover:bg-emerald-700',
        lightBg: 'bg-emerald-50',
        ring: 'focus:ring-emerald-500/20',
        badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      };
  }
}
