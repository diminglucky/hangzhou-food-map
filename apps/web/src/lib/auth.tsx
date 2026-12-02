import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getMe, login, logout, register } from './api'
import type { PublicUser } from '../types'

type AuthContextValue = {
  user: PublicUser | null
  isLoading: boolean
  login: (input: { email: string; password: string }) => Promise<PublicUser>
  register: (input: { email: string; password: string; displayName: string }) => Promise<PublicUser>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
    retry: false,
    staleTime: 30_000,
  })

  const handleLogin = useCallback(
    async (input: { email: string; password: string }) => {
      const result = await login(input)
      queryClient.setQueryData(['me'], { user: result.user })
      return result.user
    },
    [queryClient],
  )

  const handleRegister = useCallback(
    async (input: { email: string; password: string; displayName: string }) => {
      const result = await register(input)
      queryClient.setQueryData(['me'], { user: result.user })
      return result.user
    },
    [queryClient],
  )

  const handleLogout = useCallback(async () => {
    await logout()
    queryClient.setQueryData(['me'], { user: null })
    queryClient.removeQueries({ queryKey: ['contributions'] })
  }, [queryClient])

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] })
  }, [queryClient])

  const user = meQuery.data?.user ?? null
  const isLoading = meQuery.isLoading
  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, login: handleLogin, register: handleRegister, logout: handleLogout, refresh }),
    [user, isLoading, handleLogin, handleRegister, handleLogout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
