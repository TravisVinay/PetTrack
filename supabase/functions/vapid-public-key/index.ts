// The VAPID public key, which a browser needs to subscribe to push (task 026).
// It is public by design, but serving it from here keeps the frontend's env
// vars limited to the Supabase URL and anon key. Requires a signed-in user
// (verify_jwt is on by default).

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

Deno.serve((req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')
  return new Response(
    JSON.stringify(publicKey ? { publicKey } : { error: 'Push is not set up' }),
    {
      status: publicKey ? 200 : 503,
      headers: { ...cors, 'Content-Type': 'application/json' },
    },
  )
})
