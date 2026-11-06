import { MonitorIcon, MoonIcon, SunIcon } from '../ui/Icon'
import { SelectMenu, type SelectMenuOption } from '../ui/SelectMenu'
import { useResolvedTheme, useThemePreference, type ThemePreference } from './theme'

const labels: Record<ThemePreference, string> = { system: 'System', light: 'Light', dark: 'Dark' }

const options: SelectMenuOption<ThemePreference>[] = [
  { value: 'system', label: 'Match my device', icon: <MonitorIcon size={18} /> },
  { value: 'light', label: 'Light', icon: <SunIcon size={18} /> },
  { value: 'dark', label: 'Dark', icon: <MoonIcon size={18} /> },
]

/** Header control: system / light / dark, remembered in localStorage ("tangent.theme"). */
export function ThemeToggle() {
  const [pref, setPref] = useThemePreference()
  const resolved = useResolvedTheme()
  const Icon = pref === 'system' ? MonitorIcon : resolved === 'dark' ? MoonIcon : SunIcon
  return (
    <SelectMenu
      triggerLabel={`Colour theme: ${labels[pref]}`}
      menuLabel="Theme"
      trigger={<Icon size={20} />}
      triggerClassName="grid size-11 place-items-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink aria-expanded:bg-surface-2 aria-expanded:text-ink"
      options={options}
      value={pref}
      onChange={setPref}
    />
  )
}
