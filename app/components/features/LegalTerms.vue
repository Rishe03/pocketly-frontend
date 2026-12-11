<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

// Legal Terms (Figma 85:982 and the expanded frames): two tabs, numbered sections that open in place.
// Copy is from Figma with typos fixed, and limits/fees corrected to match how the app works.
const props = defineProps<{ tab: 'terms' | 'security' }>()

const auth = useAuthStore()

const terms = [
  { title: 'Acceptance of terms', body: `By creating a Pocketly account, you agree to these Terms & Conditions. If you do not agree, do not use the app.` },
  { title: 'Your account', body: `Pocketly is for all users. Give accurate details, keep your mobile number up to date and keep your MPIN to yourself. One person may hold one account.` },
  { title: 'Main balance & goal pockets', body: `Your Main Balance is for everyday spending. Goal pockets are savings envelopes inside your account. Moving money between them is free and instant. A pocket with a lock date cannot be withdrawn from until that date.` },
  { title: 'Cash-in, cash-out & transfer', body: `Cash-in and cash-out at partner cashiers and partner banks follow the limits and fees shown in the app before you confirm. Transfers to other Pocketly users are free. A completed transfer cannot be reversed unless the recipient agrees or we find an error.` },
  { title: 'Daily spending cap', body: `The Daily Spending Cap is a control you set yourself. It warns you at 80% of your limit and blocks spending from your Main Balance once you reach it, until 12:00 AM. It is a budgeting aid, not a guarantee against overspending.` },
  { title: 'Fees and limits', body: `Cash-in, cash-out, transfers to other Pocketly users and moves between your pockets are free. A bank transfer to a partner bank costs ₱10 per transfer, shown before you confirm. Fees for completed transactions are not refunded. A transaction cannot be more than your available balance. Cash-in and cash-out run from ${formatPesoTrim(CASH_IN_MIN)} to ${formatPesoTrim(CASH_IN_MAX)}, and transfers from ${formatPesoTrim(TRANSFER_MIN)} to ${formatPesoTrim(TRANSFER_MAX)}.` },
  { title: 'Changes and contact', body: `We may update these terms and will tell you in the app before changes take effect. If you have questions, reach us from Contact support in Profile.` }
]

const security = [
  { title: 'How we protect your money', body: `Your MPIN and personal data are encrypted in transit and at rest. Sensitive actions such as transfers and cash-outs ask for your MPIN every time, unless you switch this off in Settings.` },
  { title: 'Your MPIN and codes', body: `Never share your MPIN or one-time code with anyone, including people who say they are from Pocketly. We never ask for them.` },
  { title: 'Trusted devices', body: `Only sign in on devices you own. Three wrong MPIN tries pause sign-in for 30 seconds, and you are signed out after a minute without activity, so a phone left open does not stay open.` },
  { title: 'Spot a scam', body: `Be careful with unexpected links, fake cashiers, and anyone asking you to move money urgently. If something feels off, stop and contact us.` },
  { title: 'If something goes wrong', body: `Report a lost phone or unauthorised activity right away so we can lock your account. Review your Audit Logs regularly.` },
  { title: 'Audit trail', body: `MPIN changes, daily cap changes and other security settings are recorded in your Audit Logs so you can see what happened and when.` },
  { title: 'Privacy', body: `We only collect the data needed to run your account and meet legal requirements.` }
]

const sections = computed(() => (props.tab === 'terms' ? terms : security))

// Back / Continue return to where the reader came from (Login, Create Account or Profile)
const backTo = ref('/login')
const hasHistory = ref(false)
onMounted(() => {
  const back = window.history.state?.back
  hasHistory.value = typeof back === 'string'
  backTo.value = hasHistory.value ? back : auth.isLoggedIn ? '/settings' : '/login'
})
function onContinue() {
  if (hasHistory.value) useRouter().back()
  else if (window.opener) window.close() // opened in a new tab from Create Account
  else navigateTo(backTo.value)
}

const tabCls = (active: boolean) => [
  'flex h-[36px] flex-1 items-center justify-center rounded-[15px] text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:text-sm',
  active ? 'bg-white text-[#0b153b] shadow-[0_1px_3px_rgba(0,0,0,0.06)]' : 'text-[#4a5b73] hover:text-[#0b153b]'
]
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-[460px] lg:py-12">
    <div class="pt-[12px] lg:pt-0">
      <FeaturesScreenHeader
        title="Legal Terms"
        :back-to="backTo"
        back-label="Back"
      >
        <span class="flex items-center gap-[5px]">
          <img
            src="~/assets/icons/logo.svg"
            alt=""
            class="size-[22px]"
          >
          <span class="text-[8px] font-black text-[#0b153b]">POCKETLY.</span>
        </span>
      </FeaturesScreenHeader>
    </div>

    <nav
      aria-label="Legal documents"
      class="mx-[35px] mt-[12px] flex h-[44px] items-center gap-[4px] rounded-[18px] bg-[#e4eaf2] px-[4px]"
    >
      <NuxtLink
        to="/terms"
        replace
        :class="tabCls(tab === 'terms')"
        :aria-current="tab === 'terms' ? 'page' : undefined"
      >
        Terms &amp; Conditions
      </NuxtLink>
      <NuxtLink
        to="/security"
        replace
        :class="tabCls(tab === 'security')"
        :aria-current="tab === 'security' ? 'page' : undefined"
      >
        Security Policy
      </NuxtLink>
    </nav>

    <h1 class="sr-only">
      {{ tab === 'terms' ? 'Terms and Conditions' : 'Security Policy' }}
    </h1>

    <div class="mx-[35px] mt-[34px]">
      <details
        v-for="(s, i) in sections"
        :key="s.title"
        class="group border-b border-[#d9dfe8]"
      >
        <summary
          class="flex min-h-[48px] cursor-pointer list-none items-center gap-[24px] pl-[5px] pr-[16px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#153a6e] [&::-webkit-details-marker]:hidden"
        >
          <span class="w-[22px] text-[12px] font-medium text-[#4a5b73] lg:text-sm">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="flex-1 text-[12px] font-semibold text-[#0b153b] lg:text-sm">{{ s.title }}</span>
          <span
            class="grid shrink-0 place-items-center text-[#0b153b] transition-transform [details[open]_&]:rotate-180"
            aria-hidden="true"
          >
            <UIcon
              name="i-lucide-chevron-down"
              class="size-4"
            />
          </span>
        </summary>
        <p class="pb-[14px] pl-[5px] pr-[16px] text-[10px] leading-[15px] text-[#4a5b73] lg:text-xs lg:leading-5">
          {{ s.body }}
        </p>
      </details>
    </div>

    <div class="mt-auto px-[58px] pb-[32px] pt-8 lg:mt-10 lg:pb-0">
      <p class="mx-auto max-w-[250px] text-center text-[7px] text-[#4a5b73] lg:max-w-none lg:text-[10px]">
        By tapping continue with Pocketly, you agree with our Terms &amp; Conditions and Security Policy.
      </p>
      <button
        type="button"
        class="mt-[12px] flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:h-12 lg:text-sm"
        @click="onContinue"
      >
        Continue
      </button>
    </div>
  </div>
</template>
