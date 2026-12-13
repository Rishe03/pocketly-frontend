export const useNavItems = () => {
  // The router's route changes as soon as a tab is tapped; useRoute() waits for the old page
  // to finish fading out, which would make the nav lag behind the tap
  const route = useRouter().currentRoute

  const items = [
    { label: 'Home', to: '/', icon: 'i-lucide-house' },
    { label: 'Pockets', to: '/pockets', icon: 'i-lucide-wallet' },
    { label: 'Insights', to: '/stats', icon: 'i-lucide-chart-line' },
    { label: 'Profile', to: '/settings', icon: 'i-lucide-user' }
  ]

  const isActive = (to: string) =>
    to === '/' ? route.value.path === '/' : route.value.path.startsWith(to)

  return { items, isActive }
}
