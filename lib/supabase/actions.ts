'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { SITE_URL } from '@/lib/site-config'
import { createClient } from '@/lib/supabase/server'

export async function login(formData: any) {
  const supabase = await createClient()

  const data = {
    email: formData.email,
    password: formData.password,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/', 'layout')
  return { success: true }
}

export async function signup(formData: { email: string; password: string; name: string }) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email: formData.email,
    password: formData.password,
    options: {
      data: { name: formData.name },
      emailRedirectTo: new URL('/auth/callback?next=/username', SITE_URL).href,
    },
  })

  if (error) return { error: error.message }
  if (!data.session) return {
    requiresConfirmation: true,
    message: 'Please check your email inbox to confirm your account before signing in.',
  }

  revalidatePath('/', 'layout')
  return { success: true }
}

export async function logout() {
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut()

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/', 'layout')
  redirect('/')
}

export async function resetPassword(email: string) {
  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: new URL('/auth/callback?next=/reset-password', SITE_URL).href,
  })

  if (error) {
    return { error: error.message }
  }

  return { success: true }
}

export async function verifyRecoveryOtp(email: string, token: string) {
  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: 'recovery',
  })

  if (error) {
    return { error: error.message }
  }

  return { success: true }
}

export async function updatePassword(password: string) {
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    return { error: error.message }
  }

  return { success: true }
}

export async function searchUsers(query: string) {
  const supabase = await createClient()
  const { data: { user: me } } = await supabase.auth.getUser()
  
  let builder = supabase
    .from('public_profiles')
    .select('id, name, username, avatar, banner, status, profession, bio, pronouns, location, links, created_at, last_seen_at')
    .or(`name.ilike.%${query}%,username.ilike.%${query}%`)
    .limit(10)

  if (me) {
    builder = builder.neq('id', me.id)
  }

  const { data, error } = await builder

  if (error) {
    return { error: error.message, data: [] }
  }

  return { data }
}

export async function updateUsername(username: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('profiles')
    .update({ username })
    .eq('id', user.id)

  if (error) {
    return { error: error.message }
  }

  return { success: true }
}

export async function updateProfile(data: any) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('profiles')
    .update(data)
    .eq('id', user.id)

  if (error) {
    return { error: error.message }
  }

  return { success: true }
}

export async function uploadFile(formData: FormData) {
  const supabase = await createClient()
  const bucket = formData.get('bucket') as string
  const path = formData.get('path') as string
  const file = formData.get('file') as File
  
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      upsert: true
    })

  if (error) {
    return { error: error.message }
  }

  const { data: { publicUrl } } = supabase.storage
    .from(bucket)
    .getPublicUrl(data.path)

  return { publicUrl }
}
