import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import NotificationsSection from './NotificationsSection.tsx'

const api = vi.hoisted(() => ({
  getVapidPublicKey: vi.fn(),
  saveSubscription: vi.fn(),
  removeSubscription: vi.fn(),
}))
vi.mock('./pushApi.ts', () => api)

const household = {
  household: { id: 'h1', name: 'The Riveras' },
  role: 'owner',
  displayName: 'Alice',
} as CurrentHousehold

// A fake browser: permission, a service worker registration and its push
// subscription.
let permission: NotificationPermission
let answer: NotificationPermission
let subscription: PushSubscription | null
let registered: boolean
const unsubscribe = vi.fn(async () => {
  subscription = null
  return true
})
const subscribe = vi.fn(async () => {
  subscription = {
    endpoint: 'https://push.example.com/dev1',
    toJSON: () => ({
      endpoint: 'https://push.example.com/dev1',
      keys: { p256dh: 'pub', auth: 'sec' },
    }),
    unsubscribe,
  } as unknown as PushSubscription
  return subscription
})

function installBrowser() {
  vi.stubGlobal('PushManager', function PushManager() {})
  vi.stubGlobal('Notification', {
    get permission() {
      return permission
    },
    requestPermission: vi.fn(async () => {
      permission = answer
      return answer
    }),
  })
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: async () =>
        registered
          ? {
              pushManager: {
                getSubscription: async () => subscription,
                subscribe,
              },
            }
          : undefined,
    },
  })
}

function renderSection() {
  render(
    <HouseholdContext.Provider value={household}>
      <NotificationsSection />
    </HouseholdContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  permission = 'default'
  answer = 'granted'
  subscription = null
  registered = true
  installBrowser()
  api.getVapidPublicKey.mockResolvedValue('AQID')
  api.saveSubscription.mockResolvedValue(undefined)
  api.removeSubscription.mockResolvedValue(undefined)
})
afterEach(() => {
  vi.unstubAllGlobals()
  // @ts-expect-error -- removing the fake added above
  delete navigator.serviceWorker
})

describe('notifications on this device', () => {
  it('turns on: asks permission, subscribes and saves the device', async () => {
    renderSection()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Turn on notifications' }),
    )

    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3]),
    })
    expect(api.saveSubscription).toHaveBeenCalledWith({
      household_id: 'h1',
      endpoint: 'https://push.example.com/dev1',
      p256dh: 'pub',
      auth: 'sec',
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
    expect(await screen.findByText('On.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Turn off notifications' }),
    ).toBeInTheDocument()
  })

  it('turns off: forgets the device and unsubscribes', async () => {
    permission = 'granted'
    await subscribe()
    renderSection()

    // Opening Settings refreshes the saved device (time zone, household).
    expect(await screen.findByText('On.')).toBeInTheDocument()
    expect(api.saveSubscription).toHaveBeenCalledTimes(1)

    await userEvent.click(
      screen.getByRole('button', { name: 'Turn off notifications' }),
    )
    expect(api.removeSubscription).toHaveBeenCalledWith(
      'https://push.example.com/dev1',
    )
    expect(unsubscribe).toHaveBeenCalled()
    expect(
      await screen.findByRole('button', { name: 'Turn on notifications' }),
    ).toBeInTheDocument()
  })

  it('explains when the person says no', async () => {
    answer = 'denied'
    renderSection()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Turn on notifications' }),
    )
    expect(await screen.findByText(/Notifications are blocked/)).toBeVisible()
    expect(subscribe).not.toHaveBeenCalled()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows an error and stays off when saving fails', async () => {
    api.saveSubscription.mockRejectedValueOnce(new Error('Network down'))
    renderSection()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Turn on notifications' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    expect(unsubscribe).toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: 'Turn on notifications' }),
    ).toBeInTheDocument()
  })

  it('says when the browser can’t do it', async () => {
    // @ts-expect-error -- a browser without push
    delete window.PushManager
    renderSection()
    expect(
      await screen.findByText(/This browser can’t show notifications/),
    ).toBeInTheDocument()
  })

  it('asks iPhone users to add the app to the Home Screen', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
    )
    renderSection()
    expect(
      await screen.findByText(/add PetTrack to your Home Screen/),
    ).toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
