import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceRoleKey) return json({ error: 'User management is not configured on the server.' }, 500)

  const authorization = req.headers.get('Authorization')
  if (!authorization) return json({ error: 'Authentication is required.' }, 401)

  const authClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const token = authorization.replace(/^Bearer\s+/i, '')
  const { data: { user: caller }, error: authError } = await authClient.auth.getUser(token)
  if (authError || !caller) return json({ error: 'Your session is invalid or expired.' }, 401)

  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: callerProfile, error: callerProfileError } = await admin
    .from('profiles').select('role, is_active').eq('id', caller.id).single()
  if (callerProfileError || !callerProfile?.is_active || callerProfile.role !== 'admin') {
    return json({ error: 'Only active administrators can manage users.' }, 403)
  }

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'Request body must be valid JSON.' }, 400) }
  const id = typeof body.id === 'string' ? body.id : ''

  try {
    if (body.action === 'create') {
      const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      const password = typeof body.password === 'string' ? body.password : ''
      const role = body.role
      if (!fullName || !email || password.length < 6 || !['admin', 'staff', 'viewer'].includes(String(role))) {
        return json({ error: 'Provide a name, valid email, password of at least 6 characters, and valid role.' }, 400)
      }
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      })
      if (error || !data.user) return json({ error: error?.message || 'Could not create the user.' }, 400)
      const { error: profileError } = await admin.from('profiles').upsert({
        id: data.user.id, full_name: fullName, email, role, is_active: true,
      }, { onConflict: 'id' })
      if (profileError) {
        await admin.auth.admin.deleteUser(data.user.id)
        return json({ error: profileError.message }, 400)
      }
      return json({ id: data.user.id })
    }

    if (!id) return json({ error: 'A user id is required.' }, 400)

    if (body.action === 'set_password') {
      const password = typeof body.password === 'string' ? body.password : ''
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters.' }, 400)
      const { error } = await admin.auth.admin.updateUserById(id, { password })
      if (error) return json({ error: error.message }, 400)
      return json({ id })
    }

    if (body.action === 'delete') {
      if (id === caller.id) return json({ error: 'You cannot delete your own account.' }, 403)
      const { error } = await admin.auth.admin.deleteUser(id)
      if (error) return json({ error: error.message }, 400)
      return json({ id })
    }

    if (body.action === 'update') {
      const { data: target, error: targetError } = await admin
        .from('profiles').select('role, is_active, email').eq('id', id).single()
      if (targetError || !target) return json({ error: targetError?.message || 'User not found.' }, 404)

      const patch: Record<string, unknown> = {}
      if ('full_name' in body) {
        const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''
        if (!fullName) return json({ error: 'Name cannot be empty.' }, 400)
        patch.full_name = fullName
      }
      if ('email' in body) {
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
        if (!email) return json({ error: 'Email cannot be empty.' }, 400)
        patch.email = email
      }
      if ('role' in body) {
        if (!['admin', 'staff', 'viewer'].includes(String(body.role))) return json({ error: 'Invalid role.' }, 400)
        if (id === caller.id && body.role !== callerProfile.role) return json({ error: 'You cannot change your own role.' }, 403)
        patch.role = body.role
      }
      if ('is_active' in body) {
        if (typeof body.is_active !== 'boolean') return json({ error: 'Invalid account status.' }, 400)
        if (id === caller.id && body.is_active === false) return json({ error: 'You cannot disable your own account.' }, 403)
        patch.is_active = body.is_active
      }
      if (!Object.keys(patch).length) return json({ error: 'No user changes were provided.' }, 400)

      if (typeof patch.email === 'string') {
        const { error } = await admin.auth.admin.updateUserById(id, { email: patch.email, email_confirm: true })
        if (error) return json({ error: error.message }, 400)
      }
      const { data: updated, error } = await admin.from('profiles').update(patch).eq('id', id).select('id').maybeSingle()
      if (error || !updated) {
        if (typeof patch.email === 'string' && target.email) {
          await admin.auth.admin.updateUserById(id, { email: target.email, email_confirm: true })
        }
        return json({ error: error?.message || 'Could not update the user profile.' }, 400)
      }
      return json({ id })
    }

    return json({ error: 'Unsupported user-management action.' }, 400)
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected user-management error.' }, 500)
  }
})
