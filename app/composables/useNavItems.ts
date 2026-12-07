export const useNavItems = () => {
  const route = useRoute()

  const items = [
    { label: 'Home', to: '/', icon: 'i-lucide-house' },
    { label: 'Pockets', to: '/pockets', icon: 'i-lucide-wallet' },
    { label: 'Insights', to: '/stats', icon: 'i-lucide-chart-line' },
    { label: 'Profile', to: '/settings', icon: 'i-lucide-user' }
  ]

  const isActive = (to: string) =>
    to === '/' ? route.path === '/' : route.path.startsWith(to)

  return { items, isActive }
}
