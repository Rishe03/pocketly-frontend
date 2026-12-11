export const usePinInput = (options: {
  disabled: () => boolean
  onComplete: (pin: string) => void
  length?: number
}) => {
  const length = options.length ?? 4
  const pin = ref('')
  const pressed = ref<string[]>([])

  function addDigit(digit: string) {
    if (options.disabled() || pin.value.length >= length) return
    pin.value += digit
    if (pin.value.length === length) options.onComplete(pin.value)
  }

  function deleteDigit() {
    if (options.disabled()) return
    pin.value = pin.value.slice(0, -1)
  }

  function reset() {
    pin.value = ''
  }

  const press = (key: string) => {
    if (!pressed.value.includes(key)) pressed.value.push(key)
  }
  const release = (key: string) => {
    pressed.value = pressed.value.filter(k => k !== key)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (/^\d$/.test(e.key)) {
      e.preventDefault()
      if (e.repeat) return
      press(e.key)
      addDigit(e.key)
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      press('Backspace')
      deleteDigit()
    }
  }
  const onKeyUp = (e: KeyboardEvent) => release(e.key)
  const clearPressed = () => {
    pressed.value = []
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearPressed)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', clearPressed)
  })

  return { pin, pressed, addDigit, deleteDigit, reset }
}
