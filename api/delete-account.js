module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    res.status(503).json({ error: 'Account deletion is not configured' });
    return;
  }
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) {
    res.status(401).json({ error: 'Missing session' });
    return;
  }
  try {
    const userRes = await fetch(url + '/auth/v1/user', {
      headers: {
        Authorization: 'Bearer ' + token,
        apikey: anonKey || serviceKey
      }
    });
    if (!userRes.ok) {
      res.status(401).json({ error: 'Invalid session' });
      return;
    }
    const user = await userRes.json();
    if (!user || !user.id) {
      res.status(401).json({ error: 'Invalid session' });
      return;
    }
    const deleteRes = await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(user.id), {
      method: 'DELETE',
      headers: {
        Authorization: 'Bearer ' + serviceKey,
        apikey: serviceKey
      }
    });
    if (!deleteRes.ok) {
      res.status(502).json({ error: 'Could not delete account' });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
};
